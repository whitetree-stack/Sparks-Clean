import type { VineDef } from "./vine";

/**
 * Measurements for the first vine parts sheet (2026-12-11), cut by `npm run creatures` with the boxes in
 * tools/creatures.json. Pixel points are in the cut part pictures; lengths are screen pixels at scale 1.
 */
export const vineDef: VineDef = {
  bones: {
    thick: { a: { x: 26, y: 70 }, b: { x: 313, y: 69 } },
    mid: { a: { x: 21, y: 49 }, b: { x: 242, y: 49 } },
    thin: { a: { x: 17, y: 31 }, b: { x: 215, y: 31 } },
  },
  segments: [
    { kind: "thick", length: 110, width: 0.55 },
    { kind: "thick", length: 100, width: 0.5 },
    { kind: "mid", length: 90, width: 0.55 },
    { kind: "mid", length: 85, width: 0.5 },
    { kind: "thin", length: 75, width: 0.55 },
    { kind: "thin", length: 70, width: 0.5 },
  ],
  pod: { scale: 0.55, ball: { x: 25, y: 118 }, openBall: { x: 29, y: 150 }, witheredBall: { x: 28, y: 80 }, haloAt: { x: 0, y: -2 } },
  root: { socket: { x: 181, y: 14 }, scale: 0.6 },
  sproutArt: { leaf: { x: 18, y: 88 }, tendril: { x: 20, y: 43 }, thorn: { x: 15, y: 75 } },
  sprouts: [
    { joint: 1, kind: "leaf", side: -1, angle: 0.9, scale: 0.4 },
    { joint: 2, kind: "tendril", side: 1, angle: 0.7, scale: 0.45 },
    { joint: 3, kind: "leaf", side: 1, angle: 0.8, scale: 0.35 },
    { joint: 4, kind: "tendril", side: -1, angle: 0.8, scale: 0.4 },
    { joint: 5, kind: "thorn", side: -1, angle: 1.0, scale: 0.25 },
  ],
};
