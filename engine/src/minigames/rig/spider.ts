// Cutout puppet rig for an eight-legged creature seen from above.
//
// The art is a handful of still parts (head, abdomen, two fang pieces, one upper and one lower leg segment, a curled
// "defeated" pose). Everything that moves is done here: two-bone IK legs that step in alternating groups and plant
// on the ground, a body that lags, overshoots and bobs on springs, a lagging abdomen, fangs, glowing eyes and
// markings, and a few scripted actions (lunge, rearing strike, flinch, defeat).
//
// No DOM or framework code: give it images and a 2D canvas context. Units: "rig units" are the creature's own
// measurements (see SpiderDef); `scale` turns them into screen pixels.

export type Vec = { x: number; y: number };
export type Img = CanvasImageSource & { width: number; height: number };

export interface SpiderArt {
  head: Img; fangL: Img; fangR: Img; abdomen: Img; abdomenGlow: Img; upper: Img; lower: Img; curled: Img;
}

/** Where things are in the art. Points are pixels in the cut part image unless noted. Legs are given for the left side. */
export interface SpiderDef {
  bodyScale: number; // rig units per pixel of head / abdomen art
  head: { origin: Vec }; // head pixel that sits at the rig origin (middle of the hips)
  fangs: { left: { at: Vec; pivot: Vec }; right: { at: Vec; pivot: Vec } }; // at = piece's top-left in head pixels
  eyes: { x: number; y: number; r: number }[]; // head pixels
  abdomen: { attach: Vec; at: Vec }; // attach (abdomen pixels) sits at `at` (rig units)
  upper: { a: Vec; b: Vec; thickness: number }; // joint centres; thickness = rig units per pixel across the bone
  lower: { a: Vec; b: Vec; thickness: number }; // knee ball to claw tip
  legs: { hip: Vec; rest: Vec; curl: Vec; raise: Vec; upper: number; lower: number }[]; // rig units, front to back
  curled: { origin: Vec; scale: number };
}

export type SpiderEvent = "step" | "impact" | "lunge" | "flinch" | "defeated";

// ---------- small maths ----------
const V = (x = 0, y = 0): Vec => ({ x, y });
const add = (a: Vec, b: Vec) => V(a.x + b.x, a.y + b.y);
const sub = (a: Vec, b: Vec) => V(a.x - b.x, a.y - b.y);
const mul = (a: Vec, s: number) => V(a.x * s, a.y * s);
const len = (a: Vec) => Math.hypot(a.x, a.y);
const lerpV = (a: Vec, b: Vec, t: number) => V(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t);
const rot = (a: Vec, ang: number) => { const c = Math.cos(ang), s = Math.sin(ang); return V(a.x * c - a.y * s, a.x * s + a.y * c); };
const clamp = (x: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, x));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const smooth = (t: number) => t * t * (3 - 2 * t);
/** Frame-rate independent approach of `cur` to `target`. */
const damp = (cur: number, target: number, rate: number, dt: number) => target + (cur - target) * Math.exp(-rate * dt);
const rand = (a: number, b: number) => a + Math.random() * (b - a);

/** A damped spring on one number. */
class Spring {
  v = 0;
  constructor(public x: number, public k: number, public zeta: number) {}
  step(target: number, dt: number) {
    const c = 2 * Math.sqrt(this.k) * this.zeta;
    this.v += (-(this.x - target) * this.k - this.v * c) * dt;
    this.x += this.v * dt;
    return this.x;
  }
}

interface Leg {
  side: -1 | 1; group: 0 | 1; front: number; // front: 0 = first pair .. 3 = last pair
  hip: Vec; rest: Vec; curl: Vec; raise: Vec; U: number; L: number; // local rig units (side applied)
  foot: Vec; // world px
  lift: number; // rig units above the ground
  swing: null | { from: Vec; fromLift: number; t: number; dur: number; height: number };
  hold: number; holdPos: Vec; holdLift: number; holdPlant: boolean; // pose override, weight 0..1, local units
  wasHeld: boolean;
  // solved each frame
  hipW: Vec; kneeW: Vec; footW: Vec; hipH: number; kneeH: number;
}

/** How far knees lean out from straight up (radians); the rest of the bend points at the camera. */
const KNEE_OUT = 0.55;
/** Oblique camera: screen px moved up per px of height, so raised knees and bodies sit visibly above the floor. */
const TILT = 0.3;

type ActionName = "lunge" | "rear" | "flinch" | "defeat" | "tap";
interface Action { name: ActionName; t: number; phase: number; target: Vec; dir: Vec; leg?: number }

export interface MoveOptions { speed?: number; style?: "skitter" | "stalk"; stopRadius?: number }

/** Shadow silhouette of a part: blurred black copy with padding. */
interface Shadow { c: HTMLCanvasElement | OffscreenCanvas; pad: number }

export class SpiderRig {
  // ----- public tuning -----
  scale: number;
  /** Light direction for shadows: offset in px per rig unit of height. */
  shadowDir = V(0.42, 0.62);
  showBones = false;
  onEvent: ((e: SpiderEvent, at: Vec) => void) | null = null;

  // ----- root motion (world px) -----
  pos: Vec; heading: number; // heading: angle the head points at
  speed = 0; angVel = 0;
  private vel = V(); private push = V(); private prevVel = V();
  private goal: null | { at: Vec; speed: number; accel: number; turn: number; stop: number; face?: boolean } = null;
  private faceTarget: number | null = null;

