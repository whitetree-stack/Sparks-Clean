// Skybridge Crossing's own extras from Ryan's pixel packs (drops/minigames/skybridge/pixel_sky_*.png; credit "Pixel Art
// Assets - Will Tice / unTied Games"): a glint for each gem, the swirl of light in the beacon gate, and the little spinning gems themselves, laid out along the bridges and over the gaps. The effects
// every platformer shares are in ../platformer/fx.ts.

import type { Img } from "../framework/draw";
import { Cell, cellAt, TILE } from "../platformer/physics";
import type { Parsed } from "./skybridgeLevels";

type G2 = CanvasRenderingContext2D;

/** Cell size, frames, frames a row, and the point of the cell that goes on (x, y). */
const SHEETS = {
  glint: { w: 16, h: 16, n: 17, cols: 17, ax: 8, ay: 8 },
  swirl: { w: 96, h: 96, n: 52, cols: 9, ax: 48, ay: 93 },
  gems: { w: 16, h: 16, n: 7, cols: 7, ax: 8, ay: 8 },
} as const;
type SkyFxName = keyof typeof SHEETS;
export type SkyFxArt = Partial<Record<SkyFxName, Img>>;
const FPS = 15;

export async function loadSkyFx(image: (name: string) => Promise<Img | null>): Promise<SkyFxArt> {
  const names = Object.keys(SHEETS) as SkyFxName[];
  const imgs = await Promise.all(names.map((n) => image(`minigames/skybridge/pixel_sky_${n}`)));
  return Object.fromEntries(names.map((n, i) => [n, imgs[i]]).filter(([, i]) => i)) as SkyFxArt;
}

export class SkyFx {
  private list: { name: SkyFxName; x: number; y: number; t: number; flip: boolean }[] = [];
  constructor(private art: SkyFxArt) {}

  play(name: SkyFxName, x: number, y: number, flip = false): void {
    if (this.art[name]) this.list.push({ name, x, y, t: 0, flip });
  }

  update(dt: number): void {
    this.list = this.list.filter((p) => (p.t += dt) * FPS < SHEETS[p.name].n);
  }

  /** In art px. */
  draw(g: G2): void {
    for (const p of this.list) this.frame(g, p.name, p.t, p.x, p.y, 0, p.flip);
  }

  /** One frame of a sheet at time `t`, for things that loop. */
  frame(g: G2, name: SkyFxName, t: number, x: number, y: number, row = 0, flip = false): void {
    const img = this.art[name], s = SHEETS[name];
    if (!img) return;
    const f = Math.floor(t * FPS) % s.n;
    g.save();
    g.translate(Math.round(x), Math.round(y));
    if (flip) g.scale(-1, 1);
    g.drawImage(img as CanvasImageSource, (f % s.cols) * s.w, (row + Math.floor(f / s.cols)) * s.h, s.w, s.h, -s.ax, -s.ay, s.w, s.h);
    g.restore();
  }
}

// --- gems ------------------------------------------------------------------------------------------------------------------

export interface Gem { x: number; y: number; colour: number; got: boolean }
/** This many gems give a heart back (the same as The Climb's coins). */
export const GEMS_A_HEART = 25;

/** Lay gems out along a stretch: a row over every bridge, an arc over each gap between two crags, a few along each ride. */
export function layGems(L: Parsed): Gem[] {
  const g = L.grid, out: Gem[] = [];
  const at = (cx: number, cy: number) => cellAt(g, cx, cy);
  const solid = (cx: number, cy: number) => at(cx, cy) !== Cell.Empty;
  const busy = [...L.shards, ...L.posts, L.gate, L.start];
  const add = (x: number, y: number, colour: number) => {
    if (solid(Math.floor(x / TILE), Math.floor(y / TILE))) return;
    if (busy.some((b) => Math.abs(b.x - x) < 22 && Math.abs(b.y - y) < 40) || out.some((o) => Math.hypot(o.x - x, o.y - y) < 14)) return;
    out.push({ x, y, colour: colour % 6, got: false });
  };
  let n = 0;
  for (let cy = 1; cy < g.h; cy++)
    for (let cx = 0; cx < g.w; cx++) {
      const c = at(cx, cy);
      if (c === Cell.Empty || solid(cx, cy - 1) || at(cx - 1, cy) === c) continue;
      let end = cx;
      while (at(end + 1, cy) === c && !solid(end + 1, cy - 1)) end++;
      const mid = ((cx + end + 1) * TILE) / 2, w = end - cx + 1;
      if (c !== Cell.Rock) {
        // bridges: a gem a tile, but for the ends
        const count = w >= 10 ? 8 : w >= 5 ? w - 2 : w >= 3 ? 2 : 0;
        for (let i = 0; i < count; i++) add(mid + (i - (count - 1) / 2) * 18, cy * TILE - 14, n);
        if (count) n++;
      } else {
        // the gap on the right, if the next top is near enough to jump and nothing hangs between
        for (let gap = 3; gap <= 6; gap++) {
          let next = -1;
          for (let y = cy - 3; y <= cy + 3; y++) if (at(end + 1 + gap, y) === Cell.Rock && !solid(end + 1 + gap, y - 1) && !solid(end + gap, y)) next = y;
          let clear = true;
          for (let x = end + 1; x <= end + gap && clear; x++) for (let y = cy - 4; y <= cy + 3; y++) if (solid(x, y)) clear = false;
          if (next < 0 || !clear) continue;
          for (let i = 0; i < 4; i++) add((end + 1 + ((i + 1) * gap) / 5) * TILE, ((cy + next) / 2) * TILE - 34 - (i % 3 ? 8 : 0), n);
          n++;
          break;
        }
      }
      cx = end;
    }
  for (const t of L.tracks) {
    for (let i = 1; i <= 3; i++) {
      const k = t.lo + ((t.hi - t.lo) * i) / 4;
      if (t.axis === "x") add(k + t.w / 2, t.y - 16, n);
      else add(t.x + t.w / 2, k - 16, n);
    }
    n++;
  }
  return out;
}
