import type { PipwickDef } from "./pipwick";

/**
 * Measurements for the second Pipwick parts sheet (2026-12-11, the friendly gremlin redesign), cut by
 * `npm run creatures` with the boxes in tools/creatures.json. Pixel points are in the cut part pictures; positions
 * are rig units (he stands about 330 units tall, matching his reference sheet's proportions). The loose parts were
 * drawn at different sizes, so each has its own scale; the legs are pushed up under the belly so only the cuffs and
 * boots show.
 */
export const pipwickDef: PipwickDef = {
  height: 330,
  torso: { pivot: { x: 150, y: 300 }, scale: 0.58, at: { x: 0, y: 50 }, neck: { x: 149, y: 72 }, shoulderNear: { x: 39, y: 90 }, shoulderFar: { x: 238, y: 100 }, satchel: { x: 272, y: 190 } },
  head: { pivot: { x: 200, y: 218 }, scale: 0.6, eye: { x: 270, y: 110 } },
  leg: { pivot: { x: 90, y: 28 }, scale: 0.44, sole: 316, near: { x: -22, y: 0 }, far: { x: 22, y: 0 } },
  upperArm: { pivot: { x: 91, y: 30 }, end: { x: 69, y: 205 }, scale: 0.28, width: 0.48 },
  forearm: { pivot: { x: 55, y: 28 }, end: { x: 70, y: 232 }, scale: 0.28, width: 0.4 },
  grip: { pivot: { x: 54, y: 30 }, end: { x: 47, y: 250 }, scale: 0.28, width: 0.4 },
  lantern: { pivot: { x: 73, y: 28 }, scale: 0.27, flame: { x: 81.8, y: 189 }, glowFlame: { x: 190.5, y: 181.6 } },
  satchel: { pivot: { x: 220, y: 14 }, scale: 0.3 },
  rest: { nearHand: { x: -4, y: 104 }, farHand: { x: 14, y: 95 } },
  farShade: 0.78,
};
