// A boy seen from behind who aims his light: one painted body standing, one lunging, and his right arm drawn apart so
// it can turn at the shoulder. Shared by Cuckoo Chaos and Vine Blaster. Henry's lantern is a piece of its own and hangs
// from his fist, so it stays upright whatever the arm does. The whole boy is mirrored to aim at things on his left.
import { clamp, damp, W } from "../framework/draw";
import type { Vec, Who } from "./boy";
import type { Img } from "./spider";

const PIECES = ["stand", "lunge", "arm", "lantern"] as const;
type Piece = (typeof PIECES)[number];

/** A body picture: where the arm joins, the foot that stays put, the ground line, and where the head ends (it goes over the arm). */
interface Body { shoulder: Vec; foot: number; ground: number; head: number }
interface Def {
  stand: Body;
  lunge: Body;
  /** The arm picture: the shoulder it turns on, the fist, the point the aim goes through, and its size against the bodies. */
  arm: { shoulder: Vec; fist: Vec; tip: Vec; size: number };
  /** The lantern picture: where it hangs from, and its flame. */
  lantern?: { hook: Vec; flame: Vec };
  /** The arm's angle at rest, and the steepest it goes standing and lunging: 0 is straight up, positive to his right. */
  rest: number;
  steepest: [stand: number, lunge: number];
}

/** Measured from the cut pictures, in their own pixels. A redrawn sheet needs measuring again. */
const DEFS: Record<Who, Def> = {
  tristan: {
    stand: { shoulder: { x: 292, y: 302 }, foot: 72, ground: 1000, head: 232 },
    lunge: { shoulder: { x: 480, y: 292 }, foot: 66, ground: 840, head: 226 },
    arm: { shoulder: { x: 78, y: 920 }, fist: { x: 143, y: 525 }, tip: { x: 148, y: 75 }, size: 0.76 },
    rest: 2.45,
    steepest: [-0.2, 0.3],
  },
  henry: {
    stand: { shoulder: { x: 322, y: 338 }, foot: 85, ground: 992, head: 276 },
    lunge: { shoulder: { x: 502, y: 328 }, foot: 62, ground: 850, head: 270 },
    arm: { shoulder: { x: 110, y: 681 }, fist: { x: 340, y: 80 }, tip: { x: 340, y: 80 }, size: 0.46 },
    lantern: { hook: { x: 78, y: 9 }, flame: { x: 82, y: 385 } },
    rest: 2.95,
    steepest: [0.75, 1.0],
  },
};

/** Pictures are kept this much finer than they are drawn, so a turned arm stays sharp. */
const FINE = 1.5;

export interface LightBoyArt { who: Who; pieces: Partial<Record<Piece, Img>> }

/** The boy's pictures, or null when any is missing (the older boys stand in). */
export async function loadLightBoy(image: (name: string) => Promise<Img | null>, who: Who): Promise<LightBoyArt | null> {
  const need = PIECES.filter((p) => p !== "lantern" || DEFS[who].lantern);
  const got = await Promise.all(need.map((p) => image(`minigames/boys/${who}_${p}`)));
  if (!got.every(Boolean)) return null;
  return { who, pieces: Object.fromEntries(need.map((p, i) => [p, got[i]!])) };
}


export class LightBoy {
  /** What he points at, and how far his arm is raised to it (0 is at rest). */
  aim: Vec;
  raise = 0;
  /** Lunging, for a strong shot or a flash. */
  lunging = false;
  /** 0 to 1: how far the arm is kicked back, how dark he is, and how brightly the light at `lit.at` falls on him. */
  kick = 0;
  dim = 0;
  lit: { at: Vec; colour: string; strength: number } | null = null;
  /** The middle of the Cutter's crystal, or the lantern's flame. */
  tip: Vec = { x: 0, y: 0 };

  private def: Def;
  private k: number;
  private pieces: Partial<Record<Piece, Img>> = {};
  /** Which way he faces: 1 right, -1 left (mirrored). He turns in one frame, with a small give that settles. */
  private side: number;
  private give = 0;
  private lunge = 0;
  private angle: number;
  private sway = { t: 0, v: 0, x: 0 };
  private time = 0;
  private c: HTMLCanvasElement;

  constructor(art: LightBoyArt, private at: { x: number; ground: number; height: number }) {
    this.def = DEFS[art.who];
    this.k = at.height / this.def.stand.ground;
    this.angle = this.def.rest;
    // he starts facing the middle of the screen
    this.side = at.x > W / 2 ? -1 : 1;
    this.aim = { x: at.x + 200 * this.side, y: at.ground - at.height * 2 };
    for (const p of PIECES) {
      const img = art.pieces[p];
      if (!img) continue;
      const s = this.k * FINE * (p === "arm" || p === "lantern" ? this.def.arm.size : 1);
      const c = document.createElement("canvas"), g = c.getContext("2d")!;
      c.width = Math.ceil(img.width * s);
      c.height = Math.ceil(img.height * s);
      g.imageSmoothingQuality = "high";
      g.drawImage(img, 0, 0, img.width * s, img.height * s);
      this.pieces[p] = c;
    }
    this.c = document.createElement("canvas");
    this.c.width = Math.ceil(at.height * 3);
    this.c.height = Math.ceil(at.height * 2);
  }

