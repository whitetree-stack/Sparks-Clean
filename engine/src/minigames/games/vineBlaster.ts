// Vine Blaster (Region 2, top of the Ironwood canopy). The Beacon stands caged in black metal vines, and more creep in
// from the edges of the sky. Move the aiming ring with the stick and hold R2: the Sparkfire Cutter fires orbs of light
// that make a vine recoil, then wither and shrink back where it came from. Hold A to charge a big shot, the only thing
// that stops the thick old vines. A vine that reaches the Beacon drains its light. Five waves; the brothers take turns.

import { VineRig, type VineArt } from "../rig/vine";
import { vineDef } from "../rig/vineDef";
import { canvas, clamp, damp, drawCover, H, Particles, pick, rand, shard, softLight, trimmed, twinkle, vignette, W, type Img } from "../framework/draw";
import type { Input } from "../framework/input";
import type { Hud, Level, LevelContext, MinigameDef, Player } from "../framework/types";

type Kind = "vine" | "tendril" | "old";

/** Each wave: how many of each vine, how fast they creep (px/s) and how often a new one comes. */
const WAVES = [
  { vine: 6, tendril: 0, old: 0, creep: 26, every: 3.4, at: 2 },
  { vine: 8, tendril: 0, old: 0, creep: 32, every: 2.8, at: 3 },
  { vine: 7, tendril: 5, old: 0, creep: 36, every: 2.4, at: 3 },
  { vine: 7, tendril: 5, old: 1, creep: 38, every: 2.3, at: 4 },
  { vine: 8, tendril: 6, old: 2, creep: 42, every: 2.1, at: 4 },
];

const KINDS: Record<Kind, { scale: number; hp: number; speed: number }> = {
  vine: { scale: 0.78, hp: 3, speed: 1 },
  tendril: { scale: 0.55, hp: 1, speed: 1.9 },
  old: { scale: 1.08, hp: 2, speed: 0.6 }, // hp in charged shots: plain orbs only make it flinch
};

const BEACON = { x: 960, y: 470, r: 150 };
const CHARGE_S = 0.75;

interface Art {
  backdrop: Img;
  crown: HTMLCanvasElement;
  beacon: [Img, Img, Img]; // caged, half free, free
  aim: Record<Player, Img>;
  /** The same, in shadow, for the brother waiting his turn. */
  aimDim: Record<Player, Img>;
  muzzle: Record<Player, number>; // height of the Cutter's tip, as a fraction of the picture
  vine: VineArt;
  orb: HTMLCanvasElement;
  orbBig: HTMLCanvasElement;
  spark: HTMLCanvasElement;
  violet: HTMLCanvasElement;
  warm: HTMLCanvasElement;
  shard: HTMLCanvasElement;
  shardGlow: HTMLCanvasElement;
  vignette: HTMLCanvasElement;
}

// --- pictures made in code -------------------------------------------------------------------------------------------

/**
 * The top of the great tree: the Beacon stands on the crown of the climb's trunk picture, and the boys on a bough made
 * from the same picture turned on its side. Without it, plain painted boughs stand in.
 */
function paintCrown(trunk: Img | null): HTMLCanvasElement {
  const c = canvas(W, H);
  const g = c.getContext("2d")!;
  g.save();
  g.filter = "blur(18px)";
  g.fillStyle = "rgba(0,0,0,0.6)";
  g.fillRect(200, 1000, 1520, 120);
  g.restore();
  if (trunk) {
    // the crown, under the Beacon's foot
    const s = 0.95;
    const w = trunk.width * s;
    g.drawImage(trunk, 0, 0, trunk.width, (H - 700) / s, W / 2 - w / 2 + 8, 700, w, H - 700);
    // the bough: a straight stretch of trunk, laid across the bottom
    const sx = trunk.width * 0.3, sw = trunk.width * 0.42, sy = trunk.height * 0.55, sh = trunk.height * 0.33;
    g.save();
    g.translate(0, 1062);
    g.rotate(-Math.PI / 2);
    g.drawImage(trunk, sx, sy, sw, sh, -62, -20, 124, W + 40);
    g.restore();
    return c;
  }
  const bough = (pts: [number, number][], width: number) => {
    g.strokeStyle = "#3d3a3a";
    g.lineCap = "round";
    g.lineWidth = width;
    g.beginPath();
    g.moveTo(pts[0][0], pts[0][1]);
    for (const [x, y] of pts.slice(1)) g.lineTo(x, y);
    g.stroke();
  };
  bough([[-60, 1060], [960, 1050], [1980, 1058]], 110);
  bough([[960, 1100], [955, 735]], 150);
  return c;
}

