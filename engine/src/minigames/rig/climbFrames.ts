// The climber as painted animation: continuous sequences traced from mocap climbing references, one sheet per
// sequence (drops/creatures/<who>_cycle.png and <who>_jump.png, cut by `npm run creatures`), mirrored in code for the
// other hand or the other direction.
//
// Every frame records where his hands and feet are and which of them are planted. While a hand or foot stays
// planted it is locked to its spot on the wall, and the picture is placed from those locks, so the body moves the way
// the reference moves and nothing planted slides. A reaching hand lands on the hold it was sent to.

import type { Img } from "./spider";

type Pt = [number, number];
type XY = { x: number; y: number };
/** Limbs in screen terms: left hand, right hand, left foot, right foot (seen from behind: his left is screen left). */
export const LH = 0, RH = 1, LF = 2, RF = 3;
const HAND = 2, FOOT = 1; // how hard a planted hand or foot holds the picture in place

interface FrameDef {
  /** Hands and feet (centre of the fist or palm; the boot's sole), in the cut picture's pixels. */
  pts: Pt[];
  /** Which of them are planted, by limb. */
  plant: number[];
}

/** One frame ready to place: the picture and its points, already mirrored if it is shown mirrored. */
interface Frame {
  pic: Img;
  mirror: boolean;
  pts: Pt[];
  plant: Set<number>;
}

export interface Seq {
  plain: Frame[];
  mirrored: Frame[];
}

/**
 * Tristan's sheets (2026-12-13). The cycle is one hand-over-hand move from the first mocap video (10 fps, frames 1-10):
 * the right hand holds while the left reaches past it to the next hold. The jump is the third video's leap to the left
 * (frames 1-9): the right hand holds while he swings, then both hands catch the next hold along.
 */
const TRISTAN = {
  cycle: [
    { pts: [[30, 190], [128, 55], [55, 370], [108, 490]], plant: [RH, LF, RF] },
    { pts: [[25, 165], [150, 25], [60, 350], [100, 460]], plant: [RH, LF, RF] },
    { pts: [[35, 150], [150, 25], [85, 335], [110, 430]], plant: [RH, LF, RF] },
    { pts: [[40, 160], [165, 25], [70, 345], [135, 425]], plant: [RH, LF, RF] },
    { pts: [[60, 110], [190, 22], [100, 335], [165, 415]], plant: [RH, LF, RF] },
    { pts: [[100, 20], [180, 75], [75, 370], [180, 420]], plant: [RH, LF] },
    { pts: [[85, 20], [175, 110], [80, 395], [200, 425]], plant: [RH, LF] },
    { pts: [[65, 25], [155, 165], [85, 460], [190, 400]], plant: [RH, LF] },
    { pts: [[45, 35], [125, 195], [75, 490], [140, 385]], plant: [RH, LF, RF] },
    { pts: [[35, 25], [135, 165], [75, 455], [120, 355]], plant: [LH, RH, LF, RF] },
  ] as FrameDef[],
  jump: [
    { pts: [[30, 160], [125, 35], [60, 300], [90, 410]], plant: [RH, LF, RF] },
    { pts: [[20, 165], [130, 15], [55, 300], [95, 395]], plant: [RH, LF, RF] },
    { pts: [[10, 172], [145, 20], [55, 290], [110, 375]], plant: [RH, LF, RF] },
    { pts: [[40, 115], [270, 85], [35, 285], [225, 360]], plant: [RH] },
    { pts: [[75, 108], [290, 95], [15, 270], [290, 360]], plant: [RH] },
    { pts: [[65, 140], [205, 55], [25, 275], [315, 370]], plant: [] },
    { pts: [[10, 95], [200, 75], [30, 355], [250, 380]], plant: [] },
    { pts: [[15, 70], [195, 80], [35, 360], [165, 320]], plant: [LH] },
    { pts: [[35, 25], [165, 15], [70, 385], [145, 295]], plant: [LH, RH] },
  ] as FrameDef[],
  /** Single poses from the first sheet, for falls and leaps and the ledge at the top. */
  hang: { pts: [[22, 25], [130, 25], [55, 445], [105, 445]], plant: [LH, RH] } as FrameDef,
  mantle: { pts: [[25, 115], [165, 130], [100, 355], [130, 300]], plant: [LH, RH] } as FrameDef,
};

