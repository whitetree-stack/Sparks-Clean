// The boys as side-view pixel heroes, from Ryan's old-build animation sheets (drops/minigames/climb/pixel_<who>.png:
// 23 x 25 cells of 128 px, one animation per row, facing right). Only the rows the platformer uses are cut out, and
// their colours are swapped exactly (the sheets use a handful of flat colours) to the boys' schemes: Tristan black and
// red, Henry blue and gold. The capes are taken off (capeMask).

import { canvas, type Img } from "../framework/draw";
import type { Player } from "../framework/types";

export type Anim = "idle" | "run" | "rise" | "apex" | "fall" | "land" | "wall" | "kick" | "grab" | "climb" | "hurt" | "slash";

const CELL = 128;
/** The cell point that sits on the hero's feet (bottom middle of his box) in most rows. */
export const FEET = { x: 57, y: 80 };

/** Sheet row and frames of each animation. */
const ROWS: Record<Anim, { row: number; frames: number[] }> = {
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
  // Henry holds the lantern up: the arm-out frames of the throw row, with the light drawn by the game
};

/** Exact colour swaps, from the sheet to the boy's scheme. Skin and hair stay as drawn. */
const RECOLOUR: Record<Player, Record<string, string>> = {
  tristan: { "#ac2847": "#c0141c", "#6b2643": "#760c12", "#3f1e41": "#3a0a0e", "#dab163": "#dc9a58" },
  henry: { "#e5efef": "#a9d4f5", "#bac9cd": "#6aa8de", "#8d99a4": "#3b78b8", "#696f80": "#25507f", "#c4c6b8": "#8fbfe6" },
};

export type HeroArt = Record<Anim, HTMLCanvasElement[]>;

const hex = (s: string) => [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16));

/** The used cells of a sheet, one animation per row of the strip, as pixels. */
function strip(sheet: Img): { c: HTMLCanvasElement; g: CanvasRenderingContext2D; data: ImageData } {
  const anims = Object.keys(ROWS) as Anim[];
  const c = canvas(CELL * 12, CELL * anims.length);
  const g = c.getContext("2d", { willReadFrequently: true })!;
  anims.forEach((a, i) => {
    const { row, frames } = ROWS[a];
    frames.forEach((f, k) => g.drawImage(sheet as CanvasImageSource, f * CELL, row * CELL, CELL, CELL, k * CELL, i * CELL, CELL, CELL));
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
  const anims = Object.keys(ROWS) as Anim[];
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
  const out = {} as HeroArt;
  anims.forEach((a, i) => {
    out[a] = ROWS[a].frames.map((_, k) => {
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
 * this point: turning round, he stays in place instead of jumping across. The slash takes the standing middle, as its
 * blade would pull the middle forward.
 */
export function heroMid(art: HeroArt, anim: Anim): number {
  const frames = art[anim === "slash" ? "idle" : anim];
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
  return Object.fromEntries((Object.keys(ROWS) as Anim[]).map((a) => [a, [fig]])) as HeroArt;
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
