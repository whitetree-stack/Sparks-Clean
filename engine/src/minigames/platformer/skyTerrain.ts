// Skybridge Crossing's world from Ryan's SSW_SET6 tileset (drops/minigames/skybridge/tiles_ssw_main_<time>.png, 16 px
// grid, and tiles_ssw_deco_<time>.png), drawn at its own size in art pixels; the game blows it up 4x with no
// smoothing. Rock is dark stone with lit edges, bare or grown over with golden moss; rock one row thick is the floating
// ledge, rock two columns wide the stone pillar. Bridges are old planks on timber towers that stand in the mist.
// plantScenery() decides what grows and stands on the rock (the same every time): the still pieces are drawn into the
// terrain, the swaying ones (trees, bushes, flowers, grass, hanging vines) and the crystals are handed back to the game.
//
// Every sheet comes in three lights, day, dusk and night, made from Ryan's by
// /mnt/project-files/skybridge-ssw/make.py, so nothing is tinted while playing.

import { canvas, type Img } from "../framework/draw";
import { Cell, TILE, cellAt, type Grid } from "./physics";

export type Time = "day" | "dusk" | "night";
type Box = readonly [x: number, y: number, w: number, h: number];
type G2 = CanvasRenderingContext2D;

/** The mist in the chasm: everything melts into it towards the foot of the map. */
export const MIST: Record<Time, string> = { day: "168,224,228", dusk: "226,138,124", night: "46,74,116" };

const src = (i: Img) => i as CanvasImageSource;
const rock = (c: Cell) => c === Cell.Rock;
const pick = (x: number, y: number, n: number) => ((Math.imul(x + 11, 73856093) ^ Math.imul(y + 7, 19349663) ^ Math.imul(x * y + 3, 83492791)) >>> 5) % n;

// --- rock --------------------------------------------------------------------------------------------------------------

/** Pieces on tiles_ssw_main. Tops start 16 px above the walking line (y 32 bare, 320 mossy), so blades and rim show. */
const T = {
  mids: [16, 32, 48, 64, 80, 96, 112, 128],
  left: 0,
  right: 144,
  topY: [16, 304],
  /** The row under the top, and the rows of the side faces. */
  underY: 48,
  faceRows: [64, 80, 96, 112, 128, 144],
  bottomY: 176,
  /** Corners where a wall meets a floor or a ceiling, by the empty diagonal: up-left, up-right, down-left, down-right. */
  nook: { ul: [224, 64], ur: [176, 64], dl: [224, 16], dr: [176, 16] },
  /** The long floating ledge, 48 px tall from 16 above the line; its ends and middles. */
  ledgeY: [16, 272],
  ledgeLeft: 448,
  ledgeRight: 592,
  ledgeMids: [464, 480, 496, 512, 528, 544, 560, 576],
  /** Two-tile floating stones, 40 tall. */
  stones: [[[384, 112]], [[320, 400], [352, 400]]],
  /** The pillar, two tiles wide: its cap (bare, mossy) and the rows of its shaft. */
  capX: [[416, 112], [384, 400]],
  shaftX: 416,
  shaftRows: [160, 176, 192, 208, 224, 240],
  footY: 272,
} as const;

/** Is this stretch of rock top mossy? Whole tops go together; about one in four is bare. */
const mossy = (cx0: number, cy: number) => (pick(cx0, cy, 100) < 74 ? 1 : 0);

export interface SkyTerrainArt {
  main: Img;
  deco: Img | null;
}

