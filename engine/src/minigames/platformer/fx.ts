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
  // Hold the Light's powers
  zap: { w: 48, h: 48, n: 10 }, // lightning burst: Chain Zap landing
  magic: { w: 48, h: 48, n: 10 }, // magic orb burst: a firework bursting
  hitBlue: { w: 32, h: 32, n: 7, file: "hitblue" }, // small blue impact: a dart or star connecting
  sparkleGreen: { w: 32, h: 32, n: 18, file: "sparkleg" },
  sparkleRed: { w: 32, h: 32, n: 17, file: "sparkler" },
  charge: { w: 48, h: 48, n: 12 }, // charge-up loop
  shield: { w: 64, h: 64, n: 18 }, // shield up: the Guard Shield blocking a bump
  notes: { w: 64, h: 64, n: 17 }, // music notes: the Crystal Song
  // Ryan's critter pops (pixel_fx_pop.png): the small bursts, one row per colour, from y 544
  popBlue: { w: 32, h: 32, n: 7, file: "pop", y: 544 },
  popGreen: { w: 32, h: 32, n: 7, file: "pop", y: 576 },
  popOrange: { w: 32, h: 32, n: 7, file: "pop", y: 608 },
  popPink: { w: 32, h: 32, n: 7, file: "pop", y: 640 },
  popRed: { w: 32, h: 32, n: 7, file: "pop", y: 672 },
  popPurple: { w: 32, h: 32, n: 7, file: "pop", y: 704 },
  popGold: { w: 32, h: 32, n: 7, file: "pop", y: 736 },
  // Ryan's new packs (2026-12-23)
  land: { w: 52, h: 12, n: 10 }, // dust thrown out both ways: a landing, or a kick off a wall (turned on its side)
  dash: { w: 64, h: 32, n: 9 }, // dust kicked up behind a running start
  toon: { w: 48, h: 48, n: 8 }, // comic impact: a stomp
  glint: { w: 32, h: 32, n: 14 }, // gold sparkle: a coin picked up
  cureBack: { w: 64, h: 64, n: 35, file: "cureback" }, // green healing light, the half behind the hero
  cureFront: { w: 64, h: 64, n: 35, file: "curefront" }, // and the half in front
  hatch: { w: 32, h: 32, n: 17 }, // violet summoning puff: a spider's egg opening
  boltpop: { w: 32, h: 32, n: 7 }, // a gazer's spark hitting rock
  firework: { w: 96, h: 96, n: 15 },
  party: { w: 128, h: 128, n: 34, cols: 16 }, // streamers
  clear: { w: 256, h: 96, n: 44, cols: 8 }, // the word CLEAR!
} as const satisfies Record<string, { w: number; h: number; n: number; file?: string; y?: number; cols?: number }>;
const fileOf = (n: FxName): string => ("file" in FX[n] ? (FX[n] as { file: string }).file : n);
const rowOf = (n: FxName): number => ("y" in FX[n] ? (FX[n] as { y: number }).y : 0);
/** Long strips are wrapped into rows of this many cells: a handheld's largest texture is 4096 px. */
const colsOf = (n: FxName): number => ("cols" in FX[n] ? (FX[n] as { cols: number }).cols : Infinity);
export type FxName = keyof typeof FX;
/** Loops the games draw themselves: the blue gem's icon, the same gem turning, and a spinning coin. */
const LOOPS = ["gem", "gemspin", "coin"] as const;
export type FxSheets = Partial<Record<FxName | (typeof LOOPS)[number], Img>>;
const FPS = 15;

/** Every sheet that's there, and the loops (LOOPS): the gem 32 px, turning in 7 frames; the coin 16 px, in 14. */
export async function loadFx(image: (name: string) => Promise<Img | null>): Promise<FxSheets> {
  const names = [...(Object.keys(FX) as FxName[]), ...LOOPS];
  // several effects can share one sheet: load each file once
  const files = new Map<string, Promise<Img | null>>();
  const load = (f: string) => files.get(f) ?? files.set(f, image(`minigames/fx/pixel_fx_${f}`)).get(f)!;
  const imgs = await Promise.all(names.map((n) => load(n in FX ? fileOf(n as FxName) : n)));
  return Object.fromEntries(names.map((n, i) => [n, imgs[i]]).filter(([, i]) => i)) as FxSheets;
}

interface Playing {
  name: FxName;
  x: number;
  y: number;
  t: number;
  flip: boolean;
  scale: number;
  /** Turned by this many radians about its centre (a directional splash following what hit). */
  angle: number;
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
   * it behind the hero; `angle` turns it (radians, clockwise on screen). False if its sheet is missing (use the
   * fallback).
   */
  play(name: FxName, x: number, y: number, opts: { flip?: boolean; delay?: number; scale?: number; back?: boolean; angle?: number } = {}): boolean {
    if (!this.sheets[name]) return false;
    this.list.push({ name, x, y, t: -(opts.delay ?? 0), flip: !!opts.flip, scale: opts.scale ?? 1, back: !!opts.back, angle: opts.angle ?? 0 });
    return true;
  }

  update(dt: number): void {
    this.list = this.list.filter((p) => (p.t += dt) * FPS < FX[p.name].n);
  }

  /** The effects in front of the hero, or (`back`) the ones behind him. */
  draw(g: CanvasRenderingContext2D, back = false): void {
    for (const p of this.list) {
      if (p.t < 0 || p.back !== back) continue;
      const { w, h } = FX[p.name], f = Math.floor(p.t * FPS), cols = colsOf(p.name), dw = w * p.scale, dh = h * p.scale;
      g.save();
      g.translate(Math.round(p.x), Math.round(p.y));
      if (p.angle) g.rotate(p.angle);
      if (p.flip) g.scale(-1, 1);
      g.drawImage(this.sheets[p.name] as CanvasImageSource, (cols < Infinity ? f % cols : f) * w, rowOf(p.name) + Math.floor(f / cols) * h, w, h, -Math.round(dw / 2), -Math.round(dh / 2), dw, dh);
      g.restore();
    }
  }
}
