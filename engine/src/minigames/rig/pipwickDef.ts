import type { PipwickDef } from "./pipwick";

/**
 * Measurements for the first Pipwick parts sheet (2026-12-11), cut by `npm run creatures` with the boxes in
 * tools/creatures.json. Pixel points are in the cut part pictures; positions are rig units (the whole-figure
 * reference cell is about 330 units tall). The loose parts were drawn bigger than the reference, so each has its
 * own scale; the legs are pushed up under the belly so only the boots and cuffs show, as in the reference.
 */
export const pipwickDef: PipwickDef = {
  height: 330,
  torso: { pivot: { x: 125, y: 295 }, scale: 0.62, at: { x: 2, y: 64 }, neck: { x: 150, y: 62 }, shoulderNear: { x: 36, y: 100 }, shoulderFar: { x: 200, y: 66 }, satchel: { x: 14, y: 182 } },
  head: { pivot: { x: 213, y: 228 }, scale: 0.6, eye: { x: 262, y: 118 } },
  leg: { pivot: { x: 71, y: 32 }, scale: 0.42, sole: 315, near: { x: -22, y: 0 }, far: { x: 24, y: 0 } },
  upperArm: { pivot: { x: 90, y: 35 }, end: { x: 76, y: 255 }, scale: 0.3, width: 0.42 },
  forearm: { pivot: { x: 63, y: 32 }, end: { x: 62, y: 240 }, scale: 0.3, width: 0.4 },
  grip: { pivot: { x: 73, y: 32 }, end: { x: 73, y: 272 }, scale: 0.3, width: 0.38 },
  lantern: { pivot: { x: 78, y: 25 }, scale: 0.345, flame: { x: 80.6, y: 217.1 }, glowFlame: { x: 168.9, y: 210.4 } },
  satchel: { pivot: { x: 120, y: 15 }, scale: 0.32 },
  rest: { nearHand: { x: 30, y: 116 }, farHand: { x: 58, y: 72 } },
  farShade: 0.6,
};
