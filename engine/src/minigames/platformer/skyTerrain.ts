// Skybridge Crossing's world from Ryan's snowy pixel tileset (drops/minigames/skybridge/tiles_sky.png, 16 px grid, and
// tiles_deco.png), drawn at its own size in art pixels; the game blows it up 4x with no smoothing. Rock is snow-capped
// stone with lit faces, a dark heart and icicles underneath; rock one row thick is the floating ledge. Bridges are
// snowy planks, braced into the rock where they meet it and hung from brackets where they float. Trees, mounds and
// tufts are scattered on the rock tops (the same every time), clear of the places the player needs to see.

import { canvas, type Img } from "../framework/draw";
import { Cell, TILE, cellAt, type Grid } from "./physics";

type Box = [x: number, y: number, w: number, h: number];

/** How far the rock's snow piles up above the stone (art px); the art is drawn this much lower than the grid line. */
const SNOW = 4;
/** How far above the walking line the snowy plank strip starts (its snow is 6 px down the strip). */
export const PLANK_RISE = 6;

/** Pieces on tiles_sky.png (the snowy half of the sheet). */
const SKY = {
  /** The snow-capped top edge: 16x32 from sheet y 16. Its snow lies at about y 28 and the stone starts at 32, so it is
   * drawn SNOW px lower than the grid: the snow surface, not the stone under it, is the walking line. */
  topY: 16,
  topLeft: 544,
  topRight: 688,
  topMid: [560, 576, 592, 608, 624, 640, 656, 672],
  /** The dark band under the top edge. */
  underY: 48,
  /** Lit side faces, one tile wide, rows 64..160. */
  faceLeft: 544,
  faceRight: 688,
  faceRows: [64, 80, 96, 112, 128, 144],
  /** The underside with its icicles: 32 tall from the cell top. */
  bottomY: 176,
  bottomLeft: 544,
  bottomRight: 688,
  bottomMid: [576, 592, 608, 624, 640, 656],
  /** Textured dark stone for the heart of the rock (the plain block's middle). */
  fill: [48, 48, 128, 128] as Box,
  /** The thin floating ledge: 40 tall from sheet y 240 (snow at about 252, stone at 256), drawn like the tops. */
  ledgeY: 240,
  ledgeLeft: 512,
  ledgeRight: 656,
  ledgeMid: [528, 544, 560, 576, 592, 608, 624, 640],
  /** Bridge planks: 20 tall from sheet y 120; the snow on them lies at about 126, which goes on the walking line. */
  plankY: 120,
  plankSnow: [1024, 1040, 1056, 1072, 1088, 1104, 1120, 1136, 1152, 1168, 1184, 1200, 1216, 1232, 1248, 1264],
  /** Bare old planks (no snow): the cracked ones. 12 tall from the cell top. */
  plankBareY: 0,
  /** A one-tile snowy plank with rounded ends (snow at 189, 5 px lower in its box than the long plank's): its halves cap a bridge. */
  plankCap: [1088, 184, 16, 20] as Box,
  /** The bracing under the bridge's ends, where it meets the rock: left half and right half. */
  braceLeft: [1024, 136, 80, 56] as Box,
  braceRight: [1184, 136, 96, 56] as Box,
  /** The bracket and post under the middle of a floating bridge. */
  bracket: [1120, 198, 64, 26] as Box,
};

/** Pieces on tiles_deco.png: [box, how far the base sinks into the snow]. */
const DECO = {
  pineL: [[9, 164, 73, 124], 4],
  pineM: [[98, 196, 59, 92], 4],
  pineS1: [[171, 226, 41, 62], 3],
  pineS2: [[238, 241, 35, 47], 3],
  dead1: [[17, 17, 111, 111], 4],
  dead4: [[320, 17, 111, 111], 4],
  dead2: [[126, 11, 98, 149], 4],
  dead3: [[224, 11, 98, 149], 4],
  pines: [[841, 20, 162, 140], 4],
  mound1: [[288, 255, 92, 33], 6],
  mound2: [[380, 255, 132, 33], 6],
  grassDry: [[303, 174, 66, 18], 2],
  rubble: [[168, 190, 111, 38], 3],
} as const satisfies Record<string, readonly [Box, number]>;
type DecoName = keyof typeof DECO;

export interface SkyTerrainArt {
  sky: Img;
  deco: Img | null;
}

const rock = (c: Cell) => c === Cell.Rock;
const pick = (x: number, y: number, n: number) => (((x * 73856093) ^ (y * 19349663)) >>> 0) % n;

/**
 * The whole map at art size (w*16 by h*16): decorations, rock, and the solid bridges. Cracked and light planks and the
 * moving ones are drawn by the game as they change (drawPlankRun). `keep` lists columns to leave bare of scenery.
 */
