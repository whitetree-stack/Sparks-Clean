// The story's sound: music, ambience and sound effects.
//
// Music and ambience are two looping channels under the clips' own sound, each crossfading from one track to the
// next. Tracks are decoded into memory so they loop without a gap, and released when they stop. That takes about
// 23 MB a minute, so keep tracks to a few minutes (npm run drops warns about long ones). src/sound-tracks.json says
// where a track loops after its intro, or that it plays once.
//
// Sound effects ("# sound:") are short one-shots, decoded once and kept while there is room for them.
//
// Voiced lines are one more channel: a line's clip plays as its words come up and stops when the player moves on.
// Music and ambience dip under it while it plays. A line with no clip is simply read in silence.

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
/** How loud music and ambience sit while a line is spoken. */
const DUCKED_LEVEL = 0.45;
/** Voiced lines decoded ahead and kept: the one playing and the next few. */
const VOICES_KEPT = 8;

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
  /** While skipping through read text, effects and voices stay quiet rather than pile up. */
  quiet = false;

  private voiceVolume = 1;
  private voiceOut: GainNode | null = null;
  /** The line being spoken, once its clip has started. */
  private speech: Voice | null = null;
  /** Counts requests, so a slow load cannot start a line that has since been moved on from. */
  private speechRequest = 0;
  /** A line's clip is still loading. */
  private speechPending = false;
  private ducked = false;
  /** Decoded clips by name, oldest first. */
  private voices = new Map<string, Promise<AudioBuffer | null>>();
  /** When the last line spoken ran to its end (performance.now()), for auto mode. */
  voiceEndedAt = 0;
  /** The line being spoken: when it started (audio clock) and how loud it is, step by step (for talking mouths). */
  private spoken: { start: number; loud: Float32Array } | null = null;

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

  /**
   * Speak a line: play the voice clip by this name (assets/audio/voice), cutting off the one before. A name with no
   * clip, or "", is silence.
   */
  say(name: string): void {
    this.stopVoice();
    if (!name || this.quiet) return;
    const request = ++this.speechRequest;
    this.speechPending = true;
    void this.loadVoice(name).then((buffer) => {
      if (request !== this.speechRequest) return; // moved on while it loaded
      this.speechPending = false;
      const ctx = audioOut.context();
      if (!buffer || !ctx) return;
      const source = ctx.createBufferSource();
      const gain = ctx.createGain();
      source.buffer = buffer;
      source.connect(gain).connect(this.voiceOutput(ctx));
      source.start();
      const speech = { source, gain };
      this.speech = speech;
      this.spoken = { start: ctx.currentTime, loud: loudness(buffer) };
      this.duck(true);
      source.onended = () => {
        if (this.speech !== speech) return; // cut off
        this.speech = null;
        this.spoken = null;
        this.voiceEndedAt = performance.now();
        this.duck(false);
      };
    });
  }

  /** Stop the line being spoken, with a quick fade so it never clicks. */
  stopVoice(): void {
    this.speechRequest++;
    this.speechPending = false;
    const speech = this.speech;
    const ctx = audioOut.context();
    this.speech = null;
    this.spoken = null;
    this.duck(false);
    if (!speech || !ctx) return;
    const now = ctx.currentTime;
    speech.gain.gain.setValueAtTime(speech.gain.gain.value, now);
    speech.gain.gain.linearRampToValueAtTime(0, now + 0.08);
    try {
      speech.source.stop(now + 0.1);
    } catch {
      // already ended
    }
  }

  /**
   * How loud the line being spoken is right now, about 0 (a pause) to 1 (its usual loud parts), or -1 when no clip is
   * playing. Mouths open on it (src/ui/talk.ts).
   */
  loudness(): number {
    const ctx = audioOut.context(), spoken = this.spoken;
    if (!spoken || !ctx || this.paused) return -1;
    const step = Math.floor((ctx.currentTime - spoken.start) / LOUD_STEP);
    return step >= 0 && step < spoken.loud.length ? spoken.loud[step] : 0;
  }

  /** Whether a line is being spoken, or its clip is still on the way. */
  speaking(): boolean {
    return this.speech !== null || this.speechPending;
  }

  /** Decode the clips of the next lines, so each starts with its words. */
  preloadVoices(names: string[]): void {
    for (const name of names) if (name) void this.loadVoice(name);
  }

  /** Load effects ahead of the lines that play them, so they land on time. */
  preload(names: string[]): void {
    for (const name of new Set(names)) void this.loadEffect(name);
  }

  /** Volume of music, ambience, effects or voices, 0 to 1. */
  setVolume(kind: ChannelKind | "effects" | "voice", volume: number): void {
    const ctx = audioOut.context();
    if (kind === "voice") {
      this.voiceVolume = volume;
      if (this.voiceOut && ctx) this.voiceOut.gain.setTargetAtTime(volume, ctx.currentTime, 0.03);
      return;
    }
    if (kind === "effects") {
      this.effectsVolume = volume;
      if (this.effectsOut && ctx) this.effectsOut.gain.setTargetAtTime(volume, ctx.currentTime, 0.03);
      return;
    }
    const channel = this.channels[kind];
    channel.volume = volume;
    if (channel.out && ctx) channel.out.gain.setTargetAtTime(volume, ctx.currentTime, 0.03);
  }

  /** Under the pause menu, music and ambience carry on more quietly, and the line being spoken stops. */
  setPaused(paused: boolean): void {
    this.paused = paused;
    if (paused) this.stopVoice();
    this.levelBed(0.15);
  }

  /** Music and ambience dip while a line is spoken, and come back up after it. */
  private duck(on: boolean): void {
    if (on === this.ducked) return;
    this.ducked = on;
    this.levelBed(on ? 0.08 : 0.35);
  }

  private levelBed(timeConstant: number): void {
    const ctx = audioOut.context();
    if (this.bed && ctx) this.bed.gain.setTargetAtTime(this.bedLevel(), ctx.currentTime, timeConstant);
  }

  private bedLevel(): number {
    return (this.paused ? PAUSED_LEVEL : 1) * (this.ducked ? DUCKED_LEVEL : 1);
  }

  /** One line per channel for the debug display. */
  describe(): string {
    const channels = (["music", "ambience"] as const).map((kind) => {
      const { name, status } = this.channels[kind];
      return `${kind} ${name ? `${name} (${status})` : "none"}`;
    });
    const kept = [...this.effects.values()].filter((e) => e.buffer);
    const mb = kept.reduce((sum, e) => sum + e.bytes, 0) / 1048576;
    const voice = this.speech ? "speaking" : this.speechPending ? "loading" : "quiet";
    return [...channels, `effects ${kept.length} kept (${mb.toFixed(1)} MB)`, `voice ${voice}`].join("  ");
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

  private loadVoice(name: string): Promise<AudioBuffer | null> {
    const known = this.voices.get(name);
    if (known) {
      // Used again: now the newest.
      this.voices.delete(name);
      this.voices.set(name, known);
      return known;
    }
    const url = this.urlFor("voice", name);
    const ctx = audioOut.context();
    const loading = !url || !ctx
      ? Promise.resolve(null)
      : this.decode(url, ctx).catch((error) => {
          console.warn(`[sound] The voice clip "${name}" could not be played:`, error);
          return null;
        });
    this.voices.set(name, loading);
    while (this.voices.size > VOICES_KEPT) this.voices.delete(this.voices.keys().next().value as string);
    return loading;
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
      this.bed.gain.value = this.bedLevel();
      this.bed.connect(ctx.destination);
    }
    if (!channel.out) {
      channel.out = ctx.createGain();
      channel.out.gain.value = channel.volume;
      channel.out.connect(this.bed);
    }
    return channel.out;
  }

  private voiceOutput(ctx: AudioContext): GainNode {
    if (!this.voiceOut) {
      this.voiceOut = ctx.createGain();
      this.voiceOut.gain.value = this.voiceVolume;
      this.voiceOut.connect(ctx.destination);
    }
    return this.voiceOut;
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

/** Seconds per step of a clip's loudness: short enough for syllables, long enough to smooth over each sound wave. */
const LOUD_STEP = 0.03;
const louds = new WeakMap<AudioBuffer, Float32Array>();

/** A clip's loudness, step by step, against its own usual loud parts (so a quiet whisper still moves the mouth). */
function loudness(buffer: AudioBuffer): Float32Array {
  const known = louds.get(buffer);
  if (known) return known;
  const data = buffer.getChannelData(0), size = Math.max(1, Math.round(buffer.sampleRate * LOUD_STEP));
  const steps = new Float32Array(Math.ceil(data.length / size));
  for (let i = 0; i < steps.length; i++) {
    let sum = 0;
    const end = Math.min(data.length, (i + 1) * size);
    for (let j = i * size; j < end; j++) sum += data[j] * data[j];
    steps[i] = Math.sqrt(sum / Math.max(1, end - i * size));
  }
  const heard = Array.from(steps).filter((v) => v > 0.003).sort((a, b) => a - b);
  const usual = heard.length ? heard[Math.floor(heard.length * 0.85)] : 1;
  for (let i = 0; i < steps.length; i++) steps[i] = Math.min(1.5, steps[i] / usual);
  louds.set(buffer, steps);
  return steps;
}
