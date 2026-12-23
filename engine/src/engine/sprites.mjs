// Where sprites stand and how they sit in a room's light. Plain functions, shared by the game and its tests.
//
// A sprite is assets/images/sprites/<who>_<outfit>_<face>.webp on a 1350 x 1580 canvas, the top of the figure at
// 125 and the feet at 1535 (tools/drops.mjs puts every sprite on that canvas). It is wide enough for arms flung out
// and a long tail, has room above the head for arms thrown up when sprites are lined up on their faces (fitSprite),
// and is tall enough for a sharp figure on a 1080p screen without wasting memory on the handheld.

/** The sprite canvas, in pixels. */
export const CANVAS = { width: 1350, height: 1580, top: 125, feet: 1535 };

/**
 * A close-up sprite (config.ts: closeUpOutfits) is the top 61% of a figure, head to thighs, on the same canvas and
 * running off its bottom edge: how tall the whole figure would be, in canvas pixels.
 */
export const CLOSE_UP = { figure: Math.round((CANVAS.height - CANVAS.top) / 0.61) };

/** Where a "# picture:" is, under assets/images: "kite" is pictures/kite, and "rooms/attic" is that room's own picture. */
export const picturePath = (name) => (name.startsWith("rooms/") ? name : `pictures/${name}`);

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
 * Whom each character on stage looks at, and so which way they face (flip: mirrored, facing left).
 *   Listeners look at whoever is speaking.
 *   The speaker looks at whoever they are talking with: someone they call by name, else the last other person to speak
 *   or walk in (`heard`). One of a pair (cast.json: the brothers) prefers someone outside it, so a brother answering
 *   Aunt Kayla doesn't turn his back on her because the other one stands nearer. With nobody heard yet, the nearest.
 *   On a line nobody on stage speaks, everyone turns to someone who has just come in (`arrived`), or keeps looking at
 *   the same person, wherever the two of them now stand.
 * "# look" always wins, and nobody is left facing an empty side of the stage.
 * @param {{ who: string, x: number, look?: "left" | "right", pair?: string, before?: { at: string | null, flip: boolean } }[]} people
 *   where they stand as fractions of the picture's width, in any order
 * @param {{ speaking?: string, named?: string[], heard?: string[], arrived?: string[] }} talk the speaker, whom the line
 *   calls by name, the last to speak or walk in (newest last), and who walks in on this line
 * @returns {{ at: string | null, flip: boolean }[]}
 */
export function attend(people, { speaking = "", named = [], heard = [], arrived = [] } = {}) {
  const on = (who) => people.find((q) => q.who === who);
  const nearest = (p, list) => list.reduce((a, b) => (!a || Math.abs(b.x - p.x) < Math.abs(a.x - p.x) - 1e-9 ? b : a), null);
  const partner = (p) => {
    const others = people.filter((q) => q !== p);
    const called = nearest(p, named.map(on).filter((q) => q && q !== p));
    if (called) return called;
    const recent = [...heard].reverse().map(on).filter((q) => q && q !== p);
    const outside = p.pair ? recent.slice(0, HEARD).find((q) => q.pair !== p.pair) : undefined;
    return outside ?? recent[0] ?? nearest(p, others);
  };
  const speaker = on(speaking), entering = arrived.map(on).filter(Boolean);
  return people.map((p) => {
    const others = people.filter((q) => q !== p);
    const at = !others.length ? null
      : speaker ? (p === speaker ? partner(p) : speaker)
      : nearest(p, entering.filter((q) => q !== p)) ?? (entering.includes(p) ? partner(p) : p.before?.at ? on(p.before.at) ?? null : null);
    if (p.look) return { at: at?.who ?? null, flip: mirrored(p.x, p.look) };
    if (at) return { at: at.who, flip: at.x < p.x };
    // Nobody in particular: as they stood, unless that is now toward an empty side.
    const flip = p.before?.flip ?? mirrored(p.x);
    const company = others.some((q) => (q.x < p.x) === flip);
    return { at: null, flip: company || !others.length ? flip : !flip };
  });
}

/** How many of the last turns count as the same conversation, when one of a pair looks past the other. */
const HEARD = 4;

/**
 * Which of these people a line calls by name: "Thanks, Dad!", "Tristan, look!", "Aunt Kayla?!", but not "Dad's
 * hammer" or "I saw Dad there". A name counts between a line's start or a comma or full stop, and the next mark.
 * What someone is `also` called ("boys", "you two") counts anywhere.
 * @param {string} text the words, without the speaker
 * @param {{ who: string, name: string, also?: string[] }[]} people
 */
