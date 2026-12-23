// The boys as side-view pixel heroes, from Ryan's old-build animation sheets (drops/minigames/climb/pixel_<who>.png:
// 23 x 25 cells of 128 px, one animation per row, facing right). Only the rows the platformer uses are cut out, and
// their colours are swapped exactly (the sheets use a handful of flat colours) to the boys' schemes: Tristan black and
// red, Henry blue and gold. The capes are taken off (capeMask).

import { canvas, type Img } from "../framework/draw";
import type { Player } from "../framework/types";

export type Anim = "idle" | "run" | "rise" | "apex" | "fall" | "land" | "wall" | "kick" | "grab" | "climb" | "hurt" | "slash" | "shine";

const CELL = 128;
/** The cell point that sits on the hero's feet (bottom middle of his box) in most rows. */
export const FEET = { x: 57, y: 80 };

/** Sheet row and frames of each animation; the lantern swing picks its frames from several rows (SHINE). */
const ROWS: Record<Exclude<Anim, "shine">, { row: number; frames: number[] }> = {
  idle: { row: 1, frames: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9] },
  run: { row: 6, frames: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9] },
  rise: { row: 10, frames: [1, 2, 3, 4, 5] },
  apex: { row: 11, frames: [0, 1, 2, 3] },
  fall: { row: 12, frames: [0, 1, 2] },
  land: { row: 7, frames: [0, 1, 2, 3] },
  wall: { row: 13, frames: [0, 1, 2, 3] },
  kick: { row: 14, frames: [0, 1, 2, 3] },
  grab: { row: 15, frames: [0, 1, 2, 3, 4, 5, 6] },
  climb: { row: 16, frames: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10] },
  // frames 2 and 3 are a red flash of the whole figure, cape and all: left out
  hurt: { row: 23, frames: [0, 1, 4, 5] },
  slash: { row: 17, frames: [0, 1, 2] },
};

type Box = [x: number, y: number, w: number, h: number];
/** Henry's own colours, for mending. */
const INK = "#1a1f2e", SHIRT = "#6aa8de", SHADE = "#3b78b8", TROUSERS = "#1b2f4a";
/**
 * Henry's lantern swing (Ryan, 2026-12-23: having no motion felt lame): sword frames from the sheet's combo rows with
 * the sword and its white arcs wiped out (`wipe`, boxes in the cell), and his front painted back in where the scarf
 * crossed it (`mend`). `hand` is his fist, for the lantern to hang from.
 */
export const SHINE: { at: [row: number, frame: number]; wipe: Box[]; mend: [...Box, string][]; hand: { x: number; y: number } }[] = [
  // wound up behind him, over his head, out in front, and coming down
  { at: [21, 0], wipe: [[0, 0, 55, 66], [55, 0, 4, 60]], mend: [[55, 59, 4, 1, INK], [54, 60, 1, 6, INK]], hand: { x: 55, y: 63 } },
  {
    at: [21, 8], wipe: [[73, 0, 55, 49], [79, 0, 49, 128], [69, 66, 59, 4], [71, 66, 57, 9]],
    mend: [[63, 59, 6, 2, SHIRT], [66, 61, 4, 3, SHIRT], [68, 60, 6, 1, SHADE], [70, 61, 5, 1, INK], [70, 62, 1, 3, INK], [69, 65, 1, 5, INK], [74, 48, 4, 1, INK]],
    hand: { x: 76, y: 49 },
  },
  {
    at: [21, 5], wipe: [[86, 0, 42, 128], [82, 0, 4, 52], [75, 67, 53, 61]],
    mend: [[66, 59, 6, 2, SHIRT], [68, 61, 3, 1, SHADE], [71, 61, 5, 1, INK], [70, 62, 1, 2, INK], [65, 70, 4, 2, TROUSERS], [69, 69, 1, 3, INK]],
    hand: { x: 85, y: 53 },
  },
  {
    at: [22, 3], wipe: [[75, 40, 53, 31], [68, 63, 8, 9]],
    mend: [[65, 61, 5, 5, SHIRT], [66, 65, 3, 1, SHADE], [70, 61, 1, 5, INK], [68, 66, 1, 4, INK], [64, 71, 6, 1, TROUSERS]],
    hand: { x: 68, y: 68 },
  },
];

/** Every animation's cells on the sheet, as [row, frame]. */
const cellsOf = (a: Anim): [number, number][] => (a === "shine" ? SHINE.map((f) => f.at) : ROWS[a].frames.map((f) => [ROWS[a].row, f]));
const ANIMS = [...Object.keys(ROWS), "shine"] as Anim[];

