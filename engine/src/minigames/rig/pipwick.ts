// Cutout puppet rig for Pipwick, seen three-quarter from the side: a stout, friendly gremlin with a short fuse who
// waddles on stubby legs and carries a lantern in his near hand. Parts: four heads (smile, grin, fury, eyes shut),
// torso, one upper arm (both sides), an open forearm (far side, darker) and a gripping one (near side, holding the
// lantern ring), one leg (far side darker), a satchel and the lantern with a separate flame glow.
//
// Motion is all code: a two-beat waddle where each stiff leg pivots under the belly (so the hips rise and fall
// over the planted boot), arms on two-bone IK with sprung hand targets, a head that lags and looks at things,
// a lantern that swings as a real pendulum from the hand, and short gestures blended in on top.
// No DOM or framework code: give it images and a 2D canvas context. Units are rig units times `scale`.

import type { Img } from "./spider";

export type Vec = { x: number; y: number };

export interface PipwickArt {
  head: Img; headGrin: Img; headFury: Img; headBlink: Img; torso: Img; upperArm: Img; forearm: Img; forearmGrip: Img;
  leg: Img; satchel: Img; lantern: Img; lanternGlow: Img;
}

interface Part { pivot: Vec; scale: number }
interface Bone extends Part { end: Vec; width: number }

/** Where things are in the art (pixels in the cut pictures) and where they sit on the body (rig units). */
export interface PipwickDef {
  height: number;
  torso: Part & { at: Vec; neck: Vec; shoulderNear: Vec; shoulderFar: Vec; satchel: Vec };
  head: Part & { eye: Vec };
  /** pivot is the middle of the sole; near/far are where each boot stands, relative to under his middle. */
  leg: Part & { near: Vec; far: Vec };
  /** How high the bottom of the waistcoat (torso pivot) sits above the ground at rest. */
  bellyHeight: number;
  upperArm: Bone; forearm: Bone; grip: Bone;
  lantern: Part & { flame: Vec; glowFlame: Vec };
  satchel: Part;
  /** Resting hand positions, relative to each shoulder (rig units). */
  rest: { nearHand: Vec; farHand: Vec };
  /** Brightness of the far-side limbs. */
  farShade: number;
}

export type PipwickEvent = "stomp" | "turn";
type Gesture = "temper" | "grin" | "lanternUp" | "stomp" | "shield";
type Mat = [number, number, number, number, number, number];
/** Half a step's length, rig units. */
const STRIDE = 17;

const V = (x = 0, y = 0): Vec => ({ x, y });
const add = (a: Vec, b: Vec) => V(a.x + b.x, a.y + b.y);
const sub = (a: Vec, b: Vec) => V(a.x - b.x, a.y - b.y);
const len = (a: Vec) => Math.hypot(a.x, a.y);
const clamp = (x: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, x));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const lerpV = (a: Vec, b: Vec, t: number) => V(lerp(a.x, b.x, t), lerp(a.y, b.y, t));
const damp = (cur: number, target: number, rate: number, dt: number) => target + (cur - target) * Math.exp(-rate * dt);
const smooth = (t: number) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
const rand = (a: number, b: number) => a + Math.random() * (b - a);

// tiny affine helpers (same layout as canvas setTransform)
const I: Mat = [1, 0, 0, 1, 0, 0];
const mm = (m: Mat, n: Mat): Mat => [m[0] * n[0] + m[2] * n[1], m[1] * n[0] + m[3] * n[1], m[0] * n[2] + m[2] * n[3], m[1] * n[2] + m[3] * n[3], m[0] * n[4] + m[2] * n[5] + m[4], m[1] * n[4] + m[3] * n[5] + m[5]];
const T = (x: number, y: number): Mat => [1, 0, 0, 1, x, y];
const R = (a: number): Mat => [Math.cos(a), Math.sin(a), -Math.sin(a), Math.cos(a), 0, 0];
const S = (x: number, y = x): Mat => [x, 0, 0, y, 0, 0];
const ap = (m: Mat, p: Vec) => V(m[0] * p.x + m[2] * p.y + m[4], m[1] * p.x + m[3] * p.y + m[5]);
const chain = (...ms: Mat[]) => ms.reduce(mm, I);
/** Place a picture so its `pivot` pixel lands at `at`, turned by `angle` and scaled. */
const place = (at: Vec, angle: number, s: number, pivot: Vec, sy = s) => chain(T(at.x, at.y), R(angle), S(s, sy), T(-pivot.x, -pivot.y));

