// The shared sound set of every minigame: chimes, pops, whooshes and thuds, made on the fly with Web Audio, so they
// need no files and are always in tune. Soft and rounded, nothing harsh: this is a game for children.
//
// A game can also play a recorded sound by name (assets/audio/sfx), on top of these: sample("vine_destroy"). One that
// is not in the game yet is simply not heard. A spoken clip is "voice/<name>" (assets/audio/voice), at the voices volume.

import { audioOut } from "../../engine/audioOut";

/** A pentatonic scale (C major), so any run of notes sounds pleasant together. */
const SCALE = [0, 2, 4, 7, 9];

export class Sfx {
  private ctx: AudioContext | null = null;
  private out: GainNode | null = null;
  private voiceOut: GainNode | null = null;
  private noise: AudioBuffer | null = null;
  /** Recorded sounds by name: decoded, still loading, or null when there is no such file. */
  private samples = new Map<string, AudioBuffer | Promise<AudioBuffer | null> | null>();

  /**
   * @param volume  the effects volume, 0 to 1
   * @param soundUrl a recorded sound by name, as a URL, or null if the game has no such file
   * @param voiceVolume the voices volume, 0 to 1, for "voice/<name>" clips
   */
  constructor(
    private volume: () => number,
    private soundUrl: (name: string) => string | null = () => null,
    private voiceVolume: () => number = () => 1,
  ) {}

  private ready(): AudioContext | null {
    if (!this.ctx) {
      // The game's one audio output, shared with the story (src/engine/audioOut.ts), with its limiter.
      this.ctx = audioOut.context();
      const into = audioOut.effects();
      if (!this.ctx || !into) return null;
      this.out = this.ctx.createGain();
      this.out.connect(into);
      this.voiceOut = this.ctx.createGain();
      this.voiceOut.connect(this.ctx.destination);
      const n = this.ctx.sampleRate;
      this.noise = this.ctx.createBuffer(1, n, n);
      const data = this.noise.getChannelData(0);
      for (let i = 0; i < n; i++) data[i] = Math.random() * 2 - 1;
    }
    if (this.ctx.state === "suspended") audioOut.wake();
    this.out!.gain.value = 0.55 * this.volume();
    this.voiceOut!.gain.value = this.voiceVolume();
    return this.ctx;
  }

  /** Load recorded sounds before they are needed, so the first one lands on time. */
  preload(names: string[]): void {
    for (const name of names) void this.load(name);
  }

  /** Play a recorded sound once. Returns false if it is not ready (or not in the game), so a chime can stand in. */
  sample(name: string, gain = 0.6): boolean {
    const ctx = this.ready();
    const buffer = this.samples.get(name);
    if (!ctx || !(buffer instanceof AudioBuffer)) {
      if (buffer === undefined) void this.load(name);
      return false;
    }
    const src = ctx.createBufferSource();
    const amp = ctx.createGain();
    src.buffer = buffer;
    amp.gain.value = gain;
    src.connect(amp).connect(name.startsWith("voice/") ? this.voiceOut! : this.out!);
    src.start();
    return true;
  }

  private load(name: string): Promise<AudioBuffer | null> {
    const had = this.samples.get(name);
    if (had !== undefined) return Promise.resolve(had);
    const url = this.soundUrl(name);
    const ctx = audioOut.context();
    if (!url || !ctx) {
      this.samples.set(name, null);
      return Promise.resolve(null);
    }
    const loading = fetch(url)
      .then((response) => (response.ok ? response.arrayBuffer() : Promise.reject(new Error(`status ${response.status}`))))
      .then((data) => ctx.decodeAudioData(data))
      .then((buffer) => (this.samples.set(name, buffer), buffer))
      .catch((error) => {
        console.warn(`[sound] The sound "${name}" could not be played:`, error);
        this.samples.set(name, null);
        return null;
      });
    this.samples.set(name, loading);
    return loading;
  }

  /** One bell-like note. step counts up the pentatonic scale from middle C. */
  chime(step = 0, { gain = 0.35, length = 0.9, delay = 0 } = {}): void {
    const ctx = this.ready();
    if (!ctx) return;
    const octave = Math.floor(step / SCALE.length);
    const semis = SCALE[((step % SCALE.length) + SCALE.length) % SCALE.length] + 12 * octave;
    const f = 523.25 * 2 ** (semis / 12);
    const t = ctx.currentTime + delay;
    // A bell: the note, a bright partial and a soft high shimmer, each fading at its own rate.
    for (const [mult, g, decay] of [[1, 1, 1], [2.76, 0.32, 0.45], [5.4, 0.12, 0.22]] as const) {
      if (f * mult > ctx.sampleRate / 2.2) continue; // a high note's shimmer would be past hearing
      const osc = ctx.createOscillator();
      const amp = ctx.createGain();
      osc.type = "sine";
      osc.frequency.value = f * mult;
      amp.gain.setValueAtTime(0, t);
      amp.gain.linearRampToValueAtTime(gain * g, t + 0.006);
      amp.gain.exponentialRampToValueAtTime(0.0001, t + length * decay);
      osc.connect(amp).connect(this.out!);
      osc.start(t);
      osc.stop(t + length * decay + 0.05);
    }
  }

