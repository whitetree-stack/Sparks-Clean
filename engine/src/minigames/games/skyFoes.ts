// Skybridge Crossing's critters, from Ryan's pixel sheets (drops/minigames/skybridge/pixel_foe_*.png), drawn in art px
// at the boys' pixel scale. All of them can be shooed with B and bounced off from above; none of them is ever hurt,
// they pop in a burst of colour and come home a while later.
//   flapper (s):     a green flier looping a figure of eight round its spot
//   mite (w):        a red crawler pacing its plank or ledge; it rears up and snaps when he's right in front of it
//   bush biter (b):  looks like a bush with eyes peeping out; when he comes close it jumps up, chomps and hides again
//   zapper (z):      a floating eye that turns to him and fires a slow spark along its row: jump it or shoo it

import { canvas, type Img } from "../framework/draw";
import type { FxName } from "../platformer/fx";
import { Cell, cellAt, P, TILE, type Body, type Grid } from "../platformer/physics";

export type SkyFoeKind = "flapper" | "mite" | "biter" | "zapper";

/** Tuning, in art px and seconds. */
export const SKY_FOES = {
  flapper: { loopX: 26, loopY: 12, w: 9, h: 8 },
  mite: { speed: 26, w: 10, h: 13, see: 30, snapFrom: 8, snapTo: 12, reach: 16, rest: 1.2 },
  biter: { see: 56, w: 14, h: 30, bite: [6, 9], reach: 22, rest: 1.4 },
  zapper: { bob: 3, w: 15, h: 13, see: 150, every: 3.2, fire: 8, muzzle: 46, bolt: 105, life: 2.6 },
  bounce: 245,
};

/** Where the frames are: cell size, rows (first frame column 0), fps, and the anchor in a cell. */
const SHEETS = {
  flapper: { file: "pixel_foe_flyer", w: 64, h: 64, ax: 30, ay: 32, anims: { fly: { row: 0, n: 16, fps: 14 } } },
  mite: { file: "pixel_foe_bug", w: 32, h: 18, ax: 16, ay: 18, anims: { snap: { row: 0, n: 16, fps: 16 }, idle: { row: 1, n: 12, fps: 10 }, walk: { row: 2, n: 8, fps: 10 } } },
  biter: {
    file: "pixel_foe_bush", w: 52, h: 48, ax: 27, ay: 40,
    anims: { rise: { row: 0, n: 7, fps: 14 }, bite: { row: 1, n: 13, fps: 14 }, sink: { row: 2, n: 7, fps: 14 }, hide: { row: 3, n: 30, fps: 8 }, walk: { row: 4, n: 6, fps: 10 } },
  },
  zapper: { file: "pixel_foe_eye", w: 96, h: 96, ax: 47, ay: 40, anims: { zap: { row: 0, n: 11, fps: 12 }, idle: { row: 1, n: 20, fps: 10 } } },
} as const;

/** The bush sits 4 px lower than the biter standing on its legs: frames with no legs drop to the ground line. */
const BUSH_DROP: Partial<Record<string, number[]>> = { rise: [4, 4, 4, 1, 0, 0, 0], sink: [0, 0, 0, 1, 4, 4, 4], hide: Array(30).fill(4) };

/** The pop each kind goes off in. */
const POP: Record<SkyFoeKind, FxName> = { flapper: "popGreen", mite: "popRed", biter: "popGreen", zapper: "popPink" };

export interface SkyAnim {
  frames: HTMLCanvasElement[];
  fps: number;
  ax: number;
  ay: number;
}
export type SkyFoeArt = Partial<Record<SkyFoeKind, Record<string, SkyAnim>>>;