  // ----- body (rig units unless noted) -----
  private offX = new Spring(0, 160, 0.42); private offY = new Spring(0, 160, 0.42);
  private height = new Spring(36, 110, 0.5); private heightTarget = 36;
  private abdYaw = new Spring(0, 55, 0.32);
  private headYaw = 0; private pitch = 0; private pitchTarget = 0; private pitchRate = 6;
  private spread = 1; private spreadTarget = 1; private spreadRate = 8;
  private fang = 0; private fangTarget = 0; private fangRate = 14;
  private eyes = 0.55; private eyesTarget = 0.55;
  private glow = 0.5; private glowTarget = 0.5;
  private tremble = 0; private breath = Math.random() * 10; private time = 0;
  private curlAmt = 0; private fade = 0; // fade: 0 = rig, 1 = curled picture
  private jitter = V();

  private legs: Leg[] = [];
  private action: Action | null = null;
  private idleTimer = rand(1, 2.5);
  private lastGroup: 0 | 1 = 1;
  private stillTime = 0;
  defeated = false;

  private shadows = new Map<Img, Shadow>();

  constructor(private art: SpiderArt, private def: SpiderDef, opts: { x: number; y: number; heading?: number; scale?: number }) {
    this.scale = opts.scale ?? 1;
    this.pos = V(opts.x, opts.y);
    this.heading = opts.heading ?? -Math.PI / 2;
    // Left legs as given, right legs mirrored. Alternating tetrapod groups: L1 R2 L3 R4 / R1 L2 R3 L4.
    for (const side of [-1, 1] as const) {
      def.legs.forEach((l, i) => {
        const m = (p: Vec) => V(side === -1 ? p.x : -p.x, p.y);
        this.legs.push({
          side, front: i, group: ((i + (side === -1 ? 0 : 1)) % 2) as 0 | 1,
          hip: m(l.hip), rest: m(l.rest), curl: m(l.curl), raise: m(l.raise), U: l.upper, L: l.lower,
          foot: V(), lift: 0, swing: null, hold: 0, holdPos: V(), holdLift: 0, holdPlant: false, wasHeld: false,
          hipW: V(), kneeW: V(), footW: V(), hipH: 0, kneeH: 0,
        });
      });
    }
    this.placeFeet();
    for (const part of Object.values(art)) this.shadowOf(part as Img);
  }

  // ================= public API =================

  /** Puts the creature somewhere at once, standing, healthy. */
  spawn(x: number, y: number, heading = this.heading) {
    this.pos = V(x, y); this.heading = heading; this.speed = 0; this.angVel = 0; this.vel = V(); this.push = V();
    this.goal = null; this.faceTarget = null; this.action = null; this.defeated = false;
    this.curlAmt = 0; this.fade = 0; this.pitch = this.pitchTarget = 0; this.spread = this.spreadTarget = 1;
    this.eyes = this.eyesTarget = 0.55; this.glow = this.glowTarget = 0.5; this.heightTarget = 36; this.tremble = 0;
    for (const l of this.legs) { l.hold = 0; l.swing = null; l.lift = 0; }
    this.placeFeet();
  }

  /** Walks or skitters to a point. Skitter = fast bursts with a hard stop. */
  moveTo(x: number, y: number, o: MoveOptions = {}) {
    if (this.defeated) return;
    const skitter = (o.style ?? "skitter") === "skitter";
    const s = this.scale;
    this.goal = {
      at: V(x, y), speed: o.speed ?? (skitter ? 1250 * s : 160 * s), accel: skitter ? 9000 * s : 700 * s,
      turn: skitter ? 10 : 3, stop: o.stopRadius ?? 8 * s,
    };
  }
  /** Turns on the spot to face a point. */
  face(x: number, y: number) { this.faceTarget = Math.atan2(y - this.pos.y, x - this.pos.x); }
  stop() { this.goal = null; }
  get busy() { return this.action !== null && this.action.name !== "tap"; }
  get moving() { return this.goal !== null || Math.abs(this.speed) > 20 * this.scale; }
  /** Rough body circle, for hits. */
  get radius() { return 110 * this.scale; }
  get center() { return this.local(V(0, 50)); }

  /** Wind-up, then a fast dash at the target with the fangs snapping shut. */
  lunge(x: number, y: number) { this.start("lunge", V(x, y)); }
  /** Rears up on the back legs, holds, then slams down on the target. */
  rear(x: number, y: number) { this.start("rear", V(x, y)); }
  /** Recoils from a light at (x, y), cowers, then runs away from it. */
  flinch(x: number, y: number) { this.start("flinch", V(x, y)); }
  /** Curls up and swaps to the defeated picture. */
  defeat(x?: number, y?: number) { this.start("defeat", V(x ?? this.pos.x, y ?? this.pos.y)); }

  // ================= update =================

  update(dtRaw: number) {
    const dt = Math.min(dtRaw, 1 / 20);
    if (dt <= 0) return;
    this.time += dt; this.breath += dt;
    this.runAction(dt);
    if (!this.action && !this.defeated) this.idle(dt);
    this.locomote(dt);
    this.animateBody(dt);
    this.gait(dt);
    this.solve();
  }

  private start(name: ActionName, target: Vec) {
    if (this.defeated && name !== "defeat") return;
    if (this.action?.name === "defeat") return;
    const dir = sub(this.pos, target); const d = len(dir);
    this.action = { name, t: 0, phase: 0, target, dir: d > 1 ? mul(dir, 1 / d) : rot(V(1, 0), this.heading + Math.PI) };
    this.releaseHolds();
  }

  private releaseHolds() { for (const l of this.legs) l.holdPlant = false; }

  /** Small life when standing still: front legs taste the ground, fangs flex, the head turns. */
  private idle(dt: number) {
    if (this.moving) { this.idleTimer = rand(0.8, 2); return; }
    this.idleTimer -= dt;
    if (this.idleTimer > 0) return;
    this.idleTimer = rand(0.9, 2.6);
    const r = Math.random();
    if (r < 0.4) this.start("tap", this.pos);
    else if (r < 0.7) { this.fang = 0.9; } // a quick flex; it springs back
    else this.faceTarget = this.heading + rand(-0.6, 0.6);
  }