function standIn(w: number, h: number, colour: string, label = ""): HTMLCanvasElement {
  const c = canvas(w, h);
  const g = c.getContext("2d")!;
  g.fillStyle = colour;
  g.beginPath();
  g.roundRect(4, 4, w - 8, h - 8, Math.min(w, h) / 4);
  g.fill();
  if (label) {
    g.fillStyle = "rgba(255,255,255,0.85)";
    g.font = `bold ${Math.round(w / 6)}px Georgia`;
    g.textAlign = "center";
    g.fillText(label, w / 2, h / 2);
  }
  return c;
}

/** Plain shapes in the vine parts' sizes, so the game plays before the parts sheet is cut. */
function standInVine(): VineArt {
  const stem = (w: number, h: number, thick: number) => {
    const c = canvas(w, h);
    const g = c.getContext("2d")!;
    g.strokeStyle = "#2b2230";
    g.lineCap = "round";
    g.lineWidth = thick;
    g.beginPath();
    g.moveTo(26, h / 2);
    g.lineTo(w - 26, h / 2);
    g.stroke();
    return c;
  };
  const blob = (w: number, h: number, colour: string) => {
    const c = canvas(w, h);
    const g = c.getContext("2d")!;
    g.fillStyle = colour;
    g.beginPath();
    g.ellipse(w / 2, h / 2, w / 2 - 4, h / 2 - 4, 0, 0, Math.PI * 2);
    g.fill();
    return c;
  };
  return {
    segThick: stem(340, 137, 90), segMid: stem(263, 94, 64), segThin: stem(234, 65, 40),
    pod: blob(299, 235, "#3a2a40"), podOpen: blob(305, 295, "#5a2a6a"), podWithered: blob(275, 228, "#2a2420"),
    podHalo: softLight("rgba(190,90,255,0.8)", 256), leaf: blob(313, 163, "#2d3a2a"), thorn: blob(209, 135, "#222"),
    tendril: stem(280, 116, 14), root: blob(339, 192, "#221a14"),
  };
}

// --- one wave --------------------------------------------------------------------------------------------------------

interface Vine {
  kind: Kind;
  rig: VineRig;
  /** Where its stem comes in from, off screen, and the way it points (towards the Beacon). */
  from: { x: number; y: number };
  dir: { x: number; y: number };
  angle: number;
  advance: number;
  hp: number;
  /** Seconds before it may reach for the Beacon again. */
  rest: number;
  striking: boolean;
  gone: boolean;
  hitFlash: number;
}

interface Orb {
  x: number; y: number; vx: number; vy: number;
  big: boolean; t: number; life: number;
  hit: Set<Vine>;
}

class Wave implements Level {
  state: Level["state"] = "playing";
  shards = 0;
  hud: Hud;

  private cfg: (typeof WAVES)[number];
  private queue: Kind[];
  private vines: Vine[] = [];
  private orbs: Orb[] = [];
  private fx = new Particles();
  private aim = { x: BEACON.x + 320, y: BEACON.y - 80 };
  private fireIn = 0;
  private charge = 0;
  private spawnIn = 1;
  private energy: number;
  private lostEnergy = 0;
  private cleared = 0;
  private total: number;
  private time = 0;
  private beaconShake = 0;
  private beaconGlow = 0;
  private light = 0;
  private recoil = 0;
  private faceLeft: boolean;
  private wisp: { x: number; y: number; t: number; vx: number; caught: boolean } | null = null;
  private wispAt: number;
  private oldHint = 0;

  constructor(private c: LevelContext<Art>) {
    this.cfg = WAVES[Math.min(c.level, WAVES.length - 1)];
    const kinds: Kind[] = [];
    for (let i = 0; i < this.cfg.vine; i++) kinds.push("vine");
    for (let i = 0; i < this.cfg.tendril; i++) kinds.push("tendril");
    // the old vines come in the second half of the wave
    this.queue = shuffle(kinds);
    for (let i = 0; i < this.cfg.old; i++) this.queue.splice(Math.floor(this.queue.length * (0.5 + 0.4 * (i / Math.max(1, this.cfg.old)))), 0, "old");
    this.total = this.queue.length;
    this.energy = c.easy ? 5 : 3;
    this.faceLeft = c.player === "tristan";
    this.light = (c.cleared + 0) / c.levels;
    this.wispAt = rand(6, 14);
    this.hud = { hearts: this.energy, heartsMax: this.energy, progress: 0, goal: this.total, icons: [], active: -1, note: "" };
  }

