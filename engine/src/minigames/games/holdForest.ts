// Hold the Light's forest, drawn from Ryan's top-down forest pack (drops/minigames/hold_light/tiles_*.png): the ground
// of a place is painted once onto one picture (grass, paths, stone terraces, stairs, little plants and everybody's
// shadow), and the trees and rocks stand on it as sprites, so he can walk behind them. Trees sway in the wind, and go
// see-through when he or a critter is behind them.

import { canvas, type Img } from "../framework/draw";
import { TILE, type HoldMap, type Prop } from "./holdMaps";

/** Where each thing is on its sheet: sheet (0: tiles_props, 1: tiles_props2), x, y, w, h, and its foot's x. */
const PROPS: Record<string, [number, number, number, number, number, number]> = {
  pine1: [0, 1, 21, 14, 55, 6], pine2: [0, 32, 7, 20, 69, 10], pine3: [0, 64, 12, 21, 63, 10], pine4: [0, 96, 16, 18, 59, 7],
  pine5: [0, 1, 102, 15, 51, 7], pine6: [0, 30, 94, 18, 60, 9], pine7: [0, 60, 92, 20, 63, 11], pine8: [0, 93, 85, 19, 69, 9],
  fir1: [0, 141, 89, 39, 84, 19], fir2: [0, 207, 92, 33, 77, 16],
  spruce1: [1, 25, 43, 32, 67, 15], spruce2: [1, 71, 28, 38, 83, 18], spruce3: [1, 117, 22, 39, 90, 18],
  tree1: [0, 137, 19, 42, 59, 23], tree2: [0, 202, 22, 41, 55, 20], tree3: [0, 268, 9, 42, 70, 19], tree4: [0, 333, 6, 39, 74, 19],
  tree5: [0, 398, 0, 33, 45, 17], tree6: [0, 356, 84, 60, 88, 29],
  flower1: [0, 272, 91, 15, 20, 8], flower2: [0, 302, 89, 18, 21, 10], flower3: [0, 338, 87, 12, 23, 5],
  flower4: [0, 302, 128, 18, 16, 8], flower5: [0, 305, 158, 15, 17, 7], flower6: [0, 333, 156, 19, 20, 9],
  bush: [0, 333, 129, 19, 15, 8], log1: [0, 273, 113, 16, 14, 8], log2: [0, 323, 116, 28, 9, 14], grass1: [0, 292, 115, 9, 10, 5], grass2: [0, 309, 118, 8, 5, 4],
  s0: [0, 3, 189, 27, 19, 13], s1: [0, 34, 193, 29, 15, 14], s2: [0, 64, 191, 16, 16, 7], s3: [0, 81, 189, 15, 18, 7], s4: [0, 97, 190, 15, 17, 7],
  s5: [0, 113, 194, 15, 12, 6], s6: [0, 129, 193, 12, 13, 5], s7: [0, 146, 196, 13, 10, 6], s8: [0, 164, 195, 8, 11, 3], s9: [0, 176, 185, 16, 22, 8],
  m0: [0, 195, 182, 26, 35, 12], m1: [0, 228, 184, 22, 32, 11], m2: [0, 260, 186, 25, 31, 12], m3: [0, 290, 186, 29, 32, 14], m4: [0, 320, 183, 31, 35, 15], m5: [0, 352, 187, 31, 31, 15],
  t0: [0, 2, 222, 30, 49, 15], t1: [0, 34, 221, 30, 50, 15], t2: [0, 64, 220, 32, 51, 16], t3: [0, 96, 220, 32, 49, 16],
  w0: [0, 197, 227, 40, 44, 19], w1: [0, 243, 229, 42, 40, 20], w2: [0, 288, 229, 48, 39, 23], w3: [0, 339, 229, 41, 36, 20], w4: [0, 388, 227, 40, 40, 20],
  b0: [1, 178, 52, 13, 9, 6], b3: [1, 177, 82, 12, 9, 5], b5: [1, 243, 75, 24, 19, 11], b9: [1, 272, 37, 31, 25, 14], b10: [1, 320, 41, 32, 23, 15],
  b11: [1, 432, 71, 32, 25, 15], b12: [1, 370, 33, 45, 29, 21], b13: [1, 432, 20, 48, 40, 22],
};
/** The golden trees are pictures of their own, laid out alike: where the sheet's tree sits in each. */
const GOLDEN = ["tree1", "tree2", "tree3", "tree4", "tree5", "tree6"];
/** The pack's shadow: one flat dark green, which belongs on the ground, not on the tree. */
const SHADE = [37, 57, 37];
/** The base grass, from the pack's own example maps. */
const GRASS = "#455d29";

/** A sprite and its shadow, each with its foot at (fx, fy). */
interface Piece { img: HTMLCanvasElement; shade: HTMLCanvasElement; fx: number; fy: number; sways: boolean }
export type Pieces = Record<string, Piece>;
export interface ForestArt { pieces: Pieces; cliff: Img; ground: Img[] }

