// Pixel effects for the platformers, from the Super Pixel Effects Gigapack (credit: "Super Pixel Effects Gigapack -
// Will Tice / unTied Games"). Each is a strip of same-size cells played once at the pack's 15 fps, drawn in art px so
// it sits on the same pixel grid as the boys and critters. Sheets live in drops/minigames/fx/pixel_fx_<name>.png; a
// missing sheet just plays nothing, and callers keep their old dots as the fallback.

import type { Img } from "../framework/draw";

/** Cell size and frame count, from the pack's asset list (not every cell is square). */
export const FX = {
  smoke: { w: 32, h: 32, n: 21 }, // directional smoke burst: a critter shooed
  puff: { w: 32, h: 32, n: 10 }, // symmetrical smoke burst: a critter back home
  hit: { w: 70, h: 25, n: 7 }, // directional impact 002: the Cutter connecting
  stomp: { w: 40, h: 40, n: 5 }, // directional impact 004: a bounce off a critter's back
  flare: { w: 128, h: 72, n: 9 }, // round light burst: Henry's lantern
  ring: { w: 48, h: 48, n: 7 }, // symmetrical impact 003: the lantern's ring
  sparkle: { w: 32, h: 32, n: 14 }, // round sparkle burst 001 (blue): a shard picked up
  warp: { w: 64, h: 64, n: 12 }, // sci-fi warp 003: back on the last safe spot
  alert: { w: 40, h: 40, n: 14 }, // symbol alert 001: a critter about to act
  heart: { w: 64, h: 64, n: 23 }, // round heart burst: a heart back
} as const;
export type FxName = keyof typeof FX;
export type FxSheets = Partial<Record<FxName | "gem", Img>>;
const FPS = 15;

/** Every sheet that's there, plus the blue gem icon (32 px, from the item icon set) for the Climb's light shard. */
export async function loadFx(image: (name: string) => Promise<Img | null>): Promise<FxSheets> {
  const names = [...(Object.keys(FX) as FxName[]), "gem" as const];
  const imgs = await Promise.all(names.map((n) => image(`minigames/fx/pixel_fx_${n}`)));
  return Object.fromEntries(names.map((n, i) => [n, imgs[i]]).filter(([, i]) => i)) as FxSheets;
}

interface Playing {
  name: FxName;
  x: number;
  y: number;
  t: number;
  flip: boolean;
  scale: number;
  /** Drawn behind the hero (the lantern's flash). */
  back: boolean;
}

/** Effects playing now, in art px. */
export class FxPlayer {
  private list: Playing[] = [];
  constructor(private sheets: FxSheets) {}

  has(name: FxName): boolean {
    return !!this.sheets[name];
  }

  /**
   * Play `name` centred on (x, y); `delay` s before it starts; `scale` 0.5 halves it (still crisp at 4x); `back` puts
   * it behind the hero. False if its sheet is missing (use the fallback).
   */
  play(name: FxName, x: number, y: number, opts: { flip?: boolean; delay?: number; scale?: number; back?: boolean } = {}): boolean {
    if (!this.sheets[name]) return false;
    this.list.push({ name, x, y, t: -(opts.delay ?? 0), flip: !!opts.flip, scale: opts.scale ?? 1, back: !!opts.back });
    return true;
  }

  update(dt: number): void {
    this.list = this.list.filter((p) => (p.t += dt) * FPS < FX[p.name].n);
  }

  /** The effects in front of the hero, or (`back`) the ones behind him. */
  draw(g: CanvasRenderingContext2D, back = false): void {
    for (const p of this.list) {
      if (p.t < 0 || p.back !== back) continue;
      const { w, h } = FX[p.name], f = Math.floor(p.t * FPS), dw = w * p.scale, dh = h * p.scale;
      g.save();
      g.translate(Math.round(p.x), Math.round(p.y));
      if (p.flip) g.scale(-1, 1);
      g.drawImage(this.sheets[p.name] as CanvasImageSource, f * w, 0, w, h, -Math.round(dw / 2), -Math.round(dh / 2), dw, dh);
      g.restore();
    }
  }
}
