// Music and ambience: two looping channels under the clips' own sound, each
// crossfading from one track to the next.
//
// Tracks are decoded into memory so they loop without a gap, and released
// when they stop. A three-minute track takes roughly 70 MB while it plays,
// so keep tracks to a few minutes.

import type { SoundKind } from "./media";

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

export class Sound {
  private ctx: AudioContext | null = null;
  private channels: Record<SoundKind, Channel> = { music: new Channel(), ambience: new Channel() };

  /** @param urlFor the URL of a track, or null if there is no such file */
  constructor(private urlFor: (kind: SoundKind, name: string) => string | null) {
    // Browsers keep sound off until the first click, tap or key press, and
    // phones want the audio output created inside one.
    const wake = () => void this.context()?.resume();
    window.addEventListener("pointerdown", wake, { capture: true });
    window.addEventListener("keydown", wake, { capture: true });
  }

  /** The track a channel is set to play, "" for none. */
  current(kind: SoundKind): string {
    return this.channels[kind].name;
  }

  /**
   * Fade a channel over to another track, or to silence with name "".
   * Asking for the track that is already playing does nothing.
   */
  play(kind: SoundKind, name: string, fadeSeconds = 1.5): void {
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
    const ctx = this.context();
    if (!url || !ctx) {
      channel.status = url ? "no audio output" : "file not found";
      if (!url) console.warn(`[sound] No ${kind} file named "${name}".`);
      return;
    }

    channel.status = "loading";
    fetch(url)
      .then((response) => {
        if (!response.ok) throw new Error(`status ${response.status}`);
        return response.arrayBuffer();
      })
      .then((data) => ctx.decodeAudioData(data))
      .then((buffer) => {
        if (request !== channel.request) return; // replaced while loading
        const source = ctx.createBufferSource();
        const gain = ctx.createGain();
        source.buffer = buffer;
        source.loop = true;
        gain.gain.setValueAtTime(0, ctx.currentTime);
        gain.gain.linearRampToValueAtTime(1, ctx.currentTime + Math.max(0.02, fadeSeconds));
        source.connect(gain).connect(this.output(channel, ctx));
        source.start();
        channel.voice = { source, gain };
        channel.status = "playing";
      })
      .catch((error) => {
        if (request !== channel.request) return;
        channel.status = "could not be played";
        console.warn(`[sound] The ${kind} track "${name}" could not be played:`, error);
      });
  }

  /** Volume of a channel, 0 to 1. */
  setVolume(kind: SoundKind, volume: number): void {
    const channel = this.channels[kind];
    channel.volume = volume;
    if (channel.out && this.ctx) channel.out.gain.setTargetAtTime(volume, this.ctx.currentTime, 0.03);
  }

  /** One line per channel for the debug display. */
  describe(): string {
    return (["music", "ambience"] as const)
      .map((kind) => {
        const { name, status } = this.channels[kind];
        return `${kind} ${name ? `${name} (${status})` : "none"}`;
      })
      .join("  ");
  }

  private fadeOut(channel: Channel, seconds: number): void {
    const voice = channel.voice;
    if (!voice || !this.ctx) return;
    channel.voice = null;
    const now = this.ctx.currentTime;
    const end = now + Math.max(0.02, seconds);
    voice.gain.gain.cancelScheduledValues(now);
    voice.gain.gain.setValueAtTime(voice.gain.gain.value, now);
    voice.gain.gain.linearRampToValueAtTime(0, end);
    voice.source.stop(end + 0.05); // stopping also lets the decoded track be freed
  }

  private output(channel: Channel, ctx: AudioContext): GainNode {
    if (!channel.out) {
      channel.out = ctx.createGain();
      channel.out.gain.value = channel.volume;
      channel.out.connect(ctx.destination);
    }
    return channel.out;
  }

  private context(): AudioContext | null {
    if (this.ctx) return this.ctx;
    try {
      this.ctx = new AudioContext();
    } catch {
      console.warn("[sound] This device has no Web Audio; music and ambience are off.");
    }
    return this.ctx;
  }
}