/** The whole map at art size (w*16 by h*16): towers, still scenery, rock and the solid bridges. */
export function drawSkyTerrain(grid: Grid, art: SkyTerrainArt, time: Time, still: Still[] = []): HTMLCanvasElement {
  const c = canvas(grid.w * TILE, grid.h * TILE);
  const g = c.getContext("2d")!;
  g.imageSmoothingEnabled = false;
  const m = src(art.main);
  // below the map counts as rock: the crags carry on down out of sight
  const R = (cx: number, cy: number) => cy >= grid.h || rock(cellAt(grid, cx, cy));
  const blit = (sx: number, sy: number, w: number, h: number, dx: number, dy: number) => g.drawImage(m, sx, sy, w, h, dx, dy, w, h);
  const each = (fn: (cx: number, cy: number, x: number, y: number) => void) => {
    for (let cy = 0; cy < grid.h; cy++) for (let cx = 0; cx < grid.w; cx++) fn(cx, cy, cx * TILE, cy * TILE);
  };
  const runStart = (cx: number, cy: number) => { while (R(cx - 1, cy) && !R(cx - 1, cy - 1)) cx--; return cx; };

  towers(g, art.main, grid);
  if (art.deco) for (const s of still) g.drawImage(src(art.deco), s.box[0], s.box[1], s.box[2], s.box[3], s.x, s.y, s.box[2], s.box[3]);

  // the body of the rock: dark heart, side faces, undersides, nooks
  const pillar = (cx: number, cy: number) => {
    // two columns wide and at least three rows deep, clear on both sides
    const l = R(cx - 1, cy) ? cx - 1 : cx;
    return R(l, cy) && R(l + 1, cy) && !R(l - 1, cy) && !R(l + 2, cy) ? l : -1;
  };
  const tall = (l: number, cy: number) => {
    let a = cy, b = cy;
    while (a > 0 && pillar(l, a - 1) === l) a--;
    while (b < grid.h && pillar(l, b + 1) === l) b++;
    return b - a >= 2;
  };
  each((cx, cy, x, y) => {
    if (!R(cx, cy)) return;
    const up = R(cx, cy - 1), down = R(cx, cy + 1), l = R(cx - 1, cy), r = R(cx + 1, cy);
    if (!up && !down) return;
    const p = pillar(cx, cy);
    if (p >= 0 && tall(p, cy)) {
      if (!up) return;
      const side = (cx - p) * 16;
      const second = !R(cx, cy - 2) ? T.capX[0][1] + 32 : !down ? T.footY : T.shaftRows[(cy + p) % T.shaftRows.length];
      blit(T.shaftX + side, second, 16, 16, x, y);
      return;
    }
    const under = up && !R(cx, cy - 2);
    const sy = !down ? T.bottomY : under ? T.underY : T.faceRows[pick(cx >> 1, cy, 6)];
    // the heart: 2 x 2 tile blocks, so the cracks in them stay whole
    if (l && r) blit(!down ? T.mids[pick(cx, cy, 8)] : 16 + pick(cx >> 1, cy >> 1, 4) * 32 + (cx & 1) * 16, !down || under ? sy : 64 + pick(cy >> 1, cx >> 1, 3) * 32 + (cy & 1) * 16, 16, 16, x, y);
    else if (!l && !r) { blit(T.left, sy, 8, 16, x, y); blit(T.right + 8, sy, 8, 16, x + 8, y); }
    else blit(!l ? T.left : T.right, sy, 16, 16, x, y);
    if (!up) return;
    const n = T.nook;
    if (l && !R(cx - 1, cy - 1)) blit(n.ul[0], n.ul[1], 16, 16, x, y);
    if (r && !R(cx + 1, cy - 1)) blit(n.ur[0], n.ur[1], 16, 16, x, y);
    if (down && l && !R(cx - 1, cy + 1)) blit(n.dl[0], n.dl[1], 16, 16, x, y);
    if (down && r && !R(cx + 1, cy + 1)) blit(n.dr[0], n.dr[1], 16, 16, x, y);
  });

  // down in the chasm the rock pales into the mist
  const foot = grid.h * TILE, deep = Math.min(foot, 112);
  g.save();
  g.globalCompositeOperation = "source-atop";
  for (let i = 0; i < deep; i += 4) {
    g.fillStyle = `rgba(${MIST[time]},${(0.72 * ((i + 4) / deep) ** 1.4).toFixed(3)})`;
    g.fillRect(0, foot - deep + i, c.width, 4);
  }
  g.restore();

  // the tops, over everything
  each((cx, cy, x, y) => {
    if (!R(cx, cy) || R(cx, cy - 1) || cy >= grid.h) return;
    const l = R(cx - 1, cy) && !R(cx - 1, cy - 1), r = R(cx + 1, cy) && !R(cx + 1, cy - 1);
    const a = runStart(cx, cy), moss = mossy(a, cy), openL = !R(cx - 1, cy), openR = !R(cx + 1, cy);
    if (!R(cx, cy + 1)) {
      if (l !== r && !R(cx - 2, cy) !== !R(cx + 2, cy) && (l ? !R(cx - 2, cy) : !R(cx + 2, cy))) {
        const [sx, sy] = T.stones[moss][pick(a, cy, T.stones[moss].length)];
        blit(sx + (cx - a) * 16, sy, 16, 40, x, y - 16);
      } else blit(openL ? T.ledgeLeft : openR ? T.ledgeRight : T.ledgeMids[(cx - a - 1) % 8], T.ledgeY[moss], 16, 48, x, y - 16);
      return;
    }
    const p = pillar(cx, cy);
    if (p >= 0 && tall(p, cy)) { blit(T.capX[moss][0] + (cx - p) * 16, T.capX[moss][1], 16, 32, x, y - 16); return; }
    if (openL && openR) { blit(T.left, T.topY[moss], 8, 32, x, y - 16); blit(T.right + 8, T.topY[moss], 8, 32, x + 8, y - 16); return; }
    blit(openL ? T.left : openR ? T.right : T.mids[(cx - a + pick(a, cy, 8)) % 8], T.topY[moss], 16, 32, x, y - 16);
  });

  // solid bridges
  each((cx, cy) => {
    if (cellAt(grid, cx, cy) !== Cell.Plank || cellAt(grid, cx - 1, cy) === Cell.Plank) return;
    let end = cx;
    while (cellAt(grid, end + 1, cy) === Cell.Plank) end++;
    drawPlankRun(g, art.main, cx * TILE, cy * TILE, (end - cx + 1) * TILE, "wood", R(cx - 1, cy), R(end + 1, cy));
  });
  return c;
}