export async function loadSkyFoes(image: (name: string) => Promise<Img | null>): Promise<SkyFoeArt> {
  const out: SkyFoeArt = {};
  await Promise.all(
    (Object.keys(SHEETS) as SkyFoeKind[]).map(async (kind) => {
      const s = SHEETS[kind];
      const img = await image(`minigames/skybridge/${s.file}`);
      if (!img) return;
      const set: Record<string, SkyAnim> = {};
      for (const [name, a] of Object.entries(s.anims) as [string, { row: number; n: number; fps: number }][]) {
        const drop = kind === "biter" ? BUSH_DROP[name] : undefined;
        const frames = Array.from({ length: a.n }, (_, i) => {
          const c = canvas(s.w, s.h);
          c.getContext("2d")!.drawImage(img as CanvasImageSource, i * s.w, a.row * s.h, s.w, s.h, 0, -(drop?.[i] ?? 0), s.w, s.h);
          return c;
        });
        set[name] = { frames, fps: a.fps, ax: s.ax, ay: s.ay };
      }
      out[kind] = set;
    }),
  );
  return out;
}

/** What the critters need from the game. */
export interface SkyFoeHost {
  body: Body;
  grid: Grid;
  speed: number;
  /** He can be hurt now (not blinking, not on his way back). */
  open(): boolean;
  hurt(from: number): void;
  /** Bounced off a critter's back. */
  bounced(x: number, y: number): void;
  /** Sent home with B or a bounce: the pop, a chime. */
  shooed(x: number, y: number, pop: FxName): void;
  /** Came back home. */
  home(x: number, y: number): void;
  sound(what: "snap" | "chomp" | "zap"): void;
}

interface Foe {
  kind: SkyFoeKind;
  x: number;
  y: number;
  hx: number;
  hy: number;
  lo: number;
  hi: number;
  dir: 1 | -1;
  /** Time in the current animation. */
  t: number;
  anim: string;
  /** Seconds left away (shooed), or 0. */
  away: number;
  /** Seconds before it can act again. */
  rest: number;
  /** The loop's clock, for fliers and the zapper's bob. */
  clock: number;
  fired: boolean;
}

interface Bolt {
  x: number;
  y: number;
  vx: number;
  life: number;
}

const box = (x0: number, y0: number, x1: number, y1: number) => ({ x0, y0, x1, y1 });
type Box = ReturnType<typeof box>;

export class SkyFoes {
  list: Foe[] = [];
  bolts: Bolt[] = [];

  constructor(
    spots: { kind: SkyFoeKind; x: number; y: number; lo?: number; hi?: number }[],
    private art: SkyFoeArt,
  ) {
    this.list = spots.map((s, i) => ({
      kind: s.kind, x: s.x, y: s.y, hx: s.x, hy: s.y, lo: s.lo ?? s.x, hi: s.hi ?? s.x, dir: i % 2 ? -1 : 1,
      t: 0, anim: s.kind === "flapper" ? "fly" : s.kind === "mite" ? "walk" : s.kind === "biter" ? "hide" : "idle",
      away: 0, rest: 0.5 + (i % 3) * 0.6, clock: i * 1.7, fired: false,
    }));
  }

  /** The box that hurts him and that B and a bounce hit, in art px. */
  bodyBox(f: Foe): Box {
    const K = SKY_FOES;
    switch (f.kind) {
      case "flapper": return box(f.x - K.flapper.w, f.y - K.flapper.h, f.x + K.flapper.w, f.y + K.flapper.h);
      case "mite": return box(f.x - K.mite.w, f.y - K.mite.h, f.x + K.mite.w, f.y);
      case "biter": return box(f.x - K.biter.w, f.y - (f.anim === "hide" ? 24 : K.biter.h), f.x + K.biter.w, f.y);
      case "zapper": return box(f.x - K.zapper.w, f.y - K.zapper.h, f.x + K.zapper.w, f.y + K.zapper.h);
    }
  }

  private frameOf(f: Foe): number {
    const a = this.art[f.kind]?.[f.anim];
    const s = SHEETS[f.kind].anims as Record<string, { n: number; fps: number }>;
    const n = a?.frames.length ?? s[f.anim].n, fps = a?.fps ?? s[f.anim].fps;
    return Math.floor(f.t * fps) % n;
  }

  /** How long one play of an animation lasts. */
  private length(f: Foe, anim: string): number {
    const s = SHEETS[f.kind].anims as Record<string, { n: number; fps: number }>;
    return s[anim].n / s[anim].fps;
  }