export function drawSkyTerrain(grid: Grid, art: SkyTerrainArt, keep: number[] = []): HTMLCanvasElement {
  const c = canvas(grid.w * TILE, grid.h * TILE);
  const g = c.getContext("2d")!;
  g.imageSmoothingEnabled = false;
  const m = art.sky as CanvasImageSource;
  const at = (cx: number, cy: number) => cellAt(grid, cx, cy);
  // below the map counts as rock: the crags carry on down out of sight, with no icicles on the last row
  const R = (cx: number, cy: number) => cy >= grid.h || rock(at(cx, cy));
  const blit = (sx: number, sy: number, w: number, h: number, dx: number, dy: number) => g.drawImage(m, sx, sy, w, h, dx, dy, w, h);

  if (art.deco) scenery(g, art.deco, grid, keep);

  // the rock: dark heart, then faces, the underside, and the snowy tops over everything
  for (let cy = 0; cy < grid.h; cy++)
    for (let cx = 0; cx < grid.w; cx++) {
      if (!R(cx, cy)) continue;
      const x = cx * TILE, y = cy * TILE;
      const thin = !R(cx, cy - 1) && !R(cx, cy + 1);
      if (thin) continue;
      const [fx, fy] = SKY.fill;
      blit(fx + (pick(cx, cy, 8) * 16), fy + (pick(cy, cx, 8) * 16), 16, 16, x, y);
    }
  // the dark band under the top edge, lowered with it
  for (let cy = 0; cy < grid.h; cy++)
    for (let cx = 0; cx < grid.w; cx++)
      if (R(cx, cy) && R(cx, cy - 1) && !R(cx, cy - 2))
        blit(SKY.topMid[pick(cx, cy, SKY.topMid.length)], SKY.underY, 16, 16, cx * TILE, cy * TILE + SNOW);
  for (let cy = 0; cy < grid.h; cy++)
    for (let cx = 0; cx < grid.w; cx++) {
      if (!R(cx, cy) || (!R(cx, cy - 1) && !R(cx, cy + 1))) continue;
      const x = cx * TILE, y = cy * TILE, row = SKY.faceRows[pick(cx, cy, SKY.faceRows.length)];
      if (!R(cx - 1, cy)) blit(SKY.faceLeft, row, 16, 16, x, y);
      if (!R(cx + 1, cy)) blit(SKY.faceRight, row, 16, 16, x, y);
    }
  for (let cy = 0; cy < grid.h; cy++)
    for (let cx = 0; cx < grid.w; cx++) {
      if (!R(cx, cy) || R(cx, cy + 1) || !R(cx, cy - 1)) continue;
      const l = !R(cx - 1, cy), r = !R(cx + 1, cy);
      const sx = l ? SKY.bottomLeft : r ? SKY.bottomRight : SKY.bottomMid[pick(cx, cy, SKY.bottomMid.length)];
      blit(sx, SKY.bottomY, 16, 32, cx * TILE, cy * TILE);
    }
  for (let cy = 0; cy < grid.h; cy++)
    for (let cx = 0; cx < grid.w; cx++) {
      if (!R(cx, cy) || R(cx, cy - 1)) continue;
      const x = cx * TILE, y = cy * TILE;
      const l = !R(cx - 1, cy), r = !R(cx + 1, cy);
      if (!R(cx, cy + 1)) {
        // one row thick: the floating ledge with its rounded ends
        const sx = l ? SKY.ledgeLeft : r ? SKY.ledgeRight : SKY.ledgeMid[pick(cx, cy, SKY.ledgeMid.length)];
        blit(sx, SKY.ledgeY, 16, 40, x, y - 16 + SNOW);
        continue;
      }
      const sx = l ? SKY.topLeft : r ? SKY.topRight : SKY.topMid[pick(cx, cy, SKY.topMid.length)];
      blit(sx, SKY.topY, 16, 32, x, y - 16 + SNOW);
    }

  // solid bridges
  for (let cy = 0; cy < grid.h; cy++)
    for (let cx = 0; cx < grid.w; cx++) {
      if (at(cx, cy) !== Cell.Plank || at(cx - 1, cy) === Cell.Plank) continue;
      let end = cx;
      while (at(end + 1, cy) === Cell.Plank) end++;
      const leftRock = R(cx - 1, cy) || R(cx - 1, cy + 1);
      const rightRock = R(end + 1, cy) || R(end + 1, cy + 1);
      if (leftRock) blit(SKY.braceLeft[0], SKY.braceLeft[1], SKY.braceLeft[2], SKY.braceLeft[3], cx * TILE, cy * TILE + 16 - PLANK_RISE);
      if (rightRock) blit(SKY.braceRight[0], SKY.braceRight[1], SKY.braceRight[2], SKY.braceRight[3], (end + 1) * TILE - SKY.braceRight[2], cy * TILE + 16 - PLANK_RISE);
      const n = end - cx + 1;
      if (!leftRock && !rightRock && n >= 4) {
        const [bx, by, bw, bh] = SKY.bracket;
        blit(bx, by, bw, bh, Math.round(((cx + end + 1) * TILE) / 2 - bw / 2), cy * TILE + 12 - PLANK_RISE);
      }
      drawPlankRun(g, art.sky, cx * TILE, cy * TILE, n * TILE, "snow");
      cx = end;
    }
  return c;
}