export class PipwickRig {
  x: number; ground: number; scale: number;
  /** Something he keeps an eye on (usually the light). */
  look: Vec | null = null;
  showBones = false;
  onEvent: ((e: PipwickEvent, at: Vec) => void) | null = null;

  private facing = 1; private turnT = 1; private turnFrom = 1;
  private v = 0; private targetX: number | null = null; private speed = 105;
  private phase = 0; private amp = 0;
  private gesture: { name: Gesture; t: number; dur: number; fired?: boolean } | null = null;
  private blinkIn = 2; private blinkT = 0;
  private time = 0;
  private headA = 0; private headAV = 0; private lean = 0; private squash = 0; private squashV = 0;
  private nearHand: Vec; private farHand: Vec;
  private swing = 0; private swingV = 0; private ring: Vec | null = null; private ringV = V(); private ringA = V();
  // last pose, kept for drawing and the glow pass
  private pose: { root: Mat; parts: { img: Img; m: Mat; shade?: boolean }[]; lantern: Mat; bones: [Vec, Vec][] } | null = null;
  private glowBoost = 0;

  constructor(private art: PipwickArt, private def: PipwickDef, opts: { x: number; y: number; scale?: number; facing?: 1 | -1 }) {
    this.x = opts.x; this.ground = opts.y; this.scale = opts.scale ?? 1; this.facing = opts.facing ?? 1; this.turnFrom = this.facing;
    this.nearHand = { ...def.rest.nearHand }; this.farHand = { ...def.rest.farHand };
  }

  // ---------- commands ----------
  walkTo(x: number) { this.targetX = x; if (Math.sign(x - this.x) !== this.facing && Math.abs(x - this.x) > 4) this.turn(); }
  stop() { this.targetX = null; }
  turn(dir?: 1 | -1) {
    const to = dir ?? (-this.facing as 1 | -1);
    if (to === this.facing) return;
    this.turnFrom = this.facing; this.facing = to; this.turnT = 0;
    this.onEvent?.("turn", this.feet);
  }
  faceToward(x: number) { const d = Math.sign(x - this.x) as 1 | -1; if (d && d !== this.facing) this.turn(d); }
  /** Short fuse: fury face, fist shaking. */
  temper() { this.play("temper", 1.7); }
  /** A pleased toothy grin with a little bounce. */
  grin() { this.play("grin", 1.3); }
  raiseLantern() { this.play("lanternUp", 2.2); }
  stomp() { this.stop(); this.play("stomp", 1.15); }
  /** Squints and shields his eyes from a bright flash at `from`. */
  shield(from?: Vec) { if (from) this.faceToward(from.x); this.play("shield", 1.4); }
  private play(name: Gesture, dur: number) { this.gesture = { name, t: 0, dur }; }

  get busy() { return !!this.gesture || this.turnT < 1; }
  get moving() { return this.targetX !== null || Math.abs(this.v) > 5; }
  get feet() { return V(this.x, this.ground); }
  get center() { return V(this.x, this.ground - this.def.height * 0.52 * this.scale); }

