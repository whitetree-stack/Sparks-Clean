// A boy seen from behind who aims his light: four whole paintings of him, from waiting to aiming steeply up. Shared by
// Cuckoo Chaos and Vine Blaster. He takes the pose nearest to where he aims, passing through the ones between so the arm
// seems to sweep, and leans a little for what is left over. Mirrored, he aims at things on his left.
import { clamp, damp, W } from "../framework/draw";
import type { Vec, Who } from "./boy";
import type { Img } from "./spider";

/** In the order the arm sweeps through them, which is their order on the sheet. */
const POSES = ["wait", "level", "diagonal", "steep"] as const;
type PoseName = (typeof POSES)[number];

/** One painting: the middle between his boots, where the light is, and where the arm points (0 is straight up, positive to his right). */
interface Pose { foot: number; light: Vec; points: number }
interface Def {
  /** The ground line and his height (hair to boots, waiting), the same in all four. */
  ground: number;
  tall: number;
  /** His aiming shoulder, from the middle between his boots and up from the ground. */
  shoulder: Vec;
  poses: Record<PoseName, Pose>;
}

/** Measured from the cut pictures, in their own pixels. A redrawn sheet needs measuring again. */
const DEFS: Record<Who, Def> = {
  tristan: {
    ground: 848,
    tall: 794,
    shoulder: { x: 66, y: 547 },
    poses: {
      wait: { foot: 195, light: { x: 419, y: 614 }, points: 2.36 },
      level: { foot: 135, light: { x: 474, y: 278 }, points: 1.42 },
      diagonal: { foot: 171, light: { x: 458, y: 146 }, points: 0.96 },
      steep: { foot: 204, light: { x: 428, y: 42 }, points: 0.54 },
    },
  },
  henry: {
    ground: 731,
    tall: 709,
    shoulder: { x: 50, y: 479 },
    poses: {
      wait: { foot: 204, light: { x: 348, y: 598 }, points: 2.7 },
      level: { foot: 173, light: { x: 396, y: 386 }, points: 1.45 },
      diagonal: { foot: 190, light: { x: 394, y: 292 }, points: 0.89 },
      steep: { foot: 211, light: { x: 384, y: 218 }, points: 0.49 },
    },
  },
};

/** Pictures are kept this much finer than they are drawn, so they stay sharp when he leans. */
const FINE = 1.5;
/** Seconds the arm spends in each pose it passes through, and how much nearer (radians) another pose must be to change. */
const STEP = 0.045, STICK = 0.09;

export interface LightBoyArt { who: Who; poses: Record<PoseName, Img> }

/** The boy's pictures, or null when any is missing (the older boys stand in). */
export async function loadLightBoy(image: (name: string) => Promise<Img | null>, who: Who): Promise<LightBoyArt | null> {
  const got = await Promise.all(POSES.map((p) => image(`minigames/boys/${who}_${p}`)));
  if (!got.every(Boolean)) return null;
  return { who, poses: Object.fromEntries(POSES.map((p, i) => [p, got[i]!])) as Record<PoseName, Img> };
}

export class LightBoy {
  /** What he points at, and how far his arm is raised to it (he waits below a third). */
  aim: Vec;
  raise = 0;
  /** Leaning into a strong shot or a flash. */
  lunging = false;
  /** 0 to 1: how far he is kicked back, how dark he is, and how brightly the light at `lit.at` falls on him. */
  kick = 0;
  dim = 0;
  lit: { at: Vec; colour: string; strength: number } | null = null;
  /** The middle of the Cutter's crystal, or the lantern's flame. */
  tip: Vec = { x: 0, y: 0 };

  private def: Def;
  private k: number;
  private pictures = {} as Record<PoseName, Img>;
  private pose = 0;
  private stepIn = 0;
  /** Which way he faces: 1 right, -1 left (mirrored). He turns in one frame, with a small give that settles. */
  private side: number;
  private give = 0;
  /** The side the middle of the screen is on. */
  private inward: number;
  private lunge = 0;
  private lean = 0;
  private time = 0;
  private c: HTMLCanvasElement;

  constructor(art: LightBoyArt, private at: { x: number; ground: number; height: number }) {
    this.def = DEFS[art.who];
    this.k = at.height / this.def.tall;
    // he starts facing the middle of the screen
    this.side = this.inward = at.x > W / 2 ? -1 : 1;
    this.aim = { x: at.x + 200 * this.side, y: at.ground - at.height * 2 };
    for (const p of POSES) {
      const img = art.poses[p], s = this.k * FINE;
      const c = document.createElement("canvas"), g = c.getContext("2d")!;
      c.width = Math.ceil(img.width * s);
      c.height = Math.ceil(img.height * s);
      g.imageSmoothingQuality = "high";
      g.drawImage(img, 0, 0, img.width * s, img.height * s);
      this.pictures[p] = c;
    }
    this.c = document.createElement("canvas");
    this.c.width = Math.ceil(at.height * 2.4);
    this.c.height = Math.ceil(at.height * 1.7);
  }

