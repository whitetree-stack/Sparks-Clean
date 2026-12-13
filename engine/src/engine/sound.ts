// The story's sound: music, ambience and sound effects.
//
// Music and ambience are two looping channels under the clips' own sound, each crossfading from one track to the
// next. Tracks are decoded into memory so they loop without a gap, and released when they stop. That takes about
// 23 MB a minute, so keep tracks to a few minutes (npm run drops warns about long ones). src/sound-tracks.json says
// where a track loops after its intro, or that it plays once.
//
// Sound effects ("# sound:") are short one-shots, decoded once and kept while there is room for them.

import { audioOut } from "./audioOut";
import type { ChannelKind, SoundKind } from "./media";
import tracks from "../sound-tracks.json";

interface TrackInfo {
  from?: number;
  loop?: number;
  to?: number;
  once?: boolean;
}

const TRACKS = tracks as unknown as Record<string, TrackInfo | string>;

/** Decoded effects kept for reuse, at most this many bytes. */
const EFFECTS_KEPT = 20 * 1024 * 1024;
/** An effect that takes longer than this to load is dropped: it would land after its moment. */
const EFFECT_LATE_MS = 1000;
/** How loud music and ambience stay under the pause menu. */
const PAUSED_LEVEL = 0.3;

/**
 * How the game's copy of a track plays: where each repeat starts and where it ends, in seconds from the start of the
 * copy (0 for the end of the file), or that it plays once.
 */
export function loopOf(kind: ChannelKind, name: string): { start: number; end: number; once: boolean } {
  const info = TRACKS[`${kind}/${name}`];
  if (!info || typeof info === "string") return { start: 0, end: 0, once: false };
  const from = info.from ?? 0;
  return {
    start: Math.max(0, (info.loop ?? from) - from),
    end: info.to ? Math.max(0, info.to - from) : 0,
    once: info.once === true,
  };
}

interface Voice {
  source: AudioBufferSourceNode;
  gain: GainNode;
}

class Channel {
  /** The track that should be playing ("" for none), whether or not it has loaded yet. */
  name = "";
  status = "";
  volume = 1;
  out: GainNode | null = null;
  voice: Voice | null = null;
  /** Counts requests, so a slow load cannot start a track that has since been replaced. */
  request = 0;
}

interface Effect {
  buffer: AudioBuffer | null;
  loading: Promise<AudioBuffer | null> | null;
  bytes: number;
  used: number;
}

export class Sound {
  private channels: Record<ChannelKind, Channel> = { music: new Channel(), ambience: new Channel() };
  /** Music and ambience pass through this, to sit lower under the pause menu. */
  private bed: GainNode | null = null;
  private paused = false;
  private effectsVolume = 1;
  private effectsOut: GainNode | null = null;
  private effects = new Map<string, Effect>();
  /** While skipping through read text, effects stay quiet rather than pile up. */
  quiet = false;

  /** @param urlFor the URL of a track or effect, or null if there is no such file */
  constructor(private urlFor: (kind: SoundKind, name: string) => string | null) {}

  /** The track a channel is set to play, "" for none. */
  current(kind: ChannelKind): string {
    return this.channels[kind].name;
  }

  /**
   * Fade a channel over to another track, or to silence with name "".
   * Asking for the track that is already playing does nothing.
   */
  play(kind: ChannelKind, name: string, fadeSeconds = 1.5): void {
    const channel = this.channels[kind];
    if (name === channel.name) return;
    channel.name = name;
    const request = ++channel.request;
    this.fadeOut(channel, fadeSeconds);
    if (name === "") {
      channel.status = "";
      return;
    }

    const url = this.urlFor(kind, name);
    const ctx = audioOut.context();
    if (!url || !ctx) {
      channel.status = url ? "no audio output" : "file not found";
      if (!url) console.warn(`[sound] No ${kind} file named "${name}".`);
      return;
    }

    channel.status = "loading";
    this.decode(url, ctx)
      .then((buffer) => {
        if (request !== channel.request) return; // replaced while loading
        const loop = loopOf(kind, name);
        const source = ctx.createBufferSource();
        const gain = ctx.createGain();
        source.buffer = buffer;
        source.loop = !loop.once;
        if (loop.end > loop.start && loop.end <= buffer.duration) source.loopEnd = loop.end;
        if (loop.start < buffer.duration) source.loopStart = loop.start;
        gain.gain.setValueAtTime(0, ctx.currentTime);
        gain.gain.linearRampToValueAtTime(1, ctx.currentTime + Math.max(0.02, fadeSeconds));
        source.connect(gain).connect(this.output(channel, ctx));
        source.start();
        const voice = { source, gain };
        channel.voice = voice;
        channel.status = loop.once ? "playing once" : "playing";
        source.onended = () => {
          if (channel.voice !== voice) return; // faded out for another track
          channel.voice = null;
          channel.status = "played";
        };
      })
      .catch((error) => {
        if (request !== channel.request) return;
        channel.status = "could not be played";
        console.warn(`[sound] The ${kind} track "${name}" could not be played:`, error);
      });
  }