/** Exact colour swaps, from the sheet to the boy's scheme. Skin and hair stay as drawn. */
const RECOLOUR: Record<Player, Record<string, string>> = {
  tristan: { "#ac2847": "#c0141c", "#6b2643": "#760c12", "#3f1e41": "#3a0a0e", "#dab163": "#dc9a58" },
  henry: { "#e5efef": "#a9d4f5", "#bac9cd": "#6aa8de", "#8d99a4": "#3b78b8", "#696f80": "#25507f", "#c4c6b8": "#8fbfe6" },
};

export type HeroArt = Record<Anim, HTMLCanvasElement[]>;

const hex = (s: string) => [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16));

/** The used cells of a sheet, one animation per row of the strip, as pixels. */
function strip(sheet: Img): { c: HTMLCanvasElement; g: CanvasRenderingContext2D; data: ImageData } {
  const c = canvas(CELL * 12, CELL * ANIMS.length);
  const g = c.getContext("2d", { willReadFrequently: true })!;
  ANIMS.forEach((a, i) => {
    cellsOf(a).forEach(([row, f], k) => {
      g.drawImage(sheet as CanvasImageSource, f * CELL, row * CELL, CELL, CELL, k * CELL, i * CELL, CELL, CELL);
      if (a === "shine") for (const [x, y, w, h] of SHINE[k].wipe) g.clearRect(k * CELL + x, i * CELL + y, w, h);
    });
  });
  return { c, g, data: g.getImageData(0, 0, c.width, c.height) };
}

/**
 * Where the cape is, worked out from Henry's sheet: both boys' sheets are the same drawing pixel for pixel (only the
 * colours differ), and Henry's cape is the only thing painted in its two golds, so his colours find it for both.
 * Per pixel of the strip: 0 keep, 1 clear, 2 becomes outline (the new edge of the body where the cape was).
 */
export function capeMask(henrySheet: Img): Uint8Array {
  const { data, c } = strip(henrySheet);
  const W = c.width, H = c.height, N = W * H, px = data.data;
  const key = (i: number) => (px[i * 4] << 16) | (px[i * 4 + 1] << 8) | px[i * 4 + 2];
  const cape = new Set(["#e1a845", "#b77862", "#7b234c"].map((h) => { const [r, g, b] = hex(h); return (r << 16) | (g << 8) | b; }));
  const [or, og, ob] = hex("#1a1f2e");
  const line = (or << 16) | (og << 8) | ob;
  const op = new Uint8Array(N), C = new Uint8Array(N), O = new Uint8Array(N);
  for (let i = 0; i < N; i++) {
    if (!px[i * 4 + 3]) continue;
    op[i] = 1;
    const k = key(i);
    if (cape.has(k)) C[i] = 1;
    else if (k === line) O[i] = 1;
  }
  const n8 = [-W - 1, -W, -W + 1, -1, 1, W - 1, W, W + 1], n4 = [-W, -1, 1, W];
  const near = (m: Uint8Array, i: number, ns: number[]) => ns.some((d) => m[i + d]);
  const inside = (i: number) => i % W > 0 && i % W < W - 1 && i >= W && i < N - W;
  // cape pieces: the gold pixels, joined across the thin outline lines between them; tiny bits (a scarf knot) stay
  const bridge = new Uint8Array(N);
  for (let i = 0; i < N; i++) if ((C[i] || O[i]) && inside(i) && (C[i] || near(C, i, n8))) bridge[i] = 1;
  const remove = new Uint8Array(N), seen = new Uint8Array(N);
  for (let s = 0; s < N; s++) {
    if (!bridge[s] || seen[s]) continue;
    const comp = [s];
    seen[s] = 1;
    let gold = 0;
    for (let q = 0; q < comp.length; q++) {
      const i = comp[q];
      if (C[i]) gold++;
      for (const d of n8) if (bridge[i + d] && !seen[i + d]) { seen[i + d] = 1; comp.push(i + d); }
    }
    if (gold >= 6) for (const i of comp) if (C[i]) remove[i] = 1;
  }
  const body = new Uint8Array(N);
  for (let i = 0; i < N; i++) body[i] = op[i] && ((!C[i] && !O[i]) || (C[i] && !remove[i])) ? 1 : 0;
  // outline that only ever bordered the cape goes with it
  for (let pass = 0; pass < 3; pass++)
    for (let i = 0; i < N; i++)
      if (O[i] && !remove[i] && inside(i) && !n4.some((d) => body[i + d] && !remove[i + d]) && near(remove, i, n8)) remove[i] = 1;
  const out = new Uint8Array(N);
  for (let i = 0; i < N; i++) if (remove[i]) out[i] = inside(i) && n4.some((d) => body[i + d] && !remove[i + d]) ? 2 : 1;
  // little islands left floating go too
  const done = new Uint8Array(N);
  for (let s = 0; s < N; s++) {
    if (!op[s] || out[s] === 1 || done[s]) continue;
    const comp = [s];
    done[s] = 1;
    for (let q = 0; q < comp.length; q++) {
      const i = comp[q];
      if (!inside(i)) continue;
      for (const d of n8) if (op[i + d] && out[i + d] !== 1 && !done[i + d]) { done[i + d] = 1; comp.push(i + d); }
    }
    if (comp.length < 25) for (const i of comp) out[i] = 1;
  }
  return out;
}

