// The shared sound set of every minigame: chimes, pops, whooshes and thuds, made on the fly with Web Audio so there
// are no files to keep in step. Soft and rounded, nothing harsh: this is a game for children.

/** A pentatonic scale (C major), so any run of notes sounds pleasant together. */
const SCALE = [0, 2, 4, 7, 9];

export class Sfx {
  private ctx: AudioContext | null = null;
  private out: GainNode | null = null;
  private noise: AudioBuffer | null = null;

  constructor(private volume: () => number) {}

  private ready(): AudioContext | null {
    if (!this.ctx) {
      try {
        this.ctx = new AudioContext();
        this.out = this.ctx.createGain();
        // A gentle limiter so overlapping chimes never clip.
        const squash = this.ctx.createDynamicsCompressor();
        squash.threshold.value = -14;
        squash.ratio.value = 6;
        this.out.connect(squash).connect(this.ctx.destination);
        const n = this.ctx.sampleRate;
        this.noise = this.ctx.createBuffer(1, n, n);
        const data = this.noise.getChannelData(0);
        for (let i = 0; i < n; i++) data[i] = Math.random() * 2 - 1;
      } catch {
        return null;
      }
    }
    if (this.ctx.state === "suspended") void this.ctx.resume();
    this.out!.gain.value = 0.55 * this.volume();
    return this.ctx;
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
  whoosh({ gain = 0.25, length = 0.6, from = 400, to = 1800 } = {}): void {
    const ctx = this.ready();
    if (!ctx || !this.noise) return;
    const t = ctx.currentTime;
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

  dispose(): void {
    void this.ctx?.close();
    this.ctx = null;
  }
}