// --- bridges -------------------------------------------------------------------------------------------------------------

/** Timber towers holding up the bridges, standing in the mist: one under a short bridge, more under a long one. */
function towers(g: G2, main: Img, grid: Grid): void {
  for (let cy = 0; cy < grid.h; cy++)
    for (let cx = 0; cx < grid.w; cx++) {
      const plank = (x: number) => cellAt(grid, x, cy) === Cell.Plank;
      if (!plank(cx) || plank(cx - 1)) continue;
      let end = cx;
      while (plank(end + 1)) end++;
      const n = end - cx + 1, held = rock(cellAt(grid, cx - 1, cy)) || rock(cellAt(grid, end + 1, cy));
      const count = n >= 11 ? Math.round(n / 7) : n >= 6 || !held ? 1 : 0;
      for (let i = 0; i < count; i++) {
        const tx = Math.round(cx + ((i + 0.5) * n) / count - 1);
        // only where nothing stands below, so nobody mistakes a beam for a foothold
        let clear = true;
        for (let y = cy + 1; y < grid.h && clear; y++) for (const x of [tx, tx + 1]) if (cellAt(grid, x, y) !== Cell.Empty) clear = false;
        if (!clear) continue;
        const kind = 512 + 32 * pick(tx, cy, 2);
        for (let y = cy * TILE + 8; y < grid.h * TILE; y += 64) g.drawImage(src(main), kind, 192, 32, 64, tx * TILE, y, 32, 64);
      }
      cx = end;
    }
}

/** A run of planks whose walking line is at (x..x+w, y), in art px. `inL`, `inR`: that end is let into the rock. */
export function drawPlankRun(g: G2, main: Img, x: number, y: number, w: number, kind: "wood" | "loose", inL = false, inR = false): void {
  const m = src(main), n = Math.max(1, Math.round(w / TILE));
  x = Math.round(x);
  y = Math.round(y) - 1;
  if (kind === "loose") {
    // separate old boards, each a little crooked, with splits in them
    for (let i = 0; i < n; i++) {
      const bx = x + i * TILE, by = y + (pick(i, n, 3) === 0 ? 1 : 0);
      g.drawImage(m, 498 + (i % 3) * 7, 508, 14, 16, bx + 1, by, 14, 16);
      g.fillStyle = "#17100e";
      g.fillRect(bx, by + 1, 1, 13);
      g.fillRect(bx + 15, by + 1, 1, 13);
      const s = bx + 4 + pick(i, 5, 7);
      g.fillRect(s, by + 1, 1, 4);
      g.fillRect(s + 1, by + 4, 1, 4);
      g.fillRect(s, by + 8, 1, 5);
    }
    return;
  }
  for (let i = 0; i < n; i++) {
    const sx = i === 0 ? 480 : i === n - 1 ? 530 : 496 + ((i - 1) % 2) * 16;
    g.drawImage(m, sx, 508, 16, 16, x + i * TILE, y, 16, 16);
  }
  // iron-strapped joints where the bridge meets the rock
  if (inL && n >= 4) g.drawImage(m, 448, 508, 32, 16, x, y, 32, 16);
  if (inR && n >= 4) g.drawImage(m, 512, 572, 32, 16, x + n * TILE - 32, y, 32, 16);
}