  // ---------- simulation ----------
  update(dt: number) {
    if (dt <= 0) return;
    this.time += dt;
    const s = this.scale, d = this.def;
    if (this.turnT < 1) this.turnT = Math.min(1, this.turnT + dt / 0.26);

    // walking: ease speed toward the target, never while turning round or stomping
    let want = 0;
    if (this.targetX !== null && this.turnT >= 1 && this.gesture?.name !== "stomp") {
      const dx = this.targetX - this.x;
      if (Math.abs(dx) < 6 * s) this.targetX = null;
      else { if (Math.sign(dx) !== this.facing) this.turn(); want = Math.sign(dx) * Math.min(this.speed * s, Math.abs(dx) * 2.2 + 30 * s); }
    }
    this.v = damp(this.v, want, want ? 5 : 8, dt);
    this.x += this.v * dt;
    const bodySpeed = Math.abs(this.v) / s;
    this.amp = damp(this.amp, clamp(bodySpeed / 70, 0, 1), 6, dt);
    this.phase = (this.phase + (bodySpeed / (4 * STRIDE)) * dt) % 1; // one cycle = two steps
    if (this.amp < 0.03 && bodySpeed < 3) this.phase = damp(this.phase, this.phase < 0.5 ? 0.25 : 0.75, 3, dt); // settle mid-stance

    // gestures
    const g = this.gesture;
    if (g) { g.t += dt; if (g.t >= g.dur) this.gesture = null; }
    const w = (name: Gesture, inT = 0.2, outT = 0.3) => (g && g.name === name ? smooth(g.t / inT) * smooth((g.dur - g.t) / outT) : 0);
    const wTemper = w("temper"), wGrin = w("grin", 0.15, 0.35), wUp = w("lanternUp", 0.35, 0.45), wShield = w("shield", 0.12, 0.4), wStomp = w("stomp", 0.15, 0.3);

    // blink now and then
    this.blinkIn -= dt; if (this.blinkIn <= 0) { this.blinkT = 0.14; this.blinkIn = rand(2, 5.5); }
    this.blinkT = Math.max(0, this.blinkT - dt);

    // stomp: lift the near boot high, hold, slam it down
    let stompLift = 0, stompAngle = 0;
    if (g?.name === "stomp") {
      const t = g.t;
      if (t < 0.45) { const u = smooth(t / 0.45); stompLift = 30 * u; stompAngle = -0.22 * u; }
      else if (t < 0.55) { const u = (t - 0.45) / 0.1; stompLift = 30 * (1 - u * u); stompAngle = -0.22 * (1 - u * u); }
      if (t >= 0.55 && !g.fired) { g.fired = true; this.squashV -= 1.6; this.onEvent?.("stomp", add(this.feet, V(this.facing * -12 * s, 0))); }
    }

    // body lean and squash (spring)
    const leanT = 0.05 * this.amp + 0.07 * wTemper - 0.06 * wUp - 0.12 * wShield + (g?.name === "stomp" ? (g.t < 0.5 ? -0.07 : 0.05) * wStomp : 0) + Math.sin(this.phase * Math.PI * 4) * 0.025 * this.amp;
    this.lean = damp(this.lean, leanT, 8, dt);
    this.squashV += (-this.squash * 220 - this.squashV * 14) * dt; this.squash += this.squashV * dt;

    // head: lags the body, looks at things, nods while grumbling
    let headT = -this.lean * 0.6;
    if (this.look) {
      const c = this.center, dx = (this.look.x - c.x) * this.facing, dy = this.look.y - (c.y - 90 * s);
      if (dx > 0) headT += clamp(Math.atan2(dy, dx) * 0.4, -0.22, 0.18);
    }
    headT += wTemper * Math.sin(this.time * 16) * 0.07 - wUp * 0.18 + wShield * 0.14 - wGrin * (0.08 + Math.sin(this.time * 9) * 0.05);
    headT += Math.sin(this.phase * Math.PI * 4 + 0.6) * 0.03 * this.amp;
    this.headAV += ((headT - this.headA) * 120 - this.headAV * 13) * dt; this.headA += this.headAV * dt;

    // hands: rest, swing with the stride, then gestures
    const sw = Math.sin(this.phase * Math.PI * 2) * this.amp;
    // near hand carries the lantern (swings little), far hand is free
    let nearT = add(d.rest.nearHand, V(sw * 10, Math.abs(sw) * 3));
    let farT = add(d.rest.farHand, V(-sw * 24, -Math.abs(sw) * 6));
    const shake = V(Math.sin(this.time * 19) * 10, Math.cos(this.time * 23) * 7);
    farT = lerpV(farT, add(V(78, -14), shake), wTemper);
    farT = lerpV(farT, V(0, -90), wShield);
    farT = lerpV(farT, V(46, 46), wStomp * 0.8);
    farT = lerpV(farT, V(40, 62), wGrin * 0.6);
    nearT = lerpV(nearT, V(98, -28), wUp); // holds it out in front to see
    nearT = lerpV(nearT, V(-24, 78), wStomp * 0.5);
    const hr = wShield > 0.05 ? 22 : 13;
    this.nearHand = V(damp(this.nearHand.x, nearT.x, 9, dt), damp(this.nearHand.y, nearT.y, 9, dt));
    this.farHand = V(damp(this.farHand.x, farT.x, hr, dt), damp(this.farHand.y, farT.y, hr, dt));
    if (g?.name === "grin" && !g.fired && g.t > 0.08) { g.fired = true; this.squashV += 1.3; } // a little hop of glee
    this.glowBoost = damp(this.glowBoost, wUp, 4, dt);

    this.pose = this.solve(stompLift, stompAngle);

    // lantern pendulum, driven by how the hand moves in screen space
    const ringW = ap(this.pose.root, ap(this.pose.lantern, d.lantern.pivot));
    if (this.ring) {
      const v = V((ringW.x - this.ring.x) / dt, (ringW.y - this.ring.y) / dt);
      const a = V((v.x - this.ringV.x) / dt, (v.y - this.ringV.y) / dt);
      this.ringA = V(damp(this.ringA.x, clamp(a.x, -9000, 9000), 30, dt), damp(this.ringA.y, clamp(a.y, -9000, 9000), 30, dt));
      this.ringV = v;
    }
    this.ring = ringW;
    const l = len(sub(d.lantern.flame, d.lantern.pivot)) * d.lantern.scale * s, gr = 30 * l;
    const sub6 = 3; // a few small steps keep it stable on slow frames
    for (let i = 0; i < sub6; i++) {
      const h = dt / sub6;
      const acc = (-gr * Math.sin(this.swing) - this.ringA.x * Math.cos(this.swing) + this.ringA.y * Math.sin(this.swing)) / l - this.swingV * 1.4;
      this.swingV += acc * h; this.swing += this.swingV * h;
    }
    this.swing = clamp(this.swing, -1.2, 1.2);
  }

