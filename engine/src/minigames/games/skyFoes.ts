// Skybridge Crossing's critters, from Ryan's pixel sheets (drops/minigames/skybridge/pixel_foe_*.png, packed from the
// monster packs by /mnt/project-files/skybridge-ssw/foes.py), drawn in art px at the boys' pixel scale. All of them can
// be shooed with B and bounced off from above; none of them is ever hurt, they pop in a burst of colour and come home a
// while later. The maps say what a critter DOES (its kind); which creature does it (its look) changes from stretch to
// stretch, see `cast`.
//   flapper (s):     loops a figure of eight round its spot: winged eyes and winged skulls
//   mite (w):        paces its plank or ledge and strikes when he's right in front of it: the red crawler, the moon
//                    muncher, the hopclops (crouches, then leaps at him) and, on wide ground late on, the skull beetle
//   biter (b):       hides until he comes close, comes up, then hides again: the bush with eyes, the mudman's puddle
//   zapper (z):      floats, turns to him and fires a slow spark along its row: the horned eye, the moth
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

interface Anims { [name: string]: { row: number; n: number; fps: number } }
interface Look {
  kind: SkyFoeKind;
  /** Sheets to choose from (colours of one creature). */
  files: readonly string[];
  /** Cell size, and the anchor in a cell (the feet of a walker, the middle of a flier). */
  w: number; h: number; ax: number; ay: number;
  anims: Anims;
  pop: FxName;
  /** Where these differ from the kind's own numbers in SKY_FOES. */
  bw?: number; bh?: number; speed?: number; see?: number; snapFrom?: number; snapTo?: number; reach?: number; fire?: number; muzzle?: number; muzzleY?: number;
  /** It leaps at him in place of a bite. */
  leap?: boolean;
  /** Its row on pixel_foe_shots.png. */
  shot?: number;
  /** Clear ground it needs to pace, in tiles. */
  room?: number;
}

/** Every creature: frames are in rows, the first in column 0. The first four are the ones each kind falls back on. */
const LOOKS = {
  flapper: { kind: "flapper", files: ["flyer"], w: 64, h: 64, ax: 30, ay: 32, pop: "popGreen", anims: { fly: { row: 0, n: 16, fps: 14 } } },
  mite: { kind: "mite", files: ["bug"], w: 32, h: 18, ax: 16, ay: 18, pop: "popRed", anims: { snap: { row: 0, n: 16, fps: 16 }, idle: { row: 1, n: 12, fps: 10 }, walk: { row: 2, n: 8, fps: 10 } } },
  biter: {
    kind: "biter", files: ["bush"], w: 52, h: 48, ax: 27, ay: 40, pop: "popGreen",
    anims: { rise: { row: 0, n: 7, fps: 14 }, bite: { row: 1, n: 13, fps: 14 }, sink: { row: 2, n: 7, fps: 14 }, hide: { row: 3, n: 30, fps: 8 }, walk: { row: 4, n: 6, fps: 10 } },
  },
  zapper: { kind: "zapper", files: ["eye"], w: 96, h: 96, ax: 47, ay: 40, pop: "popPink", anims: { zap: { row: 0, n: 11, fps: 12 }, idle: { row: 1, n: 20, fps: 10 } } },
  eyewing: { kind: "flapper", files: ["eyewing_violet", "eyewing_blue"], w: 64, h: 64, ax: 30, ay: 32, pop: "popPurple", anims: { fly: { row: 0, n: 8, fps: 12 } } },
  skullwing: { kind: "flapper", files: ["skullwing_gray", "skullwing_violet", "skullwing_blue"], w: 52, h: 48, ax: 26, ay: 30, pop: "popBlue", anims: { fly: { row: 0, n: 8, fps: 12 } } },
  muncher: {
    kind: "mite", files: ["muncher_a", "muncher_b"], w: 48, h: 24, ax: 24, ay: 24, pop: "popOrange", bw: 14, bh: 17, speed: 30, see: 36, snapFrom: 5, snapTo: 7, reach: 12,
    anims: { walk: { row: 0, n: 8, fps: 11 }, snap: { row: 1, n: 11, fps: 12 }, wake: { row: 2, n: 26, fps: 18 } },
  },
  hopclops: {
    kind: "mite", files: ["hopclops_a", "hopclops_b"], w: 72, h: 34, ax: 35, ay: 34, pop: "popBlue", bw: 14, bh: 27, speed: 22, see: 84, leap: true, room: 5,
    anims: { walk: { row: 0, n: 8, fps: 9 }, snap: { row: 1, n: 8, fps: 12 }, fall: { row: 2, n: 5, fps: 12 } },
  },
  beetle: {
    kind: "mite", files: ["beetle_blue", "beetle_violet"], w: 96, h: 48, ax: 42, ay: 47, pop: "popGold", bw: 26, bh: 35, speed: 16, see: 62, snapFrom: 4, snapTo: 6, reach: 26, room: 9,
    anims: { walk: { row: 0, n: 8, fps: 9 }, snap: { row: 1, n: 9, fps: 9 } },
  },
  shrub: {
    kind: "biter", files: ["shrub_violet", "shrub_yellow"], w: 52, h: 48, ax: 27, ay: 40, pop: "popGreen",
    anims: { rise: { row: 0, n: 7, fps: 14 }, bite: { row: 1, n: 13, fps: 14 }, sink: { row: 2, n: 7, fps: 14 }, hide: { row: 3, n: 30, fps: 8 } },
  },
  mudman: {
    kind: "biter", files: ["mudman_green", "mudman_brown"], w: 48, h: 48, ax: 24, ay: 47, pop: "popGreen", bw: 13, bh: 40, reach: 0,
    anims: { hide: { row: 0, n: 1, fps: 1 }, rise: { row: 0, n: 6, fps: 10 }, bite: { row: 1, n: 16, fps: 12 }, sink: { row: 2, n: 6, fps: 10 } },
  },
  moth: {
    kind: "zapper", files: ["fly_a", "fly_c"], w: 48, h: 32, ax: 24, ay: 16, pop: "popPurple", bw: 14, bh: 12, fire: 12, muzzle: 10, muzzleY: 10, shot: 2,
    anims: { idle: { row: 0, n: 8, fps: 15 }, zap: { row: 1, n: 24, fps: 15 } },
  },
} as const satisfies Record<string, Look>;
type LookName = keyof typeof LOOKS;
const look = (n: LookName): Look => LOOKS[n];
/** A leap: how long he crouches first, how long he's in the air, how high and how fast he goes. */
const LEAP = { crouch: 0.5, air: 0.62, high: 34, speed: 88 };