/** A run of planks whose walking line is at (x..x+w, y), in art px: snowy, or bare old wood for the cracked ones. */
export function drawPlankRun(g: CanvasRenderingContext2D, sky: Img, x: number, y: number, w: number, kind: "snow" | "bare"): void {
  const m = sky as CanvasImageSource;
  x = Math.round(x);
  y = Math.round(y);
  const n = Math.max(1, Math.round(w / TILE));
  for (let i = 0; i < n; i++) {
    const sx = SKY.plankSnow[pick(Math.round(x / TILE) + i, 7, SKY.plankSnow.length)];
    if (kind === "snow") g.drawImage(m, sx, SKY.plankY, 16, 20, x + i * TILE, y - PLANK_RISE, 16, 20);
    else g.drawImage(m, sx, SKY.plankBareY, 16, 12, x + i * TILE, y, 16, 12);
  }
  if (kind === "snow") {
    // rounded snowy caps on both ends
    const [cx0, cy0, , ch] = SKY.plankCap;
    g.drawImage(m, cx0, cy0, 8, ch, x - 2, y - PLANK_RISE, 8, ch);
    g.drawImage(m, cx0 + 8, cy0, 8, ch, x + n * TILE - 6, y - PLANK_RISE, 8, ch);
  }
}

/** Trees, mounds and rubble on the rock tops: big pieces on wide flat tops, small ones where it's narrower. */
function scenery(g: CanvasRenderingContext2D, deco: Img, grid: Grid, keep: number[]): void {
  const m = deco as CanvasImageSource;
  const R = (cx: number, cy: number) => rock(cellAt(grid, cx, cy));
  const clearAbove = (cx: number, cy: number, rows: number) => {
    for (let k = 1; k <= rows; k++) if (cellAt(grid, cx, cy - k) !== Cell.Empty) return false;
    return true;
  };
  const kept = (cx0: number, cx1: number) => keep.some((k) => k >= cx0 - 1 && k <= cx1 + 1);
  for (let cy = 1; cy < grid.h; cy++) {
    // runs of flat rock top, two rows deep at least (not the thin ledges)
    for (let cx = 0; cx < grid.w; cx++) {
      const top = (x: number) => R(x, cy) && !R(x, cy - 1) && R(x, cy + 1) && clearAbove(x, cy, 4);
      if (!top(cx)) continue;
      let end = cx;
      while (top(end + 1)) end++;
      const n = end - cx + 1;
      // walk the run, dropping a piece now and then
      let x = cx + 1;
      while (x < end) {
        const roll = pick(x, cy * 3 + 1, 100);
        const room = end - x;
        let name: DecoName | null = null;
        if (room >= 6 && roll < 14) name = (["pines", "dead2", "dead3"] as const)[pick(x, cy, 3)];
        else if (room >= 4 && roll < 34) name = (["pineM", "pineL", "dead1", "dead4"] as const)[pick(x, cy, 4)];
        else if (room >= 2 && roll < 52) name = (["pineS1", "pineS2", "mound1", "rubble", "grassDry"] as const)[pick(x, cy, 5)];
        if (!name) { x++; continue; }
        const [[sx, sy, sw, sh], sink] = DECO[name];
        const cols = Math.ceil(sw / TILE);
        if (cols > room + 1 || kept(x, x + cols) || n < 3) { x++; continue; }
        g.drawImage(m, sx, sy, sw, sh, x * TILE, cy * TILE - sh + sink, sw, sh);
        x += cols + 1 + pick(x, cy, 3);
      }
      cx = end;
    }
  }
}

// --- the backdrop ------------------------------------------------------------------------------------------------------

/** Background layers far to near: how far each sits down the view (art px) and how fast it follows the camera. */
export const BACKDROP = [
  { y: -20, x: 0.05, ky: 0.02 },
  { y: -20, x: 0.12, ky: 0.05 },
  { y: -60, x: 0.25, ky: 0.1 },
  { y: -40, x: 0.4, ky: 0.16 },
  { y: -200, x: 0.6, ky: 0.24 },
];

/** Draw the backdrop for camera (cx, cy) in art px, into a view `w` x `h`; layers tile across. */
export function drawBackdrop(g: CanvasRenderingContext2D, layers: (Img | null)[], cx: number, cy: number, w: number, h: number, midY: number): void {
  layers.forEach((img, i) => {
    if (!img) return;
    const L = BACKDROP[i], iw = img.width;
    const y = Math.round(L.y - (cy - midY) * L.ky);
    const off = (((cx * L.x) % iw) + iw) % iw;
    for (let x = -Math.round(off); x < w; x += iw) g.drawImage(img as CanvasImageSource, x, y);
    // the layer's bottom colour carries on below it
    if (y + img.height < h && i === layers.length - 1) {
      g.fillStyle = "#485b71";
      g.fillRect(0, y + img.height, w, h - y - img.height);
    }
  });
}
