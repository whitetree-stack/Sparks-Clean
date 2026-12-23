// Draws a platformer map from Ryan's pixel tile sheets (drops/minigames/climb/tiles_main.png and tiles_back.png, 16 px
// grid) at their own size, in art pixels; the game blows the result up 4x with no smoothing. Rock is broken stone near
// the air and dark at heart, with the lit lip on top (grassy where the stretch is mossy), rough side columns, a ragged
// underside and rounded corners; rock one tile thick is drawn as the floating ledge with its rounded ends. Roots and
// loose chunks hang under it. Planks are beams with ends, held up by posts on T-brackets or by chains.

import { canvas, type Img } from "../framework/draw";
import { Cell, TILE, cellAt, type Grid } from "./physics";

type Box = [x: number, y: number, w: number, h: number];

const MAIN = {
  /** A 4x4-tile rock pillar: lit edge columns either side of the dark inner stone. */
  pillar: [320, 160, 64, 64] as Box,
  /** The long floating rock ledge, one tile thick: lit lip on top, rounded ends with a tapered underside. */
  lip: [0, 173, 96, 16] as Box,
  ledgeY: 173,
  ledgeLeft: 0,
  ledgeRight: 272,
  ledgeMid: [16, 32, 48, 64, 80, 192, 208, 224, 240, 256],
  /** Thick ground: its lit top lip. 6 tiles across. */
  groundTop: [0, 253] as const,
  groundBody: [0, 4] as const,
  /** Mossy ground: grass tips above the walking line (y 397). 7 tiles across. */
  mossTop: [0, 388] as const,
  /** The ceiling slab's ragged lit underside (6 tiles) and its rounded right end. */
  ceiling: [0, 20] as const,
  ceilingEnd: [96, 20] as const,
  /** A loose chunk of rock with a lit underside, hanging below the ceiling. */
  chunk: [32, 48, 64, 18] as Box,
  plank: [528, 142, 160, 11] as Box,
  plankLeft: [528, 142] as const,
  plankRight: [672, 142] as const,
  /** A T-bracket under a beam and the round post below it. */
  bracket: [528, 168, 48, 24] as Box,
  post: [544, 192, 16, 16] as Box,
  /** Scaffold frames with X braces, for the back wall. */
  frames: [[544, 224, 64, 64], [624, 208, 80, 64], [0, 320, 80, 64], [320, 368, 48, 64]] as Box[],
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

/** How a stretch dresses its rock: `moss` 0..1 is how much of the rock top is overgrown. */
export interface TerrainLook {
  moss?: number;
}

const rock = (c: Cell) => c === Cell.Rock;

/** Hash for picking tile variants, so the map looks the same every time it's drawn. */
const pick = (x: number, y: number, n: number) => (((x * 73856093) ^ (y * 19349663)) >>> 0) % n;

const overgrown = (look: TerrainLook, cx: number, cy: number) => pick(Math.floor(cx / 3), cy, 100) < (look.moss ?? 0) * 100;

/** Rock tops drawn with moss, joined into runs: the row, and the first and last column. */
export function mossRuns(grid: Grid, look: TerrainLook = {}): { cy: number; c0: number; c1: number }[] {
  const out: { cy: number; c0: number; c1: number }[] = [];
  const at = (cx: number, cy: number) => rock(cellAt(grid, cx, cy)) && !rock(cellAt(grid, cx, cy - 1)) && rock(cellAt(grid, cx, cy + 1)) && overgrown(look, cx, cy);
  for (let cy = 0; cy < grid.h; cy++)
    for (let cx = 0; cx < grid.w; cx++) {
      if (!at(cx, cy)) continue;
      const c0 = cx;
      while (cx + 1 < grid.w && at(cx + 1, cy)) cx++;
      out.push({ cy, c0, c1: cx });
    }
  return out;
}

/** The whole map at art size (w*16 by h*16). Crumbling cells are left out: the game draws them as they shake. */
export function drawTerrain(grid: Grid, art: TerrainArt, look: TerrainLook = {}): HTMLCanvasElement {
  const c = canvas(grid.w * TILE, grid.h * TILE);
  const g = c.getContext("2d")!;
  g.imageSmoothingEnabled = false;
  const m = art.main as CanvasImageSource;
  const at = (cx: number, cy: number) => cellAt(grid, cx, cy);
  const mossy = (cx: number, cy: number) => overgrown(look, cx, cy);

  // scaffolding first, so the rock and the beams sit in front of it
  for (let cy = 0; cy < grid.h; cy++)
    for (let cx = 0; cx < grid.w; cx++) if (at(cx, cy) === Cell.Plank && at(cx - 1, cy) !== Cell.Plank) {
      let end = cx;
      while (at(end + 1, cy) === Cell.Plank) end++;
      supports(g, m, grid, cx, end, cy);
    }

  for (let cy = 0; cy < grid.h; cy++)
    for (let cx = 0; cx < grid.w; cx++) {
      const cell = at(cx, cy);
      const x = cx * TILE, y = cy * TILE;
      if (cell === Cell.Rock) {
        const up = rock(at(cx, cy - 1)), down = rock(at(cx, cy + 1));
        const left = rock(at(cx - 1, cy)), right = rock(at(cx + 1, cy));
        const [px, py] = MAIN.pillar;
        // stone near the open air is lit and broken; deeper in, the dark heart of the rock
        let near = false;
        for (let dy = -2; dy <= 2 && !near; dy++) for (let dx = -2; dx <= 2; dx++) if (!rock(at(cx + dx, cy + dy))) { near = true; break; }
        if (near) g.drawImage(m, MAIN.groundBody[0] + pick(cx, cy, 6) * 16, MAIN.groundBody[1], 16, 16, x, y, 16, 16);
        else g.drawImage(m, px + 16 + (cx % 2) * 16, py + (cy % 4) * 16, 16, 16, x, y, 16, 16);
        if (!left) g.drawImage(m, px, py + (cy % 4) * 16, 16, 16, x, y, 16, 16);
        if (!right) g.drawImage(m, px + 48, py + (cy % 4) * 16, 16, 16, x, y, 16, 16);
        if (!up && !down) {
          // a ledge one tile thick: the floating ledge, with its rounded ends where it stops
          const sx = !left ? MAIN.ledgeLeft : !right ? MAIN.ledgeRight : MAIN.ledgeMid[pick(cx, cy, MAIN.ledgeMid.length)];
          g.clearRect(x, y, 16, 16);
          g.drawImage(m, sx, MAIN.ledgeY, 16, 19, x, y - 1, 16, 19);
          continue;
        }
        if (!down) {
          // ragged underside, rounded where it meets open air at the side
          if (!right) g.drawImage(m, MAIN.ceilingEnd[0], MAIN.ceilingEnd[1], 16, 18, x, y, 16, 18);
          else if (!left) flipped(g, m, MAIN.ceilingEnd[0], MAIN.ceilingEnd[1], 16, 18, x, y);
          else g.drawImage(m, MAIN.ceiling[0] + pick(cx, cy, 6) * 16, MAIN.ceiling[1], 16, 18, x, y, 16, 18);
        }
        if (!up) {
          if (mossy(cx, cy)) g.drawImage(m, MAIN.mossTop[0] + pick(cx, cy, 7) * 16, MAIN.mossTop[1], 16, 20, x, y - 9, 16, 20);
          else g.drawImage(m, MAIN.groundTop[0] + pick(cx, cy, 6) * 16, MAIN.groundTop[1], 16, 16, x, y, 16, 16);
          // rounded top corners, from the floating ledge's ends
          if (!left) g.drawImage(m, MAIN.ledgeLeft, MAIN.ledgeY, 16, 12, x, y - 1, 16, 12);
          if (!right) g.drawImage(m, MAIN.ledgeRight, MAIN.ledgeY, 16, 12, x, y - 1, 16, 12);
        }
      } else if (cell === Cell.Plank) {
        const l = at(cx - 1, cy) === Cell.Plank, r = at(cx + 1, cy) === Cell.Plank;
        const sx = !l ? MAIN.plankLeft[0] : !r ? MAIN.plankRight[0] : MAIN.plank[0] + 16 + pick(cx, cy, 8) * 16;
        g.drawImage(m, sx, MAIN.plank[1], 16, MAIN.plank[3], x, y, 16, MAIN.plank[3]);
      } else if (cell === Cell.Thorns) {
        g.drawImage(m, MAIN.spikesUp[0] + pick(cx, cy, 4) * 16, MAIN.spikesUp[1], 16, 16, x, y, 16, 16);
      } else if (cell === Cell.ThornsDown) {
        g.drawImage(m, MAIN.spikesDown[0] + pick(cx, cy, 4) * 16, MAIN.spikesDown[1], 16, 16, x, y, 16, 16);
      }
    }

  // hanging things under the rock: roots and loose chunks, never over a way through
  for (let cy = 1; cy < grid.h - 1; cy++)
    for (let cx = 2; cx < grid.w - 2; cx++) {
      if (!rock(at(cx, cy)) || rock(at(cx, cy + 1)) || !rock(at(cx, cy - 1))) continue;
      const roll = pick(cx, cy, 11);
      if (roll < 3) {
        let room = 0;
        while (room < 4 && at(cx, cy + 1 + room) === Cell.Empty) room++;
        const len = Math.min(room * 16 - 8, 10 + pick(cy, cx, 30));
        if (len > 6) root(g, cx * TILE + 3 + pick(cx, cy, 10), (cy + 1) * TILE - 2, len, pick(cx + 1, cy, 1000));
      } else if (roll === 5 && rock(at(cx - 1, cy)) && rock(at(cx + 1, cy)) && rock(at(cx + 2, cy)) && at(cx, cy + 1) === Cell.Empty && at(cx + 1, cy + 1) === Cell.Empty) {
        g.drawImage(m, MAIN.chunk[0] + 8, MAIN.chunk[1], 40, MAIN.chunk[3], cx * TILE - 4, (cy + 1) * TILE - 6, 40, MAIN.chunk[3]);
      }
    }
  return c;
}

/** Draws a source box mirrored left-right at (x, y). */
function flipped(g: CanvasRenderingContext2D, m: CanvasImageSource, sx: number, sy: number, w: number, h: number, x: number, y: number) {
  g.save();
  g.translate(x + w, y);
  g.scale(-1, 1);
  g.drawImage(m, sx, sy, w, h, 0, 0, w, h);
  g.restore();
}

/**
 * Holds up a beam running from cell c0 to c1 on row cy: wooden posts on T-brackets down to the rock below when it's
 * close, otherwise two chains up to the rock above. A beam with neither just floats, as the old ones did.
 */
function supports(g: CanvasRenderingContext2D, m: CanvasImageSource, grid: Grid, c0: number, c1: number, cy: number) {
  const n = c1 - c0 + 1;
  const cols = n >= 6 ? [c0 + 1, c1 - 1] : [Math.floor((c0 + c1) / 2)];
  const reach = (cx: number, dir: 1 | -1) => {
    for (let k = 1; k <= 7; k++) {
      const cell = cellAt(grid, cx, cy + dir * k);
      if (cell === Cell.Rock) return k;
      if (cell !== Cell.Empty) return 0;
    }
    return 0;
  };
  const downs = cols.map(cx => reach(cx, 1));
  if (downs.every(k => k > 1)) {
    for (const [i, cx] of cols.entries()) {
      const x = cx * TILE, top = cy * TILE + 9, bottom = (cy + downs[i]) * TILE + 4;
      for (let y = top + 12; y < bottom; y += 16) g.drawImage(m, MAIN.post[0], MAIN.post[1], 16, Math.min(16, bottom - y), x, y, 16, Math.min(16, bottom - y));
      g.drawImage(m, MAIN.bracket[0], MAIN.bracket[1], MAIN.bracket[2], MAIN.bracket[3], x - 16, top, MAIN.bracket[2], MAIN.bracket[3]);
    }
    return;
  }
  const hangs = [c0, c1].map(cx => reach(cx, -1));
  if (hangs.every(k => k > 0)) [c0, c1].forEach((cx, i) => chain(g, cx * TILE + 8, (cy - hangs[i] + 1) * TILE, cy * TILE + 2));
}

/** A thin root hanging from the rock, swaying a pixel or two as it goes down, with a few moss leaves. */
function root(g: CanvasRenderingContext2D, x0: number, y0: number, len: number, seed: number) {
  let x = x0;
  for (let y = 0; y < len; y++) {
    if (y % 5 === 4) x += ((seed >> (y % 8)) & 1) * 2 - 1;
    const thick = y < len * 0.4 ? 2 : 1;
    g.fillStyle = "#2a1d18";
    g.fillRect(x, y0 + y, thick, 1);
    if (thick === 2) { g.fillStyle = "#5a4134"; g.fillRect(x, y0 + y, 1, 1); }
    if (y > 3 && (y * 7 + seed) % 9 === 0) {
      g.fillStyle = y % 2 ? "#3f5a36" : "#56733f";
      g.fillRect(x + (y % 2 ? 1 : -2), y0 + y, 2, 1);
      g.fillRect(x + (y % 2 ? 2 : -3), y0 + y + 1, 1, 1);
    }
  }
}

/** A hanging iron chain, link by link. */
function chain(g: CanvasRenderingContext2D, x: number, y0: number, y1: number) {
  for (let y = y0, k = 0; y < y1; y += 3, k++) {
    g.fillStyle = "#1c1519";
    g.fillRect(x - (k % 2 ? 1 : 2), y, k % 2 ? 2 : 4, 4);
    g.fillStyle = k % 2 ? "#6e5d5a" : "#4a3d3d";
    g.fillRect(x - (k % 2 ? 0 : 1), y + 1, k % 2 ? 1 : 2, 2);
  }
}

/**
 * Just the edges you can stand on, cut from a drawn map: laid faintly over the dark so every ledge can be made out
 * from below, however far the lantern is.
 */
export function drawLips(grid: Grid, terrain: HTMLCanvasElement): HTMLCanvasElement {
  const c = canvas(terrain.width, terrain.height), g = c.getContext("2d")!;
  for (let cy = 0; cy < grid.h; cy++)
    for (let cx = 0; cx < grid.w; cx++) {
      const cell = cellAt(grid, cx, cy), x = cx * TILE, y = cy * TILE;
      if (cell === Cell.Plank) g.drawImage(terrain, x, y, TILE, 5, x, y, TILE, 5);
      else if (rock(cell) && !rock(cellAt(grid, cx, cy - 1))) g.drawImage(terrain, x, y - 1, TILE, 6, x, y - 1, TILE, 6);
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

/** The trunk's back wall at art size, `w` wide, repeating every returned height going up. Fully lit: the game darkens it. */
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
  // old scaffold frames bolted to the trunk wall, deep in the shade
  const m = art.main as CanvasImageSource;
  for (let k = 0; k < 3; k++) {
    const [sx, sy, fw, fh] = MAIN.frames[pick(k, 3, MAIN.frames.length)];
    const fx = k === 1 ? w - left - fw - 20 : left + 30 + pick(k, 9, Math.max(1, w / 2 - fw - 40));
    g.globalAlpha = 0.55;
    g.drawImage(m, sx, sy, fw, fh, fx, k * 112 + 20, fw, fh);
    g.globalAlpha = 1;
  }
  // the sheet is painted for the dark: added to itself, so the lantern has stone to bring out
  const copy = canvas(w, h);
  copy.getContext("2d")!.drawImage(c, 0, 0);
  g.globalCompositeOperation = "lighter";
  g.globalAlpha = 0.9;
  g.drawImage(copy, 0, 0);
  // and its red paint faded, which would shout "danger" in the light
  const data = g.getImageData(0, 0, w, h), px = data.data;
  for (let i = 0; i < px.length; i += 4) {
    const calm = (px[i + 1] + px[i + 2]) / 2;
    if (px[i] > calm * 1.7) px[i] = calm * 1.7 + (px[i] - calm * 1.7) * 0.15;
  }
  g.putImageData(data, 0, 0);
  return c;
}