  update(dt: number): void {
    this.time += dt;
    // he turns round for things well to his left, and stays turned until they are well to his right
    if (this.raise > 0.2 && (this.aim.x - this.at.x) * this.side < -70) { this.side = -this.side; this.give = 1; }
    this.give = damp(this.give, 0, 14, dt);
    this.lunge = damp(this.lunge, this.lunging ? 1 : 0, this.lunging ? 26 : 12, dt);
    this.kick = Math.max(0, this.kick - dt * 6);

    const s = this.shoulder(), { rest, steepest, arm } = this.def;
    const dx = (this.aim.x - this.at.x) * this.side - s.x, dy = this.aim.y - this.at.ground - s.y;
    const wanted = clamp(Math.atan2(dx, -dy), steepest[this.lunge > 0.5 ? 1 : 0], 2.2);
    this.angle = damp(this.angle, rest + (wanted - rest) * clamp(this.raise, 0, 1), 22, dt);

    // the lantern swings from how the fist moves
    const fist = this.reach(arm.fist);
    const moved = fist.x - this.sway.x;
    this.sway.x = fist.x;
    this.sway.v += -clamp(moved, -30, 30) * 0.12 - this.sway.t * 70 * dt - this.sway.v * 4 * dt;
    this.sway.t = clamp(this.sway.t + this.sway.v * dt, -0.45, 0.45);
    this.tip = this.place(this.light());
  }

  /** A shadow under his feet. Draw it before him. */
  drawShadow(ctx: CanvasRenderingContext2D, ground = this.at.ground): void {
    const b = this.body(), w = (this.lunge > 0.5 ? 340 : 215) * this.k;
    const mid = this.place({ x: (this.lunge > 0.5 ? 320 : 212) * this.k + this.shift(b), y: 0 }).x;
    ctx.save();
    ctx.fillStyle = "rgba(0,0,0,0.45)";
    ctx.beginPath();
    ctx.ellipse(mid, ground, w, 13, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  draw(ctx: CanvasRenderingContext2D): void {
    const g = this.c.getContext("2d")!, w = this.c.width, h = this.c.height, ox = w / 2, oy = h - 20;
    const b = this.body(), body = this.pieces[this.lunge > 0.5 ? "lunge" : "stand"]!;
    const { arm, lantern } = this.def, m = this.k * arm.size;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, w, h);
    // from here on: his own space, feet on y = 0, facing right
    const own = () => g.setTransform(this.turn, 0, 0, 1, ox, oy);
    const drawBody = () => {
      own();
      g.transform(1, 0, -this.lean(), this.breath(), this.foot(), 0);
      g.drawImage(body, -b.foot * this.k, -b.ground * this.k, body.width / FINE, body.height / FINE);
    };
    drawBody();
    if (lantern) {
      const f = this.reach(arm.fist);
      own();
      g.translate(f.x, f.y);
      g.rotate(this.sway.t);
      g.drawImage(this.pieces.lantern!, -lantern.hook.x * m, -lantern.hook.y * m, this.pieces.lantern!.width / FINE, this.pieces.lantern!.height / FINE);
    }
    const s = this.shoulder();
    own();
    g.translate(s.x, s.y);
    g.rotate(this.angle - this.straight());
    g.drawImage(this.pieces.arm!, -arm.shoulder.x * m, -arm.shoulder.y * m, this.pieces.arm!.width / FINE, this.pieces.arm!.height / FINE);
    // the arm reaches away from us, so his head goes over it
    g.save();
    own();
    g.transform(1, 0, -this.lean(), this.breath(), this.foot(), 0);
    g.beginPath();
    g.rect(-w, -b.ground * this.k - 50, w * 2, b.head * this.k + 50);
    g.clip();
    g.drawImage(body, -b.foot * this.k, -b.ground * this.k, body.width / FINE, body.height / FINE);
    g.restore();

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

  // --- where things are, in his own space ----------------------------------------------------------------------------

  private get turn(): number { return this.side * (1 - 0.1 * this.give); }
  private body(): Body { return this.lunge > 0.5 ? this.def.lunge : this.def.stand; }
  /** The planted foot: the same spot standing and lunging. */
  private foot(): number { return -140 * this.k; }
  private shift(b: Body): number { return this.foot() - b.foot * this.k; }
  /** Standing he tips into the lunge, and the lunge settles, so the change of picture falls in the middle of one move. */
  private lean(): number { return this.lunge > 0.5 ? -0.16 * (1 - this.lunge) * 2 : 0.24 * this.lunge * 2; }
  private breath(): number { return 1 + Math.sin(this.time * 2.1) * 0.004; }
  private straight(): number {
    const { shoulder, tip } = this.def.arm;
    return Math.atan2(tip.x - shoulder.x, shoulder.y - tip.y);
  }
  private shoulder(): Vec {
    const b = this.body(), y = (b.shoulder.y - b.ground) * this.k * this.breath();
    const back = this.kick * 14;
    return { x: b.shoulder.x * this.k + this.shift(b) - y * this.lean() - Math.sin(this.angle) * back, y: y + Math.cos(this.angle) * back };
  }
  /** A point of the arm's picture, with the arm as it is now. */
  private reach(p: Vec): Vec {
    const s = this.shoulder(), { arm } = this.def, m = this.k * arm.size, a = this.angle - this.straight();
    const x = (p.x - arm.shoulder.x) * m, y = (p.y - arm.shoulder.y) * m;
    return { x: s.x + x * Math.cos(a) - y * Math.sin(a), y: s.y + x * Math.sin(a) + y * Math.cos(a) };
  }
  private light(): Vec {
    const { arm, lantern } = this.def;
    if (!lantern) return this.reach(arm.tip);
    const f = this.reach(arm.fist), m = this.k * arm.size, x = (lantern.flame.x - lantern.hook.x) * m, y = (lantern.flame.y - lantern.hook.y) * m;
    return { x: f.x + x * Math.cos(this.sway.t) - y * Math.sin(this.sway.t), y: f.y + x * Math.sin(this.sway.t) + y * Math.cos(this.sway.t) };
  }
  private place(p: Vec): Vec { return { x: this.at.x + p.x * this.turn, y: this.at.ground + p.y }; }
}