  /**
   * A held note that rings until it is let go: a soft swell with a slow shimmer, on the same scale as `chime`.
   * Returns the call that lets it go (it fades over a moment rather than stopping dead).
   */
  sustain(step = 0, { gain = 0.22 } = {}): () => void {
    const ctx = this.ready();
    if (!ctx) return () => {};
    const octave = Math.floor(step / SCALE.length);
    const semis = SCALE[((step % SCALE.length) + SCALE.length) % SCALE.length] + 12 * octave;
    const f = 523.25 * 2 ** (semis / 12);
    const t = ctx.currentTime;
    const amp = ctx.createGain();
    amp.gain.setValueAtTime(0, t);
    amp.gain.linearRampToValueAtTime(gain, t + 0.05);
    amp.gain.linearRampToValueAtTime(gain * 0.7, t + 0.6);
    amp.connect(this.out!);
    // a gentle vibrato, like a finger on a glass rim
    const lfo = ctx.createOscillator(), depth = ctx.createGain();
    lfo.frequency.value = 5.2;
    depth.gain.value = f * 0.004;
    lfo.connect(depth);
    const oscs = ([[1, 1], [2, 0.25], [3.01, 0.08]] as const).map(([mult, g]) => {
      const osc = ctx.createOscillator(), part = ctx.createGain();
      osc.type = "sine";
      osc.frequency.value = f * mult;
      depth.connect(osc.frequency);
      part.gain.value = g;
      osc.connect(part).connect(amp);
      osc.start(t);
      return osc;
    });
    lfo.start(t);
    let done = false;
    return () => {
      if (done) return;
      done = true;
      const now = ctx.currentTime;
      amp.gain.cancelScheduledValues(now);
      amp.gain.setValueAtTime(amp.gain.value, now);
      amp.gain.exponentialRampToValueAtTime(0.0001, now + 0.35);
      for (const osc of [...oscs, lfo]) osc.stop(now + 0.4);
    };
  }

  /** A rising run of chimes: a win. */
  fanfare(): void {
    [0, 2, 4, 5, 7].forEach((s, i) => this.chime(s + 5, { gain: 0.3, length: 1.3, delay: i * 0.11 }));
  }

  /** A soft falling pair: a slip, never a buzzer. */
  oops(): void {
    this.chime(4, { gain: 0.22, length: 0.5 });
    this.chime(1, { gain: 0.22, length: 0.7, delay: 0.14 });
  }

  /** Breath of air, for gusts, swings and things flying past. */
  whoosh({ gain = 0.25, length = 0.6, from = 400, to = 1800, delay = 0 } = {}): void {
    const ctx = this.ready();
    if (!ctx || !this.noise) return;
    const t = ctx.currentTime + delay;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    const band = ctx.createBiquadFilter();
    band.type = "bandpass";
    band.Q.value = 1.2;
    band.frequency.setValueAtTime(from, t);
    band.frequency.exponentialRampToValueAtTime(to, t + length * 0.6);
    const amp = ctx.createGain();
    amp.gain.setValueAtTime(0, t);
    amp.gain.linearRampToValueAtTime(gain, t + length * 0.35);
    amp.gain.linearRampToValueAtTime(0, t + length);
    src.connect(band).connect(amp).connect(this.out!);
    src.start(t, Math.random() * 0.5);
    src.stop(t + length + 0.05);
  }

  /** A dull wooden knock: a book closing, a foot on a branch. */
  thud(gain = 0.5): void {
    const ctx = this.ready();
    if (!ctx) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(180, t);
    osc.frequency.exponentialRampToValueAtTime(60, t + 0.12);
    amp.gain.setValueAtTime(gain, t);
    amp.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
    osc.connect(amp).connect(this.out!);
    osc.start(t);
    osc.stop(t + 0.2);
    this.whoosh({ gain: gain * 0.25, length: 0.08, from: 2500, to: 1200 });
  }

  /** A short bright pop: something appears or bursts into light. */
  pop(gain = 0.3): void {
    const ctx = this.ready();
    if (!ctx) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(900, t);
    osc.frequency.exponentialRampToValueAtTime(1800, t + 0.05);
    amp.gain.setValueAtTime(gain, t);
    amp.gain.exponentialRampToValueAtTime(0.0001, t + 0.09);
    osc.connect(amp).connect(this.out!);
    osc.start(t);
    osc.stop(t + 0.1);
  }

  /** A low electric crackle, for sparking metal. Kept quiet. */
  crackle(gain = 0.18): void {
    const ctx = this.ready();
    if (!ctx || !this.noise) return;
    const t = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    const high = ctx.createBiquadFilter();
    high.type = "highpass";
    high.frequency.value = 2400;
    const amp = ctx.createGain();
    for (let i = 0; i < 6; i++) {
      const at = t + i * 0.035 + Math.random() * 0.02;
      amp.gain.setValueAtTime(gain * (1 - i / 7), at);
      amp.gain.setValueAtTime(0, at + 0.012);
    }
    src.connect(high).connect(amp).connect(this.out!);
    src.start(t, Math.random() * 0.5);
    src.stop(t + 0.25);
  }

  /** Let go of this game's sounds. The shared output stays open for the rest of the game. */
  dispose(): void {
    this.out?.disconnect();
    this.out = null;
    this.ctx = null;
    this.samples.clear();
  }
}