  private get where(): number {
    return this.c.player === "tristan" ? 690 : 1230;
  }

  // --- update --------------------------------------------------------------------------------------------------------

  update(dt: number, input: Input): void {
    this.time += dt;
    const playing = this.state === "playing";
    const easy = this.c.easy;

    // Aim: the stick moves the ring; easy mode pulls it gently onto the nearest vine.
    if (playing) {
      const speed = 1250;
      this.aim.x = clamp(this.aim.x + input.x * speed * dt, 60, W - 60);
      this.aim.y = clamp(this.aim.y + input.y * speed * dt, 120, 900);
      if (easy && Math.hypot(input.x, input.y) < 0.2) {
        const near = this.nearestPod(this.aim.x, this.aim.y, 220);
        if (near) {
          this.aim.x = damp(this.aim.x, near.x, 4, dt);
          this.aim.y = damp(this.aim.y, near.y, 4, dt);
        }
      }
      const m = this.muzzle();
      if (Math.abs(this.aim.x - m.x) > 40) this.faceLeft = this.aim.x < this.where;

      // R2 (held): a stream of orbs. A (held): charge a big one, fired on release.
      this.fireIn -= dt;
      if (input.held("r2") && this.fireIn <= 0 && this.charge === 0) {
        this.fire(false);
        this.fireIn = 0.15;
      }
      if (input.held("a")) {
        const before = this.charge;
        this.charge = Math.min(CHARGE_S, this.charge + dt);
        if (before < CHARGE_S && this.charge >= CHARGE_S) this.c.sfx.chime(9, { gain: 0.18, length: 0.5 });
        if (Math.random() < dt * 30 * (this.charge / CHARGE_S)) {
          const a = rand(0, Math.PI * 2), r = rand(60, 110);
          this.fx.add({ x: m.x + Math.cos(a) * r, y: m.y + Math.sin(a) * r, vx: -Math.cos(a) * r * 3, vy: -Math.sin(a) * r * 3, img: this.c.art.spark, size: rand(14, 26), life: 0.3, drag: 0.5 });
        }
      } else if (this.charge > 0) {
        if (this.charge >= CHARGE_S) this.fire(true);
        this.charge = 0;
      }

      this.spawnIn -= dt;
      const alive = this.vines.filter((v) => !v.gone && !v.rig.withered).length;
      if (this.queue.length && (this.spawnIn <= 0 || alive === 0) && alive < this.cfg.at) {
        this.spawn(this.queue.shift()!);
        this.spawnIn = this.cfg.every * rand(0.8, 1.25) / (easy ? 0.8 : 1);
      }
      if (!this.wisp && this.time > this.wispAt && !this.shards) {
        const left = Math.random() < 0.5;
        this.wisp = { x: left ? -60 : W + 60, y: rand(180, 420), t: 0, vx: left ? 170 : -170, caught: false };
        this.c.sfx.chime(11, { gain: 0.1, length: 1.4 });
      }
    }

    this.stepOrbs(dt);
    this.stepVines(dt);
    this.stepWisp(dt);
    this.fx.update(dt);
    this.beaconShake = Math.max(0, this.beaconShake - dt * 2.5);
    this.beaconGlow = Math.max(0, this.beaconGlow - dt * 1.5);
    this.recoil = Math.max(0, this.recoil - dt * 6);
    const goal = (this.c.cleared + this.cleared / this.total) / this.c.levels;
    this.light = damp(this.light, goal, 2.5, dt);
    this.oldHint = Math.max(0, this.oldHint - dt);

    this.hud.hearts = this.energy;
    this.hud.progress = this.cleared;
    this.hud.note = this.vines.some((v) => v.kind === "old" && !v.gone && !v.rig.withered) ? "Thick vine! Hold A to charge" : "Hold R2 to fire";
  }

  /** The tip of the Cutter, in the hands of whoever's turn it is. */
  private muzzle(): { x: number; y: number } {
    const a = this.c.art;
    const img = a.aim[this.c.player];
    const h = this.c.player === "henry" ? 330 : 350;
    const w = (h * img.width) / img.height;
    const top = 1018 - h;
    return { x: this.where + (this.faceLeft ? -1 : 1) * (w / 2 - 8), y: top + h * a.muzzle[this.c.player] };
  }

