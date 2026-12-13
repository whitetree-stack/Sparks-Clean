// The climber as painted key frames instead of a cutout rig: nine whole-body poses from behind, from one sheet
// (drops/creatures/<who>_climb.png, cut by `npm run creatures`), posed after mocap climbing references. The game
// still works out where the hands are (Climb's procedural effectors); this picks the pose that fits the moment,
// pins its hands there, crossfades between poses and lets the belt follow a spring so a swap never jerks the body.

import type { Img } from "./spider";

export const CLIMB_FRAMES = ["rest", "reach_right", "reach_left", "pull_up", "high_step", "shuffle_right", "shuffle_left", "dead_hang", "mantle"] as const;
export type ClimbFrame = (typeof CLIMB_FRAMES)[number];
type Pt = [number, number];

/** Points in each cut frame's own pixels. Hands are [image left, image right]: seen from behind, his left, his right. */
interface FrameDef {
  belt: Pt;
  hands: [Pt, Pt];
}

/** Measured on Tristan's first climb sheet (2026-12-13, 1140x1380). A regenerated sheet needs re-measuring. */
const TRISTAN: Record<ClimbFrame, FrameDef> = {
  rest: { belt: [88, 190], hands: [[37, 24], [145, 24]] },
  reach_right: { belt: [118, 245], hands: [[40, 170], [128, 30]] },
  reach_left: { belt: [72, 240], hands: [[85, 28], [150, 165]] },
  pull_up: { belt: [95, 212], hands: [[78, 18], [140, 62]] },
  high_step: { belt: [100, 168], hands: [[22, 32], [150, 32]] },
  shuffle_right: { belt: [140, 165], hands: [[88, 110], [285, 100]] },
  shuffle_left: { belt: [155, 160], hands: [[35, 88], [205, 85]] },
  dead_hang: { belt: [75, 215], hands: [[22, 25], [130, 25]] },
  mantle: { belt: [105, 115], hands: [[25, 115], [165, 130]] },
};

const DEFS: Record<string, Record<ClimbFrame, FrameDef>> = { tristan: TRISTAN };

export interface ClimbFrameArt {
  pics: Record<ClimbFrame, Img>;
  defs: Record<ClimbFrame, FrameDef>;
}

/** The climb frames for a boy, or null while his sheet isn't in (the game falls back to the cutout rig). */
export async function loadClimbFrames(image: (name: string) => Promise<Img | null>, who: string): Promise<ClimbFrameArt | null> {
  const defs = DEFS[who];
  if (!defs) return null;
  const pics = await Promise.all(CLIMB_FRAMES.map((f) => image(`creatures/${who}_climb/${f}`)));
  if (!pics.every(Boolean)) return null;
  return { pics: Object.fromEntries(CLIMB_FRAMES.map((f, i) => [f, pics[i]])) as Record<ClimbFrame, Img>, defs };
}

const FADE = 0.09;

export class FrameClimber {
  private frame: ClimbFrame = "rest";
  private prev: ClimbFrame | null = null;
  private fade = 1;
  private belt: { x: number; y: number; vx: number; vy: number } | null = null;
  private angle = 0;

  constructor(private art: ClimbFrameArt, private scale: number) {}

  /**
   * Show `frame` with its hands' midpoint at `pin` (or its belt there, with `byBelt`), swung `angle` radians about
   * that point. The belt then follows on a critically damped spring.
   */
  update(dt: number, frame: ClimbFrame, pin: { x: number; y: number }, angle: number, byBelt = false): void {
    if (frame !== this.frame) {
      this.prev = this.fade < 0.5 && this.prev ? this.prev : this.frame;
      this.frame = frame;
      this.fade = 0;
    }
    this.fade = Math.min(1, this.fade + dt / FADE);
    this.angle = angle;
    const d = this.art.defs[frame], s = this.scale;
    const g = byBelt ? d.belt : mid(d.hands);
    const ox = (d.belt[0] - g[0]) * s, oy = (d.belt[1] - g[1]) * s;
    const c = Math.cos(angle), sn = Math.sin(angle);
    const goal = { x: pin.x + ox * c - oy * sn, y: pin.y + ox * sn + oy * c };
    const b = this.belt;
    if (!b || Math.hypot(goal.x - b.x, goal.y - b.y) > 600) {
      this.belt = { ...goal, vx: 0, vy: 0 };
      return;
    }
    const w = 26;
    for (let left = dt; left > 1e-6; left -= 1 / 120) {
      const k = Math.min(left, 1 / 120);
      b.vx += (w * w * (goal.x - b.x) - 2 * w * b.vx) * k;
      b.vy += (w * w * (goal.y - b.y) - 2 * w * b.vy) * k;
      b.x += b.vx * k;
      b.y += b.vy * k;
    }
  }

  /** Where the belt is now (the body's centre). */
  get pos(): { x: number; y: number } {
    return this.belt ? { x: this.belt.x, y: this.belt.y } : { x: 0, y: 0 };
  }

  draw(g: CanvasRenderingContext2D): void {
    if (!this.belt) return;
    const base = g.globalAlpha;
    if (this.prev && this.fade < 1) this.drawFrame(g, this.prev, base);
    this.drawFrame(g, this.frame, base * (this.prev ? this.fade : 1));
    if (this.fade >= 1) this.prev = null;
    g.globalAlpha = base;
  }

  private drawFrame(g: CanvasRenderingContext2D, f: ClimbFrame, alpha: number): void {
    const img = this.art.pics[f], d = this.art.defs[f], s = this.scale, b = this.belt!;
    g.save();
    g.globalAlpha = alpha;
    g.translate(b.x, b.y);
    g.rotate(this.angle);
    g.drawImage(img, -d.belt[0] * s, -d.belt[1] * s, img.width * s, img.height * s);
    g.restore();
  }
}

const mid = ([a, b]: [Pt, Pt]): Pt => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
