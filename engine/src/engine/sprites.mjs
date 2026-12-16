// Where sprites stand and how they sit in a room's light. Plain functions, shared by the game and its tests.
//
// A sprite is assets/images/sprites/<who>_<outfit>_<face>.webp on a 1350 x 1580 canvas, the top of the figure at
// 125 and the feet at 1535 (tools/drops.mjs puts every sprite on that canvas). It is wide enough for arms flung out
// and a long tail, has room above the head for arms thrown up when sprites are lined up on their faces (fitSprite),
// and is tall enough for a sharp figure on a 1080p screen without wasting memory on the handheld.

/** The sprite canvas, in pixels. */
export const CANVAS = { width: 1350, height: 1580, top: 125, feet: 1535 };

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

/**
 * Which way everyone on stage faces (true: mirrored, facing left). Whoever is speaking turns to the nearest other
 * character and everyone else turns to the speaker, so nobody stands with their back to the one talking. On a line
 * nobody on stage speaks, each keeps the way they faced before (or faces the middle). "# look" always wins.
 * @param {{ x: number, look?: "left" | "right", speaking?: boolean, before?: boolean }[]} people where they stand,
 *   left to right as fractions of the picture's width, in any order
 * @returns {boolean[]}
 */
export function facings(people) {
  const speaker = people.find((p) => p.speaking);
  return people.map((p) => {
    if (p.look) return mirrored(p.x, p.look);
    if (speaker && people.length > 1) {
      if (p !== speaker) return speaker.x < p.x;
      const others = people.filter((q) => q !== p);
      const nearest = others.reduce((a, b) => (Math.abs(b.x - p.x) < Math.abs(a.x - p.x) ? b : a));
      return nearest.x < p.x;
    }
    return p.before ?? mirrored(p.x);
  });
}

/**
 * Whom each character looks at: listeners at the speaker, the speaker at the nearest other character (as `facings`
 * turns them); null with nobody speaking or nobody else there. Indexes into `people`.
 * @param {{ x: number, speaking: boolean }[]} people
 * @returns {(number | null)[]}
 */
export function lookTargets(people) {
  const speaker = people.findIndex((p) => p.speaking);
  return people.map((p, i) => {
    if (speaker < 0 || people.length < 2) return null;
    if (i !== speaker) return speaker;
    let best = -1;
    people.forEach((q, j) => { if (j !== i && (best < 0 || Math.abs(q.x - p.x) < Math.abs(people[best].x - p.x))) best = j; });
    return best;
  });
}

/** How far a sprite may leave the floor to keep its face in place: up (floating) and down, in canvas pixels. */
export const SPRITE_FIT = { float: 40, sink: CANVAS.height - CANVAS.feet };

/**
 * Where a sprite goes on the canvas: its scale and the canvas position of the picture's top-left corner.
 *
 * Without anchors the figure is scaled to run from the canvas top to the feet line and is centred on its feet.
 * With anchors (tools/sprite-anchors.json) every sprite of one character and outfit is lined up on its face, so
 * swapping faces in a scene doesn't make the head jump: each is drawn at the same head size as the neutral sprite,
 * its face goes to the spot where that character's faces land on average, and it stands on the floor, moved up or
 * down by at most SPRITE_FIT to keep the face in place (a crouch or a lean stays a crouch or a lean).
 * @param {string} name "<who>_<outfit>_<face>"
 * @param {{ top: number, feet: number, middle: number }} m the figure: its top, its feet and the middle of its feet
 * @param {Record<string, { size: number, anchor: [number, number], height: number }>} anchors
 *   size: how big this drawing is next to the neutral one; anchor: the face, in picture pixels from the middle of
 *   the feet; height: the figure's height when measured.
 * @returns {{ scale: number, x: number, y: number, anchored: boolean }}
 */
export function fitSprite(name, m, anchors = {}) {
  const tall = (CANVAS.feet - CANVAS.top) / (m.feet - m.top + 1);
  const plain = { scale: tall, x: CANVAS.width / 2 - m.middle * tall, y: CANVAS.top - m.top * tall, anchored: false };
  const group = name.split("_").slice(0, 2).join("_");
  const own = anchors[name], neutral = anchors[`${group}_neutral`];
  if (!own || !neutral || Math.abs(own.height - (m.feet - m.top + 1)) > 3) return plain;
  const base = (CANVAS.feet - CANVAS.top) / neutral.height;
  const median = (list) => { const s = [...list].sort((a, b) => a - b), h = s.length >> 1; return s.length % 2 ? s[h] : (s[h - 1] + s[h]) / 2; };
  const family = Object.entries(anchors).filter(([n]) => n.startsWith(`${group}_`)).map(([, a]) => a);
  const land = family.map((a) => [CANVAS.width / 2 + (base / a.size) * a.anchor[0], CANVAS.feet + (base / a.size) * a.anchor[1]]);
  const [tx, ty] = [median(land.map((p) => p[0])), median(land.map((p) => p[1]))];
  const scale = base / own.size;
  const floor = CANVAS.feet - scale * m.feet, want = ty - scale * (m.feet + own.anchor[1]);
  const y = Math.min(Math.max(want, floor - SPRITE_FIT.float), floor + SPRITE_FIT.sink);
  return { scale, x: tx - scale * (m.middle + own.anchor[0]), y, anchored: true };
}

/** How a group stands: room per figure and between figures, in picture heights, and how much of the width it may use. */
export const STAGING = { body: 0.42, gap: 0.05, apart: 0.12, span: 0.86 };

/**
 * Where characters stand, left to right, as fractions of the picture's width. They stand as a group, side by side
 * with room for their bodies (a taller figure takes more room), centred, rather than spread across the whole
 * picture. Someone who keeps apart (cast.json: "apart", like a villain facing the heroes) gets extra room on both
 * sides. A group too wide for the picture is squeezed to fit.
 * @param {number | { size: number, apart?: boolean }[]} people a count (all the same size) or each one's size in picture heights
 * @param {number} aspect the picture's width over its height
 */
export function spotsFor(people, aspect = 16 / 9) {
  const list = typeof people === "number" ? Array.from({ length: Math.max(0, people) }, () => ({ size: 0.7 })) : people;
  if (list.length === 0) return [];
  if (list.length === 1) return [0.5];
  const steps = list.slice(1).map((b, i) => {
    const a = list[i];
    return ((a.size + b.size) / 2) * STAGING.body + STAGING.gap + (a.apart || b.apart ? STAGING.apart : 0);
  });
  const total = steps.reduce((sum, d) => sum + d, 0) / aspect;
  const squeeze = Math.min(1, STAGING.span / total);
  const spots = [0];
  for (const d of steps) spots.push(spots.at(-1) + (d / aspect) * squeeze);
  const shift = 0.5 - spots.at(-1) / 2;
  return spots.map((x) => x + shift);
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
