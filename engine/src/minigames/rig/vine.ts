// Cutout puppet rig for a menacing vine seen from the side: a chain of stem segments growing from a root clump,
// ending in a thorny pod that opens, snaps and glows, with leaves and tendrils along the stem.
//
// The chain is driven by joint angles: a reach solver (CCD) aims the pod at a point, a travelling wave adds the
// sway, and each joint follows on its own spring (stiff at the root, loose at the tip) so motion whips along the
// stem. No DOM or framework code: give it images and a 2D canvas context. Units are screen pixels times `scale`.

import type { Img } from "./spider";

export type Vec = { x: number; y: number };

export interface VineArt {
  segThick: Img; segMid: Img; segThin: Img; pod: Img; podOpen: Img; podWithered: Img; podHalo: Img;
  leaf: Img; thorn: Img; tendril: Img; root: Img;
}

/** Joint centres (ball ends) of a stem picture. */
export interface Bone { a: Vec; b: Vec }

/** Where things are in the art (pixels in the cut pictures) and how the stem is built (rig units). */
export interface VineDef {
  bones: { thick: Bone; mid: Bone; thin: Bone };
  /** Stem from root to tip: picture, joint spacing and width (rig units per pixel across the stem). */
  segments: { kind: "thick" | "mid" | "thin"; length: number; width: number }[];
  pod: { scale: number; ball: Vec; openBall: Vec; witheredBall: Vec; haloAt: Vec };
  root: { socket: Vec; scale: number };
  sproutArt: { leaf: Vec; tendril: Vec; thorn: Vec };
  /** Leaves, tendrils and thorns: on which joint, which side, how far turned from the stem, and how big. */
  sprouts: { joint: number; kind: "leaf" | "tendril" | "thorn"; side: 1 | -1; angle: number; scale: number }[];
}

export type VineEvent = "impact" | "recoil" | "withered";

const V = (x = 0, y = 0): Vec => ({ x, y });
const add = (a: Vec, b: Vec) => V(a.x + b.x, a.y + b.y);
const sub = (a: Vec, b: Vec) => V(a.x - b.x, a.y - b.y);
const mul = (a: Vec, s: number) => V(a.x * s, a.y * s);
const len = (a: Vec) => Math.hypot(a.x, a.y);
const clamp = (x: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, x));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const lerpV = (a: Vec, b: Vec, t: number) => V(lerp(a.x, b.x, t), lerp(a.y, b.y, t));
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const damp = (cur: number, target: number, rate: number, dt: number) => target + (cur - target) * Math.exp(-rate * dt);
const rand = (a: number, b: number) => a + Math.random() * (b - a);
const smooth = (t: number) => t * t * (3 - 2 * t);

type ActionName = "strike" | "recoil" | "coil" | "wither";
interface Action { name: ActionName; t: number; phase: number; target: Vec }

export class VineRig {
  scale: number;
  base: Vec;
  /** Where the vine is interested in (usually the light); it leans and aims its pod there. */
  look: Vec | null = null;
  showBones = false;
  shadowOffset = V(14, 18);
  onEvent: ((e: VineEvent, at: Vec) => void) | null = null;
  withered = false;
  /** Off when the stem carries on past the root (a vine creeping in from off screen). */
  showRoot = true;
  /**
   * How the stem goes limp when it withers: gravity's direction in the rig's frame (a turned rig passes the screen's
   * down, turned back), whether it lands on the ground at the root's height, how much of each step's swing it keeps,
   * and how hard it thrashes first (1 = full).
   */
  limp = { gravity: V(0, 1), ground: true, keep: 0.992, thrash: 1, stiffness: 0.006 };

