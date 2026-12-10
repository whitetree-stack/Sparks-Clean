// A small pool of <video> elements stacked on top of each other.
//
// One element is on screen. The others hold clips that might be needed next,
// already loaded, so a swap never waits on the disk. A swap only becomes
// visible once the incoming clip has put its first frame on screen, which is
// what prevents black flashes.

export type Join = "cut" | "dissolve";

export interface Playing {
  clip: string;
  /** Resolves when the clip is about to end (see joinLeadMs) or has ended. */
  done: Promise<void>;
  /** Milliseconds from the show() call to the first visible frame. */
  swapMs: number;
}

export interface PoolOptions {
  size: number;
  audioFadeMs: number;
  joinLeadMs: number;
  /** Turns a clip name into a URL. */
  urlFor: (clip: string) => string;
  /**
   * Ask for clips in a way that lets snapshot() read their pixels when they
   * come from another origin (the packaged app's asset protocol).
   */
  crossOrigin?: boolean;
}

interface Slot {
  el: HTMLVideoElement;
  clip: string | null;
  ready: Promise<void>;
  /** True while the slot is fading out; it must not be reused yet. */
  busy: boolean;
  /** Changes whenever the slot starts or stops a clip; stops stale end-watchers. */
  watch: number;
}

export class ClipPool {
  volume = 1;

  private slots: Slot[] = [];
  private active: Slot | null = null;
  private z = 1;
  /** Swaps run one at a time, in the order they were asked for. */
  private queue: Promise<unknown> = Promise.resolve();

  constructor(
    parent: HTMLElement,
    private opts: PoolOptions,
  ) {
    for (let i = 0; i < opts.size; i++) {
      const el = document.createElement("video");
      el.preload = "auto";
      el.playsInline = true;
      el.disablePictureInPicture = true;
      if (opts.crossOrigin) el.crossOrigin = "anonymous";
      // Hidden until shown. Without this a fresh element is already opaque, so
      // the first time it is used a dissolve has nothing to fade from and pops.
      el.style.opacity = "0";
      parent.appendChild(el);
      this.slots.push({ el, clip: null, ready: Promise.resolve(), busy: false, watch: 0 });
    }
  }

  /**
   * Load clips into spare elements so they can start instantly.
   * Earlier names win when there are more clips than spare elements; the rest
   * are only read into the browser cache.
   */
  preload(clips: string[]): void {
    const wanted = [...new Set(clips)].filter((c) => c !== this.active?.clip);
    for (const clip of wanted) {
      // A clip that is still fading out counts: it is rewound when the fade ends.
      if (this.slots.some((s) => s.clip === clip && s !== this.active)) continue;
      const slot = this.spare(wanted);
      if (slot) this.load(slot, clip);
      else void fetch(this.opts.urlFor(clip)).catch(() => {});
    }
  }

  /**
   * Call from a click or tap, before the first show(). Some phone browsers
   * only let a video element play sound if that same element was first
   * started by a touch, so every element is started once, silently.
   */
  async unlock(clip: string): Promise<void> {
    const url = this.opts.urlFor(clip);
    await Promise.all(
      this.slots.map(async (slot) => {
        const el = slot.el;
        const empty = slot.clip === null; // an empty element borrows a clip for the touch
        el.muted = true;
        if (empty) el.src = url;
        try {
          await el.play();
          el.pause();
        } catch {
          // Not allowed or not playable; show() reports real problems later.
        }
        if (empty) {
          el.removeAttribute("src");
          el.load();
        } else {
          el.currentTime = 0;
        }
        el.muted = false;
      }),
    );
  }

  /** Freeze the clip on screen, picture and sound. The next show() carries on as usual. */
  pause(): void {
    this.active?.el.pause();
  }

  /** Carry on after pause(). Does nothing if the clip had already finished. */
  resume(): void {
    const el = this.active?.el;
    if (el && el.paused && !el.ended) void el.play().catch(() => {});
  }

