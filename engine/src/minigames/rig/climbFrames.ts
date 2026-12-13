// The climber as painted animation: continuous sequences traced from mocap climbing references, one sheet per
// sequence (drops/creatures/<who>_cycle.png and <who>_jump.png, cut by `npm run creatures`), mirrored in code for the
// other hand or the other direction.
//
// A move shows only a few key poses from a sequence (Ryan, 2026-12-13: every frame played back was too uneven to look
// smooth); code glides the body between resting poses and crossfades the keys over the glide. Each frame records its
// hands and feet, so a resting pose can be placed with both hands on the hold.

import type { Img } from "./spider";

type Pt = [number, number];
type XY = { x: number; y: number };
/** Limbs in screen terms: left hand, right hand, left foot, right foot (seen from behind: his left is screen left). */
export const LH = 0, RH = 1, LF = 2, RF = 3;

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
  return {
    cycle: seq(cycle as Img[], def.cycle),
    jump: seq(jump as Img[], def.jump),
    hang: seq([single[0] as Img], [def.hang]),
    mantle: seq([single[1] as Img], [def.mantle]),
  };
}

/** Which frames a move shows, in order: a few key poses, with code carrying the motion between them. */
export const CLIMB_KEYS = [5, 8, 9]; // the reaching hand passes, opens at the next hold, closes on it
export const LEAP_KEYS = [3, 6]; // swinging off the far hand, reaching for the next hold
const BLEND = 0.05;
const ease = (u: number) => (u < 0.5 ? 4 * u * u * u : 1 - (-2 * u + 2) ** 3 / 2);

/**
 * Plays the climb as key poses: the body glides from one resting pose to the next on an eased path, and the key
 * frames crossfade over it. Resting poses are placed with both hands on their hold.
 */
export class ClimbPlayer {
  private frame: Frame | null = null;
  private c: XY = { x: 0, y: 0 };
  private prev: { f: Frame; fade: number } | null = null;
  private path: { keys: Frame[]; end: Frame; from: XY; to: XY; dur: number; t: number; arc: number } | null = null;
  /** Sideways shake, in pixels (a hand closing on nothing). */
  shake = 0;
  private time = 0;

  constructor(readonly art: ClimbArt, readonly scale: number) {}

  get moving(): boolean {
    return !!this.path;
  }

  /** The middle of a frame's hands and feet, in its own pixels. */
  private static mid(f: Frame): XY {
    const p = f.pts;
    return { x: (p[0][0] + p[1][0] + p[2][0] + p[3][0]) / 4, y: (p[0][1] + p[1][1] + p[2][1] + p[3][1]) / 4 };
  }

  /** Where a frame's middle goes so that its two hands sit on these holds. */
  private placeOn(f: Frame, l: XY, r: XY): XY {
    const k = this.scale, m = ClimbPlayer.mid(f);
    const ax = (l.x - f.pts[LH][0] * k + r.x - f.pts[RH][0] * k) / 2, ay = (l.y - f.pts[LH][1] * k + r.y - f.pts[RH][1] * k) / 2;
    return { x: ax + m.x * k, y: ay + m.y * k };
  }

  private show(f: Frame): void {
    if (f === this.frame) return;
    if (this.frame) this.prev = { f: this.frame, fade: 0 };
    this.frame = f;
  }

  private restFrame(mirror: boolean): Frame {
    const j = this.art.jump;
    return (mirror ? j.mirrored : j.plain)[j.plain.length - 1];
  }

  /** At rest: both hands on their hold. */
  rest(l: XY, r: XY, mirror = false): void {
    const f = this.restFrame(mirror);
    this.path = null;
    this.show(f);
    this.c = this.placeOn(f, l, r);
  }

  /**
   * Glide to rest with both hands on new holds over `dur` seconds, showing `keys` (frame numbers of `s`) on the way.
   * `arc` lifts the middle of the path (a leap).
   */
  move(s: Seq, mirror: boolean, keys: number[], l: XY, r: XY, restMirror: boolean, dur: number, arc = 0): void {
    const frames = mirror ? s.mirrored : s.plain, end = this.restFrame(restMirror);
    this.path = { keys: keys.map((i) => frames[i]), end, from: { ...this.c }, to: this.placeOn(end, l, r), dur, t: 0, arc };
  }

  /** Hold one pose with its hands' midpoint at `hands` (falls, leaps, the ledge). */
  pose(s: Seq, mirror: boolean, hands: XY): void {
    const f = (mirror ? s.mirrored : s.plain)[0], k = this.scale, m = ClimbPlayer.mid(f);
    this.path = null;
    this.show(f);
    this.c = { x: hands.x + (m.x - (f.pts[LH][0] + f.pts[RH][0]) / 2) * k, y: hands.y + (m.y - (f.pts[LH][1] + f.pts[RH][1]) / 2) * k };
  }

  update(dt: number): void {
    this.time += dt;
    if (this.prev) {
      this.prev.fade += dt / BLEND;
      if (this.prev.fade >= 1) this.prev = null;
    }
    const p = this.path;
    if (!p) return;
    p.t += dt;
    const u = Math.min(1, p.t / p.dur), e = ease(u);
    this.c = { x: p.from.x + (p.to.x - p.from.x) * e, y: p.from.y + (p.to.y - p.from.y) * e - Math.sin(u * Math.PI) * p.arc };
    // the key poses share the move evenly; the resting pose comes back for the last stretch
    const n = Math.floor(u * (p.keys.length + 1));
    this.show(n < p.keys.length ? p.keys[n] : p.end);
    if (u >= 1) this.path = null;
  }

  /** Where the body is now (the middle of the hands and feet). */
  get pos(): XY {
    return { ...this.c };
  }

  draw(g: CanvasRenderingContext2D): void {
    const base = g.globalAlpha;
    if (this.prev) this.drawFrame(g, this.prev.f, base);
    if (this.frame) this.drawFrame(g, this.frame, base * (this.prev ? Math.min(1, this.prev.fade) : 1));
    g.globalAlpha = base;
  }

  private drawFrame(g: CanvasRenderingContext2D, f: Frame, alpha: number): void {
    const k = this.scale, w = f.pic.width * k, h = f.pic.height * k, m = ClimbPlayer.mid(f);
    const x = this.c.x - m.x * k + (this.shake ? Math.sin(this.time * 40) * this.shake : 0), y = this.c.y - m.y * k;
    g.save();
    g.globalAlpha = alpha;
    if (f.mirror) {
      g.translate(x + w, y);
      g.scale(-1, 1);
      g.drawImage(f.pic, 0, 0, w, h);
    } else g.drawImage(f.pic, x, y, w, h);
    g.restore();
  }
}