  private n: number;
  private bend: number[]; private bendV: number[]; // joint angles (relative) and their spring speeds
  private ik: number[]; // reach solution the joints follow
  private joints: Vec[] = []; private angles: number[] = [];
  private stiff = 1; // multiplies joint springs (fast moves)
  private reach: Vec; private goal: Vec; private reachRate = 3; // reach eases toward goal
  private wave = 1; private coilAmt = 0;
  private open = 0; private openTarget = 0; private openRate = 10;
  private glow = 0.6; private glowTarget = 0.6;
  private tremble = 0; private time = Math.random() * 10;
  private podAim = 0; private podFlip = 1;
  private grow: number; private wither = 0;
  /** Once withered the stem goes limp: a rope of joints (now and last frame) that falls under gravity onto the ground. */
  private slack: { p: Vec[]; q: Vec[]; landed: boolean; lean: number } | null = null;
  private action: Action | null = null;
  private idleTimer = 1.5;
  private sproutSway: number[];
  private shadows = new Map<Img, { c: HTMLCanvasElement | OffscreenCanvas; pad: number }>();

  constructor(private art: VineArt, private def: VineDef, opts: { x: number; y: number; scale?: number }) {
    this.scale = opts.scale ?? 1;
    this.base = V(opts.x, opts.y);
    this.n = def.segments.length;
    this.bend = this.rest(); this.bendV = this.bend.map(() => 0); this.ik = [...this.bend];
    this.sproutSway = def.sprouts.map(() => 0);
    this.reach = this.fk(this.bend).tip; this.goal = this.reach;
    this.grow = this.n + 1;
    this.solve();
  }

  // ================= public API =================

  /** Regrows from the root, healthy. */
  regrow() {
    this.withered = false; this.wither = 0; this.action = null; this.grow = 0; this.coilAmt = 0; this.slack = null;
    this.bend = this.rest(); this.bendV = this.bend.map(() => 0); this.ik = [...this.bend];
    this.open = this.openTarget = 0; this.glow = this.glowTarget = 0.6;
  }
  /** Coils back, then whips the pod at a point and snaps it shut. */
  strike(x: number, y: number) { this.start("strike", V(x, y)); }
  /** Recoils from a light at (x, y), shuddering, then slowly comes back. */
  recoil(x: number, y: number) { this.start("recoil", V(x, y)); }
  /** Curls up on itself, pod facing the look point, and holds a moment. */
  coil() { this.start("coil", this.tipPos); }
  /** Droops, the pod shrivels. */
  defeat() { this.start("wither", this.tipPos); }

  get busy() { return this.action !== null; }
  /** Joint positions, root first, for hit tests. */
  get points(): readonly Vec[] { return this.joints; }
  get tipPos() { return this.joints[this.n] ?? this.base; }
  /** Centre of the pod, for hits. */
  get center() { const a = this.angles[this.n - 1] ?? -Math.PI / 2; return add(this.tipPos, mul(V(Math.cos(a), Math.sin(a)), 60 * this.scale)); }
  get length() { return this.def.segments.reduce((s, g) => s + g.length, 0) * this.scale; }

  // ================= update =================

  update(dtRaw: number) {
    const dt = Math.min(dtRaw, 1 / 20);
    if (dt <= 0) return;
    this.time += dt;
    if (this.grow < this.n + 1) this.grow = Math.min(this.n + 1, this.grow + dt * 7);
    this.runAction(dt);
    if (!this.action && !this.withered) this.idle(dt);
    this.drive(dt);
    if (this.slack) this.fall(dt); else this.solve();
  }

  private start(name: ActionName, target: Vec) {
    if (this.withered) return;
    if (this.action?.name === "wither") return;
    this.action = { name, t: 0, phase: 0, target };
  }

  /** A natural S-curve to fall back to. */
  private rest() { return this.def.segments.map((_, i) => (i === 0 ? 0 : 0.12 * Math.sin(i * 0.9 + 0.6))); }