  private runAction(dt: number) {
    const a = this.action; if (!a) return;
    a.t += dt;
    const s = this.scale;
    const fwd = rot(V(1, 0), this.heading);
    const next = (phase: number) => { a.phase = phase; a.t = 0; };
    const frontLegs = this.legs.filter((l) => l.front <= 1);

    switch (a.name) {
      case "tap": { // one front leg lifts, feels, taps
        if (a.phase === 0) { const side = Math.random() < 0.5 ? -1 : 1; a.leg = this.legs.findIndex((l) => l.front === 0 && l.side === side); next(1); }
        const l = this.legs[a.leg!]; const T = 0.7;
        const k = Math.sin(Math.min(a.t / T, 1) * Math.PI);
        l.hold = k; l.holdPos = add(mul(l.rest, 0.95), V(0, -12)); l.holdLift = 26 + 8 * Math.sin(a.t * 26);
        if (a.t >= T) { l.hold = 0; this.action = null; }
        break;
      }
      case "lunge": {
        const toT = sub(a.target, this.pos); const ang = Math.atan2(toT.y, toT.x);
        if (a.phase === 0) { // face the target
          this.goal = null; this.faceTarget = ang;
          if (Math.abs(wrap(ang - this.heading)) < 0.12 || a.t > 0.45) next(1);
        } else if (a.phase === 1) { // wind-up: sink back, fangs wide, eyes flare, front legs lift, tremble
          this.faceTarget = ang;
          this.heightTarget = 24; this.offY.x = lerp(this.offY.x, 16, 1 - Math.exp(-8 * dt));
          this.fangTarget = 1; this.eyesTarget = 1; this.glowTarget = 1; this.tremble = 1.4;
          for (const l of frontLegs) { l.hold = Math.min(1, a.t * 4) * (l.front === 0 ? 1 : 0.6); l.holdPos = mul(l.raise, l.front === 0 ? 0.8 : 0.9); l.holdLift = l.front === 0 ? 46 : 22; }
          if (a.t > 0.6) {
            const dist = Math.min(len(toT) - 60 * s, 230 * s);
            this.goal = { at: add(this.pos, mul(fwd, Math.max(dist, 60 * s))), speed: 2300 * s, accel: 30000 * s, turn: 2, stop: 6 * s };
            for (const l of frontLegs) { l.hold = 0; }
            this.tremble = 0; this.heightTarget = 46; this.onEvent?.("lunge", this.pos);
            next(2);
          }
        } else if (a.phase === 2) { // dash
          if (a.t > 0.06) this.fangTarget = -0.45; // snap shut
          if (!this.goal || a.t > 0.3) { this.goal = null; this.offY.v -= 420; this.onEvent?.("impact", this.local(V(0, -110))); next(3); }
        } else { // recover: settle and back off a little
          if (a.t > 0.25 && a.t - dt <= 0.25) { const back = mul(fwd, -70 * s); this.goal = { at: add(this.pos, back), speed: 260 * s, accel: 2500 * s, turn: 0, stop: 6 * s, face: false }; }
          if (a.t > 0.15) { this.fangTarget = 0; this.eyesTarget = 0.55; this.glowTarget = 0.5; this.heightTarget = 36; }
          if (a.t > 0.8) this.action = null;
        }
        break;
      }
      case "rear": {
        const toT = sub(a.target, this.pos); const ang = Math.atan2(toT.y, toT.x);
        if (a.phase === 0) {
          this.goal = null; this.faceTarget = ang;
          if (Math.abs(wrap(ang - this.heading)) < 0.12 || a.t > 0.45) next(1);
        } else if (a.phase === 1) { // rise
          this.faceTarget = ang; this.pitchTarget = 1; this.pitchRate = 5;
          this.fangTarget = 1; this.eyesTarget = 1; this.glowTarget = 1; this.heightTarget = 30;
          const k = smooth(Math.min(a.t / 0.55, 1));
          for (const l of frontLegs) { l.hold = k; l.holdPos = l.raise; l.holdLift = l.front === 0 ? 150 : 95; }
          if (a.t > 0.55) next(2);
        } else if (a.phase === 2) { // hold and sway, legs pawing the air
          for (const l of frontLegs) { l.holdLift = (l.front === 0 ? 150 : 95) + 14 * Math.sin(a.t * 11 + l.side + l.front * 2); l.holdPos = add(l.raise, V(0, 8 * Math.sin(a.t * 9 + l.front))); }
          this.tremble = 0.6;
          if (a.t > 0.45) next(3);
        } else if (a.phase === 3) { // slam
          this.pitchTarget = 0; this.pitchRate = 30; this.tremble = 0;
          if (a.t < dt * 1.5) this.goal = { at: add(this.pos, mul(fwd, 110 * s)), speed: 1500 * s, accel: 25000 * s, turn: 1, stop: 6 * s };
          const k = Math.min(a.t / 0.1, 1);
          for (const l of frontLegs) { l.holdPos = lerpV(l.raise, add(l.rest, V(l.side * 10, -55)), k); l.holdLift = lerp(l.front === 0 ? 150 : 95, 0, k); l.holdPlant = true; }
          this.fangTarget = -0.45;
          if (a.t > 0.1) { for (const l of frontLegs) l.hold = 0; this.height.v -= 260; this.onEvent?.("impact", this.local(V(0, -120))); next(4); }
        } else {
          if (a.t > 0.25) { this.fangTarget = 0; this.eyesTarget = 0.55; this.glowTarget = 0.5; this.heightTarget = 36; this.pitchRate = 6; }
          if (a.t > 0.7) { this.releaseHolds(); this.action = null; }
        }
        break;
      }
      case "flinch": {
        if (a.phase === 0) { // recoil
          this.goal = null; this.faceTarget = null;
          this.push = mul(a.dir, 900 * s);
          const away = this.toLocalDir(a.dir);
          this.offX.v += away.x * 500; this.offY.v += away.y * 500;
          this.heightTarget = 18; this.spreadTarget = 0.72; this.spreadRate = 18; this.fangTarget = -0.5;
          this.eyesTarget = 0.15; this.glowTarget = 0.15; this.tremble = 2.2; this.abdYaw.v += rand(-2.5, 2.5);
          this.onEvent?.("flinch", this.pos);
          next(1);
        } else if (a.phase === 1) { // cower
          this.tremble = Math.max(0, 2.2 - a.t * 3);
          if (a.t > 0.35) {
            const flee = add(this.pos, mul(a.dir, 300 * s));
            this.spreadTarget = 1; this.spreadRate = 6; this.heightTarget = 32; this.fangTarget = 0;
            this.moveTo(flee.x, flee.y, { style: "skitter" });
            next(2);
          }
        } else {
          if (!this.goal || a.t > 1.2) { this.eyesTarget = 0.55; this.glowTarget = 0.5; this.heightTarget = 36; this.action = null; }
        }
        break;
      }
      case "defeat": {
        if (a.phase === 0) {
          this.goal = null; this.faceTarget = null; this.defeated = true;
          this.push = mul(a.dir, 600 * s); this.offY.v += 600;
          this.fangTarget = 1.2; this.eyesTarget = 1; this.tremble = 3; this.heightTarget = 20; this.abdYaw.v += rand(-3, 3);
          if (a.t > 0.22) next(1);
        } else if (a.phase === 1) { // legs curl in over the body
          const k = smooth(Math.min(a.t / 0.7, 1));
          this.curlAmt = k; this.tremble = 3 * (1 - k) + 0.6;
          this.fangTarget = lerp(1.2, -0.4, k); this.eyesTarget = lerp(1, 0.2, k); this.glowTarget = lerp(0.5, 0.15, k);
          this.heightTarget = lerp(20, 10, k);
          for (const l of this.legs) { l.hold = clamp(k * 1.6, 0, 1); l.holdPos = lerpV(l.rest, l.curl, k); l.holdLift = 70 * k + 20 * Math.sin(k * Math.PI); }
          if (a.t > 0.7) next(2);
        } else if (a.phase === 2) { // swap to the curled picture
          this.fade = smooth(Math.min(a.t / 0.35, 1)); this.tremble = 0.4;
          if (a.t > 0.35) { this.fade = 1; this.onEvent?.("defeated", this.pos); next(3); }
        } else { // last shudders
          this.tremble = a.t < 1.4 ? (Math.sin(a.t * 7) > 0.6 ? 0.8 : 0) : 0;
          this.eyesTarget = 0; this.glowTarget = 0.05;
        }
        break;
      }
    }
  }