  /** Change the volume of the clips' own sound, including the one playing now. */
  setVolume(volume: number): void {
    this.volume = volume;
    if (this.active) this.active.el.volume = volume;
  }

  /** The frame on screen as a small JPEG data URL, for save thumbnails. Null if it cannot be read. */
  snapshot(width = 320): string | null {
    const el = this.active?.el;
    if (!el || !el.videoWidth) return null;
    try {
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = Math.round((width * el.videoHeight) / el.videoWidth);
      canvas.getContext("2d")!.drawImage(el, 0, 0, canvas.width, canvas.height);
      return canvas.toDataURL("image/jpeg", 0.7);
    } catch {
      return null; // the browser refused to read pixels from this video source
    }
  }

  /**
   * Take the picture off the screen and stop its sound, once any swap in
   * progress has finished. Loaded clips stay loaded.
   */
  blank(): Promise<void> {
    const run = this.queue.then(() => {
      if (this.active) this.retire(this.active);
      this.active = null;
    });
    this.queue = run.catch(() => {});
    return run;
  }

  /** Forget every loaded clip. Only valid before anything is on screen. */
  clear(): void {
    for (const slot of this.slots) {
      slot.el.removeAttribute("src");
      slot.el.load();
      slot.clip = null;
    }
  }

  /** Put a clip on screen. Resolves once its first frame is visible. */
  show(clip: string, join: Join = "cut", dissolveMs = 250): Promise<Playing> {
    const run = this.queue.then(() => this.swap(clip, join, dissolveMs));
    this.queue = run.catch(() => {});
    return run;
  }

  /** What each element currently holds, for the debug display. */
  describe(): string[] {
    return this.slots.map((s) => {
      const mark = s === this.active ? "*" : s.busy ? "~" : " ";
      return `${mark}${s.clip ?? "-"}`;
    });
  }

  /** Sound state of the on-screen element, for the debug display. */
  audioState(): string {
    const el = this.active?.el as
      | (HTMLVideoElement & { webkitAudioDecodedByteCount?: number })
      | undefined;
    if (!el) return "-";
    const decoded = el.webkitAudioDecodedByteCount;
    return (
      `volume ${el.volume.toFixed(2)}  muted ${el.muted ? "yes" : "no"}` +
      (typeof decoded === "number" ? `  decoded ${(decoded / 1024).toFixed(0)} KB` : "")
    );
  }

  /** Frames the on-screen element has dropped since its clip was loaded. */
  droppedFrames(): number {
    return this.active?.el.getVideoPlaybackQuality().droppedVideoFrames ?? 0;
  }

  private async swap(clip: string, join: Join, dissolveMs: number): Promise<Playing> {
    const started = performance.now();
    const prev = this.active;

    // Same clip again (a setup with a single idle): restart it in place.
    if (prev && prev.clip === clip) {
      prev.el.currentTime = 0;
      await prev.el.play();
      return { clip, done: this.watchEnd(prev), swapMs: performance.now() - started };
    }

    let next = this.loaded(clip);
    if (!next) {
      next = this.spare([]);
      if (!next) throw new Error("No free video element; raise config.poolSize");
      this.load(next, clip);
    }
    try {
      await next.ready;
    } catch (error) {
      next.clip = null; // free the element so a bad file does not jam the pool
      throw error;
    }

    const el = next.el;
    el.volume = 0;
    await el.play();
    const done = this.watchEnd(next);
    await firstFrame(el);

    // The incoming element goes on top. The old one stays underneath until
    // its audio has faded, so a dissolve never shows the background.
    const fadeMs = join === "dissolve" ? dissolveMs : this.opts.audioFadeMs;
    el.style.zIndex = String(++this.z);
    el.style.transition = join === "dissolve" ? `opacity ${dissolveMs}ms linear` : "none";
    void el.offsetWidth; // make the browser apply the transition before opacity changes
    el.style.opacity = "1";
    this.active = next;
    const swapMs = performance.now() - started;

    void fadeVolume(el, 0, this.volume, fadeMs);
    if (prev) {
      prev.busy = true;
      void fadeVolume(prev.el, prev.el.volume, 0, fadeMs).then(() => this.retire(prev));
    }
    return { clip, done, swapMs };
  }