const DEFS: Record<string, typeof TRISTAN> = { tristan: TRISTAN };

export interface ClimbArt {
  cycle: Seq;
  jump: Seq;
  hang: Seq;
  mantle: Seq;
  /** Picture pixels to screen pixels at a row height of 1 (multiply by the row height). */
  perRow: number;
}

function frame(pic: Img, d: FrameDef, mirror: boolean): Frame {
  if (!mirror) return { pic, mirror, pts: d.pts.map((p) => [...p] as Pt), plant: new Set(d.plant) };
  // mirrored: x flips and left and right swap
  const swap = [RH, LH, RF, LF];
  return { pic, mirror, pts: swap.map((i) => [pic.width - d.pts[i][0], d.pts[i][1]] as Pt), plant: new Set(d.plant.map((i) => swap[i])) };
}

const seq = (pics: Img[], defs: FrameDef[]): Seq => ({ plain: defs.map((d, i) => frame(pics[i], d, false)), mirrored: defs.map((d, i) => frame(pics[i], d, true)) });

/** The climb animation for a boy, or null while his sheets aren't in (the game falls back to the cutout rig). */
export async function loadClimbArt(image: (name: string) => Promise<Img | null>, who: string): Promise<ClimbArt | null> {
  const def = DEFS[who];
  if (!def) return null;
  const [cycle, jump, single] = await Promise.all([
    Promise.all(def.cycle.map((_, i) => image(`creatures/${who}_cycle/c${i + 1}`))),
    Promise.all(def.jump.map((_, i) => image(`creatures/${who}_jump/j${i + 1}`))),
    Promise.all(["dead_hang", "mantle"].map((n) => image(`creatures/${who}_climb/${n}`))),
  ]);
  if (![...cycle, ...jump, ...single].every(Boolean)) return null;
  // the reaching hand ends up one row above the holding one
  const c = def.cycle, first = c[0].pts, last = c[c.length - 1].pts;
  const rise = (first[LH][1] - first[RH][1] + last[RH][1] - last[LH][1]) / 2;
  return {
    cycle: seq(cycle as Img[], c),
    jump: seq(jump as Img[], def.jump),
    hang: seq([single[0] as Img], [def.hang]),
    mantle: seq([single[1] as Img], [def.mantle]),
    perRow: 1 / rise,
  };
}

type Where = Partial<Record<number, XY>>;
const BLEND = 0.07;

/** Plays the climb sequences: each frame placed so planted hands and feet stay locked where they were planted. */
export class ClimbPlayer {
  private frames: Frame[] = [];
  /** Where each frame's picture goes (its top left corner, before mirroring). */
  private at: XY[] = [];
  private i = 0;
  private t = 0;
  private step = 0.055;
  private prev: { f: Frame; at: XY; fade: number } | null = null;
  /** Sideways shake, in pixels (a hand closing on nothing). */
  shake = 0;
  private time = 0;

  constructor(readonly art: ClimbArt, readonly scale: number) {}

  get playing(): boolean {
    return this.i < this.frames.length - 1;
  }

  /** Seconds a sequence from `from` to the end lasts at `step` a frame. */
  static length(s: Seq, from: number, step: number): number {
    return (s.plain.length - 1 - from) * step;
  }