  private locomote(dt: number) {
    const s = this.scale;
    const g = this.goal;
    let targetSpeed = 0;
    let turnRate = 4.5;
    let wantHeading: number | null = this.faceTarget;
    if (g) {
      const to = sub(g.at, this.pos); const dist = len(to);
      if (g.face !== false) wantHeading = Math.atan2(to.y, to.x);
      turnRate = g.turn || 6;
      // Hard stop: keep speed until the braking distance at a very high deceleration.
      const decel = Math.max(g.accel * 1.4, 6000 * s);
      const brakeSpeed = Math.sqrt(2 * decel * Math.max(0, dist - g.stop));
      const facing = g.face === false ? 1 : clamp(1 - Math.abs(wrap(Math.atan2(to.y, to.x) - this.heading)) / 1.1, 0, 1);
      targetSpeed = Math.min(g.speed * facing, brakeSpeed);
      if (dist <= g.stop + 1) { this.goal = null; targetSpeed = 0; }
      const dir = g.face === false ? rot(V(1, 0), Math.atan2(to.y, to.x)) : rot(V(1, 0), this.heading);
      const accel = targetSpeed > this.speed ? g.accel : decel;
      this.speed = this.speed < targetSpeed ? Math.min(targetSpeed, this.speed + accel * dt) : Math.max(targetSpeed, this.speed - accel * dt);
      this.vel = mul(dir, this.speed);
      if (dist < 1e-3) this.vel = V();
    } else {
      this.speed = Math.max(0, this.speed - 9000 * s * dt);
      this.vel = mul(this.vel, this.speed / Math.max(len(this.vel), 1e-6));
    }
    if (wantHeading !== null) {
      const err = wrap(wantHeading - this.heading);
      const want = clamp(err * 14, -turnRate, turnRate);
      this.angVel = damp(this.angVel, want, 22, dt);
      if (!g && Math.abs(err) < 0.02) this.faceTarget = null;
    } else this.angVel = damp(this.angVel, 0, 14, dt);
    this.heading = wrap(this.heading + this.angVel * dt);
    this.push = mul(this.push, Math.exp(-9 * dt));
    this.pos = add(this.pos, mul(add(this.vel, this.push), dt));
  }