  private fire(big: boolean): void {
    const m = this.muzzle();
    const dx = this.aim.x - m.x, dy = this.aim.y - m.y;
    const d = Math.hypot(dx, dy) || 1;
    const speed = big ? 1900 : 2400;
    this.orbs.push({ x: m.x, y: m.y, vx: (dx / d) * speed, vy: (dy / d) * speed, big, t: 0, life: Math.min(1.2, d / speed + 0.25), hit: new Set() });
    this.recoil = big ? 1 : 0.5;
    const sfx = this.c.sfx;
    if (big) sfx.whoosh({ gain: 0.35, length: 0.6, from: 300, to: 2200 });
    else sfx.chime(rand(6, 9) | 0, { gain: 0.06, length: 0.18 });
    this.fx.add({ x: m.x, y: m.y, img: this.c.art.spark, size: big ? 160 : 70, life: 0.15, grow: 1.6 });
  }

  private spawn(kind: Kind): void {
    // In from the left, the right or the sky. Every vine starts the same way out, so none arrives at once.
    const side = pick(["left", "right", "top", "left", "right"] as const);
    const angle = side === "left" ? rand(-0.75, 0.35) : side === "right" ? Math.PI - rand(-0.75, 0.35) : -Math.PI / 2 + rand(-0.6, 0.6);
    const from = { x: BEACON.x + Math.cos(angle) * 1050, y: BEACON.y + Math.sin(angle) * 1050 };
    const dir = { x: -Math.cos(angle), y: -Math.sin(angle) };
    const k = KINDS[kind];
    const rig = new VineRig(this.c.art.vine, vineDef, { x: from.x, y: from.y, scale: k.scale });
    rig.showRoot = false;
    rig.regrow();
    const v: Vine = { kind, rig, from, dir, angle: Math.atan2(dir.y, dir.x) + Math.PI / 2, advance: 0, hp: k.hp, rest: 0, striking: false, gone: false, hitFlash: 0 };
    rig.onEvent = (e) => {
      if (e === "impact" && v.striking) this.bite(v);
    };
    this.vines.push(v);
    this.c.sfx.whoosh({ gain: 0.08, length: 0.8, from: 200, to: 120 });
  }

  /** The vine's own up-the-page frame is turned to point at the Beacon: these move points in and out of it. */
  private toScreen(v: Vine, p: { x: number; y: number }): { x: number; y: number } {
    const b = v.rig.base, c = Math.cos(v.angle), s = Math.sin(v.angle);
    const x = p.x - b.x, y = p.y - b.y;
    return { x: b.x + x * c - y * s, y: b.y + x * s + y * c };
  }

  private toRig(v: Vine, p: { x: number; y: number }): { x: number; y: number } {
    const b = v.rig.base, c = Math.cos(-v.angle), s = Math.sin(-v.angle);
    const x = p.x - b.x, y = p.y - b.y;
    return { x: b.x + x * c - y * s, y: b.y + x * s + y * c };
  }

  private stepVines(dt: number): void {
    const easy = this.c.easy;
    for (const v of this.vines) {
      if (v.gone) continue;
      const k = KINDS[v.kind];
      v.hitFlash = Math.max(0, v.hitFlash - dt * 4);
      v.rest = Math.max(0, v.rest - dt);
      if (v.rig.withered) {
        // A withered vine shrinks back out the way it came.
        v.advance = Math.max(-80, v.advance - dt * 420);
        if (v.advance <= -80) v.gone = true;
      } else if (this.state === "playing" && !v.rig.busy) {
        const tip = this.toScreen(v, v.rig.center);
        const near = Math.hypot(tip.x - BEACON.x, tip.y - BEACON.y);
        if (near < BEACON.r + 70 && v.rest <= 0) {
          v.striking = true;
          v.rig.strike(...xy(this.toRig(v, BEACON)));
        } else if (near > BEACON.r + 30) v.advance += this.cfg.creep * k.speed * (easy ? 0.7 : 1) * dt;
      }
      v.rig.base = { x: v.from.x + v.dir.x * v.advance, y: v.from.y + v.dir.y * v.advance };
      v.rig.look = this.toRig(v, BEACON);
      v.rig.update(dt);
    }
    this.vines = this.vines.filter((v) => !v.gone);
    if (this.state === "playing" && this.cleared >= this.total) {
      this.state = "won";
      this.c.sfx.fanfare();
      this.beaconGlow = 1;
      this.fx.burst(BEACON.x, BEACON.y, this.c.art.spark, { count: 40, speed: 700, size: 44, life: 1.2, gravity: 60 });
    }
  }