/** Outline colour of each sheet, for the new edge where the cape was. */
const OUTLINE: Record<Player, string> = { tristan: "#000000", henry: "#1a1f2e" };

export function cutHero(sheet: Img, who: Player, cape?: Uint8Array | null): HeroArt {
  const { c: strip_, g, data } = strip(sheet);
  // swap the colours in one pass, and take the cape off
  const px = data.data;
  const swaps = new Map<number, number[]>();
  for (const [from, to] of Object.entries(RECOLOUR[who])) {
    const [r, gg, b] = hex(from);
    swaps.set((r << 16) | (gg << 8) | b, hex(to));
  }
  const line = hex(OUTLINE[who]);
  for (let i = 0; i < px.length; i += 4) {
    if (!px[i + 3]) continue;
    const m = cape?.[i / 4];
    if (m === 1) { px[i + 3] = 0; continue; }
    if (m === 2) { [px[i], px[i + 1], px[i + 2]] = line; continue; }
    const to = swaps.get((px[i] << 16) | (px[i + 1] << 8) | px[i + 2]);
    if (to) [px[i], px[i + 1], px[i + 2]] = to;
  }
  g.putImageData(data, 0, 0);
  if (who === "henry")
    SHINE.forEach((f, k) => {
      for (const [x, y, w, h, colour] of f.mend) { g.fillStyle = colour; g.fillRect(k * CELL + x, ANIMS.indexOf("shine") * CELL + y, w, h); }
    });
  const out = {} as HeroArt;
  ANIMS.forEach((a, i) => {
    out[a] = cellsOf(a).map((_, k) => {
      const c = canvas(CELL, CELL);
      c.getContext("2d")!.drawImage(strip_, k * CELL, i * CELL, CELL, CELL, 0, 0, CELL, CELL);
      return c;
    });
  });
  return out;
}

const mids = new WeakMap<HTMLCanvasElement[], number>();
/**
 * The middle of the boy's body in an animation (torso and hips over all its frames, cell px), which is where his box
 * is. The sheet draws some rows off-centre (running about 7 px forward of standing), so the figure is flipped about
 * this point: turning round, he stays in place instead of jumping across. The slash and the lantern swing take the standing
 * middle, as an arm and a blade would pull it forward.
 */
export function heroMid(art: HeroArt, anim: Anim): number {
  const frames = art[anim === "slash" || anim === "shine" ? "idle" : anim];
  let mid = mids.get(frames);
  if (mid !== undefined) return mid;
  let sum = 0, n = 0;
  for (const f of frames) {
    const px = f.getContext("2d")!.getImageData(0, FEET.y - 24, CELL, 16).data;
    let lo = CELL, hi = -1;
    for (let i = 0; i < px.length; i += 4) if (px[i + 3]) { const x = (i / 4) % CELL; lo = Math.min(lo, x); hi = Math.max(hi, x); }
    if (hi >= 0) { sum += (lo + hi + 1) / 2; n++; }
  }
  mid = n ? Math.round(sum / n) : FEET.x;
  mids.set(frames, mid);
  return mid;
}

/**
 * Draws one frame with the cell point `anchor` at (x, y) in art pixels, facing right (1) or left (-1). The caller has
 * already scaled the context to art pixels with smoothing off. `sx`, `sy` squash and stretch him about the anchor.
 */
export function drawHero(g: CanvasRenderingContext2D, frame: HTMLCanvasElement, x: number, y: number, facing: 1 | -1, anchor = FEET, alpha = 1, sx = 1, sy = 1): void {
  g.save();
  g.globalAlpha = alpha;
  g.translate(Math.round(x), Math.round(y));
  g.scale(facing * sx, sy);
  g.drawImage(frame, -anchor.x, -anchor.y);
  g.restore();
}

/** Which frame of the lantern swing to show `t` seconds in, and its light's arc (-1: none). */
export const shineFrame = (t: number): number => (t < 0.05 ? 0 : t < 0.09 ? 1 : t < 0.4 ? 2 : 3);
const arcFrame = (t: number): number => (t < 0.05 ? -1 : t < 0.09 ? 0 : t < 0.15 ? 1 : t < 0.2 ? 2 : t < 0.25 ? 3 : -1);