  private animateBody(dt: number) {
    // Body lags behind when speeding up and overshoots on a hard stop.
    const total = add(this.vel, this.push);
    const accW = mul(sub(total, this.prevVel), 1 / dt); this.prevVel = total;
    const accL = this.toLocalDir(accW);
    const k = 0.0022 / this.scale;
    const sway = this.moving ? Math.sin(this.time * 18) * 2.5 : 0;
    this.offX.step(clamp(-accL.x * k, -16, 16) + sway, dt);
    this.offY.step(clamp(-accL.y * k, -22, 22), dt);
    this.offX.x = clamp(this.offX.x, -26, 26); this.offY.x = clamp(this.offY.x, -30, 30);
    this.headYaw = damp(this.headYaw, clamp(this.angVel * 0.05, -0.22, 0.22), 12, dt);
    this.abdYaw.step(clamp(-this.angVel * 0.09, -0.5, 0.5) + (this.moving ? Math.sin(this.time * 9) * 0.04 : Math.sin(this.breath * 0.9) * 0.02), dt);
    this.abdYaw.x = clamp(this.abdYaw.x, -0.38, 0.38);
    this.height.step(this.heightTarget + Math.sin(this.breath * 2.2) * 1.2, dt);
    this.pitch = damp(this.pitch, this.pitchTarget, this.pitchRate, dt);
    this.spread = damp(this.spread, this.spreadTarget, this.spreadRate, dt);
    this.fang = damp(this.fang, this.fangTarget, this.fangRate, dt);
    this.eyes = damp(this.eyes, this.eyesTarget, 6, dt);
    this.glow = damp(this.glow, this.glowTarget, 4, dt);
    const tr = this.tremble;
    this.jitter = tr > 0 ? V(rand(-tr, tr), rand(-tr, tr)) : V();
  }

  /** Where each foot wants to be: its rest spot, pushed ahead along the motion so steps land in front. */
  private desired(l: Leg, lead: number): Vec {
    const local = mul(l.rest, this.spread);
    const turned = rot(local, this.angVel * lead);
    const ahead = mul(add(this.vel, this.push), lead);
    return add(this.local(turned, false), ahead);
  }

  private gait(dt: number) {
    const s = this.scale;
    const fast = clamp(Math.max(len(add(this.vel, this.push)) / (1100 * s), Math.abs(this.angVel) / 7), 0, 1);
    const dur = lerp(0.19, 0.065, fast);
    const lead = dur * 0.9;
    // Standing still a moment: feet that ended a turn or a stop out of place step home, so legs never stay crossed.
    const still = !this.moving && Math.abs(this.angVel) < 0.3;
    this.stillTime = still ? this.stillTime + dt : 0;
    const thresh = (this.stillTime > 0.12 ? 10 : lerp(30, 50, fast)) * s;

    for (const l of this.legs) {
      // Held legs follow their pose; when let go they step back down (or plant where they are).
      if (l.hold > 0.001) {
        const free = l.swing ? this.swingPos(l) : { p: l.foot, h: l.lift };
        const heldW = this.local(l.holdPos, true);
        l.footW = lerpV(free.p, heldW, l.hold); l.lift = lerp(free.h, l.holdLift, l.hold);
        l.wasHeld = true;
        continue;
      }
      if (l.wasHeld) {
        l.wasHeld = false; l.foot = l.footW;
        if (l.holdPlant) { l.swing = null; l.lift = 0; this.onEvent?.("step", l.foot); }
        else l.swing = { from: l.foot, fromLift: l.lift, t: 0, dur: 0.12, height: 10 };
      }
      if (l.swing) {
        l.swing.t += dt / l.swing.dur;
        if (l.swing.t >= 1) {
          l.foot = this.desired(l, 0); l.swing = null; l.lift = 0;
          this.height.v -= 18 + 40 * fast; // body dips as weight lands
          this.onEvent?.("step", l.foot);
        }
      }
    }

    if (this.defeated) return;
    // Alternating tetrapod gait, as spiders walk: L1 R2 L3 R4 swing together, then R1 L2 R3 L4. A group may lift
    // only when the other group is (nearly) down, so about half the legs always hold the ground.
    const err = (l: Leg) => len(sub(l.foot, this.desired(l, lead)));
    const swinging = (g: 0 | 1) => this.legs.some((l) => l.group === g && l.swing && l.swing.t < 0.75);
    const worst = [0, 1].map((g) => Math.max(...this.legs.filter((l) => l.group === g && !l.swing && l.hold <= 0.001).map(err), 0));
    const order: (0 | 1)[] = this.lastGroup === 0 ? [1, 0] : [0, 1];
    for (const g of order) {
      const other = (1 - g) as 0 | 1;
      if (worst[g] > thresh && !swinging(other) && !swinging(g)) {
        for (const l of this.legs) {
          if (l.group !== g || l.swing || l.hold > 0.001) continue;
          // Like real spiders, the four legs of a group do not lift at quite the same moment: a quick wave runs
          // from the back legs to the front ones.
          if (err(l) > thresh * 0.3) l.swing = { from: l.foot, fromLift: 0, t: -(3 - l.front) * 0.09, dur: dur * rand(0.92, 1.08), height: lerp(34, 50, fast) };
        }
        this.lastGroup = g;
        break;
      }
    }
    // Way out of reach: scramble regardless of the pattern.
    for (const l of this.legs) {
      if (!l.swing && l.hold <= 0.001 && err(l) > thresh * 2.2) l.swing = { from: l.foot, fromLift: 0, t: 0, dur: dur * 0.8, height: 28 };
    }
  }

  private swingPos(l: Leg) {
    const sw = l.swing!;
    const t = clamp(sw.t, 0, 1);
    const target = this.desired(l, (1 - t) * sw.dur * 0.9);
    return { p: lerpV(sw.from, target, smooth(t)), h: lerp(sw.fromLift, 0, t) + Math.sin(t * Math.PI) * sw.height };
  }

