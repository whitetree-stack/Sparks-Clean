// The one Web Audio output the whole game shares: the story's music, ambience and sound effects, and the minigames'
// sounds. Android gives every audio context its own stream, so there is only ever one.
//
// It also keeps sound off while the game cannot be seen: the Flip 2's lid shut, the screen off, or another app in
// front. Sound comes back on its own when the game is seen again.

class AudioOut {
  private ctx: AudioContext | null = null;
  private failed = false;
  private limiter: DynamicsCompressorNode | null = null;
  /** Reasons to keep sound off ("hidden"). While any is held the context stays suspended. */
  private holds = new Set<string>();

  constructor() {
    if (typeof window === "undefined") return;
    // Browsers keep sound off until the first click, tap or key press, and phones want the output created inside one.
    const wake = () => this.wake();
    window.addEventListener("pointerdown", wake, { capture: true });
    window.addEventListener("keydown", wake, { capture: true });
    document.addEventListener("visibilitychange", () => this.hold("hidden", document.hidden));
  }

  /** The shared context, made on first use. Null where the device has no Web Audio. */
  context(): AudioContext | null {
    if (this.ctx || this.failed) return this.ctx;
    try {
      this.ctx = new AudioContext();
    } catch {
      this.failed = true;
      console.warn("[sound] This device has no Web Audio; the game plays without sound.");
      return null;
    }
    if (this.holds.size) void this.ctx.suspend();
    return this.ctx;
  }

  /**
   * Where sound effects go: a gentle limiter, so effects that land together never clip. Music and ambience go
   * straight to the speakers instead, as they are levelled when brought in (npm run drops).
   */
  effects(): AudioNode | null {
    const ctx = this.context();
    if (!ctx) return null;
    if (!this.limiter) {
      this.limiter = ctx.createDynamicsCompressor();
      this.limiter.threshold.value = -14;
      this.limiter.ratio.value = 6;
      this.limiter.connect(ctx.destination);
    }
    return this.limiter;
  }

  /** Try to start sound now. Called from presses: the gamepad's do not count as one for the browser, but may help. */
  wake(): void {
    if (this.holds.size === 0) void this.context()?.resume();
  }

  /** Keep sound off for a reason, or let it back on. */
  hold(reason: string, on: boolean): void {
    if (on) this.holds.add(reason);
    else this.holds.delete(reason);
    if (!this.ctx) return;
    if (this.holds.size) void this.ctx.suspend();
    else void this.ctx.resume();
  }
}

export const audioOut = new AudioOut();