  /** Hide a finished element and rewind it, ready to be shown or reloaded. */
  private retire(slot: Slot): void {
    const el = slot.el;
    slot.watch++;
    el.pause();
    el.style.transition = "none";
    el.style.opacity = "0";
    el.currentTime = 0;
    slot.busy = false;
  }

  private loaded(clip: string): Slot | undefined {
    return this.slots.find((s) => s.clip === clip && s !== this.active && !s.busy);
  }

  /** An element that can take a new clip: an empty one first, then one holding a clip nobody asked for. */
  private spare(keep: string[]): Slot | undefined {
    const free = this.slots.filter((s) => s !== this.active && !s.busy);
    return free.find((s) => s.clip === null) ?? free.find((s) => !keep.includes(s.clip!));
  }

  private load(slot: Slot, clip: string): void {
    const el = slot.el;
    slot.clip = clip;
    el.dataset.clip = clip; // visible in the browser's inspector
    slot.ready = new Promise<void>((resolve, reject) => {
      const finish = (error?: Error) => {
        el.removeEventListener("canplay", onReady);
        el.removeEventListener("error", onError);
        error ? reject(error) : resolve();
      };
      const onReady = () => finish();
      const onError = () => finish(new Error(`Cannot load clip "${clip}" (${el.src})`));
      el.addEventListener("canplay", onReady);
      el.addEventListener("error", onError);
    });
    slot.ready.catch(() => {}); // the error surfaces when the clip is shown
    el.src = this.opts.urlFor(clip);
    el.load();
  }

  /**
   * Resolves shortly before the clip's last frame, so the caller can start
   * the next clip while this one is still moving. Falls back to the plain
   * `ended` event. A pause does not stop the watch; retiring the slot does.
   */
  private watchEnd(slot: Slot): Promise<void> {
    const el = slot.el;
    const lead = this.opts.joinLeadMs / 1000;
    const watch = ++slot.watch;
    return new Promise<void>((resolve) => {
      let settled = false;
      const finish = () => {
        if (settled) return;
        settled = true;
        el.onended = null;
        resolve();
      };
      const check = () => {
        if (settled || slot.watch !== watch) return;
        if (!el.paused && el.duration - el.currentTime <= lead) finish();
        else requestAnimationFrame(check);
      };
      el.onended = finish; // replaces the handler left by any earlier clip
      requestAnimationFrame(check);
    });
  }
}

/** Resolves when the element has presented a frame, with a timer as a safety net. */
function firstFrame(el: HTMLVideoElement): Promise<void> {
  return new Promise((resolve) => {
    // Long enough for a large file to present its first frame. Showing the
    // element any earlier puts an empty video buffer on screen, which is green.
    const timer = setTimeout(resolve, 600);
    const done = () => {
      clearTimeout(timer);
      resolve();
    };
    if ("requestVideoFrameCallback" in el) el.requestVideoFrameCallback(done);
    else (el as HTMLVideoElement).addEventListener("timeupdate", done, { once: true });
  });
}

function fadeVolume(el: HTMLVideoElement, from: number, to: number, ms: number): Promise<void> {
  return new Promise((resolve) => {
    const started = performance.now();
    const step = (now: number) => {
      // The frame timestamp can be slightly earlier than `started`, hence the lower clamp.
      const t = ms <= 0 ? 1 : Math.min(1, Math.max(0, (now - started) / ms));
      el.volume = from + (to - from) * t;
      if (t < 1) requestAnimationFrame(step);
      else resolve();
    };
    requestAnimationFrame(step);
  });
}
