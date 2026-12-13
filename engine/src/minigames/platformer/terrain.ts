// Draws a platformer map from Ryan's pixel tile sheets (drops/minigames/climb/tiles_main.png and tiles_back.png, 16 px
// grid) at their own size, in art pixels; the game blows the result up 4x with no smoothing. Rock is filled with the
// dark inner stone and edged where it meets the air: the lit rock lip on top, the rough side columns, a shaded
// underside. Planks, crystal spikes and the trunk's back wall come from the same sheets.

import { canvas, type Img } from "../framework/draw";
import { Cell, TILE, cellAt, type Grid } from "./physics";

type Box = [x: number, y: number, w: number, h: number];

const MAIN = {
  /** A 4x4-tile rock pillar: lit edge columns either side of the dark inner stone. */
  pillar: [320, 160, 64, 64] as Box,
  /** The long rock ledge: its lit lip runs along the top. 6 tiles. */
  lip: [0, 173, 96, 16] as Box,
  plank: [528, 142, 160, 11] as Box,
  spikesUp: [464, 256, 64, 16] as Box,
  spikesDown: [464, 208, 64, 16] as Box,
  /** Grassy moss along the top of the green ledge (the checkpoint rings). */
  moss: [16, 290, 96, 14] as Box,
};
const BACK = {
  panels: [464, 0, 96, 336] as Box,
  fill: [272, 224, 32, 32] as Box,
  vine: [368, 528, 16, 96] as Box,
  chain: [400, 528, 112, 16] as Box,
};

export interface TerrainArt {
  main: Img;
  back: Img;
}

const solidish = (c: Cell) => c === Cell.Rock;

/** Hash for picking tile variants, so the map looks the same every time it's drawn. */
const pick = (x: number, y: number, n: number) => (((x * 73856093) ^ (y * 19349663)) >>> 0) % n;

/** The whole map at art size (w*16 by h*16). Crumbling cells are left out: the game draws them as they shake. */
export function drawTerrain(grid: Grid, art: TerrainArt): HTMLCanvasElement {
  const c = canvas(grid.w * TILE, grid.h * TILE);
  const g = c.getContext("2d")!;
  g.imageSmoothingEnabled = false;
  const m = art.main as CanvasImageSource;
  const [px, py] = MAIN.pillar;
  for (let cy = 0; cy < grid.h; cy++)
    for (let cx = 0; cx < grid.w; cx++) {
      const cell = cellAt(grid, cx, cy);
      const x = cx * TILE, y = cy * TILE;
      if (cell === Cell.Rock) {
        // inner stone
        g.drawImage(m, px + 16 + (cx % 2) * 16, py + (cy % 4) * 16, 16, 16, x, y, 16, 16);
        const up = solidish(cellAt(grid, cx, cy - 1)), down = solidish(cellAt(grid, cx, cy + 1));
        const left = solidish(cellAt(grid, cx - 1, cy)), right = solidish(cellAt(grid, cx + 1, cy));
        if (!left) g.drawImage(m, px, py + (cy % 4) * 16, 16, 16, x, y, 16, 16);
        if (!right) g.drawImage(m, px + 48, py + (cy % 4) * 16, 16, 16, x, y, 16, 16);
        if (!down) {
          g.save();
          g.translate(x, y + 16);
          g.scale(1, -1);
          g.drawImage(m, MAIN.lip[0] + pick(cx, cy, 6) * 16, MAIN.lip[1], 16, 16, 0, 0, 16, 16);
          g.restore();
          g.fillStyle = "rgba(6,3,8,0.45)";
          g.fillRect(x, y + 8, 16, 8);
        }
        if (!up) g.drawImage(m, MAIN.lip[0] + pick(cx, cy, 6) * 16, MAIN.lip[1], 16, 16, x, y, 16, 16);
      } else if (cell === Cell.Plank) {
        g.drawImage(m, MAIN.plank[0] + pick(cx, cy, 10) * 16, MAIN.plank[1], 16, MAIN.plank[3], x, y, 16, MAIN.plank[3]);
      } else if (cell === Cell.Thorns) {
        g.drawImage(m, MAIN.spikesUp[0] + pick(cx, cy, 4) * 16, MAIN.spikesUp[1], 16, 16, x, y, 16, 16);
      } else if (cell === Cell.ThornsDown) {
        g.drawImage(m, MAIN.spikesDown[0] + pick(cx, cy, 4) * 16, MAIN.spikesDown[1], 16, 16, x, y, 16, 16);
      }
    }
  return c;
}