  private idle(dt: number) {
    const L = this.length;
    // hover above the root, drifting, leaning toward what it watches
    const t = this.time;
    let hover = add(this.base, V(Math.sin(t * 0.7) * 70 * this.scale + Math.sin(t * 1.9) * 20 * this.scale, -L * 0.78 + Math.sin(t * 0.9) * 40 * this.scale));
    if (this.look) {
      const d = sub(this.look, this.base);
      hover = add(hover, V(clamp(d.x * 0.35, -L * 0.35, L * 0.35), clamp(d.y * 0.15, -L * 0.1, L * 0.1)));
    }
    this.goal = hover; this.reachRate = 2.5; this.stiff = 1; this.wave = 1; this.coilAmt = damp(this.coilAmt, 0, 2, dt);
    this.glowTarget = 0.6; this.tremble = damp(this.tremble, 0, 4, dt);
    // a slow, hungry chomp now and then
    this.idleTimer -= dt;
    if (this.idleTimer <= 0) { this.idleTimer = rand(1.2, 3); this.openTarget = Math.random() < 0.6 ? rand(0.25, 0.6) : 0; }
  }

  private runAction(dt: number) {
    const a = this.action; if (!a) return;
    a.t += dt;
    const next = (p: number) => { a.phase = p; a.t = 0; };
    const L = this.length;
    const toward = (p: Vec) => { const d = sub(p, this.base); const l = len(d); return l > L * 0.95 ? add(this.base, mul(d, (L * 0.95) / l)) : p; };
    switch (a.name) {
      case "strike": {
        const side = Math.sign(a.target.x - this.base.x) || 1;
        if (a.phase === 0) { // coil back, away from the target, pod opening, trembling
          this.goal = add(this.base, V(-side * L * 0.3, -L * 0.5)); this.reachRate = 6; this.stiff = 1.6;
          this.openTarget = 1; this.glowTarget = 1; this.tremble = 2; this.wave = 0.3; this.coilAmt = 0.35;
          if (a.t > 0.5) next(1);
        } else if (a.phase === 1) { // whip out
          this.goal = toward(a.target); this.reachRate = 30; this.stiff = 5; this.tremble = 0; this.coilAmt = 0; this.wave = 0;
          if (a.t > 0.12) { this.openTarget = -0.15; this.openRate = 40; }
          if (a.t > 0.2) { this.onEvent?.("impact", this.center); next(2); }
        } else { // settle back
          this.reachRate = 3; this.stiff = lerp(5, 1, Math.min(a.t / 0.4, 1)); this.openRate = 10;
          if (a.t > 0.3) { this.openTarget = 0; this.glowTarget = 0.6; }
          if (a.t > 0.8) this.action = null;
        }
        break;
      }
      case "recoil": {
        const away = Math.sign(this.base.x - a.target.x) || 1;
        if (a.phase === 0) {
          this.goal = add(this.base, V(away * L * 0.45, -L * 0.35)); this.reachRate = 25; this.stiff = 4;
          this.openTarget = -0.2; this.openRate = 30; this.glowTarget = 0.15; this.tremble = 3; this.wave = 0; this.coilAmt = 0.5;
          this.onEvent?.("recoil", this.center);
          next(1);
        } else if (a.phase === 1) { // shudder low
          this.tremble = Math.max(0, 3 - a.t * 3); this.stiff = lerp(4, 1.3, Math.min(a.t / 0.6, 1));
          if (a.t > 0.9) { this.coilAmt = 0; this.openRate = 10; this.openTarget = 0; this.glowTarget = 0.6; next(2); }
        } else {
          this.reachRate = 1.5; this.wave = Math.min(1, a.t);
          if (a.t > 0.8) this.action = null;
        }
        break;
      }
      case "coil": {
        this.coilAmt = damp(this.coilAmt, 1, 5, dt); this.wave = 0.4; this.openTarget = 0.35; this.glowTarget = 0.9;
        this.goal = add(this.base, V(0, -this.length * 0.5)); this.reachRate = 3;
        if (a.t > 1.8) { this.openTarget = 0; this.action = null; }
        break;
      }
      case "wither": {
        if (a.phase === 0) { // last thrash
          const th = this.limp.thrash;
          this.withered = true; this.tremble = 4 * th; this.openTarget = 1; this.glowTarget = 1.2; this.wave = 2 * th; this.stiff = lerp(1, 3, th);
          if (a.t > 0.35 * Math.max(0.4, th)) next(1);
        } else if (a.phase === 1) { // goes limp: the whole stem collapses to the ground and shrivels
          if (!this.slack) {
            this.grow = this.n + 1; this.solve(); // fully grown before it goes limp
            const side = this.look ? Math.sign(this.look.x - this.base.x) || 1 : 1;
            const lean = Math.sign(this.tipPos.x - this.base.x) || side;
            const p = this.joints.map((j) => ({ ...j }));
            // a small last push the way it leans, so it topples rather than folding straight down
            const q = p.map((j, i) => V(j.x - lean * 3 * this.scale * (i / this.n) * (this.limp.ground ? 1 : 0), j.y));
            this.slack = { p, q, landed: false, lean };
          }
          const k = smooth(Math.min(a.t / 1.4, 1));
          this.wither = k; this.tremble = 0; this.wave = 0; this.coilAmt = 0;
          this.openTarget = lerp(1, 0, Math.min(1, a.t * 2)); this.glowTarget = lerp(1.2, 0, k);
          if (a.t > 1.4) { this.onEvent?.("withered", this.center); next(2); }
        } else {
          this.tremble = 0;
        }
        break;
      }
    }
  }