/** The bush sits 4 px lower than the biter standing on its legs: frames with no legs drop to the ground line. */
const BUSH_DROP: Partial<Record<string, number[]>> = { rise: [4, 4, 4, 1, 0, 0, 0], sink: [0, 0, 0, 1, 4, 4, 4], hide: Array(30).fill(4) };

/** Who plays a kind's part, for the critter `i` on stretch `level` with `room` tiles to pace. New faces join level by level. */
function cast(kind: SkyFoeKind, level: number, i: number, room: number): LookName {
  const of = <T,>(list: T[]) => list[(level * 5 + i) % list.length];
  if (kind === "flapper") return level === 0 ? "flapper" : of<LookName>(["skullwing", "eyewing", "flapper"]);
  if (kind === "biter") return level < 3 ? "biter" : of<LookName>(["mudman", "shrub", "biter"]);
  if (kind === "zapper") return of<LookName>(["moth", "zapper"]);
  if (level === 0) return "hopclops";
  if (room >= look("beetle").room! && (level === 3 || level >= 18) && (level + i) % 2) return "beetle";
  const pack = (["hopclops", "muncher", "mite"] as LookName[]).filter((n) => room >= (look(n).room ?? 0));
  return of(pack);
}

export interface SkyAnim {
  frames: HTMLCanvasElement[];
  fps: number;
  ax: number;
  ay: number;
}
/** By creature; one with several colours has the others under "<name>#1", "<name>#2". */
export type SkyFoeArt = Partial<Record<LookName, Record<string, SkyAnim>>> & { shots?: Img; more?: Record<string, Record<string, SkyAnim>> };