  private bite(v: Vine): void {
    v.striking = false;
    v.rest = 4;
    v.advance = Math.max(0, v.advance - 240);
    if (this.state !== "playing") return;
    this.energy--;
    this.lostEnergy++;
    this.beaconShake = 1;
    this.c.sfx.oops();
    this.c.sfx.crackle(0.3);
    for (let i = 0; i < 16; i++) this.fx.add({ x: BEACON.x + rand(-60, 60), y: BEACON.y + rand(-120, 120), vx: rand(-300, 300), vy: rand(-300, 100), img: this.c.art.violet, size: rand(20, 40), life: rand(0.4, 0.8), gravity: 300 });
    if (this.energy <= 0) this.state = "lost";
  }

  private stepOrbs(dt: number): void {
    for (const o of this.orbs) {
      o.t += dt;
      o.x += o.vx * dt;
      o.y += o.vy * dt;
      // a trail
      if (Math.random() < dt * (o.big ? 90 : 40)) this.fx.add({ x: o.x, y: o.y, vx: rand(-30, 30), vy: rand(-30, 30), img: this.c.art.spark, size: o.big ? rand(30, 50) : rand(12, 22), life: 0.3, drag: 0.2 });
      // easy mode: orbs curve a little towards the nearest vine
      if (this.c.easy) {
        const p = this.nearestPod(o.x, o.y, 200);
        if (p) {
          o.vx += (p.x - o.x) * 9 * dt;
          o.vy += (p.y - o.y) * 9 * dt;
        }
      }
      for (const v of this.vines) {
        if (v.gone || v.rig.withered || o.hit.has(v)) continue;
        if (this.touches(v, o)) {
          o.hit.add(v);
          this.strikeVine(v, o);
          if (!o.big) o.t = o.life; // a small orb is spent; a big one carries on
        }
      }
      if (this.wisp && !this.wisp.caught && Math.hypot(o.x - this.wisp.x, o.y - this.wisp.y) < 70) {
        this.wisp.caught = true;
        this.shards = 1;
        this.c.sfx.fanfare();
        this.fx.burst(this.wisp.x, this.wisp.y, this.c.art.shard, { count: 8, speed: 260, size: 40, life: 0.9, gravity: 100 });
      }
      if (o.t >= o.life) this.fx.burst(o.x, o.y, this.c.art.spark, { count: o.big ? 18 : 6, speed: o.big ? 420 : 200, size: o.big ? 36 : 20, life: 0.4, gravity: 0 });
    }
    this.orbs = this.orbs.filter((o) => o.t < o.life);
  }

  /** Does the orb touch the vine's stem or pod? */
  private touches(v: Vine, o: Orb): boolean {
    const r = o.big ? 70 : this.c.easy ? 34 : 24;
    const s = v.rig.scale;
    const pts = v.rig.points.map((p) => this.toScreen(v, p));
    const pod = this.toScreen(v, v.rig.center);
    if (Math.hypot(o.x - pod.x, o.y - pod.y) < r + 70 * s) return true;
    for (let i = 1; i < pts.length; i++) {
      if (pts[i].x < -20 || pts[i].x > W + 20 || pts[i].y < -20) continue;
      if (segDist(o, pts[i - 1], pts[i]) < r + 26 * s) return true;
    }
    return false;
  }

  private strikeVine(v: Vine, o: Orb): void {
    const sfx = this.c.sfx;
    const at = this.toRig(v, o);
    v.hitFlash = 1;
    v.striking = false;
    if (v.kind === "old" && !o.big) {
      // Plain light only stings the thick vines.
      v.rig.recoil(at.x, at.y);
      v.advance = Math.max(0, v.advance - 12);
      sfx.pop(0.12);
      this.oldHint = 2;
      this.fx.burst(o.x, o.y, this.c.art.spark, { count: 5, speed: 260, size: 18, life: 0.3, gravity: 0 });
      return;
    }
    v.hp -= o.big && v.kind !== "old" ? 3 : 1;
    this.fx.burst(o.x, o.y, this.c.art.violet, { count: o.big ? 22 : 10, speed: o.big ? 520 : 300, size: o.big ? 40 : 26, life: 0.5, gravity: 200 });
    if (v.hp <= 0) {
      v.rig.defeat();
      this.cleared++;
      sfx.chime(2 + Math.min(this.cleared, 10), { gain: 0.3, length: 1 });
      sfx.whoosh({ gain: 0.15, length: 0.9, from: 900, to: 150 });
    } else {
      v.rig.recoil(at.x, at.y);
      v.advance = Math.max(0, v.advance - (o.big ? 160 : 70));
      sfx.thud(0.25);
    }
  }

