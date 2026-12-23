// Hold the Light's critters: what each kind is like, and its pictures. The old eight come from the Climb's and the
// Skybridge's sheets; the rest are from Ryan's monster packs (drops/minigames/hold_light/pixel_*.png, one row of
// same-size frames per file; credit: "Pixel Art Assets - Will Tice / unTied Games"). None is ever hurt: they pop.

import { canvas, type Img } from "../framework/draw";
import type { FxName } from "../platformer/fx";
import { loadFoeSprites, type Anim } from "./climbFoes";
import type { Kind } from "./holdWaves";

export interface KindInfo {
  hp: number;
  speed: number;
  /** Size, from its middle; and how high its middle is above its feet. */
  r: number;
  mid: number;
  /** Flies over trees, rocks and walls. */
  fly: boolean;
  /** What it pops in, the motes it drops, the wave stage it first comes in, and how often. */
  pop: FxName;
  motes: number;
  from: number;
  weight: number;
  /** One of the big ones: hard to push, a bar over its head, and it leaves a hoard. */
  boss?: boolean;
  /** Never moves. */
  still?: boolean;
}

export const KINDS: Record<Kind, KindInfo> = {
  rat: { hp: 1, speed: 30, r: 7, mid: 5, fly: false, pop: "popOrange", motes: 1, from: 0, weight: 3 },
  bat: { hp: 1, speed: 40, r: 6, mid: 14, fly: true, pop: "popPurple", motes: 1, from: 0, weight: 2 },
  mite: { hp: 2, speed: 27, r: 6, mid: 5, fly: false, pop: "popRed", motes: 1, from: 1, weight: 1.5 },
  slime: { hp: 3, speed: 34, r: 8, mid: 5, fly: false, pop: "popGreen", motes: 2, from: 1, weight: 1.5 },
  flapper: { hp: 1.5, speed: 46, r: 6, mid: 14, fly: true, pop: "popGreen", motes: 1, from: 2, weight: 2 },
  biter: { hp: 6, speed: 21, r: 10, mid: 5, fly: false, pop: "popGreen", motes: 3, from: 2, weight: 1 },
  zapper: { hp: 3, speed: 24, r: 13, mid: 14, fly: true, pop: "popPink", motes: 2, from: 3, weight: 1 },
  imp: { hp: 4, speed: 30, r: 12, mid: 14, fly: true, pop: "popRed", motes: 3, from: 3, weight: 1 },
  // a jack-o'-lantern that hops
  pumpkin: { hp: 2, speed: 34, r: 8, mid: 10, fly: false, pop: "popOrange", motes: 1, from: 1, weight: 2 },
  // a purple crab that dashes, stops, and dashes again
  skitter: { hp: 1, speed: 62, r: 7, mid: 6, fly: false, pop: "popPurple", motes: 1, from: 1, weight: 1.5 },
  // a blob round a little skull: it melts when popped, and pulls itself together again unless he pops the skull too
  goo: { hp: 3, speed: 25, r: 11, mid: 10, fly: false, pop: "popBlue", motes: 2, from: 2, weight: 1.5 },
  // rises out of the ground close by
  mud: { hp: 5, speed: 20, r: 11, mid: 16, fly: false, pop: "popOrange", motes: 3, from: 2, weight: 1 },
  // a ghost that winks out and comes back nearer
  spirit: { hp: 3, speed: 27, r: 11, mid: 20, fly: true, pop: "popGreen", motes: 2, from: 3, weight: 1 },
  crab: { hp: 7, speed: 20, r: 11, mid: 8, fly: false, pop: "popBlue", motes: 3, from: 3, weight: 0.8 },
  // a nest: skitters keep crawling out of it until he pops it
  nest: { hp: 14, speed: 0, r: 12, mid: 12, fly: false, pop: "popGreen", motes: 0, from: 99, weight: 0, boss: true, still: true },
  // the big two
  king: { hp: 42, speed: 0, r: 22, mid: 24, fly: false, pop: "popOrange", motes: 0, from: 99, weight: 0, boss: true },
  mantis: { hp: 48, speed: 36, r: 20, mid: 24, fly: false, pop: "popGreen", motes: 0, from: 99, weight: 0, boss: true },
};
export const KIND_LIST = Object.keys(KINDS) as Kind[];