  update(dt: number): void {
    this.time += dt;
    // he looks where he aims, turning only for things well behind him; at rest he looks into the scene, never off screen
    const up = this.raise > 0.33;
    const behind = up ? (this.aim.x - this.at.x) * this.side < -70 : this.side !== this.inward;
    if (behind) { this.side = -this.side; this.give = 1; }
    this.give = damp(this.give, 0, 14, dt);
    this.lunge = damp(this.lunge, this.lunging ? 1 : 0, this.lunging ? 26 : 12, dt);
    this.kick = Math.max(0, this.kick - dt * 6);

    const { shoulder, poses } = this.def;
    const dx = (this.aim.x - this.at.x) * this.side - shoulder.x * this.k, dy = this.aim.y - this.at.ground + shoulder.y * this.k;
    const wanted = Math.atan2(dx, -dy), off = (i: number) => Math.abs(wanted - poses[POSES[i]].points);
    let goal = 0;
    if (up) {
      goal = this.pose || 1;
      for (let i = 1; i < POSES.length; i++) if (off(i) < off(goal) - (goal === this.pose ? STICK : 0)) goal = i;
    }
    this.stepIn -= dt;
    if (goal !== this.pose && this.stepIn <= 0) {
      this.pose += Math.sign(goal - this.pose);
      this.stepIn = STEP;
    }
    // what the painting misses of the angle he leans, up to about three degrees; a shot leans him in and kicks him back
    const rest = up && goal === this.pose ? clamp((wanted - poses[POSES[goal]].points) * 0.2, -0.05, 0.05) : 0;
    this.lean = damp(this.lean, rest + this.lunge * 0.07 - this.kick * 0.06, 20, dt);
    this.tip = this.place(poses[POSES[this.pose]].light);
  }

  /** A shadow under his feet. Draw it before him. */
  drawShadow(ctx: CanvasRenderingContext2D, ground = this.at.ground): void {
    ctx.save();
    ctx.fillStyle = "rgba(0,0,0,0.45)";
    ctx.beginPath();
    ctx.ellipse(this.at.x, ground, this.at.height * 0.22, 13, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  draw(ctx: CanvasRenderingContext2D): void {
    const g = this.c.getContext("2d")!, w = this.c.width, h = this.c.height, ox = w / 2, oy = h - 20;
    const name = POSES[this.pose], picture = this.pictures[name], { ground, poses } = this.def;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, w, h);
    // his own space: feet on y = 0, facing right, leaning from the feet
    g.setTransform(this.turn, 0, -this.lean * this.turn, this.breath, ox, oy);
    g.drawImage(picture, -poses[name].foot * this.k, -ground * this.k, picture.width / FINE, picture.height / FINE);

    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalCompositeOperation = "source-atop";
    if (this.lit && this.lit.strength > 0) {
      const at = { x: this.lit.at.x - this.at.x + ox, y: this.lit.at.y - this.at.ground + oy }, c = { x: ox, y: oy - this.at.height * 0.5 };
      const d = Math.hypot(at.x - c.x, at.y - c.y) || 1, ux = (at.x - c.x) / d, uy = (at.y - c.y) / d, r = this.at.height * 0.75;
      const grad = g.createLinearGradient(c.x + ux * r, c.y + uy * r, c.x - ux * r * 0.4, c.y - uy * r * 0.4);
      grad.addColorStop(0, this.lit.colour);
      grad.addColorStop(0.7, "rgba(0,0,0,0)");
      g.globalAlpha = this.lit.strength;
      g.fillStyle = grad;
      g.fillRect(0, 0, w, h);
    }
    if (this.dim > 0) {
      g.globalAlpha = this.dim;
      g.fillStyle = "#0a0d1a";
      g.fillRect(0, 0, w, h);
    }
    g.globalAlpha = 1;
    g.globalCompositeOperation = "source-over";
    ctx.drawImage(this.c, this.at.x - ox, this.at.ground - oy);
  }

  private get turn(): number { return this.side * (1 - 0.1 * this.give); }
  private get breath(): number { return 1 + Math.sin(this.time * 2.1) * 0.004; }
  /** Where a point of the painting he is in now lands on the stage. */
  private place(p: Vec): Vec {
    const x = (p.x - this.def.poses[POSES[this.pose]].foot) * this.k, y = (p.y - this.def.ground) * this.k;
    return { x: this.at.x + (x - this.lean * y) * this.turn, y: this.at.ground + y * this.breath };
  }
}