export async function loadSkyFoes(image: (name: string) => Promise<Img | null>): Promise<SkyFoeArt> {
  const out: SkyFoeArt = { more: {} };
  await Promise.all([
    image("minigames/skybridge/pixel_foe_shots").then((i) => { if (i) out.shots = i; }),
    ...(Object.keys(LOOKS) as LookName[]).flatMap((name) => look(name).files.map(async (file, colour) => {
      const s = look(name), img = await image(`minigames/skybridge/pixel_foe_${file}`);
      if (!img) return;
      const set: Record<string, SkyAnim> = {}, perRow = Math.floor(img.width / s.w);
      for (const [anim, a] of Object.entries(s.anims)) {
        const drop = name === "biter" || name === "shrub" ? BUSH_DROP[anim] : undefined;
        const frames = Array.from({ length: a.n }, (_, i) => {
          // a long animation may run on over the next rows (the moth's: start, loop, end)
          const col = i % perRow, row = a.row + Math.floor(i / perRow);
          const c = canvas(s.w, s.h);
          c.getContext("2d")!.drawImage(img as CanvasImageSource, col * s.w, row * s.h, s.w, s.h, 0, -(drop?.[i] ?? 0), s.w, s.h);
          return c;
        });
        set[anim] = { frames, fps: a.fps, ax: s.ax, ay: s.ay };
      }
      if (colour) out.more![`${name}#${colour}`] = set;
      else out[name] = set;
    })),
  ]);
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
  /** A "!" over a critter about to leap. */
  warn(x: number, y: number): void;
  /** Landed from a leap. */
  dust(x: number, y: number): void;
}

interface Foe {
  kind: SkyFoeKind;
  look: LookName;
  /** Its colour, among the look's sheets. */
  colour: number;
  /** Height off the ground in a leap. */
  up: number;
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
  shot?: number;
}

/** What each kind does while nothing is happening. */
const REST: Record<SkyFoeKind, string> = { flapper: "fly", mite: "walk", biter: "hide", zapper: "idle" };

const box = (x0: number, y0: number, x1: number, y1: number) => ({ x0, y0, x1, y1 });
type Box = ReturnType<typeof box>;

export class SkyFoes {
  list: Foe[] = [];
  bolts: Bolt[] = [];

  constructor(
    spots: { kind: SkyFoeKind; x: number; y: number; lo?: number; hi?: number }[],
    private art: SkyFoeArt,
    level = 0,
  ) {
    this.list = spots.map((s, i) => {
      const name = cast(s.kind, level, i, Math.round(((s.hi ?? s.x) - (s.lo ?? s.x) + 12) / TILE)), L = look(name);
      // a wide one turns before its feet leave the ledge
      const wide = s.kind === "mite" ? Math.max(0, (L.bw ?? 0) - 6) : 0;
      return {
        kind: s.kind, look: name, colour: (level + i) % L.files.length, up: 0,
        x: s.x, y: s.y, hx: s.x, hy: s.y, lo: (s.lo ?? s.x) + wide, hi: (s.hi ?? s.x) - wide, dir: i % 2 ? -1 : 1,
        t: 0, anim: REST[s.kind], away: 0, rest: 0.5 + (i % 3) * 0.6, clock: i * 1.7, fired: false,
      };
    });
  }

  /** The box that hurts him and that B and a bounce hit, in art px. */
  bodyBox(f: Foe): Box {
    const K = SKY_FOES[f.kind], L = look(f.look), w = L.bw ?? K.w, h = L.bh ?? K.h;
    if (f.kind === "flapper" || f.kind === "zapper") return box(f.x - w, f.y - h, f.x + w, f.y + h);
    const low = f.kind === "biter" && f.anim === "hide" ? (f.look === "mudman" ? 6 : 24) : h;
    return box(f.x - w, f.y - f.up - low, f.x + w, f.y - f.up);
  }

  private sheet(f: Foe): Record<string, SkyAnim> | undefined {
    return (f.colour ? this.art.more?.[`${f.look}#${f.colour}`] : undefined) ?? this.art[f.look];
  }

  private frameOf(f: Foe): number {
    const { n, fps } = look(f.look).anims[f.anim];
    return Math.floor(f.t * fps) % n;
  }