/** A gliding stone, `w` wide with its walking line at (x, y): a chip of ledge with pegs underneath. */
export function drawGlider(g: G2, main: Img, x: number, y: number, w: number): void {
  const m = src(main), n = Math.max(2, Math.round(w / TILE));
  x = Math.round(x);
  y = Math.round(y);
  if (n === 2) { g.drawImage(m, 352, 240, 32, 48, x, y - 16, 32, 48); return; }
  for (let i = 0; i < n; i++) g.drawImage(m, i === 0 ? 352 : i === n - 1 ? 400 : 368 + ((i - 1) % 2) * 16, 176, 16, 48, x + i * TILE, y - 16, 16, 48);
}

// --- what grows and stands on the rock --------------------------------------------------------------------------------------

/** Still pieces on tiles_ssw_deco: [box, how many clear tiles of flat top it wants]. */
const STILL = {
  ruinWide: [[0, 16, 158, 80], 10],
  ruinGate: [[139, 112, 96, 112], 6],
  ruinTwo: [[323, 16, 58, 80], 4],
  ruinTwoB: [[386, 16, 58, 80], 4],
  ruinLean: [[452, 24, 120, 72], 7],
  ruinLeanB: [[452, 120, 120, 72], 7],
  blocks: [[266, 128, 44, 32], 3],
  pyramid: [[320, 98, 64, 62], 4],
  stump: [[682, 98, 104, 62], 6],
  stumpB: [[682, 162, 104, 62], 6],
  hollow: [[493, 239, 100, 113], 6],
  hollowB: [[687, 239, 100, 113], 6],
  roots: [[323, 247, 157, 137], 9],
  rootsB: [[0, 407, 157, 137], 9],
  pitcher: [[576, 2, 31, 62], 3],
  pitcherB: [[609, 2, 31, 62], 3],
  pitcherTwin: [[652, 12, 40, 52], 3],
  pitcherSmall: [[771, 1, 26, 31], 2],
  pitcherSmallB: [[771, 33, 26, 31], 2],
} as const satisfies Record<string, readonly [Box, number]>;

/** Crystals: still too, but handed back so the game can make them shine. */
const CRYSTALS: readonly Box[] = [[580, 65, 21, 31], [611, 65, 21, 31], [578, 119, 28, 41], [609, 119, 28, 41], [641, 124, 28, 36], [576, 179, 32, 45], [608, 179, 32, 45], [641, 188, 28, 36]];

/** The swaying sheets: cell size, columns, frames, speed, the middle of the foot in the cell and its height off the cell's bottom. */
export const SWAY = {
  tree1: { w: 256, h: 288, cols: 4, n: 12, fps: 7, mid: 144, foot: 0 },
  tree2: { w: 160, h: 256, cols: 6, n: 12, fps: 7, mid: 94, foot: 0 },
  bush: { w: 128, h: 96, cols: 4, n: 12, fps: 8, mid: 64, foot: 18 },
  flower1: { w: 32, h: 32, cols: 4, n: 6, fps: 7, mid: 16, foot: 0 },
  flower2: { w: 32, h: 32, cols: 4, n: 6, fps: 7, mid: 16, foot: 0 },
  grass: { w: 32, h: 32, cols: 4, n: 6, fps: 8, mid: 16, foot: 0 },
  plant: { w: 32, h: 64, cols: 4, n: 6, fps: 6, mid: 16, foot: 0 },
} as const;
export type SwayKind = keyof typeof SWAY;