/** Strips: file, cell size, frames, frames a second, and the spot in a cell that stands on the ground. */
type Strip = [file: string, w: number, h: number, n: number, fps: number, ax: number, ay: number];
const STRIPS: Partial<Record<Kind, Record<string, Strip>>> = {
  pumpkin: { idle: ["pumpkin_idle", 32, 32, 8, 12, 16, 31], jump: ["pumpkin_jump", 32, 32, 14, 15, 16, 31] },
  skitter: { idle: ["skitter_idle", 32, 16, 10, 12, 16, 15], move: ["skitter_move", 32, 16, 8, 18, 16, 15] },
  goo: { move: ["goo_move", 48, 34, 8, 11, 24, 33], melt: ["goo_dissolve", 48, 34, 22, 20, 24, 33], bare: ["goo_exposed", 48, 34, 8, 12, 24, 33], mend: ["goo_reform", 48, 34, 35, 20, 24, 33] },
  mud: { rise: ["mud_appear", 48, 48, 6, 10, 24, 47], move: ["mud_move", 48, 48, 10, 10, 24, 47], sink: ["mud_sink", 48, 48, 6, 10, 24, 47] },
  spirit: { idle: ["spirit_idle", 50, 50, 7, 12, 25, 41], out: ["spirit_warp_out", 50, 50, 9, 15, 25, 41], in: ["spirit_warp_in", 50, 50, 9, 15, 25, 41] },
  crab: { move: ["crab_move", 48, 24, 8, 12, 24, 23] },
  nest: { idle: ["nest_idle", 50, 40, 10, 10, 25, 38], hatch: ["nest_hatch", 50, 40, 17, 15, 25, 38] },
  king: { idle: ["king_idle", 64, 64, 8, 12, 32, 62], jump: ["king_jump", 64, 64, 14, 15, 32, 62] },
  mantis: { move: ["mantis_move", 128, 64, 8, 12, 58, 63], attack: ["mantis_attack", 128, 64, 20, 18, 58, 63], idle: ["mantis_idle", 128, 64, 13, 12, 58, 63] },
};

/** The Skybridge's older critters: cell size, foot, and row and frames of the move they use here. */
const SKY: [Kind, string, number, number, number, number, Record<string, [row: number, n: number, fps: number]>][] = [
  ["flapper", "pixel_foe_flyer", 64, 64, 30, 32, { fly: [0, 16, 14] }],
  ["mite", "pixel_foe_bug", 32, 18, 16, 18, { walk: [2, 8, 10] }],
  ["biter", "pixel_foe_bush", 52, 48, 27, 40, { walk: [4, 6, 10] }],
  ["zapper", "pixel_foe_eye", 96, 96, 47, 40, { zap: [0, 11, 12], idle: [1, 20, 10] }],
];

export type HoldFoeArt = Partial<Record<Kind, Record<string, Anim>>>;

/** A thin bright edge round every frame, for critters as dark as the woods at night. */
function rim(a: Anim, col: string): Anim {
  const frames = a.frames.map((f) => {
    const c = canvas(f.width + 2, f.height + 2), g = c.getContext("2d")!;
    for (const [dx, dy] of [[0, 1], [2, 1], [1, 0], [1, 2]]) g.drawImage(f as CanvasImageSource, dx, dy);
    g.globalCompositeOperation = "source-in";
    g.fillStyle = col;
    g.fillRect(0, 0, c.width, c.height);
    g.globalCompositeOperation = "source-over";
    g.drawImage(f as CanvasImageSource, 1, 1);
    return c;
  });
  return { ...a, frames, ax: a.ax + 1, ay: a.ay + 1 };
}

export async function loadHoldFoes(image: (name: string) => Promise<Img | null>): Promise<HoldFoeArt> {
  const out: HoldFoeArt = {};
  const row = (img: Img, w: number, h: number, n: number, y: number, fps: number, ax: number, ay: number): Anim => ({
    fps, ax, ay,
    frames: Array.from({ length: n }, (_, i) => {
      const c = canvas(w, h);
      c.getContext("2d")!.drawImage(img as CanvasImageSource, i * w, y * h, w, h, 0, 0, w, h);
      return c;
    }),
  });
  await Promise.all([
    loadFoeSprites(image).then((c) => {
      if (c.beetle) out.rat = c.beetle;
      if (c.bat) out.bat = { fly: rim(c.bat.fly, "#a98be0") };
      if (c.hopper) out.slime = c.hopper;
      if (c.gust) out.imp = c.gust;
    }),
    ...SKY.map(async ([kind, file, w, h, ax, ay, anims]) => {
      const img = await image(`minigames/skybridge/${file}`);
      if (img) out[kind] = Object.fromEntries(Object.entries(anims).map(([k, [y, n, fps]]) => [k, row(img, w, h, n, y, fps, ax, ay)]));
    }),
    ...(Object.keys(STRIPS) as Kind[]).map(async (kind) => {
      const list = Object.entries(STRIPS[kind]!);
      const imgs = await Promise.all(list.map(([, s]) => image(`minigames/hold_light/pixel_${s[0]}`)));
      if (imgs.every((i) => i)) out[kind] = Object.fromEntries(list.map(([k, [, w, h, n, fps, ax, ay]], i) => [k, row(imgs[i]!, w, h, n, 0, fps, ax, ay)]));
    }),
  ]);
  return out;
}
