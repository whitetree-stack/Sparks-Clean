// The boys as side-view pixel heroes, from Ryan's old-build animation sheets (drops/minigames/climb/pixel_<who>.png:
// 23 x 25 cells of 128 px, one animation per row, facing right). Only the rows the platformer uses are cut out, and
// their colours are swapped exactly (the sheets use a handful of flat colours) to the boys' schemes: Tristan black and
// red, Henry blue and gold.

import { canvas, type Img } from "../framework/draw";
import type { Player } from "../framework/types";

export type Anim = "idle" | "run" | "rise" | "apex" | "fall" | "land" | "wall" | "kick" | "grab" | "climb" | "hurt" | "slash" | "shine";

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
  hurt: { row: 23, frames: [0, 1, 2, 3, 4, 5] },
  slash: { row: 17, frames: [0, 1, 2] },
  // Henry holds the lantern up: the arm-out frames of the throw row, with the light drawn by the game
  shine: { row: 20, frames: [3, 3, 3] },
};

/** Exact colour swaps, from the sheet to the boy's scheme. Skin and hair stay as drawn. */
const RECOLOUR: Record<Player, Record<string, string>> = {
  tristan: { "#ac2847": "#c0141c", "#6b2643": "#760c12", "#3f1e41": "#3a0a0e", "#dab163": "#dc9a58" },
  henry: { "#e5efef": "#a9d4f5", "#bac9cd": "#6aa8de", "#8d99a4": "#3b78b8", "#696f80": "#25507f", "#c4c6b8": "#8fbfe6" },
};

export type HeroArt = Record<Anim, HTMLCanvasElement[]>;

const hex = (s: string) => [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16));

export function cutHero(sheet: Img, who: Player): HeroArt {
  const anims = Object.keys(ROWS) as Anim[];
  const strip = canvas(CELL * 12, CELL * anims.length);
  const g = strip.getContext("2d", { willReadFrequently: true })!;
  anims.forEach((a, i) => {
    const { row, frames } = ROWS[a];
    frames.forEach((f, k) => g.drawImage(sheet as CanvasImageSource, f * CELL, row * CELL, CELL, CELL, k * CELL, i * CELL, CELL, CELL));
  });
  // swap the colours in one pass
  const data = g.getImageData(0, 0, strip.width, strip.height);
  const px = data.data;
  const swaps = new Map<number, number[]>();
  for (const [from, to] of Object.entries(RECOLOUR[who])) {
    const [r, gg, b] = hex(from);
    swaps.set((r << 16) | (gg << 8) | b, hex(to));
  }
  for (let i = 0; i < px.length; i += 4) {
    if (!px[i + 3]) continue;
    const to = swaps.get((px[i] << 16) | (px[i + 1] << 8) | px[i + 2]);
    if (to) [px[i], px[i + 1], px[i + 2]] = to;
  }
  g.putImageData(data, 0, 0);
  const out = {} as HeroArt;
  anims.forEach((a, i) => {
    out[a] = ROWS[a].frames.map((_, k) => {
      const c = canvas(CELL, CELL);
      c.getContext("2d")!.drawImage(strip, k * CELL, i * CELL, CELL, CELL, 0, 0, CELL, CELL);
      return c;
    });
  });
  return out;
}

/**
 * Draws one frame with the cell point `anchor` at (x, y) in art pixels, facing right (1) or left (-1). The caller has
 * already scaled the context to art pixels with smoothing off.
 */
export function drawHero(g: CanvasRenderingContext2D, frame: HTMLCanvasElement, x: number, y: number, facing: 1 | -1, anchor = FEET, alpha = 1): void {
  g.save();
  g.globalAlpha = alpha;
  g.translate(Math.round(x), Math.round(y));
  g.scale(facing, 1);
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