export interface Still { box: Box; x: number; y: number }
/** x is the middle, y the walking line it stands on (for a vine, the underside it hangs from). */
/** `sunk`: this much of its foot is out of sight in the ground. */
export interface Sway { kind: SwayKind; x: number; y: number; phase: number; flip: boolean; sunk?: number }
export interface Crystal { x: number; y: number; box: Box }
export interface Scenery { still: Still[]; back: Sway[]; front: Sway[]; crystals: Crystal[] }

/**
 * Decide the scenery. Big pieces go behind on wide tops; grass, flowers and crystals fill in, thin ledges get only the
 * small things. `keep`: columns to leave clear (start, gate, posts, shards, critters).
 */
export function plantScenery(grid: Grid, keep: number[], gate: number): Scenery {
  const out: Scenery = { still: [], back: [], front: [], crystals: [] };
  const R = (cx: number, cy: number) => cy >= grid.h || rock(cellAt(grid, cx, cy));
  const kept = new Set(keep.flatMap((k) => [k - 1, k, k + 1]));
  // nothing big near the beacon gate, which is a ruin itself
  const byGate = (a: number, w: number) => a + w > gate - 4 && a <= gate + 4;
  let lastTree = -999, lastBig = "";
  for (let cy = 1; cy < grid.h; cy++)
    for (let cx = 0; cx < grid.w; cx++) {
      const top = (x: number) => x >= 0 && x < grid.w && rock(cellAt(grid, x, cy)) && !R(x, cy - 1);
      if (!top(cx)) continue;
      let end = cx;
      while (top(end + 1)) end++;
      const y = cy * TILE, thin = !R(cx, cy + 1), moss = mossy(cx, cy);
      const used = new Set<number>();
      const take = (a: number, w: number) => { for (let i = 0; i < w; i++) used.add(a + i); };
      const free = (a: number, w: number, strict = true) => { for (let i = 0; i < w; i++) if (used.has(a + i) || (strict && kept.has(a + i)) || a + i > end) return false; return true; };
      const sway = (kind: SwayKind, x: number, front = false) => (front ? out.front : out.back).push({ kind, x, y: kind === "bush" ? y + 2 : y, phase: pick(x, cy, 12), flip: pick(cy, x, 2) === 0 });

      if (!thin) {
        // one or two big things on a wide top
        for (let x = cx + pick(cx, cy, 2); x <= end - 3; ) {
          const roll = pick(x, cy * 5 + 2, 100), room = end - x + 1;
          const farTree = Math.abs(x * TILE + 50 - lastTree) > 210;
          let w = 0;
          if (byGate(x, 5)) { x++; continue; }
          const tree = (kind: "tree1" | "tree2", at: number, cols: number, sink: number) => {
            sway(kind, at);
            out.back[out.back.length - 1].sunk = sink;
            lastTree = at;
            w = cols;
          };
          if (room >= 10 && farTree && roll < 45 && free(x, 10, false) && !byGate(x, 10)) tree("tree1", x * TILE + 80, 10, 2);
          else if (room >= 7 && farTree && roll < 55 && free(x, 7, false) && !byGate(x, 7)) tree("tree2", x * TILE + 56, 7, 2);
          // on a narrow top the roots go down behind the edge
          else if (room >= 5 && farTree && roll < 48 && free(x, 5, false)) tree("tree2", x * TILE + 40, 5, 20);
          else if (roll < 88) {
            const names = (Object.keys(STILL) as (keyof typeof STILL)[]).filter((k) => STILL[k][1] <= room && STILL[k][1] >= 3 && !k.startsWith("pitcher") && k.replace(/B$/, "") !== lastBig);
            const name = names[pick(x, cy, Math.max(1, names.length))];
            if (name && !byGate(x, STILL[name][1]) && free(x, STILL[name][1], !name.startsWith("root"))) {
              const [box, cols] = STILL[name];
              out.still.push({ box, x: Math.round(x * TILE + (cols * TILE - box[2]) / 2), y: y - box[3] + 2 });
              lastBig = name.replace(/B$/, "");
              w = cols;
            }
          }
          if (w) { take(x, w); x += w + 1 + pick(x, cy, 4); } else x++;
        }
        for (let x = cx; x <= end - 5; x++)
          if (pick(x, cy + 9, 100) < 9 && !free(x, 6, false) && !byGate(x, 6) && !kept.has(x + 2) && !kept.has(x + 4)) { sway("bush", x * TILE + 48); x += 9; }
      }
      // the small things
      for (let x = cx; x <= end; x++) {
        const roll = pick(x, cy * 7 + 5, 100), mid = x * TILE + 8;
        if (!kept.has(x) && x < end && roll < 9) {
          const box = CRYSTALS[pick(x, cy, thin ? 5 : CRYSTALS.length)];
          out.crystals.push({ box, x: mid + 8, y: y + 2 });
          x++;
        } else if (!kept.has(x) && !byGate(x, 1) && x > cx && x < end && roll < 13 && moss) {
          const box = STILL[(["pitcher", "pitcherB", "pitcherTwin", "pitcherSmall", "pitcherSmallB"] as const)[pick(x, cy, 5)]][0];
          out.still.push({ box, x: mid - (box[2] >> 1), y: y - box[3] + 2 });
          x++;
        } else if (roll < 31) sway(roll < 20 ? "flower1" : "flower2", mid, !kept.has(x) && pick(x, cy, 3) === 0);
        else if (roll < (moss ? 48 : 58)) sway("grass", mid, !kept.has(x) && pick(x, cy, 2) === 0);
      }
      cx = end;
    }
  // vines under ledges and overhangs
  for (let cy = 0; cy < grid.h - 3; cy++)
    for (let cx = 0; cx < grid.w - 1; cx++) {
      if (!R(cx, cy) || R(cx, cy + 1) || !R(cx + 1, cy) || R(cx + 1, cy + 1) || pick(cx, cy, 100) >= 30) continue;
      out.back.push({ kind: "plant", x: (cx + 1) * TILE, y: (cy + 1) * TILE - (R(cx, cy - 1) ? 3 : 2), phase: pick(cx, cy, 6), flip: pick(cy, cx, 2) === 0 });
      cx += 2;
    }
  return out;
}