  private nearestPod(x: number, y: number, within: number): { x: number; y: number } | null {
    let best: { x: number; y: number } | null = null, bd = within;
    for (const v of this.vines) {
      if (v.gone || v.rig.withered) continue;
      const p = this.toScreen(v, v.rig.center);
      const d = Math.hypot(p.x - x, p.y - y);
      if (d < bd) [best, bd] = [p, d];
    }
    return best;
  }

  private stepWisp(dt: number): void {
    const w = this.wisp;
    if (!w) return;
    w.t += dt;
    if (w.caught) return;
    w.x += w.vx * dt;
    w.y += Math.sin(w.t * 2.2) * 60 * dt;
    if (w.x < -100 || w.x > W + 100) {
      this.wisp = null;
      this.wispAt = this.time + rand(8, 14);
    }
  }

  stars(): number {
    const slack = this.c.easy ? 2 : 1;
    return this.lostEnergy === 0 ? 3 : this.lostEnergy <= slack ? 2 : 1;
  }

  // --- drawing -------------------------------------------------------------------------------------------------------

  draw(g: CanvasRenderingContext2D): void {
    const a = this.c.art;
    drawCover(g, a.backdrop);
    // the sky warms as the Beacon frees itself
    g.save();
    g.globalCompositeOperation = "lighter";
    g.globalAlpha = 0.15 + 0.45 * this.light + 0.4 * this.beaconGlow;
    g.drawImage(a.warm, BEACON.x - 900, BEACON.y - 700, 1800, 1400);
    g.restore();

    // vines that come from the sky go behind the Beacon; the rest in front
    for (const v of this.vines) this.drawVine(g, v, true);
    g.drawImage(a.crown, 0, 0);
    this.drawBeacon(g);
    for (const v of this.vines) this.drawVine(g, v, false);
    this.drawBoys(g);

    // light
    g.save();
    g.globalCompositeOperation = "lighter";
    for (const v of this.vines) {
      if (v.gone) continue;
      g.save();
      this.vineFrame(g, v);
      v.rig.drawGlow(g);
      g.restore();
      if (v.hitFlash > 0) {
        const p = this.toScreen(v, v.rig.center);
        g.globalAlpha = v.hitFlash * 0.8;
        g.drawImage(a.violet, p.x - 90, p.y - 90, 180, 180);
        g.globalAlpha = 1;
      }
    }
    for (const o of this.orbs) {
      const img = o.big ? a.orbBig : a.orb;
      const s = o.big ? 150 : 64;
      g.drawImage(img, o.x - s / 2, o.y - s / 2, s, s);
    }
    this.fx.draw(g, true);
    if (this.wisp && !this.wisp.caught) {
      const { x, y } = this.wisp;
      g.drawImage(a.shardGlow, x - 80, y - 80, 160, 160);
      g.globalCompositeOperation = "source-over";
      g.drawImage(a.shard, x - 34, y - 34, 68, 68);
      g.globalCompositeOperation = "lighter";
    }
    g.restore();
    this.fx.draw(g, false);
    g.drawImage(a.vignette, 0, 0);
    this.drawAim(g);
  }

  private vineFrame(g: CanvasRenderingContext2D, v: Vine): void {
    const b = v.rig.base;
    g.translate(b.x, b.y);
    g.rotate(v.angle);
    g.translate(-b.x, -b.y);
  }

  private drawVine(g: CanvasRenderingContext2D, v: Vine, behind: boolean): void {
    if (v.gone || (v.from.y < 0) !== behind) return;
    const a = this.c.art;
    // The stem trails back off screen behind the moving part.
    const bone = vineDef.bones.thick;
    const segLen = 105 * v.rig.scale;
    const width = 0.55 * v.rig.scale;
    const b = v.rig.base;
    const steps = Math.ceil((v.advance + 140) / segLen);
    let px = b.x, py = b.y;
    for (let i = 1; i <= steps; i++) {
      const t = i * segLen;
      const wob = Math.sin(t * 0.012 + v.from.y) * 18;
      const nx = b.x - v.dir.x * t - v.dir.y * wob, ny = b.y - v.dir.y * t + v.dir.x * wob;
      const iv = { x: bone.b.x - bone.a.x, y: bone.b.y - bone.a.y };
      const len = Math.hypot(nx - px, ny - py);
      g.save();
      g.translate(px, py);
      g.rotate(Math.atan2(ny - py, nx - px));
      g.scale(len / Math.hypot(iv.x, iv.y), width);
      g.translate(-bone.a.x, -bone.a.y);
      g.drawImage(a.vine.segThick, 0, 0);
      g.restore();
      [px, py] = [nx, ny];
    }
    g.save();
    this.vineFrame(g, v);
    v.rig.draw(g);
    g.restore();
  }