  /** How long one play of an animation lasts. */
  private length(f: Foe, anim: string): number {
    const a = look(f.look).anims[anim];
    return a.n / a.fps;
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
          this.play(f, look(f.look).anims.wake ? "wake" : REST[f.kind]);
          f.up = 0;
          f.rest = 1;
          h.home(f.x, f.y - 8);
        }
        continue;
      }
      f.t += dt * h.speed;
      f.clock += dt * h.speed;
      f.rest = Math.max(0, f.rest - dt);
      const dx = b.x - f.x, level = Math.abs(b.y - f.y) < 22, L = look(f.look);

      if (f.kind === "flapper") {
        f.x = f.hx + K.flapper.loopX * Math.sin(f.clock * 0.8);
        f.y = f.hy + K.flapper.loopY * Math.sin(f.clock * 1.6);
        f.dir = Math.cos(f.clock * 0.8) >= 0 ? 1 : -1;
      } else if (f.kind === "mite") {
        if (f.anim === "walk") {
          f.x += f.dir * (L.speed ?? K.mite.speed) * h.speed * dt;
          if (f.x > f.hi) { f.x = f.hi; f.dir = -1; }
          if (f.x < f.lo) { f.x = f.lo; f.dir = 1; }
          // he's right in front: rear up and snap (or crouch to leap)
          if (f.rest <= 0 && level && Math.sign(dx) === f.dir && Math.abs(dx) < (L.see ?? K.mite.see) && h.open()) {
            this.play(f, "snap");
            h.sound("snap");
            if (L.leap) h.warn(f.x, f.y - 44);
          }
        } else if (f.anim === "snap" && L.leap) {
          const k = (f.t - LEAP.crouch) / LEAP.air;
          if (k > 0) {
            f.x = Math.max(f.lo, Math.min(f.hi, f.x + f.dir * LEAP.speed * h.speed * dt));
            f.up = Math.max(0, 4 * k * (1 - k)) * LEAP.high;
          }
          if (k >= 1) { f.up = 0; h.dust(f.x, f.y); this.play(f, "walk"); f.rest = K.mite.rest; }
        } else if (f.t >= this.length(f, f.anim)) {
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
          if (!f.fired && this.frameOf(f) >= (L.fire ?? K.zapper.fire)) {
            f.fired = true;
            this.bolts.push({ x: f.x + f.dir * (L.muzzle ?? K.zapper.muzzle), y: f.y + (L.muzzleY ?? 0), vx: f.dir * K.zapper.bolt, life: K.zapper.life, shot: L.shot });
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
      const harmless = (f.kind === "biter" && f.anim === "hide") || f.anim === "wake";
      let hit = !harmless && touch(q);
      const fr = this.frameOf(f);
      if (f.kind === "mite" && f.anim === "snap" && !L.leap && fr >= (L.snapFrom ?? K.mite.snapFrom) && fr <= (L.snapTo ?? K.mite.snapTo)) {
        const far = f.x + f.dir * ((L.bw ?? K.mite.w) + (L.reach ?? K.mite.reach));
        hit ||= touch(box(Math.min(f.x, far), f.y - 14, Math.max(f.x, far), f.y));
      }
      if (f.kind === "biter" && f.anim === "bite" && fr >= K.biter.bite[0] && fr <= K.biter.bite[1]) {
        const far = f.x + f.dir * (L.reach ?? K.biter.reach);
        hit ||= touch(box(Math.min(f.x, far), f.y - 30, Math.max(f.x, far), f.y));
      }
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
    h.shooed(f.x, (q.y0 + q.y1) / 2, look(f.look).pop);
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
      // a leaper is on its last crouched frame till it goes, then in the air
      const L = look(f.look), leap = L.leap && f.anim === "snap";
      const air = leap && f.t > LEAP.crouch;
      const a = this.sheet(f)?.[air ? "fall" : f.anim];
      if (!a) {
        // no sheet: a plain blob in the critter's colour
        const q = this.bodyBox(f);
        g.fillStyle = f.kind === "mite" ? "#c8404a" : f.kind === "zapper" ? "#d97aa0" : "#4c9a3c";
        g.fillRect(Math.round(q.x0), Math.round(q.y0), Math.round(q.x1 - q.x0), Math.round(q.y1 - q.y0));
        continue;
      }
      const fr = a.frames[air ? Math.min(2, Math.floor((f.t - LEAP.crouch) * 10)) : leap ? Math.min(5, Math.floor((f.t / LEAP.crouch) * 6)) : this.frameOf(f)];
      g.save();
      g.translate(Math.round(f.x), Math.round(f.y - f.up));
      if (f.dir < 0) g.scale(-1, 1);
      g.drawImage(fr, -a.ax, -a.ay);
      g.restore();
    }
    // sparks: a bright core with a fading tail
    for (const s of this.bolts) {
      const flick = Math.floor(time * 20) % 2;
      const d = Math.sign(s.vx), x = Math.round(s.x), y = Math.round(s.y);
      if (s.shot !== undefined && this.art.shots) {
        g.drawImage(this.art.shots as CanvasImageSource, (Math.floor(time * 15) % 4) * 16, s.shot * 16, 16, 16, x - 8, y - 8, 16, 16);
        continue;
      }
      g.fillStyle = "rgba(255,214,90,0.45)";
      g.fillRect(Math.min(x, x - d * 14), y - 1, 14, 3);
      g.fillStyle = "#ffd65a";
      g.fillRect(x - 3, y - 2, 6, 4);
      g.fillStyle = flick ? "#ffffff" : "#fff3c0";
      g.fillRect(x - 2, y - 1, 4, 2);
    }
  }
}