  /** Two-bone IK for every leg. */
  private solve() {
    const s = this.scale;
    for (const l of this.legs) {
      if (l.hold <= 0.001) {
        if (l.swing) { const sp = this.swingPos(l); l.footW = sp.p; l.lift = sp.h; } else { l.footW = l.foot; }
      }
      const frontRise = this.pitch * (l.front === 0 ? 1 : l.front === 1 ? 0.7 : l.front === 2 ? 0.25 : 0);
      l.hipH = this.height.x - 4 + frontRise * 90;
      l.hipW = this.body(add(l.hip, V(0, frontRise * 14)));
      // Legs are solved in 3D: hip and foot at their heights, the knee bent up toward the camera and a little
      // outward, as on a real spider (seen front-on, each pair makes an M). Seen from above, that shows as a
      // foreshortened upper segment, a knee that is larger and lifted, and a shadow that falls well away from it.
      const U = l.U * s, L = l.L * s;
      const hip3 = { x: l.hipW.x, y: l.hipW.y, z: l.hipH * s };
      let dx = l.footW.x - hip3.x, dy = l.footW.y - hip3.y, dz = l.lift * s - hip3.z;
      let D = Math.hypot(dx, dy, dz);
      const maxR = (U + L) * 0.985, minR = Math.abs(U - L) + 4 * s;
      const k0 = D > maxR ? maxR / D : D < minR && D > 1e-6 ? minR / D : 1;
      dx *= k0; dy *= k0; dz *= k0; D = Math.max(Math.hypot(dx, dy, dz), 1e-6);
      const u = { x: dx / D, y: dy / D, z: dz / D };
      // Knees always point outward and up: the front two pairs reach out and then curve forward, the back two
      // pairs out and then back. Each leg keeps its side for good, so knees never flip mid-step and legs never cross.
      const sign = (l.side === -1 ? 1 : -1) * (l.front <= 1 ? -1 : 1);
      const hl = Math.hypot(dx, dy) || 1;
      const side = { x: (-dy / hl) * sign, y: (dx / hl) * sign };
      const n0 = { x: side.x * Math.sin(KNEE_OUT), y: side.y * Math.sin(KNEE_OUT), z: Math.cos(KNEE_OUT) };
      const un = u.x * n0.x + u.y * n0.y + u.z * n0.z;
      let n = { x: n0.x - u.x * un, y: n0.y - u.y * un, z: n0.z - u.z * un };
      const nl = Math.hypot(n.x, n.y, n.z) || 1; n = { x: n.x / nl, y: n.y / nl, z: n.z / nl };
      const a = (U * U - L * L + D * D) / (2 * D);
      const h = Math.sqrt(Math.max(0, U * U - a * a));
      const knee3 = { x: hip3.x + u.x * a + n.x * h, y: hip3.y + u.y * a + n.y * h, z: hip3.z + u.z * a + n.z * h };
      l.footW = add(l.hipW, V(dx, dy));
      l.kneeW = V(knee3.x, knee3.y);
      l.kneeH = knee3.z / s;
    }
  }

  private placeFeet() {
    for (const l of this.legs) { l.foot = this.local(l.rest, false); l.footW = l.foot; l.swing = null; }
    this.solve();
  }

  // ================= coordinates =================

  /** Local rig units to world px around the root (feet) or the moving body. */
  private local(p: Vec, onBody = true): Vec {
    const q = onBody ? add(p, V(this.offX.x, this.offY.x)) : p;
    return add(add(this.pos, onBody ? this.jitter : V()), mul(rot(q, this.heading + Math.PI / 2), this.scale));
  }
  private body(p: Vec) { return this.local(p, true); }
  private toLocalDir(w: Vec) { return rot(w, -(this.heading + Math.PI / 2)); }
  private persp(h: number) { return 1 + h * 0.003; }
  /** Ground point + height (rig units) to where it is drawn. */
  private proj(p: Vec, h: number) { return V(p.x, p.y - h * this.scale * TILT); }

  // ================= drawing =================

  /** Soft shadows on the ground. Draw before everything else of the creature. */
  drawShadows(ctx: CanvasRenderingContext2D) {
    const rigAlpha = 1 - this.fade;
    if (rigAlpha > 0) {
      ctx.globalAlpha = 0.5 * rigAlpha;
      for (const l of this.legs) {
        this.drawLeg(l, (img, A, B, ia, ib, th, flip) => this.blitShadow(ctx, img, [A, B, ia, ib, th, flip], img === this.art.upper ? l.hipH : l.kneeH, img === this.art.upper ? l.kneeH : l.lift), { ground: true });
      }
      this.drawBodyParts(ctx, true);
      // small hard contact shadow where each claw touches the floor
      ctx.globalAlpha = 0.55 * rigAlpha; ctx.fillStyle = "#000";
      for (const l of this.legs) {
        const k = clamp(1 - l.lift / 30, 0, 1); if (k <= 0) continue;
        ctx.save(); ctx.globalAlpha = 0.5 * k * rigAlpha; ctx.translate(l.footW.x, l.footW.y); ctx.scale(1, 0.6);
        ctx.beginPath(); ctx.arc(0, 0, 7 * this.scale, 0, Math.PI * 2); ctx.fill(); ctx.restore();
      }
    }
    if (this.fade > 0) {
      ctx.globalAlpha = 0.5 * this.fade;
      this.drawCurled(ctx, true);
    }
    ctx.globalAlpha = 1;
  }

  /** The creature itself. */
  draw(ctx: CanvasRenderingContext2D) {
    const rigAlpha = 1 - this.fade;
    if (rigAlpha > 0) {
      ctx.globalAlpha = rigAlpha;
      // lower segments first, then the upper ones climbing to the knees; the body covers the hip ends
      const order = [...this.legs].sort((a, b) => b.front - a.front);
      const put = (img: Img, A: Vec, B: Vec, ia: Vec, ib: Vec, th: number, flip: number) => this.bone(ctx, img, A, B, ia, ib, th, flip);
      const folded = this.curlAmt > 0.5; // curling legs fold over the body
      // lit from above: high knees catch the light, feet down on the floor sit in shade
      if (!folded) {
        // pre-shaded copies: a canvas filter every frame is slow on a handheld
        const lit = (k: number) => (img: Img, A: Vec, B: Vec, ia: Vec, ib: Vec, th: number, flip: number) => this.bone(ctx, this.shaded(img, k), A, B, ia, ib, th, flip);
        for (const l of order) this.drawLeg(l, lit(0.8), { only: "lower" });
        for (const l of order) this.drawLeg(l, lit(1.18), { only: "upper" });
      }
      this.drawBodyParts(ctx, false);
      if (folded) for (const l of order) this.drawLeg(l, put);
    }
    if (this.fade > 0) { ctx.globalAlpha = this.fade; this.drawCurled(ctx, false); }
    ctx.globalAlpha = 1;
    if (this.showBones) this.drawBones(ctx);
  }