  /** Aims the reach solution at `reach`, adds sway and coil, and lets every joint spring after it. */
  private drive(dt: number) {
    const n = this.n;
    // CCD toward the (smoothed) reach point, starting from last frame's solution so it never jumps
    const k = 1 - Math.exp(-this.reachRate * dt);
    this.reach = V(lerp(this.reach.x, this.goal.x, k), lerp(this.reach.y, this.goal.y, k));
    const goal = this.reach;
    for (let it = 0; it < 4; it++) {
      for (let j = n - 1; j >= 0; j--) {
        const { pts } = this.fk(this.ik);
        const tip = pts[n], pj = pts[j];
        const want = Math.atan2(goal.y - pj.y, goal.x - pj.x), have = Math.atan2(tip.y - pj.y, tip.x - pj.x);
        const limit = j === 0 ? 0.7 : 0.55;
        this.ik[j] = clamp(this.ik[j] + wrap(want - have) * 0.5, -limit, limit);
      }
    }
    const rest = this.rest();
    const side = this.look ? Math.sign(this.look.x - this.base.x) || 1 : 1;
    for (let i = 0; i < n && !this.slack; i++) {
      this.ik[i] = lerp(this.ik[i], rest[i], 0.01); // keep a natural posture
      const f = i / (n - 1);
      const sway = this.wave * 0.11 * Math.sin(this.time * 2.2 - i * 0.75) * (0.3 + f);
      const coil = this.coilAmt * side * -0.42 * f * f * 1.8;
      const target = this.ik[i] + sway + coil;
      // springs: stiff at the root, loose at the tip, so motion travels along the stem
      const k = lerp(90, 28, f) * this.stiff * this.stiff, c = 2 * Math.sqrt(k) * 0.55;
      const jitter = this.tremble ? rand(-1, 1) * this.tremble * 0.012 : 0;
      this.bendV[i] += (-(this.bend[i] - target) * k - this.bendV[i] * c) * dt;
      this.bend[i] += this.bendV[i] * dt + jitter;
    }
    this.open = damp(this.open, this.openTarget, this.openRate, dt);
    this.glow = damp(this.glow, this.glowTarget, 5, dt);
    for (let i = 0; i < this.sproutSway.length; i++) {
      const s = this.def.sprouts[i];
      const tgt = -this.bendV[Math.min(s.joint, n - 1)] * 0.05 + Math.sin(this.time * 3 + i) * 0.06;
      this.sproutSway[i] = damp(this.sproutSway[i], clamp(tgt, -0.6, 0.6), 6, dt);
    }
    // pod looks a little further toward its interest than the stem points
    const lastA = this.slack ? this.angles[n - 1] : this.fk(this.bend).angles[n - 1];
    const aim = this.look ? clamp(wrap(Math.atan2(this.look.y - this.tipPos.y, this.look.x - this.tipPos.x) - lastA), -0.5, 0.5) : 0;
    this.podAim = damp(this.podAim, this.slack ? 0 : aim, 6, dt);
  }