// --- the sky ----------------------------------------------------------------------------------------------------------------

/**
 * Seven layers, far to near: sky, clouds, two rows of blue peaks, the great peak over its forest, a natural arch, and
 * the near crags. `foot`: where the layer's bottom sits below the view's when the camera is as low as it goes (art px);
 * `top` instead pins it to the top. `drift`: art px a second it moves by itself.
 */
const LAYERS: { x: number; ky: number; top?: number; foot?: number; drift?: number }[] = [
  { x: 0.02, ky: 0.02, top: -64 },
  { x: 0.05, ky: 0.05, top: -14, drift: 3 },
  { x: 0.09, ky: 0.09, foot: 186 },
  { x: 0.14, ky: 0.13, foot: 180 },
  { x: 0.22, ky: 0.18, foot: 172 },
  { x: 0.4, ky: 0.4, foot: 150 },
  { x: 0.62, ky: 0.62, foot: 96 },
];
export const SKY_LAYERS = (t: Time) => [1, 2, 3, 4, 5].map((i) => `tiles_ssw_${t}${i}`).concat(`tiles_ssw_far_${t}`, `tiles_ssw_near_${t}`);

/** Draw the sky for camera (cx, cy) in art px, `low` the lowest the camera goes, into a view `w` x `h`; layers tile across. */
export function drawSky(g: G2, layers: (Img | null)[], cx: number, cy: number, low: number, w: number, h: number, time: number): void {
  layers.forEach((img, i) => {
    if (!img) return;
    const L = LAYERS[i], iw = img.width, ih = img.height;
    const y = Math.round((L.top ?? h + L.foot! - ih) + (low - cy) * L.ky);
    const off = Math.round((((cx * L.x + time * (L.drift ?? 0)) % iw) + iw) % iw);
    const y0 = Math.max(0, y), rows = Math.min(h, y + ih) - y0;
    if (rows <= 0) return;
    // only the part in view, so a tall layer costs no more than it shows
    for (let x = -off; x < w; x += iw) {
      const x0 = Math.max(0, x), cols = Math.min(w, x + iw) - x0;
      if (cols > 0) g.drawImage(src(img), x0 - x, y0 - y, cols, rows, x0, y0, cols, rows);
    }
  });
}