  private play(f: Foe, anim: string): void {
    f.anim = anim;
    f.t = 0;
    f.fired = false;
  }

  update(dt: number, h: SkyFoeHost): void {
    const b = h.body, K = SKY_FOES;
    const hero = box(b.x - P.w / 2, b.y - P.h, b.x + P.w / 2, b.y);
    const touch = (q: Box) => q.x1 > hero.x0 && q.x0 < hero.x1 && q.y1 > hero.y0 && q.y0 < hero.y1;
    for (const f of this.list) {
      if (f.away > 0) {
        f.away -= dt;
        if (f.away <= 0) {
          f.x = f.hx;
          f.y = f.hy;
          this.play(f, f.kind === "flapper" ? "fly" : f.kind === "mite" ? "walk" : f.kind === "biter" ? "hide" : "idle");
          f.rest = 1;
          h.home(f.x, f.y - 8);
        }
        continue;
      }
      f.t += dt * h.speed;
      f.clock += dt * h.speed;
      f.rest = Math.max(0, f.rest - dt);
      const dx = b.x - f.x, level = Math.abs(b.y - f.y) < 22;

      if (f.kind === "flapper") {
        f.x = f.hx + K.flapper.loopX * Math.sin(f.clock * 0.8);
        f.y = f.hy + K.flapper.loopY * Math.sin(f.clock * 1.6);
        f.dir = Math.cos(f.clock * 0.8) >= 0 ? 1 : -1;
      } else if (f.kind === "mite") {
        if (f.anim === "walk") {
          f.x += f.dir * K.mite.speed * h.speed * dt;
          if (f.x > f.hi) { f.x = f.hi; f.dir = -1; }
          if (f.x < f.lo) { f.x = f.lo; f.dir = 1; }
          // he's right in front: rear up and snap
          if (f.rest <= 0 && level && Math.sign(dx) === f.dir && Math.abs(dx) < K.mite.see && h.open()) { this.play(f, "snap"); h.sound("snap"); }
        } else if (f.anim === "snap" && f.t >= this.length(f, "snap")) {
          this.play(f, "walk");
          f.rest = K.mite.rest;
        }
      } else if (f.kind === "biter") {
        const len = this.length(f, f.anim);
        if (f.anim === "hide" && f.rest <= 0 && Math.abs(dx) < K.biter.see && Math.abs(b.y - f.y) < 30 && h.open()) {
          f.dir = dx >= 0 ? 1 : -1;
          this.play(f, "rise");
        } else if (f.anim === "rise" && f.t >= len) { this.play(f, "bite"); h.sound("chomp"); }
        else if (f.anim === "bite" && f.t >= len) this.play(f, "sink");
        else if (f.anim === "sink" && f.t >= len) { this.play(f, "hide"); f.rest = K.biter.rest; }
      } else {
        f.y = f.hy + K.zapper.bob * Math.sin(f.clock * 2.1);
        if (f.anim === "idle") {
          if (Math.abs(dx) > 6) f.dir = dx >= 0 ? 1 : -1;
          if (f.rest <= 0 && Math.abs(dx) < K.zapper.see && Math.abs(b.y - 16 - f.y) < 60 && h.open()) this.play(f, "zap");
        } else {
          if (!f.fired && this.frameOf(f) >= K.zapper.fire) {
            f.fired = true;
            this.bolts.push({ x: f.x + f.dir * K.zapper.muzzle, y: f.y, vx: f.dir * K.zapper.bolt, life: K.zapper.life });
            h.sound("zap");
          }
          if (f.t >= this.length(f, "zap")) { this.play(f, "idle"); f.rest = K.zapper.every; }
        }
      }

      if (!h.open()) continue;
      const q = this.bodyBox(f);
      // from above, coming down: a bounce, and it pops
      const over = hero.x1 > q.x0 && hero.x0 < q.x1;
      if (over && b.vy > 40 && b.y > q.y0 - 2 && b.y < q.y0 + 9) {
        h.bounced(f.x, q.y0);
        this.shoo(f, h);
        continue;
      }
      // a hidden biter is only a bush; a mite's snap and a biter's chomp reach out in front
      const harmless = f.kind === "biter" && f.anim === "hide";
      let hit = !harmless && touch(q);
      const fr = this.frameOf(f);
      if (f.kind === "mite" && f.anim === "snap" && fr >= K.mite.snapFrom && fr <= K.mite.snapTo)
        hit ||= touch(box(Math.min(f.x, f.x + f.dir * (K.mite.w + K.mite.reach)), f.y - 14, Math.max(f.x, f.x + f.dir * (K.mite.w + K.mite.reach)), f.y));
      if (f.kind === "biter" && f.anim === "bite" && fr >= K.biter.bite[0] && fr <= K.biter.bite[1])
        hit ||= touch(box(Math.min(f.x, f.x + f.dir * K.biter.reach), f.y - 30, Math.max(f.x, f.x + f.dir * K.biter.reach), f.y));
      if (hit) h.hurt(f.x);
    }

    // the zapper's sparks fly until they hit rock or fade
    for (const s of this.bolts) {
      s.x += s.vx * dt * h.speed;
      s.life -= dt;
      if (cellAt(h.grid, Math.floor(s.x / TILE), Math.floor(s.y / TILE)) === Cell.Rock) s.life = 0;
      if (s.life > 0 && h.open() && touch(box(s.x - 4, s.y - 2, s.x + 4, s.y + 2))) {
        s.life = 0;
        h.hurt(s.x - Math.sign(s.vx) * 10);
      }
    }
    this.bolts = this.bolts.filter((s) => s.life > 0);
  }