  /** Builds every part's transform for this frame (body frame: +x is the way he faces, y down, 0 at the ground). */
  private solve(stompLift: number, stompAngle: number) {
    const d = this.def, s = this.scale;
    const flip = this.turnT < 0.5 ? this.turnFrom : this.facing;
    const turnSquash = Math.max(0.1, Math.abs(Math.cos(this.turnT * Math.PI)));
    const hop = Math.sin(this.turnT * Math.PI) * 6;
    const root = chain(T(this.x, this.ground), S(flip * turnSquash * s, s));
    // Legs: short and stocky, so the boots stay nearly flat. The planted boot slides back under him at walking
    // speed; the other lifts, tips its toe up a little and steps forward. Each leg is placed by its sole, and its
    // top tucks up under the waistcoat.
    const stride = STRIDE * this.amp;
    const footOf = (p: number) => {
      p = ((p % 1) + 1) % 1;
      if (p < 0.5) { const u = p / 0.5; return { x: stride - u * 2 * stride, lift: 0, pitch: Math.max(0, 0.12 - u * 0.6) * this.amp }; }
      const u = (p - 0.5) / 0.5;
      return { x: -stride + smooth(u) * 2 * stride, lift: Math.sin(u * Math.PI) * 15 * this.amp, pitch: -Math.sin(u * Math.PI) * 0.16 * this.amp };
    };
    const fn = footOf(this.phase), ff = footOf(this.phase + 0.5);
    // the body rises over the planted foot and dips as each boot lands, and rocks toward the planted side
    const rise = Math.pow(Math.sin(this.phase * Math.PI * 2), 2) * 5 * this.amp;
    const roll = Math.sin(this.phase * Math.PI * 2) * 0.04 * this.amp;
    const pelvis = V(0, -d.bellyHeight - rise - hop + this.squash * 9);
    const breath = Math.sin(this.time * 2.1) * 0.012;

    const t = d.torso;
    const torso = place(add(pelvis, t.at), this.lean + roll, t.scale * (1 - this.squash * 0.06), t.pivot, t.scale * (1 + breath + this.squash * 0.1));
    const neck = ap(torso, t.neck), shN = ap(torso, t.shoulderNear), shF = ap(torso, t.shoulderFar);
    const head = place(neck, this.lean + roll * 0.5 + this.headA, d.head.scale, d.head.pivot);
    const legN = place(V(d.leg.near.x + fn.x, -fn.lift - stompLift), fn.pitch + stompAngle, d.leg.scale, d.leg.pivot);
    const legF = place(V(d.leg.far.x + ff.x, -ff.lift), ff.pitch, d.leg.scale, d.leg.pivot);
    const satchelAt = ap(torso, t.satchel);
    const satchel = place(satchelAt, -this.lean * 0.6 + Math.sin(this.phase * Math.PI * 4) * 0.05 * this.amp, d.satchel.scale, d.satchel.pivot);

    const arm = (sh: Vec, hand: Vec, fore: Bone) => {
      const a = (len(sub(d.upperArm.end, d.upperArm.pivot))) * d.upperArm.scale, b = len(sub(fore.end, fore.pivot)) * fore.scale;
      const to = sub(add(sh, hand), sh); const dist = clamp(len(to), Math.abs(a - b) + 1, a + b - 0.5);
      const base = Math.atan2(to.y, to.x), A = Math.acos(clamp((a * a + dist * dist - b * b) / (2 * a * dist), -1, 1));
      const elbow = add(sh, V(Math.cos(base + A) * a, Math.sin(base + A) * a));
      const end = add(sh, V(Math.cos(base) * dist, Math.sin(base) * dist));
      const bone = (p: Bone, from: Vec, to2: Vec) => {
        const want = Math.atan2(to2.y - from.y, to2.x - from.x), has = Math.atan2(p.end.y - p.pivot.y, p.end.x - p.pivot.x);
        return chain(place(from, want - has, 1, V()), R(has), S(p.scale, p.width), R(-has), T(-p.pivot.x, -p.pivot.y));
      };
      return { upper: bone(d.upperArm, sh, elbow), fore: bone(fore, elbow, end), elbow, end };
    };
    const armN = arm(shN, this.nearHand, d.grip), armF = arm(shF, this.farHand, d.forearm);
    // lantern hangs from the gripped ring; the swing is in screen space, so mirror it with the body
    const lantern = place(armN.end, -this.swing * Math.sign(flip), d.lantern.scale, d.lantern.pivot);

    const a = this.art;
    const g = this.gesture?.name;
    const face = g === "shield" || this.blinkT > 0 ? a.headBlink : g === "temper" || g === "stomp" ? a.headFury : g === "grin" || g === "lanternUp" ? a.headGrin : a.head;
    // the far arm swings behind him, but comes round in front when raised (shaking a fist, shading his eyes)
    const farFore = [{ img: a.forearm, m: armF.fore, shade: true }];
    const farUp = this.farHand.y < 0;
    // upper arms tuck under the waistcoat's armholes, so they go behind the torso
    const parts: { img: Img; m: Mat; shade?: boolean }[] = [
      { img: a.leg, m: legF, shade: true },
      { img: a.upperArm, m: armF.upper, shade: true },
      ...(farUp ? [] : farFore),
      { img: a.leg, m: legN },
      { img: a.upperArm, m: armN.upper },
      { img: a.torso, m: torso },
      { img: a.satchel, m: satchel },
      { img: face, m: head },
      ...(farUp ? farFore : []),
      { img: a.lantern, m: lantern },
      { img: a.forearmGrip, m: armN.fore },
    ];
    const bones: [Vec, Vec][] = [[shN, armN.elbow], [armN.elbow, armN.end], [shF, armF.elbow], [armF.elbow, armF.end], [pelvis, neck]];
    return { root, parts, lantern, bones };
  }