export async function loadForest(image: (name: string) => Promise<Img | null>): Promise<ForestArt | null> {
  const get = (n: string) => image(`minigames/hold_light/tiles_${n}`);
  const [props, props2, cliff, ground, mid, deep, ...gold] = await Promise.all([get("props"), get("props2"), get("cliff"), get("ground"), get("grass2"), get("grass3"), ...GOLDEN.map((t) => get(`${t}_yellow`))]);
  if (!props || !props2 || !cliff || !ground || !mid || !deep) return null;
  const pieces: Pieces = {};
  for (const [k, [sheet, x, y, w, h, fx]] of Object.entries(PROPS)) pieces[k] = split(sheet ? props2 : props, x, y, w, h, fx, /^(pine|fir|spruce|tree)/.test(k));
  GOLDEN.forEach((k, i) => {
    const img = gold[i];
    if (!img) return;
    // the same tree on its own cell: found by its drawn pixels
    const c = canvas(img.width, img.height), g = c.getContext("2d", { willReadFrequently: true })!;
    g.drawImage(img as CanvasImageSource, 0, 0);
    const px = g.getImageData(0, 0, c.width, c.height).data;
    let x0 = c.width, y0 = c.height;
    for (let j = 0; j < c.height; j++) for (let n = 0; n < c.width; n++) if (px[(j * c.width + n) * 4 + 3]) { x0 = Math.min(x0, n); y0 = Math.min(y0, j); }
    const [, , , w, h, fx] = PROPS[k];
    pieces[`${k}y`] = split(img, x0, y0, w, h, fx, true);
  });
  return { pieces, cliff, ground: [ground, mid, deep] };
}

/** Cut one thing out of its sheet, its shadow apart from it. */
function split(sheet: Img, x: number, y: number, w: number, h: number, fx: number, sways: boolean): Piece {
  const img = canvas(w, h), shade = canvas(w, h), g = img.getContext("2d", { willReadFrequently: true })!;
  g.drawImage(sheet as CanvasImageSource, x, y, w, h, 0, 0, w, h);
  const a = g.getImageData(0, 0, w, h), s = new ImageData(w, h);
  let foot = 0;
  for (let i = 0; i < a.data.length; i += 4) {
    if (!a.data[i + 3]) continue;
    if (a.data[i] === SHADE[0] && a.data[i + 1] === SHADE[1] && a.data[i + 2] === SHADE[2]) {
      s.data.set([20, 36, 28, 150], i);
      a.data[i + 3] = 0;
    } else foot = Math.floor(i / 4 / w) + 1;
  }
  g.putImageData(a, 0, 0);
  shade.getContext("2d")!.putImageData(s, 0, 0);
  return { img, shade, fx, fy: foot, sways };
}

/** The 47-piece edge sheets' order (the pack's GameMaker guide): which piece for which open sides and corners. */
const BLOB = new Map<number, number>();
{
  // bits: corners TL 1, TR 2, BR 4, BL 8; sides T 16, R 32, B 64, L 128
  const T = 16, R = 32, D = 64, L = 128;
  const list = [
    ...Array.from({ length: 16 }, (_, i) => i),
    L, L | 2, L | 4, L | 6, T, T | 4, T | 8, T | 12, R, R | 8, R | 1, R | 9, D, D | 1, D | 2, D | 3,
    L | R, T | D, L | T, L | T | 4, T | R, T | R | 8, R | D, R | D | 1, L | D, L | D | 2, L | T | R, L | T | D, L | R | D, T | R | D, T | R | D | L,
  ];
  list.forEach((k, i) => BLOB.set(k, i));
}

/** Lay one kind of ground wherever `mask` is set, with the pack's ragged edges. */
function lay(g: CanvasRenderingContext2D, sheet: Img, mask: Uint8Array, w: number, h: number): void {
  const on = (x: number, y: number) => x < 0 || y < 0 || x >= w || y >= h || mask[y * w + x] === 1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (!mask[y * w + x]) continue;
    const t = on(x, y - 1), r = on(x + 1, y), b = on(x, y + 1), l = on(x - 1, y);
    const k = (t ? 0 : 16) | (r ? 0 : 32) | (b ? 0 : 64) | (l ? 0 : 128)
      | (t && l && !on(x - 1, y - 1) ? 1 : 0) | (t && r && !on(x + 1, y - 1) ? 2 : 0) | (b && r && !on(x + 1, y + 1) ? 4 : 0) | (b && l && !on(x - 1, y + 1) ? 8 : 0);
    const n = BLOB.get(k) ?? 0;
    g.drawImage(sheet as CanvasImageSource, (1 + (n % 8)) * TILE, Math.floor(n / 8) * TILE, TILE, TILE, x * TILE, y * TILE, TILE, TILE);
  }
}

/** A standing sprite in a place, back to front with the critters. */
export interface Stand { p: Piece; x: number; y: number; alpha: number; phase: number }
export interface Forest { ground: HTMLCanvasElement; stands: Stand[] }

