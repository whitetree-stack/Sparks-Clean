import type { SpiderDef } from "./spider";

/**
 * Measurements for the first spider parts sheet (2026-12-11), cut by `npm run creatures` with the boxes in
 * tools/creatures.json. Pixel points are in the cut part pictures; everything else is rig units (the head is about
 * 120 units wide). Legs are listed front to back for the left side; the right side is mirrored.
 */
export const spiderDef: SpiderDef = {
  bodyScale: 0.5,
  head: { origin: { x: 137.5, y: 240 } },
  fangs: {
    left: { at: { x: 0, y: 0 }, pivot: { x: 62, y: 84 } },
    right: { at: { x: 162, y: 0 }, pivot: { x: 213, y: 84 } },
  },
  eyes: [
    { x: 116, y: 141, r: 17 }, { x: 162, y: 141, r: 17 },
    { x: 88, y: 122, r: 10 }, { x: 186, y: 122, r: 10 },
    { x: 78, y: 159, r: 10 }, { x: 196, y: 159, r: 10 },
    { x: 98, y: 168, r: 8 }, { x: 177, y: 168, r: 8 },
  ],
  abdomen: { attach: { x: 178, y: 30 }, at: { x: 0, y: 42 } },
  upper: { a: { x: 31, y: 84 }, b: { x: 409, y: 84 }, thickness: 0.37 },
  lower: { a: { x: 28, y: 59 }, b: { x: 415, y: 148 }, thickness: 0.37 },
  // Like real spiders, the pairs differ: the first and fourth are longest, the third shortest. Upper = coxa to
  // femur, lower = patella to claw, which is the longer part of a real leg.
  legs: [
    { hip: { x: -38, y: -42 }, rest: { x: -167, y: -265 }, curl: { x: -25, y: -55 }, raise: { x: -150, y: -300 }, upper: 158, lower: 198 },
    { hip: { x: -46, y: -16 }, rest: { x: -230, y: -154 }, curl: { x: -30, y: -5 }, raise: { x: -230, y: -190 }, upper: 140, lower: 175 },
    { hip: { x: -45, y: 12 }, rest: { x: -200, y: 141 }, curl: { x: -30, y: 40 }, raise: { x: -200, y: 141 }, upper: 124, lower: 152 },
    { hip: { x: -38, y: 35 }, rest: { x: -138, y: 287 }, curl: { x: -25, y: 90 }, raise: { x: -138, y: 287 }, upper: 164, lower: 208 },
  ],
  curled: { origin: { x: 189, y: 144 }, scale: 0.81 },
};