  private drawBeacon(g: CanvasRenderingContext2D): void {
    const a = this.c.art;
    const h = 560;
    const k = this.light * 2; // 0..2 across the game: caged, half free, free
    const sx = this.beaconShake * Math.sin(this.time * 60) * 10;
    const pulse = 0.85 + 0.15 * Math.sin(this.time * 2.4);
    const dim = this.energy / (this.c.easy ? 5 : 3);
    g.save();
    g.globalCompositeOperation = "lighter";
    g.globalAlpha = clamp((0.35 + 0.65 * this.light) * pulse * (0.5 + 0.5 * dim) + this.beaconGlow, 0, 1);
    g.drawImage(a.warm, BEACON.x - 330, BEACON.y - 360, 660, 720);
    g.restore();
    const layers: [Img, number][] = [
      [a.beacon[0], clamp(1 - k, 0, 1)],
      [a.beacon[1], k <= 1 ? clamp(k, 0, 1) : clamp(2 - k, 0, 1)],
      [a.beacon[2], clamp(k - 1, 0, 1)],
    ];
    for (const [img, alpha] of layers) {
      if (alpha <= 0.01) continue;
      const w = (h * img.width) / img.height;
      g.globalAlpha = alpha;
      g.drawImage(img, BEACON.x - w / 2 + sx, 760 - h, w, h);
    }
    g.globalAlpha = 1;
  }

  private drawBoys(g: CanvasRenderingContext2D): void {
    const a = this.c.art;
    for (const p of ["tristan", "henry"] as Player[]) {
      const active = p === this.c.player;
      const img = active ? a.aim[p] : a.aimDim[p];
      const h = p === "henry" ? 330 : 350;
      const w = (h * img.width) / img.height;
      const x = p === "tristan" ? 690 : 1230;
      const left = active ? this.faceLeft : p === "tristan";
      const kick = active ? this.recoil * 8 : 0;
      g.save();
      g.translate(x + (left ? kick : -kick), 1018);
      if (left) g.scale(-1, 1);
      g.drawImage(img, -w / 2, -h, w, h);
      g.restore();
    }
  }

  private drawAim(g: CanvasRenderingContext2D): void {
    if (this.state !== "playing") return;
    const { x, y } = this.aim;
    const r = this.c.easy ? 46 : 38;
    const spin = this.time * 1.5;
    g.save();
    g.translate(x, y);
    g.strokeStyle = "rgba(255,236,190,0.9)";
    g.lineWidth = 4;
    for (let i = 0; i < 4; i++) {
      g.beginPath();
      g.arc(0, 0, r, spin + i * (Math.PI / 2) + 0.25, spin + (i + 1) * (Math.PI / 2) - 0.25);
      g.stroke();
    }
    g.fillStyle = "rgba(255,236,190,0.9)";
    g.beginPath();
    g.arc(0, 0, 4, 0, Math.PI * 2);
    g.fill();
    if (this.charge > 0) {
      const k = this.charge / CHARGE_S;
      g.strokeStyle = k >= 1 ? "rgba(255,255,255,1)" : "rgba(160,210,255,0.95)";
      g.lineWidth = 8;
      g.beginPath();
      g.arc(0, 0, r + 14, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * k);
      g.stroke();
    }
    g.restore();
  }
}

function xy(p: { x: number; y: number }): [number, number] {
  return [p.x, p.y];
}