  /** Joint positions and absolute angles for a set of bends. */
  private fk(bends: number[]) {
    const pts: Vec[] = [this.base]; const angles: number[] = [];
    let a = -Math.PI / 2; let p = this.base;
    for (let i = 0; i < this.n; i++) {
      a += bends[i];
      const grown = clamp(this.grow - i, 0, 1);
      const l = this.def.segments[i].length * this.scale * (grown > 0 ? 0.15 + 0.85 * grown : 0);
      p = add(p, V(Math.cos(a) * l, Math.sin(a) * l));
      pts.push(p); angles.push(a);
    }
    return { pts, angles, tip: p };
  }

  /** Limp stem: verlet rope with the root pinned, a little stiffness near the root, landing on the ground. */
  private fall(dt: number) {
    const sl = this.slack!; const { p, q } = sl; const n = this.n, s = this.scale;
    const { gravity: down, ground: lands, keep } = this.limp;
    const ground = lands ? this.base.y - 12 * s : Infinity;
    const push = lands ? sl.lean * 0.18 : 0;
    const lens = this.def.segments.map((g) => g.length * s);
    const steps = 3, h = dt / steps, g = 2600 * s;
    for (let st = 0; st < steps; st++) {
      for (let i = 1; i <= n; i++) {
        const vx = (p[i].x - q[i].x) * keep, vy = (p[i].y - q[i].y) * keep;
        q[i] = { ...p[i] };
        // falls the way gravity pulls, and on the ground tips over the way it leans
        p[i] = V(p[i].x + vx + (down.x + push * (i / n)) * g * h * h, p[i].y + vy + down.y * g * h * h);
      }
      // the first segment leans back toward the way the stem grew out of the root, so the root doesn't kink
      p[1] = lerpV(p[1], add(this.base, V(0, -lens[0])), this.limp.stiffness * 0.12);
      for (let it = 0; it < 10; it++) {
        p[0] = { ...this.base };
        for (let i = 0; i < n; i++) {
          const a = p[i], b = p[i + 1], d = sub(b, a), l = len(d) || 1e-6, diff = (l - lens[i]) / l;
          const wa = i === 0 ? 0 : 0.5, wb = i === 0 ? 1 : 0.5;
          p[i] = add(a, mul(d, diff * wa)); p[i + 1] = add(b, mul(d, -diff * wb));
        }
        // a touch of stiffness so it arcs as it falls instead of kinking at one joint
        for (let i = 1; i < n; i++) {
          const straight = add(p[i], sub(p[i], p[i - 1]));
          const want = add(p[i], mul(sub(straight, p[i]), lens[i] / (len(sub(straight, p[i])) || 1)));
          const w = this.limp.stiffness * (1 - i / n) * 2; // stiffer near the root, so it arcs over
          p[i + 1] = lerpV(p[i + 1], want, w);
        }
        for (let i = 1; i <= n; i++) {
          if (p[i].y > ground) {
            p[i] = V(p[i].x, ground);
            q[i] = V(lerp(q[i].x, p[i].x, 0.25), Math.max(q[i].y, ground)); // friction, no bounce through the floor
            if (i === n && !sl.landed) { sl.landed = true; this.onEvent?.("impact", p[i]); }
          }
        }
      }
    }
    this.joints = p.map((j) => ({ ...j }));
    this.angles = p.slice(1).map((b, i) => Math.atan2(b.y - p[i].y, b.x - p[i].x));
  }

  private solve() {
    const { pts, angles } = this.fk(this.bend);
    this.joints = pts; this.angles = angles;
  }

  // ================= drawing =================