  /** Play a sound effect once, at a volume from 0 to 1. Nothing happens if there is no such file. */
  effect(name: string, volume = 1): void {
    if (this.quiet) return;
    const asked = performance.now();
    void this.loadEffect(name).then((buffer) => {
      const ctx = audioOut.context();
      if (!buffer || !ctx || performance.now() - asked > EFFECT_LATE_MS) return;
      const source = ctx.createBufferSource();
      const gain = ctx.createGain();
      source.buffer = buffer;
      gain.gain.value = Math.max(0, Math.min(1, volume));
      source.connect(gain).connect(this.effectsOutput(ctx));
      source.start();
    });
  }

  /** Load effects ahead of the lines that play them, so they land on time. */
  preload(names: string[]): void {
    for (const name of new Set(names)) void this.loadEffect(name);
  }

  /** Volume of music, ambience or effects, 0 to 1. */
  setVolume(kind: ChannelKind | "effects", volume: number): void {
    const ctx = audioOut.context();
    if (kind === "effects") {
      this.effectsVolume = volume;
      if (this.effectsOut && ctx) this.effectsOut.gain.setTargetAtTime(volume, ctx.currentTime, 0.03);
      return;
    }
    const channel = this.channels[kind];
    channel.volume = volume;
    if (channel.out && ctx) channel.out.gain.setTargetAtTime(volume, ctx.currentTime, 0.03);
  }

  /** Under the pause menu, music and ambience carry on more quietly. */
  setPaused(paused: boolean): void {
    this.paused = paused;
    const ctx = audioOut.context();
    if (this.bed && ctx) this.bed.gain.setTargetAtTime(paused ? PAUSED_LEVEL : 1, ctx.currentTime, 0.15);
  }

  /** One line per channel for the debug display. */
  describe(): string {
    const channels = (["music", "ambience"] as const).map((kind) => {
      const { name, status } = this.channels[kind];
      return `${kind} ${name ? `${name} (${status})` : "none"}`;
    });
    const kept = [...this.effects.values()].filter((e) => e.buffer);
    const mb = kept.reduce((sum, e) => sum + e.bytes, 0) / 1048576;
    return [...channels, `effects ${kept.length} kept (${mb.toFixed(1)} MB)`].join("  ");
  }

  private loadEffect(name: string): Promise<AudioBuffer | null> {
    const known = this.effects.get(name);
    if (known) {
      known.used = performance.now();
      return known.buffer ? Promise.resolve(known.buffer) : (known.loading ?? Promise.resolve(null));
    }
    const url = this.urlFor("sfx", name);
    const ctx = audioOut.context();
    const effect: Effect = { buffer: null, loading: null, bytes: 0, used: performance.now() };
    this.effects.set(name, effect);
    if (!url || !ctx) {
      if (!url) console.warn(`[sound] No sound effect named "${name}".`);
      return Promise.resolve(null);
    }
    effect.loading = this.decode(url, ctx)
      .then((buffer) => {
        effect.buffer = buffer;
        effect.bytes = buffer.length * buffer.numberOfChannels * 4;
        effect.loading = null;
        this.trimEffects();
        return buffer;
      })
      .catch((error) => {
        effect.loading = null;
        console.warn(`[sound] The sound effect "${name}" could not be played:`, error);
        return null;
      });
    return effect.loading;
  }

  /** Let go of the effects used longest ago once they take more room than they should. */
  private trimEffects(): void {
    const kept = [...this.effects].filter(([, e]) => e.buffer).sort(([, a], [, b]) => a.used - b.used);
    let total = kept.reduce((sum, [, e]) => sum + e.bytes, 0);
    for (const [name, effect] of kept) {
      if (total <= EFFECTS_KEPT) break;
      total -= effect.bytes;
      this.effects.delete(name);
    }
  }

  private async decode(url: string, ctx: AudioContext): Promise<AudioBuffer> {
    const response = await fetch(url);
    if (!response.ok) throw new Error(`status ${response.status}`);
    return ctx.decodeAudioData(await response.arrayBuffer());
  }

  private fadeOut(channel: Channel, seconds: number): void {
    const voice = channel.voice;
    const ctx = audioOut.context();
    if (!voice || !ctx) return;
    channel.voice = null;
    const now = ctx.currentTime;
    const end = now + Math.max(0.02, seconds);
    voice.gain.gain.cancelScheduledValues(now);
    voice.gain.gain.setValueAtTime(voice.gain.gain.value, now);
    voice.gain.gain.linearRampToValueAtTime(0, end);
    try {
      voice.source.stop(end + 0.05); // stopping also lets the decoded track be freed
    } catch {
      // A track played once has already stopped.
    }
  }

  private output(channel: Channel, ctx: AudioContext): GainNode {
    if (!this.bed) {
      this.bed = ctx.createGain();
      this.bed.gain.value = this.paused ? PAUSED_LEVEL : 1;
      this.bed.connect(ctx.destination);
    }
    if (!channel.out) {
      channel.out = ctx.createGain();
      channel.out.gain.value = channel.volume;
      channel.out.connect(this.bed);
    }
    return channel.out;
  }

  private effectsOutput(ctx: AudioContext): GainNode {
    if (!this.effectsOut) {
      this.effectsOut = ctx.createGain();
      this.effectsOut.gain.value = this.effectsVolume;
      this.effectsOut.connect(audioOut.effects() ?? ctx.destination);
    }
    return this.effectsOut;
  }
}