/** Distance from a point to a line segment. */
function segDist(p: { x: number; y: number }, a: { x: number; y: number }, b: { x: number; y: number }): number {
  const dx = b.x - a.x, dy = b.y - a.y;
  const t = clamp(((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1), 0, 1);
  return Math.hypot(p.x - (a.x + dx * t), p.y - (a.y + dy * t));
}

function shuffle<T>(list: T[]): T[] {
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}

function dimmed(img: Img): HTMLCanvasElement {
  const c = canvas(img.width, img.height);
  const g = c.getContext("2d")!;
  g.filter = "brightness(0.55)";
  g.drawImage(img, 0, 0);
  return c;
}

/** Height of the Cutter's tip in an aiming picture: the rightmost solid pixels. */
function muzzleOf(img: Img): number {
  const w = 120, h = Math.round((120 * img.height) / img.width);
  const c = canvas(w, h);
  const g = c.getContext("2d", { willReadFrequently: true })!;
  g.drawImage(img, 0, 0, w, h);
  const data = g.getImageData(0, 0, w, h).data;
  for (let x = w - 1; x > w * 0.6; x--) {
    const rows: number[] = [];
    for (let y = 0; y < h * 0.6; y++) if (data[(y * w + x) * 4 + 3] > 100) rows.push(y);
    if (rows.length) return (rows[0] + rows[rows.length - 1]) / 2 / h;
  }
  return 0.22;
}

export const vineBlaster: MinigameDef<Art> = {
  id: "vine_blaster",
  title: "Vine Blaster",
  place: "Ironwood Valley · Uncle Ryan",
  levels: WAVES.length,
  levelName: (i) => `Wave ${i + 1}`,
  goal: (i) =>
    [
      "Vines are creeping in! Keep them away from the Beacon.",
      "More vines, from the sky too.",
      "Quick little tendrils now. They're fast but weak.",
      "A thick old vine is coming. Hold A to charge a big shot!",
      "The last wave. Free the Beacon!",
    ][i] ?? "Keep the vines away from the Beacon.",
  hint: (i) =>
    i >= 3
      ? "Thick vines only feel a charged shot: hold A until the ring glows white, then let go."
      : "Aim the ring at a vine's pod and hold R2. Each hit pushes it back.",
  controls: (i) => [
    ["Stick", "aim"],
    ["R2", "hold to fire"],
    ...((i >= 3 ? [["A", "hold, then let go: big shot"]] : []) as [string, string][]),
  ],
  doneText: "The Ironwood Beacon is free!",

  async load(image) {
    const names = ["seg_thick", "seg_mid", "seg_thin", "pod", "pod_open", "pod_withered", "pod_glow_halo", "leaf", "thorn", "tendril", "root"];
    const [backdrop, caged, half, free, tristan, henry, trunk, ...parts] = await Promise.all([
      image("minigames/vine_blaster/canopy_backdrop"),
      image("minigames/vine_blaster/beacon_caged"),
      image("minigames/vine_blaster/beacon_half"),
      image("minigames/vine_blaster/beacon_free"),
      image("minigames/vine_blaster/tristan_aim"),
      image("minigames/vine_blaster/henry_aim"),
      image("minigames/climb/trunk"),
      ...names.map((n) => image(`creatures/vine/${n}`)),
    ]);
    const vine: VineArt = parts.every(Boolean)
      ? (() => {
          const [segThick, segMid, segThin, pod, podOpen, podWithered, podHalo, leaf, thorn, tendril, root] = parts as Img[];
          return { segThick, segMid, segThin, pod, podOpen, podWithered, podHalo, leaf, thorn, tendril, root };
        })()
      : standInVine();
    const beacon = (img: Img | null, colour: string): Img => (img ? trimmed(img) : standIn(240, 560, colour, "Beacon"));
    const aim = {
      tristan: tristan ? trimmed(tristan) : standIn(230, 350, "#7a1a1a", "Tristan"),
      henry: henry ? trimmed(henry) : standIn(230, 330, "#1f4f8a", "Henry"),
    };
    return {
      backdrop: backdrop ?? standIn(1920, 1080, "#0d1a2e"),
      crown: paintCrown(trunk ? trimmed(trunk) : null),
      beacon: [beacon(caged, "#3a3020"), beacon(half, "#8a6a30"), beacon(free, "#e0b040")],
      aim,
      aimDim: { tristan: dimmed(aim.tristan), henry: dimmed(aim.henry) },
      muzzle: { tristan: tristan ? muzzleOf(aim.tristan) : 0.25, henry: henry ? muzzleOf(aim.henry) : 0.25 },
      vine,
      orb: softLight("rgba(200,235,255,1)", 64),
      orbBig: softLight("rgba(235,245,255,1)", 128),
      spark: twinkle("200,230,255"),
      violet: softLight("rgba(170,80,255,0.8)", 64),
      warm: softLight("rgba(255,200,110,0.7)", 256),
      shard: shard(),
      shardGlow: softLight("rgba(255,240,190,0.9)", 128),
      vignette: vignette(0.45),
    };
  },

  level: (context) => new Wave(context),
};