  // ---------- drawing ----------
  drawShadows(ctx: CanvasRenderingContext2D) {
    const s = this.scale;
    ctx.save();
    const g = ctx.createRadialGradient(this.x, this.ground + 4 * s, 0, this.x, this.ground + 4 * s, 90 * s);
    g.addColorStop(0, "rgba(0,0,0,0.55)"); g.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = g; ctx.translate(this.x, this.ground + 4 * s); ctx.scale(1, 0.18); ctx.translate(-this.x, -(this.ground + 4 * s));
    ctx.beginPath(); ctx.arc(this.x, this.ground + 4 * s, 90 * s, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  draw(ctx: CanvasRenderingContext2D) {
    const p = this.pose; if (!p) return;
    const shade = `brightness(${this.def.farShade})`;
    for (const part of p.parts) {
      ctx.save(); ctx.transform(...p.root); ctx.transform(...part.m);
      if (part.shade) ctx.filter = shade;
      ctx.drawImage(part.img, 0, 0);
      ctx.restore();
    }
    if (this.showBones) {
      ctx.save(); ctx.transform(...p.root);
      ctx.strokeStyle = "#5fd"; ctx.fillStyle = "#5fd"; ctx.lineWidth = 2 / this.scale;
      for (const [a, b] of p.bones) { ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); ctx.beginPath(); ctx.arc(a.x, a.y, 3 / this.scale, 0, 7); ctx.fill(); }
      ctx.restore();
    }
  }

  /** Flame glow and the warm light it throws on him. Draw after any darkness overlay. */
  drawGlow(ctx: CanvasRenderingContext2D) {
    const p = this.pose; if (!p) return;
    const d = this.def.lantern, flick = 0.85 + Math.sin(this.time * 13) * 0.06 + Math.sin(this.time * 7.3) * 0.05 + this.glowBoost * 0.35;
    const flame = ap(p.root, ap(p.lantern, d.flame));
    ctx.save(); ctx.globalCompositeOperation = "lighter";
    const r = (230 + this.glowBoost * 120) * this.scale;
    const lg = ctx.createRadialGradient(flame.x, flame.y, 0, flame.x, flame.y, r);
    lg.addColorStop(0, `rgba(255,190,100,${0.26 * flick})`); lg.addColorStop(1, "rgba(255,150,60,0)");
    ctx.fillStyle = lg; ctx.fillRect(flame.x - r, flame.y - r, r * 2, r * 2);
    ctx.globalAlpha = clamp(flick, 0, 1);
    ctx.transform(...p.root); ctx.transform(...p.lantern);
    ctx.drawImage(this.art.lanternGlow, d.flame.x - d.glowFlame.x, d.flame.y - d.glowFlame.y);
    ctx.restore();
  }
}