  /**
   * Play `s` from frame `from`, one frame every `step` seconds. `holds` are where the hands planted in the first frame
   * hold on; `lands` are the holds the other hands reach for. Feet lock wherever they first plant.
   */
  play(s: Seq, mirror: boolean, from: number, holds: Where, lands: Where, step: number): void {
    const frames = (mirror ? s.mirrored : s.plain).slice(from);
    const k = this.scale;
    const at: (XY | null)[] = [];
    const lock: Where = {};
    frames.forEach((f, n) => {
      let sx = 0, sy = 0, sw = 0;
      const add = (limb: number, w: XY) => {
        const wt = limb <= RH ? HAND : FOOT;
        sx += (w.x - f.pts[limb][0] * k) * wt;
        sy += (w.y - f.pts[limb][1] * k) * wt;
        sw += wt;
      };
      const was = n > 0 ? frames[n - 1].plant : null;
      for (const limb of f.plant) {
        if (was?.has(limb) && lock[limb]) add(limb, lock[limb]!);
        else if (limb <= RH) {
          const w = n === 0 ? holds[limb] : lands[limb];
          if (w) add(limb, (lock[limb] = w));
        }
      }
      const here = sw ? { x: sx / sw, y: sy / sw } : null;
      at.push(here);
      // released limbs unlock; newly planted feet lock where the picture puts them
      for (const limb of [LH, RH, LF, RF]) if (!f.plant.has(limb)) delete lock[limb];
      if (here) for (const limb of f.plant) if (!lock[limb]) lock[limb] = { x: here.x + f.pts[limb][0] * k, y: here.y + f.pts[limb][1] * k };
    });
    // frames in the air: on an arc between the frames either side
    for (let n = 0; n < at.length; n++) {
      if (at[n]) continue;
      const a = n - 1;
      let b = n + 1;
      while (b < at.length && !at[b]) b++;
      const A = a >= 0 ? at[a] : null, B = b < at.length ? at[b] : null;
      const u = (n - a) / (b - a);
      at[n] = A && B ? { x: A.x + (B.x - A.x) * u, y: A.y + (B.y - A.y) * u - Math.sin(u * Math.PI) * 24 } : (A ?? B ?? { x: 0, y: 0 });
    }
    this.cut();
    this.frames = frames;
    this.at = at as XY[];
    this.i = 0;
    this.t = 0;
    this.step = step;
  }

  /** Hold one pose with its hands' midpoint at `hands` (falls, leaps, the ledge). */
  pose(s: Seq, mirror: boolean, hands: XY): void {
    const f = (mirror ? s.mirrored : s.plain)[0], k = this.scale;
    const at = { x: hands.x - ((f.pts[LH][0] + f.pts[RH][0]) / 2) * k, y: hands.y - ((f.pts[LH][1] + f.pts[RH][1]) / 2) * k };
    if (this.frames.length !== 1 || this.frames[0] !== f) {
      this.cut();
      this.frames = [f];
      this.i = 0;
    }
    this.at = [at];
  }

  /** Both hands on holds, no sequence: the pose a jump ends in. */
  rest(holdL: XY, holdR: XY, mirror = false): void {
    const s = this.art.jump;
    this.play(s, mirror, s.plain.length - 1, { [LH]: holdL, [RH]: holdR }, {}, 1);
  }

  /** Start a crossfade from whatever is showing now. */
  private cut(): void {
    const f = this.frames[this.i];
    if (f) this.prev = { f, at: this.at[this.i], fade: 0 };
  }

  update(dt: number): void {
    this.time += dt;
    if (this.prev) {
      this.prev.fade += dt / BLEND;
      if (this.prev.fade >= 1) this.prev = null;
    }
    if (!this.playing) return;
    this.t += dt;
    while (this.t >= this.step && this.playing) {
      this.t -= this.step;
      this.i++;
    }
  }

  /** Where the body is now (the middle of the hands and feet). */
  get pos(): XY {
    const f = this.frames[this.i], a = this.at[this.i], k = this.scale;
    if (!f) return { x: 0, y: 0 };
    const p = f.pts;
    return { x: a.x + ((p[0][0] + p[1][0] + p[2][0] + p[3][0]) / 4) * k, y: a.y + ((p[0][1] + p[1][1] + p[2][1] + p[3][1]) / 4) * k };
  }

  draw(g: CanvasRenderingContext2D): void {
    const base = g.globalAlpha;
    if (this.prev) this.drawFrame(g, this.prev.f, this.prev.at, base);
    const f = this.frames[this.i];
    if (f) this.drawFrame(g, f, this.at[this.i], base * (this.prev ? Math.min(1, this.prev.fade) : 1));
    g.globalAlpha = base;
  }

  private drawFrame(g: CanvasRenderingContext2D, f: Frame, at: XY, alpha: number): void {
    const k = this.scale, w = f.pic.width * k, h = f.pic.height * k;
    const sx = this.shake ? Math.sin(this.time * 40) * this.shake : 0;
    g.save();
    g.globalAlpha = alpha;
    if (f.mirror) {
      g.translate(at.x + w + sx, at.y);
      g.scale(-1, 1);
      g.drawImage(f.pic, 0, 0, w, h);
    } else g.drawImage(f.pic, at.x + sx, at.y, w, h);
    g.restore();
  }
}