/** The cliff sheet's own numbering (22 to a row, as in the pack's example project) onto its 9-wide sheet. */
function cliffTile(g: CanvasRenderingContext2D, sheet: Img, n: number, x: number, y: number): void {
  const col = n % 22, row = Math.floor(n / 22);
  g.drawImage(sheet as CanvasImageSource, col * TILE, row * TILE, TILE, TILE, x * TILE, y * TILE, TILE, TILE);
}

export function growForest(map: HoldMap, art: ForestArt | null): Forest {
  const { w, h } = map, ground = canvas(map.W, map.H), g = ground.getContext("2d")!;
  g.fillStyle = GRASS;
  g.fillRect(0, 0, map.W, map.H);
  if (!art) {
    // no pictures: plain shapes for what's in the way
    g.fillStyle = "#26361f";
    map.solid.forEach((s, i) => { if (s === 1) g.fillRect((i % w) * TILE, Math.floor(i / w) * TILE, TILE, TILE); });
    g.fillStyle = "#6d6f74";
    for (const b of map.box) if (b) g.fillRect(b.x0, b.y0, b.x1 - b.x0, b.y1 - b.y0);
    return { ground, stands: [] };
  }
  lay(g, art.ground[1], map.mid, w, h);
  lay(g, art.ground[2], map.deep, w, h);
  lay(g, art.ground[0], map.dirt, w, h);
  // the stone terraces: the rim, the wall's face below it, and the stairs
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x, st = map.stairs.get(i);
    if (st !== undefined) { cliffTile(g, art.cliff, st, x, y); continue; }
    if (map.raised[i]) {
      const n = map.rim(x, y);
      if (n !== 98) cliffTile(g, art.cliff, n, x, y);
    } else if (y > 0 && map.raised[i - w]) {
      const n = map.rim(x, y - 1);
      cliffTile(g, art.cliff, n === 66 ? 88 : n === 70 ? 92 : 112, x, y);
    }
  }
  const put = (p: Prop, layer: "img" | "shade") => {
    const s = art.pieces[p.k];
    if (s) g.drawImage(s[layer], Math.round(p.x - s.fx), Math.round(p.y - s.fy));
  };
  for (const p of map.flora) { put(p, "shade"); put(p, "img"); }
  for (const p of map.props) put(p, "shade");

  // Deep in the woods nobody can stand behind a tree, so those are painted on too. One that stands in front of a
  // tree that isn't has to stay a sprite as well, or it would be drawn behind it.
  const boxOf = (p: Prop) => { const s = art.pieces[p.k]; return { x0: p.x - s.fx, y0: p.y - s.fy, x1: p.x - s.fx + s.img.width, y1: p.y }; };
  const live: Prop[] = [], boxes: ReturnType<typeof boxOf>[] = [];
  for (const p of map.props) {
    if (!art.pieces[p.k]) continue;
    const b = boxOf(p);
    let walk = false;
    for (let y = Math.max(0, Math.floor(b.y0 / TILE)); y <= Math.min(h - 1, Math.floor(b.y1 / TILE)) && !walk; y++)
      for (let x = Math.max(0, Math.floor((b.x0 - 6) / TILE)); x <= Math.min(w - 1, Math.floor((b.x1 + 6) / TILE)); x++) if (map.solid[y * w + x] !== 1) { walk = true; break; }
    if (walk || boxes.some((o) => o.x0 < b.x1 && o.x1 > b.x0 && o.y1 > b.y0)) { live.push(p); boxes.push(b); }
    else put(p, "img");
  }
  if (map.place.tint) {
    g.globalCompositeOperation = "multiply";
    g.fillStyle = map.place.tint;
    g.fillRect(0, 0, map.W, map.H);
    g.globalCompositeOperation = "source-over";
  }
  return { ground, stands: live.map((p) => ({ p: art.pieces[p.k], x: Math.round(p.x), y: Math.round(p.y), alpha: 1, phase: p.x * 0.011 + p.y * 0.004 })) };
}

/** How far the wind bends a treetop now, in art px: long gusts that roll across the place. */
export function windAt(time: number, phase: number): number {
  const gust = Math.max(0, Math.sin(time * 0.45 - phase * 1.4));
  return (0.35 + 1.5 * gust * gust) * Math.sin(time * 2.1 - phase * 3);
}

export function drawStand(g: CanvasRenderingContext2D, s: Stand, time: number, shake = 0): void {
  const { img, fx, fy, sways } = s.p, x = s.x - fx, y = s.y - fy;
  if (s.alpha < 1) g.globalAlpha = s.alpha;
  const bend = sways ? Math.round(windAt(time, s.phase) + shake) : 0;
  if (!bend) g.drawImage(img, x, y);
  else {
    // the top leans the whole way, the middle half of it, the trunk not at all
    const a = Math.round(fy * 0.4), b = Math.round(fy * 0.72), w = img.width, half = Math.round(bend / 2);
    g.drawImage(img, 0, 0, w, a, x + bend, y, w, a);
    g.drawImage(img, 0, a, w, b - a, x + half, y + a, w, b - a);
    g.drawImage(img, 0, b, w, img.height - b, x, y + b, w, img.height - b);
  }
  g.globalAlpha = 1;
}
