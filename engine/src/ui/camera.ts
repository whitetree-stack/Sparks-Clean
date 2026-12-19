// The camera over the picture and the characters: a slow drift, as if held by hand, and the story's "# push:".
//
// Each move starts from wherever the camera is at that moment, so a new picture, a push or the end of a drift never
// makes it jump. Drifts stay within a few percent, so the picture's edges never show. Only `transform` is animated,
// which the Flip 2's WebView runs off the main thread. Nothing moves for a system that asks for less motion.

import { config } from "../config";
import { motion } from "./view.svelte";

/** Where the drift heads next, in turn: never so far that an edge of the picture shows (scale - 1 > 2 * |shift|). */
const DRIFTS = [
  "scale(1.045) translate(-1.1%, -0.5%)",
  "scale(1.03) translate(0.9%, -0.3%)",
  "scale(1.02) translate(-0.4%, 0.3%)",
  "scale(1.04) translate(1%, -0.6%)",
];
/** How long one drift takes, in milliseconds. */
const DRIFT_MS = 30_000;
/** The end of a push in: in, and a touch up toward faces. */
const PUSHED = "scale(1.09) translate(0, -0.8%)";
/** How long a push holds before the camera eases back into its drift. */
const PUSH_HOLD_MS = 8000;

export class Camera {
  private anim: Animation | null = null;
  private step = 0;
  private hold: ReturnType<typeof setTimeout> | undefined;

  constructor(private el: HTMLElement) {}

  /** A new picture (drift on from here), or a push in over `push` seconds. */
  move(image: string | null, push: number): void {
    const from = this.current();
    this.stop();
    if (!image || !motion(1)) {
      this.el.style.transform = "";
      return;
    }
    if (push > 0) {
      const anim = this.el.animate([{ transform: from }, { transform: PUSHED }], {
        duration: push * 1000,
        easing: "cubic-bezier(0.33, 1, 0.68, 1)",
        fill: "forwards",
      });
      anim.onfinish = () => {
        if (this.anim === anim && config.cameraDrift) this.hold = setTimeout(() => this.anim === anim && this.drift(PUSHED), PUSH_HOLD_MS);
      };
      this.anim = anim;
      return;
    }
    if (!config.cameraDrift) {
      // Back to still, gently, if a push had moved it.
      this.anim = this.el.animate([{ transform: from }, { transform: "none" }], { duration: 1500, easing: "ease-in-out", fill: "forwards" });
      return;
    }
    this.drift(from);
  }

  stop(): void {
    clearTimeout(this.hold);
    this.anim?.cancel();
    this.anim = null;
  }

  private drift(from: string): void {
    const to = DRIFTS[this.step++ % DRIFTS.length];
    const anim = this.el.animate([{ transform: from }, { transform: to }], { duration: DRIFT_MS, easing: "ease-in-out", fill: "forwards" });
    anim.onfinish = () => {
      if (this.anim === anim) this.drift(to);
    };
    // The move before is let go only now, so nothing jumps back between the two.
    const before = this.anim;
    this.anim = anim;
    before?.cancel();
  }

  private current(): string {
    const now = getComputedStyle(this.el).transform;
    return !now || now === "none" ? "scale(1)" : now;
  }
}