  /** Glowing eyes and markings. Draw after any darkness so they shine through it. */
  drawGlow(ctx: CanvasRenderingContext2D) {
    const rigAlpha = 1 - this.fade;
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    // markings: slow pulse, brighter when roused
    const pulse = 0.55 + 0.45 * Math.sin(this.breath * 2.4);
    ctx.globalAlpha = clamp(this.glow * (0.45 + 0.35 * pulse), 0, 1) * Math.max(rigAlpha, 0.25);
    if (rigAlpha > 0) { ctx.save(); this.abdomenTransform(ctx); ctx.drawImage(this.art.abdomenGlow, 0, 0); ctx.restore(); }
    // eyes
    if (this.eyes > 0.01 && rigAlpha > 0) {
      ctx.save(); this.headTransform(ctx);
      const flick = 0.85 + 0.15 * Math.sin(this.time * 31) * Math.sin(this.time * 7);
      for (const e of this.def.eyes) {
        const r = e.r * 2.6;
        const g = ctx.createRadialGradient(e.x, e.y, 0, e.x, e.y, r);
        g.addColorStop(0, `rgba(255,70,40,${0.9 * this.eyes * flick})`);
        g.addColorStop(0.35, `rgba(255,20,10,${0.45 * this.eyes * flick})`);
        g.addColorStop(1, "rgba(255,0,0,0)");
        ctx.globalAlpha = rigAlpha; ctx.fillStyle = g; ctx.beginPath(); ctx.arc(e.x, e.y, r, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    }
    ctx.restore();
  }

  private drawBodyParts(ctx: CanvasRenderingContext2D, shadow: boolean) {
    const d = this.def;
    const hb = this.height.x;
    const draw = (img: Img, x: number, y: number) => {
      if (shadow) { const sh = this.shadowOf(img); ctx.drawImage(sh.c as CanvasImageSource, x - sh.pad, y - sh.pad); }
      else ctx.drawImage(img, x, y);
    };
    // abdomen
    ctx.save();
    this.abdomenTransform(ctx, shadow ? mul(this.shadowDir, (hb + 6) * this.scale) : undefined);
    draw(this.art.abdomen, 0, 0);
    ctx.restore();
    // head + fangs
    ctx.save();
    this.headTransform(ctx, shadow ? mul(this.shadowDir, (hb + 10 + this.pitch * 150) * this.scale) : undefined);
    draw(this.art.head, 0, 0);
    const f = this.fang * 0.32;
    for (const [img, fd, sgn] of [[this.art.fangL, d.fangs.left, -1], [this.art.fangR, d.fangs.right, 1]] as const) {
      ctx.save(); ctx.translate(fd.pivot.x, fd.pivot.y); ctx.rotate(sgn * f + Math.sin(this.time * 40) * this.tremble * 0.01);
      draw(img, fd.at.x - fd.pivot.x, fd.at.y - fd.pivot.y); ctx.restore();
    }
    ctx.restore();
  }

  private headTransform(ctx: CanvasRenderingContext2D, shift?: Vec) {
    const d = this.def; const s = this.scale;
    const h = this.height.x + 10 + this.pitch * 150;
    const p = add(shift ? this.body(V(0, this.pitch * 16)) : this.proj(this.body(V(0, this.pitch * 16)), h), shift ?? V());
    const k = d.bodyScale * s * this.persp(h);
    ctx.translate(p.x, p.y); ctx.rotate(this.heading + Math.PI / 2 + this.headYaw);
    ctx.scale(k, k * (1 - 0.16 * this.pitch)); ctx.translate(-d.head.origin.x, -d.head.origin.y);
  }

  private abdomenTransform(ctx: CanvasRenderingContext2D, shift?: Vec) {
    const d = this.def; const s = this.scale;
    const h = this.height.x + 6 + this.pitch * 20;
    const p = add(shift ? this.body(d.abdomen.at) : this.proj(this.body(d.abdomen.at), h), shift ?? V());
    const breathe = 1 + Math.sin(this.breath * 2.2) * 0.018 + this.glow * 0.01;
    const k = d.bodyScale * s * this.persp(h);
    ctx.translate(p.x, p.y); ctx.rotate(this.heading + Math.PI / 2 + this.abdYaw.x);
    ctx.scale(k * breathe, k * (1 - 0.1 * this.pitch) * (2 - breathe)); ctx.translate(-d.abdomen.attach.x, -d.abdomen.attach.y);
  }

  private drawCurled(ctx: CanvasRenderingContext2D, shadow: boolean) {
    const c = this.def.curled; const s = this.scale;
    const pop = 1 + 0.06 * Math.sin(Math.min(this.fade, 1) * Math.PI);
    const p = add(this.body(V(0, 0)), shadow ? mul(this.shadowDir, 14 * s) : V());
    ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(this.heading + Math.PI / 2);
    const k = c.scale * s * pop; ctx.scale(k, k); ctx.translate(-c.origin.x, -c.origin.y);
    if (shadow) { const sh = this.shadowOf(this.art.curled); ctx.drawImage(sh.c as CanvasImageSource, -sh.pad, -sh.pad); }
    else ctx.drawImage(this.art.curled, 0, 0);
    ctx.restore();
  }

  private drawLeg(l: Leg, out: (img: Img, A: Vec, B: Vec, ia: Vec, ib: Vec, thick: number, flip: number) => void,
    opts: { ground?: boolean; only?: "upper" | "lower" } = {}) {
    const d = this.def; const s = this.scale;
    const P = (p: Vec, h: number) => (opts.ground ? p : this.proj(p, h));
    const hip = P(l.hipW, l.hipH), knee = P(l.kneeW, l.kneeH), foot = P(l.footW, l.lift);
    // Claws hook toward the inside of the bend, in toward the body (judged on the ground plan, so it never flickers).
    const dir = sub(l.footW, l.kneeW); const ang = Math.atan2(dir.y, dir.x);
    const toHip = sub(l.hipW, l.kneeW);
    const side = toHip.x * -Math.sin(ang) + toHip.y * Math.cos(ang);
    const flip = Math.abs(side) < 2 * s ? (l.side === 1 ? 1 : -1) * (l.front <= 1 ? 1 : -1) : side >= 0 ? 1 : -1;
    const kp = this.persp(l.kneeH);
    if (opts.only !== "upper") out(this.art.lower, knee, foot, d.lower.a, d.lower.b, d.lower.thickness * s * (kp + this.persp(l.lift)) / 2, flip);
    if (opts.only !== "lower") out(this.art.upper, hip, knee, d.upper.a, d.upper.b, d.upper.thickness * s * (kp + this.persp(l.hipH)) / 2, flip);
  }

  /** Draws a bone picture so its joint `ia` lands on A and `ib` on B, stretched along and scaled across. */
  private bone(ctx: CanvasRenderingContext2D, img: Img, A: Vec, B: Vec, ia: Vec, ib: Vec, thick: number, flip: number, src?: Shadow) {
    const iv = sub(ib, ia); const ilen = len(iv); const iang = Math.atan2(iv.y, iv.x);
    const wv = sub(B, A); const wlen = len(wv);
    ctx.save();
    ctx.translate(A.x, A.y); ctx.rotate(Math.atan2(wv.y, wv.x)); ctx.scale(wlen / ilen, thick * flip);
    ctx.rotate(-iang); ctx.translate(-ia.x, -ia.y);
    if (src) ctx.drawImage(src.c as CanvasImageSource, -src.pad, -src.pad); else ctx.drawImage(img, 0, 0);
    ctx.restore();
  }

  private blitShadow(ctx: CanvasRenderingContext2D, img: Img, r: [Vec, Vec, Vec, Vec, number, number], hA: number, hB: number) {
    const [A, B, ia, ib, th, flip] = r; const s = this.scale;
    const oA = mul(this.shadowDir, hA * s), oB = mul(this.shadowDir, hB * s);
    this.bone(ctx, img, add(A, oA), add(B, oB), ia, ib, th, flip, this.shadowOf(img));
  }

  private drawBones(ctx: CanvasRenderingContext2D) {
    ctx.save(); ctx.lineWidth = 2;
    for (const l of this.legs) {
      ctx.strokeStyle = l.group ? "#4cf" : "#fc4";
      const hp = this.proj(l.hipW, l.hipH), kp = this.proj(l.kneeW, l.kneeH), fp = this.proj(l.footW, l.lift);
      ctx.beginPath(); ctx.moveTo(hp.x, hp.y); ctx.lineTo(kp.x, kp.y); ctx.lineTo(fp.x, fp.y); ctx.stroke();
      ctx.fillStyle = l.swing || l.hold > 0.01 ? "#f44" : "#4f4";
      ctx.beginPath(); ctx.arc(fp.x, fp.y, 5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(kp.x, kp.y, 3, 0, Math.PI * 2); ctx.fill();
    }
    const o = this.body(V()); const nose = this.body(V(0, -60));
    ctx.strokeStyle = "#f0f"; ctx.beginPath(); ctx.moveTo(o.x, o.y); ctx.lineTo(nose.x, nose.y); ctx.stroke();
    ctx.strokeStyle = "#fff8"; ctx.beginPath(); ctx.arc(this.pos.x, this.pos.y, 6, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
  }

  private shades = new Map<Img, Map<number, Img>>();
  /** A copy of a part made lighter or darker, made once. */
  private shaded(img: Img, k: number): Img {
    let byK = this.shades.get(img);
    if (!byK) this.shades.set(img, (byK = new Map()));
    const have = byK.get(k); if (have) return have;
    const c = document.createElement("canvas"); c.width = img.width; c.height = img.height;
    const g = c.getContext("2d")!;
    g.filter = `brightness(${k})`; g.drawImage(img, 0, 0);
    byK.set(k, c); return c;
  }

  private shadowOf(img: Img): Shadow {
    const have = this.shadows.get(img); if (have) return have;
    const pad = 24;
    const make = (w: number, h: number) => (typeof OffscreenCanvas !== "undefined" ? new OffscreenCanvas(w, h) : Object.assign(document.createElement("canvas"), { width: w, height: h }));
    const w = img.width + pad * 2, h = img.height + pad * 2;
    const flat = make(w, h); const fc = flat.getContext("2d") as CanvasRenderingContext2D;
    fc.drawImage(img, pad, pad); fc.globalCompositeOperation = "source-in"; fc.fillStyle = "#000"; fc.fillRect(0, 0, w, h);
    const out = make(w, h); const oc = out.getContext("2d") as CanvasRenderingContext2D;
    oc.filter = "blur(9px)"; oc.drawImage(flat as CanvasImageSource, 0, 0);
    const sh = { c: out, pad }; this.shadows.set(img, sh); return sh;
  }
}