  /** B reached it: off it goes. */
  shoo(f: Foe, h: SkyFoeHost): void {
    const q = this.bodyBox(f);
    f.away = 6;
    h.shooed(f.x, (q.y0 + q.y1) / 2, POP[f.kind]);
  }

  /** Every critter the tool touches this frame. */
  hitWith(touches: (q: Box) => boolean, h: SkyFoeHost): void {
    for (const f of this.list) if (f.away <= 0 && touches(this.bodyBox(f))) this.shoo(f, h);
  }

  /** Columns the scenery should stay clear of (the biters hide among it). */
  columns(): number[] {
    return this.list.map((f) => Math.floor(f.hx / TILE));
  }

  /** In art px. */
  draw(g: CanvasRenderingContext2D, x0: number, x1: number, time: number): void {
    for (const f of this.list) {
      if (f.away > 0 || f.x < x0 - 60 || f.x > x1 + 60) continue;
      const a = this.art[f.kind]?.[f.anim];
      if (!a) {
        // no sheet: a plain blob in the critter's colour
        const q = this.bodyBox(f);
        g.fillStyle = f.kind === "mite" ? "#c8404a" : f.kind === "zapper" ? "#d97aa0" : "#4c9a3c";
        g.fillRect(Math.round(q.x0), Math.round(q.y0), Math.round(q.x1 - q.x0), Math.round(q.y1 - q.y0));
        continue;
      }
      const fr = a.frames[this.frameOf(f)];
      g.save();
      g.translate(Math.round(f.x), Math.round(f.y));
      if (f.dir < 0) g.scale(-1, 1);
      g.drawImage(fr, -a.ax, -a.ay);
      g.restore();
    }
    // sparks: a bright core with a fading tail
    for (const s of this.bolts) {
      const flick = Math.floor(time * 20) % 2;
      const d = Math.sign(s.vx), x = Math.round(s.x), y = Math.round(s.y);
      g.fillStyle = "rgba(255,214,90,0.45)";
      g.fillRect(Math.min(x, x - d * 14), y - 1, 14, 3);
      g.fillStyle = "#ffd65a";
      g.fillRect(x - 3, y - 2, 6, 4);
      g.fillStyle = flick ? "#ffffff" : "#fff3c0";
      g.fillRect(x - 2, y - 1, 4, 2);
    }
  }
}