/** One crumbling block: a thin slab of the lit rock lip, split by cracks, its underside broken away. */
export function crumbleTile(art: TerrainArt): HTMLCanvasElement {
  const c = canvas(16, 16);
  const g = c.getContext("2d")!;
  g.imageSmoothingEnabled = false;
  g.drawImage(art.main as CanvasImageSource, MAIN.lip[0] + 32, MAIN.lip[1], 16, 10, 0, 0, 16, 10);
  // a jagged broken underside
  g.globalCompositeOperation = "destination-out";
  for (const [x, h] of [[0, 2], [2, 1], [4, 3], [6, 1], [8, 2], [10, 4], [12, 1], [14, 3]]) g.fillRect(x, 10 - h, 2, h);
  g.globalCompositeOperation = "source-atop";
  g.fillStyle = "rgba(255,170,120,0.18)";
  g.fillRect(0, 0, 16, 10);
  g.globalCompositeOperation = "source-over";
  // cracks, dark with a pale edge
  g.fillStyle = "#0b0709";
  for (const [x, y] of [[5, 1], [5, 2], [6, 3], [6, 4], [5, 5], [5, 6], [6, 7], [11, 2], [10, 3], [10, 4], [11, 5], [11, 6], [10, 7]]) g.fillRect(x, y, 1, 1);
  g.fillStyle = "rgba(240,210,190,0.6)";
  for (const [x, y] of [[7, 3], [7, 4], [12, 5], [12, 6]]) g.fillRect(x, y, 1, 1);
  return c;
}

export function mossTile(art: TerrainArt): HTMLCanvasElement {
  const c = canvas(MAIN.moss[2], MAIN.moss[3]);
  const g = c.getContext("2d")!;
  g.drawImage(art.main as CanvasImageSource, MAIN.moss[0], MAIN.moss[1], MAIN.moss[2], MAIN.moss[3], 0, 0, MAIN.moss[2], MAIN.moss[3]);
  return c;
}

/** The trunk's back wall at art size, `w` wide, repeating every returned height going up. */
export function drawBackWall(art: TerrainArt, w: number): HTMLCanvasElement {
  const h = 7 * 48;
  const c = canvas(w, h);
  const g = c.getContext("2d")!;
  g.imageSmoothingEnabled = false;
  const b = art.back as CanvasImageSource;
  for (let y = 0; y < h; y += 32) for (let x = 0; x < w; x += 32) g.drawImage(b, BACK.fill[0], BACK.fill[1], 32, 32, x, y, 32, 32);
  const pairs = Math.floor((w - 64) / 96), left = Math.round((w - pairs * 96) / 2);
  const weights = [3, 3, 3, 0.5, 3, 1, 3];
  for (let row = 0; row < h / 48; row++)
    for (let p = 0; p < pairs; p++) {
      let t = pick(row, p, 1000) / 1000 * weights.reduce((a, s) => a + s), v = 0;
      for (const [i, wt] of weights.entries()) if ((t -= wt) <= 0) { v = i; break; }
      g.drawImage(b, BACK.panels[0], BACK.panels[1] + v * 48, 96, 48, left + p * 96, row * 48, 96, 48);
    }
  for (let p = 0; p <= pairs; p++) {
    const y = pick(p, 7, h);
    for (const oy of [-h, 0]) g.drawImage(b, BACK.vine[0], BACK.vine[1], 16, 96, left + p * 96 - 8, y + oy, 16, 96);
  }
  g.drawImage(b, BACK.chain[0], BACK.chain[1], 112, 16, left + 40, 140, 112, 16);
  g.globalCompositeOperation = "source-atop";
  g.fillStyle = "rgba(6,4,10,0.5)";
  g.fillRect(0, 0, w, h);
  return c;
}