  drawShadows(ctx: CanvasRenderingContext2D) {
    ctx.save(); ctx.globalAlpha = 0.45;
    this.drawAll(ctx, true);
    ctx.restore();
  }

  draw(ctx: CanvasRenderingContext2D) {
    ctx.save();
    if (this.wither > 0) ctx.filter = `brightness(${1 - 0.45 * this.wither}) saturate(${1 - 0.6 * this.wither})`;
    this.drawAll(ctx, false);
    ctx.restore();
    if (this.showBones) this.drawBones(ctx);
  }

  /** The pod's inner glow. Draw after any darkness so it shines through it. */
  drawGlow(ctx: CanvasRenderingContext2D) {
    const k = clamp(this.open, 0, 1) * clamp(this.glow, 0, 1.3);
    if (k <= 0.01 || this.grow < this.n + 0.5) return;
    ctx.save(); ctx.globalCompositeOperation = "lighter";
    const pulse = 0.8 + 0.2 * Math.sin(this.time * 9);
    ctx.globalAlpha = clamp(k * pulse * 0.9, 0, 1);
    this.podTransform(ctx, V(), this.def.pod.openBall);
    ctx.drawImage(this.art.podHalo, this.def.pod.haloAt.x, this.def.pod.haloAt.y);
    ctx.restore();
  }

  private drawAll(ctx: CanvasRenderingContext2D, shadow: boolean) {
    const d = this.def; const s = this.scale;
    const off = shadow ? mul(this.shadowOffset, s) : V();
    const pic = (img: Img) => (shadow ? this.shadowOf(img) : null);
    // sprouts behind the stem (side -1), stem, sprouts in front, pod, root over the stem's foot
    const sprouts = (front: boolean) => d.sprouts.forEach((sp, i) => {
      if ((sp.side === 1) !== front || clamp(this.grow - sp.joint, 0, 1) <= 0) return;
      const j = Math.min(sp.joint, this.n - 1);
      const at = add(this.joints[sp.joint], off), segA = this.angles[j];
      const img = sp.kind === "leaf" ? this.art.leaf : sp.kind === "tendril" ? this.art.tendril : this.art.thorn;
      const pivot = d.sproutArt[sp.kind];
      const droop = this.wither * 0.5 * sp.side;
      const g = clamp(this.grow - sp.joint, 0, 1);
      ctx.save(); ctx.translate(at.x, at.y); ctx.rotate(segA + sp.side * sp.angle + this.sproutSway[i] + droop);
      const k = sp.scale * s * g; ctx.scale(k, k * sp.side);
      this.blit(ctx, img, -pivot.x, -pivot.y, pic(img));
      ctx.restore();
    });
    sprouts(false);
    for (let i = 0; i < this.n; i++) {
      const g = clamp(this.grow - i, 0, 1); if (g <= 0) continue;
      const seg = d.segments[i]; const bone = d.bones[seg.kind];
      const img = seg.kind === "thick" ? this.art.segThick : seg.kind === "mid" ? this.art.segMid : this.art.segThin;
      this.bone(ctx, img, add(this.joints[i], off), add(this.joints[i + 1], off), bone, seg.width * s * (0.4 + 0.6 * g), pic(img));
    }
    sprouts(true);
    if (this.grow > this.n) this.drawPod(ctx, off, shadow);
    // root clump
    if (!this.showRoot) return;
    const r = d.root; const rb = add(this.base, off);
    ctx.save(); ctx.translate(rb.x, rb.y); ctx.scale(r.scale * s, r.scale * s);
    this.blit(ctx, this.art.root, -r.socket.x, -r.socket.y, pic(this.art.root));
    ctx.restore();
  }

