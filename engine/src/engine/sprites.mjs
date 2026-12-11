// Where sprites stand and how they sit in a room's light. Plain functions, shared by the game and its tests.
//
// A sprite is assets/images/sprites/<who>_<outfit>_<face>.webp on a 1350 x 1500 canvas, the top of the figure at
// 45 and the feet at 1455 (tools/drops.mjs puts every sprite on that canvas). It is wide enough for arms flung out
// and a long tail, and tall enough for a sharp figure on a 1080p screen without wasting memory on the handheld.

/** The sprite canvas, in pixels. */
export const CANVAS = { width: 1350, height: 1500, top: 45, feet: 1455 };

/** "sprites/pip_everyday_happy" */
export const spriteName = (who, outfit, face) => `sprites/${who}_${outfit}_${face}`;

/**
 * The sprite to show: the face asked for, else the default face in the same outfit, else the default outfit's.
 * null when none of them is made, and the character is then not drawn.
 * @param {(name: string) => boolean} made
 */
export function spriteFor(who, outfit, face, made, defaults = { outfit: "everyday", face: "neutral" }) {
  for (const name of [spriteName(who, outfit, face), spriteName(who, outfit, defaults.face),
    spriteName(who, defaults.outfit, face), spriteName(who, defaults.outfit, defaults.face)]) {
    if (made(name)) return name;
  }
  return null;
}

/**
 * Whether to draw a sprite mirrored. Every sprite is drawn facing screen right. Unless the script says which way
 * ("# look: left"), a character faces the middle of the picture, so two people talking face each other; one in the
 * very middle keeps the way they were drawn.
 * @param {number} x where they stand, as a fraction of the picture's width
 * @param {"left" | "right" | undefined} look
 */
export function mirrored(x, look) {
  if (look === "left") return true;
  if (look === "right") return false;
  return x > 0.5 + 1e-9;
}

/** Where n characters stand, left to right, as fractions of the picture's width. */
export function spotsFor(n) {
  if (n <= 0) return [];
  if (n === 1) return [0.5];
  const edge = n === 2 ? 0.32 : n === 3 ? 0.22 : 0.14;
  return Array.from({ length: n }, (_, i) => edge + ((1 - 2 * edge) * i) / (n - 1));
}

/**
 * The top and height of a sprite's canvas as fractions of the picture's height, for a figure `size` picture-heights
 * tall whose feet stand at `floor`.
 */
export function placeFor(size, floor) {
  const height = (size * CANVAS.height) / (CANVAS.feet - CANVAS.top);
  return { top: floor - size - (height * CANVAS.top) / CANVAS.height, height };
}

/**
 * How much to tint a sprite for a room's light, per colour channel, from the room picture's average colour (0-255).
 * The room's colour cast and brightness are applied part of the way, so a sprite drawn in plain light sits in a warm
 * evening kitchen or a dark garden.
 */
export function tintFor([r, g, b], strength = 0.7) {
  const mean = (r + g + b) / 3 || 1;
  const bright = Math.pow(mean / 128, 0.6);
  return [r, g, b].map((c) => 1 - strength + strength * (c / mean) * bright);
}

/**
 * Who stands in front: the character nearest the middle of the picture. Returns the sprites back to front, each with
 * the ones in front of it, whose shadows fall on it.
 */
export function layered(list) {
  const order = [...list].sort((a, b) => Math.abs(b.x - 0.5) - Math.abs(a.x - 0.5) || a.x - b.x);
  return order.map((s, depth) => ({ ...s, depth, casters: order.slice(depth + 1) }));
}

/** The shadow a character in front casts on the one behind, in hundredths of the picture's height (0-1 for darkness). */
export const SPRITE_SHADOW = { shift: 1.2, drop: 0.8, blur: 1.4, opacity: 0.3 };

/** Someone leaving while the picture stays: how long the walk off takes in ms, and how far, in picture widths. */
export const SPRITE_EXIT = { ms: 900, distance: 0.35 };
