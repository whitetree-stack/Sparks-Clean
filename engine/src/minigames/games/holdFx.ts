// Hold the Light's own effects, beside the platformers' (platformer/fx.ts): one-row strips from Ryan's effect packs
// (drops/minigames/hold_light/pixel_fx_*.png), played at the packs' 15 frames a second. A missing strip plays nothing.

import type { Img } from "../framework/draw";

/** Cell size, frames, and the spot in a cell that goes on (x, y): the middle, or the foot of what stands on the ground. */
const FX = {
  spawn: [64, 64, 17, 32, 32], // a ring of magic: something comes out of the storm's magic
  fire: [64, 64, 12, 32, 58], // a beacon's flame (loops)
  cureBack: [64, 64, 35, 32, 54], // a heart back: stars circling him, behind and in front
  cureFront: [64, 64, 35, 32, 54],
  shock: [140, 50, 7, 70, 46], // the big ones landing
  dust: [104, 24, 13, 52, 21],
  boom: [128, 128, 13, 64, 100], // a big one popping
  boom2: [128, 128, 13, 64, 70], // fireworks
  bolt: [64, 128, 8, 32, 122], // Sky Lightning
  ice: [64, 64, 16, 32, 32], // the Frost Ring
  blizzard: [192, 192, 50, 96, 96], // Deep Freeze
  swirl: [96, 96, 52, 48, 88], // a beacon stone lit
  power: [48, 80, 12, 24, 52], // a power picked
  spikes: [160, 128, 32, 80, 122], // Uncle Ryan's biggest stone
  fireburst: [64, 64, 16, 32, 32],
  trail: [32, 16, 10, 16, 14], // running on a path
  wind: [192, 192, 31, 96, 96], // Dad's warm wind
} as const satisfies Record<string, readonly [w: number, h: number, n: number, ax: number, ay: number]>;
export type HoldFxName = keyof typeof FX;
export type HoldFxSheets = Partial<Record<HoldFxName, Img>>;

export async function loadHoldFx(image: (name: string) => Promise<Img | null>): Promise<HoldFxSheets> {
  const names = Object.keys(FX) as HoldFxName[];
  const imgs = await Promise.all(names.map((n) => image(`minigames/hold_light/pixel_fx_${n.replace(/[A-Z]/, (c) => `_${c.toLowerCase()}`)}`)));
  return Object.fromEntries(names.map((n, i) => [n, imgs[i]]).filter(([, i]) => i)) as HoldFxSheets;
}

interface Playing { name: HoldFxName; x: number; y: number; t: number; scale: number; alpha: number; under: boolean; on?: { x: number; y: number } }

export class HoldFx {
  private list: Playing[] = [];
  private readonly sheets: HoldFxSheets;
  constructor(sheets: HoldFxSheets) {
    this.sheets = sheets;
  }

  /** `on`: moves with him (x and y are then from his feet). `under`: on the ground, below everyone. */
  play(name: HoldFxName, x: number, y: number, { scale = 1, delay = 0, alpha = 1, under = false, on }: { scale?: number; delay?: number; alpha?: number; under?: boolean; on?: { x: number; y: number } } = {}): void {
    if (this.sheets[name] && this.list.length < 80) this.list.push({ name, x, y, t: -delay, scale, alpha, under, on });
  }

  update(dt: number): void {
    this.list = this.list.filter((p) => (p.t += dt) * 15 < FX[p.name][2]);
  }

  draw(g: CanvasRenderingContext2D, under: boolean): void {
    for (const p of this.list) if (p.t >= 0 && p.under === under) this.frame(g, p.name, p.t, p.x + (p.on?.x ?? 0), p.y + (p.on?.y ?? 0), p.scale, p.alpha);
  }

  /** One moment of an effect; past its end it starts over. */
  frame(g: CanvasRenderingContext2D, name: HoldFxName, t: number, x: number, y: number, scale = 1, alpha = 1): void {
    const img = this.sheets[name];
    if (!img) return;
    const [w, h, n, ax, ay] = FX[name], f = Math.floor(t * 15) % n;
    g.globalAlpha = alpha;
    g.drawImage(img as CanvasImageSource, f * w, 0, w, h, Math.round(x - ax * scale), Math.round(y - ay * scale), w * scale, h * scale);
    g.globalAlpha = 1;
  }
}