let swing: { lantern: HTMLCanvasElement; arcs: HTMLCanvasElement[] } | null = null;
/** The lantern and the golden arc it leaves, painted pixel by pixel to sit with the sheet's own sword arcs. */
function swingArt(): { lantern: HTMLCanvasElement; arcs: HTMLCanvasElement[] } {
  if (swing) return swing;
  const rows = ["...k...", "..k.k..", "..kkk..", ".kgggk.", "kkkkkkk", "kowwwok", "kowWwok", "kowWwok", "kowwwok", "kkkkkkk", ".kgggk."];
  const colours: Record<string, string> = { k: "#1a1f2e", g: "#c98a2c", o: "#ffb340", w: "#ffe08a", W: "#fffbe6" };
  const lantern = canvas(7, rows.length), l = lantern.getContext("2d")!;
  rows.forEach((row, y) => [...row].forEach((ch, x) => { if (ch !== ".") { l.fillStyle = colours[ch]; l.fillRect(x, y, 1, 1); } }));
  // [where it starts, where it ends (degrees, 0 is ahead of him, -90 overhead), how thick at the front]
  const arcs = [[-190, -55, 8], [-150, 28, 12], [-80, 34, 7], [-20, 36, 3]].map(([from, to, thick]) => {
    const c = canvas(88, 88), g = c.getContext("2d")!;
    for (let y = 0; y < 88; y++)
      for (let x = 0; x < 88; x++) {
        const dx = x - 43.5, dy = y - 43.5, d = Math.hypot(dx, dy);
        let a = (Math.atan2(dy, dx) * 180) / Math.PI;
        if (a > 90) a -= 360;
        const k = (a - from) / (to - from);
        if (k < 0 || k > 1) continue;
        // thin at the tail, full near the front, closing to a point
        const wide = thick * k ** 1.3 * Math.min(1, (1 - k) * 7), depth = (41 - d) / Math.max(wide, 0.01);
        if (d > 41 || depth > 1) continue;
        g.fillStyle = depth < 0.35 ? "#fff8d8" : depth < 0.7 ? "#ffd873" : "#f7a63c";
        g.fillRect(x, y, 1, 1);
      }
    return c;
  });
  return (swing = { lantern, arcs });
}

/** The lantern in Henry's fist and the light it leaves behind it, `t` seconds into the swing; his feet are at (x, y). */
export function drawSwing(g: CanvasRenderingContext2D, t: number, x: number, y: number, facing: 1 | -1, mid: number): void {
  const { lantern, arcs } = swingArt(), { hand } = SHINE[shineFrame(t)], arc = arcFrame(t);
  g.save();
  g.translate(Math.round(x), Math.round(y));
  g.scale(facing, 1);
  if (arc >= 0) g.drawImage(arcs[arc], 66 - mid - 44, 60 - FEET.y - 44);
  g.drawImage(lantern, hand.x - mid - 3, hand.y - FEET.y);
  g.restore();
}

/** If a boy's sheet is missing: a plain little figure in his colours for every frame. */
export function standInHero(colour: string): HeroArt {
  const fig = canvas(128, 128), g = fig.getContext("2d")!;
  g.fillStyle = colour;
  g.fillRect(FEET.x - 6, FEET.y - 26, 12, 22);
  g.fillStyle = "#e8c0a0";
  g.fillRect(FEET.x - 5, FEET.y - 36, 10, 10);
  g.fillStyle = "#222";
  g.fillRect(FEET.x - 5, FEET.y - 4, 4, 4);
  g.fillRect(FEET.x + 1, FEET.y - 4, 4, 4);
  return Object.fromEntries(ANIMS.map((a) => [a, [fig]])) as HeroArt;
}

let cached: Promise<Record<Player, HeroArt>> | null = null;

/** Both boys, capes off, from minigames/climb/pixel_<who> (cut once and shared by every platformer). */
export function loadHeroes(image: (name: string) => Promise<Img | null>): Promise<Record<Player, HeroArt>> {
  cached ??= (async () => {
    const [tristan, henry] = await Promise.all([image("minigames/climb/pixel_tristan"), image("minigames/climb/pixel_henry")]);
    const cape = henry ? capeMask(henry) : null;
    return {
      tristan: tristan ? cutHero(tristan, "tristan", cape) : standInHero("#b01818"),
      henry: henry ? cutHero(henry, "henry", cape) : standInHero("#2f6fc0"),
    };
  })();
  return cached;
}