  private podTransform(ctx: CanvasRenderingContext2D, off: Vec, ball: Vec) {
    const a = this.angles[this.n - 1] + this.podAim;
    // keep the pod the right way up when it points left
    if (Math.cos(a) < -0.2) this.podFlip = -1; else if (Math.cos(a) > 0.2) this.podFlip = 1;
    const p = add(this.tipPos, off);
    const g = clamp(this.grow - this.n, 0, 1);
    const snap = 1 + 0.08 * Math.max(0, -this.open) * 4 + 0.05 * clamp(this.open, 0, 1); // swells open, squashes on a snap
    const k = this.def.pod.scale * this.scale * g * snap;
    ctx.translate(p.x, p.y); ctx.rotate(a); ctx.scale(k, k * this.podFlip); ctx.translate(-ball.x, -ball.y);
  }

  private drawPod(ctx: CanvasRenderingContext2D, off: Vec, shadow: boolean) {
    const P = this.def.pod;
    const o = clamp(this.open, 0, 1);
    const layers: [Img, Vec, number][] = this.wither > 0
      ? [[this.art.pod, P.ball, 1 - this.wither], [this.art.podWithered, P.witheredBall, this.wither]]
      : [[this.art.pod, P.ball, 1 - smooth(o)], [this.art.podOpen, P.openBall, smooth(o)]];
    for (const [img, ball, alpha] of layers) {
      if (alpha <= 0.01) continue;
      ctx.save(); ctx.globalAlpha *= alpha; this.podTransform(ctx, off, ball);
      this.blit(ctx, img, 0, 0, shadow ? this.shadowOf(img) : null);
      ctx.restore();
    }
  }

  private blit(ctx: CanvasRenderingContext2D, img: Img, x: number, y: number, sh: { c: HTMLCanvasElement | OffscreenCanvas; pad: number } | null) {
    if (sh) ctx.drawImage(sh.c as CanvasImageSource, x - sh.pad, y - sh.pad); else ctx.drawImage(img, x, y);
  }

  /** Draws a stem picture so its ball ends land on A and B. */
  private bone(ctx: CanvasRenderingContext2D, img: Img, A: Vec, B: Vec, bone: Bone, width: number, sh: { c: HTMLCanvasElement | OffscreenCanvas; pad: number } | null) {
    const iv = sub(bone.b, bone.a); const ilen = len(iv); const wv = sub(B, A); const wlen = len(wv);
    if (wlen < 0.5) return;
    ctx.save();
    ctx.translate(A.x, A.y); ctx.rotate(Math.atan2(wv.y, wv.x)); ctx.scale(wlen / ilen, width);
    ctx.rotate(-Math.atan2(iv.y, iv.x)); ctx.translate(-bone.a.x, -bone.a.y);
    this.blit(ctx, img, 0, 0, sh);
    ctx.restore();
  }

  private drawBones(ctx: CanvasRenderingContext2D) {
    ctx.save(); ctx.strokeStyle = "#4cf"; ctx.lineWidth = 2; ctx.beginPath();
    this.joints.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y))); ctx.stroke();
    ctx.fillStyle = "#fff"; for (const p of this.joints) { ctx.beginPath(); ctx.arc(p.x, p.y, 3.5, 0, Math.PI * 2); ctx.fill(); }
    ctx.strokeStyle = "#f4c"; ctx.beginPath(); ctx.arc(this.reach.x, this.reach.y, 8, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
  }

  private shadowOf(img: Img) {
    const have = this.shadows.get(img); if (have) return have;
    const pad = 24;
    const make = (w: number, h: number) => (typeof OffscreenCanvas !== "undefined" ? new OffscreenCanvas(w, h) : Object.assign(document.createElement("canvas"), { width: w, height: h }));
    const w = img.width + pad * 2, h = img.height + pad * 2;
    const flat = make(w, h); const fc = flat.getContext("2d") as CanvasRenderingContext2D;
    fc.drawImage(img, pad, pad); fc.globalCompositeOperation = "source-in"; fc.fillStyle = "#000"; fc.fillRect(0, 0, w, h);
    const out = make(w, h); const oc = out.getContext("2d") as CanvasRenderingContext2D;
    oc.filter = "blur(8px)"; oc.drawImage(flat as CanvasImageSource, 0, 0);
    const sh = { c: out, pad }; this.shadows.set(img, sh); return sh;
  }
}