export function calledByName(text, people) {
  return people.filter(({ name, also = [] }) => {
    if (also.some((word) => new RegExp(`(^|[^\\p{L}])${word}(?![\\p{L}])`, "iu").test(text))) return true;
    const forms = [name, name.replace(/^(Aunt|Uncle) /, "")].map((n) => n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|");
    return new RegExp(`(^|[,.!?\\u2026\\u2014-]\\s*)(oh |hey |hi |yes |no |thanks |okay )?(${forms})(?=\\s*[,.!?\\u2026\\u2014]|$)`, "i").test(text);
  }).map(({ who }) => who);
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

/**
 * Where a close-up picture goes on its canvas: the head at the top, the middle of the figure in the middle, and the
 * body running off the bottom. `body`: how tall the whole figure would be in the picture's own pixels, from
 * tools/closeups.json; without it, the picture is taken to end above the knees.
 */
export function fitCloseUp(m, body = (m.feet - m.top + 1) / 0.62) {
  const scale = CLOSE_UP.figure / body;
  return { scale, x: CANVAS.width / 2 - m.middle * scale, y: CANVAS.top - m.top * scale, bottom: CANVAS.top + (m.feet - m.top + 1) * scale };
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
export function spotsFor(people, aspect = 16 / 9, span = STAGING.span) {
  const list = typeof people === "number" ? Array.from({ length: Math.max(0, people) }, () => ({ size: 0.7 })) : people;
  if (list.length === 0) return [];
  if (list.length === 1) return [0.5];
  const steps = list.slice(1).map((b, i) => {
    const a = list[i];
    return ((a.size + b.size) / 2) * STAGING.body + STAGING.gap + (a.apart || b.apart ? STAGING.apart : 0);
  });
  const total = steps.reduce((sum, d) => sum + d, 0) / aspect;
  const squeeze = Math.min(1, span / total);
  const spots = [0];
  for (const d of steps) spots.push(spots.at(-1) + (d / aspect) * squeeze);
  const shift = 0.5 - spots.at(-1) / 2;
  return spots.map((x) => x + shift);
}

/**
 * The top and height of a sprite's canvas as fractions of the picture's height, for a figure `size` picture-heights
 * tall whose feet stand at `floor`. `figure`: how tall that figure is on the canvas (CLOSE_UP.figure for a close-up).
 */
export function placeFor(size, floor, figure = CANVAS.feet - CANVAS.top) {
  const height = (size * CANVAS.height) / figure;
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
  const order = [...list].sort((a, b) => (a.front ? 1 : 0) - (b.front ? 1 : 0) || Math.abs(b.x - 0.5) - Math.abs(a.x - 0.5) || a.x - b.x);
  return order.map((s, depth) => ({ ...s, depth, casters: order.slice(depth + 1) }));
}

/** The shadow a character in front casts on the one behind, in hundredths of the picture's height (0-1 for darkness). */
export const SPRITE_SHADOW = { shift: 1.2, drop: 0.8, blur: 1.4, opacity: 0.3 };

/**
 * People coming and going while the picture stays, in ms and picture widths. Someone leaving is gone (`out`) before
 * the others close up (`wait`, then `ms`), and someone arriving fades in once there is room, so no two overlap.
 * When another picture dissolves in, everyone on the old one is gone first (`clear`).
 */
export const SPRITE_EXIT = { out: 280, distance: 0.12, wait: 200, ms: 480, in: 240, clear: 180 };

/**
 * How big an object on show is ("# item:"), in fractions of the picture: the highest it may reach (clear of the
 * buttons), its tallest and least height, the room kept over a head, the width of one object, or of each of several, and how
 * much height it gives up rather than float behind the back of whoever has it.
 */
export const ITEM = { top: 0.1, tall: 0.4, least: 0.24, gap: 0.03, wide: 0.22, each: 0.17, edge: 0.03, behind: 0.08 };

/**
 * Where an object on show floats: near whoever has it, above every head it would otherwise cover, and moved along to
 * where there is more room if that isn't far, rather on the side they face (a gift goes toward whoever it is for).
 * @param {number | null} holder where whoever has it stands, or null for the middle
 * @param {"left" | "right" | null} facing which way the holder looks
 * @param {{ x: number, top: number, size: number }[]} people everyone on stage: x, the top of the head, and height
 * @param {number} count how many objects are shown side by side
 */
export function itemSpot(holder, facing, people, count = 1) {
  const width = count === 1 ? ITEM.wide : ITEM.each * count;
  const low = width / 2 + ITEM.edge, high = 1 - low, want = Math.min(high, Math.max(low, holder ?? 0.5));
  let best = { x: want, height: 0, score: -Infinity };
  for (let step = 0; step <= 40; step++) {
    const x = low + ((high - low) * step) / 40;
    const under = people.filter((p) => Math.abs(p.x - x) < width / 2 + p.size * 0.08).map((p) => p.top);
    const height = Math.min(ITEM.tall, Math.min(0.62, ...under) - ITEM.gap - ITEM.top);
    // Room counts for more than nearness, up to a point: a big object a step away reads better than a small one overhead.
    const behind = facing && Math.abs(x - want) > 0.04 && x < want === (facing === "right") ? ITEM.behind : 0;
    const score = height - Math.abs(x - want) * 0.6 - behind;
    if (score > best.score) best = { x, height, score };
  }
  const height = Math.max(ITEM.least, best.height);
  return { x: best.x, y: ITEM.top + height / 2, width, height };
}

/** Where an object that was held out is shown large, before it fades off: the middle of the picture, for all to look at. */
export const ITEM_GIVEN = { x: 0.5, y: 0.42, width: 0.44, height: 0.62 };

/**
 * Where an object lies in somebody's open hand, at its true size ("# item: ... held").
 * @param {{ x: number, top: number, height: number, flip: boolean }} cue whoever holds it, as placed on stage
 * @param {[number, number]} hand the middle of the palm, in the sprite's own pixels (config.ts: hands)
 * @param {{ tall: number, grip: number }} hold its height in those pixels, and how far down it the hand is (config.ts: holds)
 */
export function handSpot(cue, hand, { tall, grip }, aspect = 16 / 9) {
  const px = cue.height / CANVAS.height, side = cue.flip ? -1 : 1;
  const height = tall * px;
  return {
    x: cue.x + (side * (hand[0] - CANVAS.width / 2) * px) / aspect,
    y: cue.top + hand[1] * px + (0.5 - grip) * height,
    width: height / aspect,
    height,
  };
}
