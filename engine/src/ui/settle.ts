// A still changing face or pose, or turning round: the picture is swapped in one frame (App.svelte), and this gives the
// body a small give at the knees as it lands, so the change reads as a movement and not as a jump cut.

import { CANVAS } from "../engine/sprites.mjs";
import { config } from "../config";
import { motion } from "./view.svelte";

/** `use:settle={look}` on the element that holds the picture: plays each time the look (picture and facing) changes. */
export function settle(node: HTMLElement, first: string) {
  let look = first;
  node.style.transformOrigin = `50% ${(CANVAS.feet / CANVAS.height) * 100}%`;
  return {
    update(next: string) {
      if (next === look) return;
      look = next;
      const duration = motion(config.spriteSettleMs);
      if (!duration) return;
      node.animate(
        [{ transform: "scale(1.012, 0.975)" }, { transform: "scale(0.997, 1.006)", offset: 0.55 }, { transform: "scale(1, 1)" }],
        { duration, easing: "ease-out" },
      );
    },
  };
}
