// Cutout puppet rig for one of the boys seen from behind, for minigames where the camera is over their shoulders
// (aiming at the sky in Vine Blaster, climbing in The Climb).
//
// The art is one parts sheet per boy (head, head turned, torso, hips, one upper arm, a forearm open and gripping, one
// thigh, one shin, his tool), cut by `npm run creatures`. The left arm and leg are the right ones mirrored. The game
// says where the pelvis, hands and feet should be and which way he leans and looks; two-bone IK places the elbows and
// knees, and everything is drawn into a small canvas of its own so the whole figure can be dimmed or rim-lit at once.
// Until the sheets exist, `standInBoy` paints plain parts in the same layout.
//
// No DOM or framework code beyond a canvas: give it images and a 2D context. Rig units are picture pixels times
// `def.scale`; `scale` turns them into screen pixels.

import type { Img } from "./spider";

export type Vec = { x: number; y: number };
export type Who = "tristan" | "henry";

export interface BoyArt {
  head: Img; headTurn: Img; torso: Img; hips: Img; upperArm: Img; forearmOpen: Img; forearmGrip: Img;
  thigh: Img; shin: Img; tool: Img;
}

/** A limb picture's two joint centres, in its pixels. */
export interface Joints { a: Vec; b: Vec }

/** Where things are in the art: pixels in each cut part. Sides are given for the boy's right (screen right from behind). */
export interface BoyDef {
  /** Rig units per picture pixel. */
  scale: number;
  head: { neck: Vec };
  headTurn: { neck: Vec };
  torso: { neck: Vec; waist: Vec; shoulder: Vec };
  hips: { waist: Vec; hip: Vec };
  upperArm: Joints; forearmOpen: Joints; forearmGrip: Joints; thigh: Joints; shin: Joints;
  /** The tool: where the hand holds it, and its business end (the Cutter's lens, the lantern's flame). */
  tool: { grip: Vec; tip: Vec; hangs: boolean };
}

export interface BoyPose {
  /** Where the waist is, in screen pixels. */
  pelvis: Vec;
  /** Torso tilt in radians; + leans to the right. */
  lean: number;
  /** Hand targets, left then right. */
  hands: [Vec, Vec];
  grips: [boolean, boolean];
  /** Foot targets (heels), left then right. */
  feet: [Vec, Vec];
  /** -1 head turned to his left, 1 to his right, 0 straight ahead. */
  look: number;
  /** Which hand holds the tool (0 left, 1 right, -1 none), and the tool's angle (0 = tip straight up). */
  toolHand: -1 | 0 | 1;
  toolAngle: number;
}

const V = (x = 0, y = 0): Vec => ({ x, y });
const add = (a: Vec, b: Vec) => V(a.x + b.x, a.y + b.y);
const sub = (a: Vec, b: Vec) => V(a.x - b.x, a.y - b.y);
const mul = (a: Vec, s: number) => V(a.x * s, a.y * s);
const len = (a: Vec) => Math.hypot(a.x, a.y);
const rot = (a: Vec, ang: number) => { const c = Math.cos(ang), s = Math.sin(ang); return V(a.x * c - a.y * s, a.x * s + a.y * c); };
const clamp = (x: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, x));

/** Elbow or knee for a two-bone limb from `a` toward `t`; `bend` +1 bends clockwise on screen, -1 the other way. */
export function twoBone(a: Vec, t: Vec, l1: number, l2: number, bend: number): { mid: Vec; end: Vec } {
  const d = sub(t, a);
  const dist = clamp(len(d), Math.abs(l1 - l2) + 0.01, l1 + l2 - 0.01);
  const base = Math.atan2(d.y, d.x);
  const cos = clamp((l1 * l1 + dist * dist - l2 * l2) / (2 * l1 * dist), -1, 1);
  const ang = base - bend * Math.acos(cos);
  const mid = add(a, V(Math.cos(ang) * l1, Math.sin(ang) * l1));
  const toT = sub(t, mid);
  const end = add(mid, mul(toT, l2 / (len(toT) || 1)));
  return { mid, end };
}

export class BoyRig {
  scale: number;
  pose: BoyPose;
  /** Darkens the whole figure (0..1): the brother waiting for his turn. */
  dim = 0;
  /** Light from somewhere behind or beside him (the Beacon), caught on his outline. */
  rim: { at: Vec; colour: string; strength: number } | null = null;

  private canvas: HTMLCanvasElement | OffscreenCanvas | null = null;
  private joints = { shoulders: [V(), V()] as [Vec, Vec], hips: [V(), V()] as [Vec, Vec], neck: V(), tip: V() };

  constructor(private art: BoyArt, private def: BoyDef, opts: { scale: number; pelvis: Vec }) {
    this.scale = opts.scale;
    const p = opts.pelvis;
    this.pose = {
      pelvis: p, lean: 0, hands: [V(p.x - 60, p.y + 40), V(p.x + 60, p.y + 40)], grips: [false, false],
      feet: [V(p.x - 50, p.y + 300), V(p.x + 50, p.y + 300)], look: 0, toolHand: -1, toolAngle: 0,
    };
    this.solve();
  }

  /** Units: rig units to screen pixels. */
  private get k() { return this.def.scale * this.scale; }

  /** Arm and leg segment lengths in screen pixels. */
  get arm() { const d = this.def; return { upper: seg(d.upperArm) * this.k, fore: seg(d.forearmOpen) * this.k }; }
  get leg() { const d = this.def; return { thigh: seg(d.thigh) * this.k, shin: seg(d.shin) * this.k }; }
  /** Shoulders (left, right) for the current pelvis and lean. */
  get shoulders(): readonly [Vec, Vec] { this.solve(); return this.joints.shoulders; }
  get hipJoints(): readonly [Vec, Vec] { this.solve(); return this.joints.hips; }
  /** The tool's business end, where shots come from. */
  get tip(): Vec { return this.joints.tip; }
  /** From the waist to the top of the head, in screen pixels. */
  get torsoHeight() { const d = this.def; return (len(sub(d.torso.waist, d.torso.neck)) + d.head.neck.y) * this.k; }

  private solve() {
    const d = this.def, k = this.k, p = this.pose;
    const t = d.torso;
    const fromWaist = (pt: Vec) => add(p.pelvis, rot(mul(sub(pt, t.waist), k), p.lean));
    const sh = t.shoulder;
    const shR = fromWaist(sh), shL = fromWaist(V(2 * t.neck.x - sh.x, sh.y));
    this.joints.shoulders = [shL, shR];
    this.joints.neck = fromWaist(t.neck);
    const h = d.hips, hipLean = p.lean * 0.3;
    const fromHips = (pt: Vec) => add(p.pelvis, rot(mul(sub(pt, h.waist), k), hipLean));
    this.joints.hips = [fromHips(V(2 * h.waist.x - h.hip.x, h.hip.y)), fromHips(h.hip)];
  }

  draw(ctx: CanvasRenderingContext2D) {
    this.solve();
    const d = this.def, k = this.k, p = this.pose, a = this.art;
    // Everything goes into a canvas of its own, around the figure, so it can be dimmed and rim-lit as one.
    const size = Math.ceil(this.torsoHeight * 2.6 + 200);
    const ox = p.pelvis.x - size / 2, oy = p.pelvis.y - size * 0.6;
    const c = this.surface(size);
    const g = c.getContext("2d") as CanvasRenderingContext2D;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, size, size);
    g.translate(-ox, -oy);

    const arm = this.arm, leg = this.leg;
    const [shL, shR] = this.joints.shoulders;
    const [hipL, hipR] = this.joints.hips;
    // Arms reach forward, away from us, so they go behind the back: drawn first, with the tool in hand.
    const arms: { elbow: Vec; hand: Vec; sh: Vec; side: number }[] = [];
    for (const side of [0, 1] as const) {
      const sh = side ? shR : shL, sign = side ? 1 : -1;
      // of the two ways an elbow can bend, take the one that points down and out from the body
      const a = twoBone(sh, p.hands[side], arm.upper, arm.fore, 1), b = twoBone(sh, p.hands[side], arm.upper, arm.fore, -1);
      const score = (m: Vec) => m.y - sh.y + (m.x - sh.x) * sign * 0.7;
      const r = score(a.mid) >= score(b.mid) ? a : b;
      arms.push({ elbow: r.mid, hand: r.end, sh, side: sign });
    }
    if (p.toolHand >= 0) this.drawTool(g, arms[p.toolHand].hand);
    for (const { elbow, hand, sh, side } of arms) {
      const grip = p.grips[side > 0 ? 1 : 0] || p.toolHand === (side > 0 ? 1 : 0);
      this.limb(g, grip ? a.forearmGrip : a.forearmOpen, grip ? d.forearmGrip : d.forearmOpen, elbow, hand, side < 0, k);
      this.limb(g, a.upperArm, d.upperArm, sh, elbow, side < 0, k);
    }
    // Legs: knees out. When the foot comes up close to the hip (a crouch on a wall), the knee goes forward toward the
    // wall instead of only out to the side: the thigh, and a little the shin, are seen end-on and drawn shorter.
    for (const side of [0, 1] as const) {
      const hip = side ? hipR : hipL, sign = side ? 1 : -1;
      const reachTo = len(sub(p.feet[side], hip)), splay = 0.8;
      const f = clamp((reachTo / splay - leg.shin / 2) / (leg.thigh + leg.shin / 2), 0.35, 1);
      const r = twoBone(hip, p.feet[side], leg.thigh * f, leg.shin * (1 + f) / 2, sign);
      this.limb(g, a.shin, d.shin, r.mid, r.end, side === 0, k);
      this.limb(g, a.thigh, d.thigh, hip, r.mid, side === 0, k);
    }
    // Hips, torso, head
    this.place(g, a.hips, d.hips.waist, p.pelvis, p.lean * 0.3, k, false);
    this.place(g, a.torso, d.torso.waist, p.pelvis, p.lean, k, false);
    const turned = Math.abs(p.look) > 0.35;
    const head = turned ? a.headTurn : a.head, neck = turned ? d.headTurn.neck : d.head.neck;
    this.place(g, head, neck, this.joints.neck, p.lean * 0.6 + p.look * 0.08, k, p.look < -0.35);

    // Rim light from the light behind, then the shade for the brother waiting his turn.
    g.setTransform(1, 0, 0, 1, 0, 0);
    if (this.rim && this.rim.strength > 0) {
      const at = V(this.rim.at.x - ox, this.rim.at.y - oy);
      const centre = V(p.pelvis.x - ox, p.pelvis.y - oy - this.torsoHeight * 0.5);
      const dir = sub(at, centre), dl = len(dir) || 1;
      const from = add(centre, mul(dir, (this.torsoHeight * 0.9) / dl)), to = add(centre, mul(dir, (-this.torsoHeight * 0.3) / dl));
      const grad = g.createLinearGradient(from.x, from.y, to.x, to.y);
      grad.addColorStop(0, this.rim.colour);
      grad.addColorStop(0.45, "rgba(0,0,0,0)");
      g.globalCompositeOperation = "source-atop";
      g.globalAlpha = this.rim.strength;
      g.fillStyle = grad;
      g.fillRect(0, 0, size, size);
    }
    if (this.dim > 0) {
      g.globalCompositeOperation = "source-atop";
      g.globalAlpha = this.dim;
      g.fillStyle = "#0a0d1a";
      g.fillRect(0, 0, size, size);
    }
    g.globalCompositeOperation = "source-over";
    g.globalAlpha = 1;
    ctx.drawImage(c as CanvasImageSource, ox, oy);
  }

  /** A soft shadow under his feet, for the ground he stands on. Draw before the rig. */
  drawShadow(ctx: CanvasRenderingContext2D, ground: number) {
    const [l, r] = this.pose.feet;
    const w = Math.abs(r.x - l.x) / 2 + 70 * this.scale;
    ctx.save();
    ctx.fillStyle = "rgba(0,0,0,0.45)";
    ctx.beginPath();
    ctx.ellipse((l.x + r.x) / 2, ground, w, 16 * this.scale, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  private drawTool(g: CanvasRenderingContext2D, hand: Vec) {
    const t = this.def.tool, k = this.k;
    const ang = this.pose.toolAngle;
    this.place(g, this.art.tool, t.grip, hand, ang, k, false);
    this.joints.tip = add(hand, rot(mul(sub(t.tip, t.grip), k), ang));
  }

  /** Draws a picture so its point `at` sits on `to`, turned by `ang`. */
  private place(g: CanvasRenderingContext2D, img: Img, at: Vec, to: Vec, ang: number, k: number, flip: boolean) {
    g.save();
    g.translate(to.x, to.y);
    g.rotate(ang);
    g.scale(flip ? -k : k, k);
    g.drawImage(img, -at.x, -at.y);
    g.restore();
  }

  /** Draws a limb picture so its joints land on A and B (turned, never stretched). */
  /** Draws a limb picture from joint A to joint B. A limb shorter than its picture is foreshortened (seen end-on), so
   * the picture is squeezed along its length only; mirrored limbs flip across their own length. */
  private limb(g: CanvasRenderingContext2D, img: Img, j: Joints, A: Vec, B: Vec, flip: boolean, k: number) {
    const iv = sub(j.b, j.a), wv = sub(B, A);
    const along = Math.min(1, len(wv) / (len(iv) * k || 1));
    g.save();
    g.translate(A.x, A.y);
    g.rotate(Math.atan2(wv.y, wv.x));
    g.scale(k * along, flip ? -k : k);
    g.rotate(-Math.atan2(iv.y, iv.x));
    g.drawImage(img, -j.a.x, -j.a.y);
    g.restore();
  }

  private surface(size: number) {
    if (!this.canvas || this.canvas.width < size) {
      this.canvas = typeof OffscreenCanvas !== "undefined" ? new OffscreenCanvas(size, size) : Object.assign(document.createElement("canvas"), { width: size, height: size });
    }
    return this.canvas;
  }
}

function seg(j: Joints) { return len(sub(j.b, j.a)); }

/** The rig scale that makes a boy `height` screen pixels tall, from the soles to the top of his head. */
export function scaleForHeight(def: BoyDef, height: number): number {
  const whole = def.head.neck.y + len(sub(def.torso.waist, def.torso.neck)) + (def.hips.hip.y - def.hips.waist.y) + seg(def.thigh) + seg(def.shin) + 20;
  return height / (whole * def.scale);
}

// --- stand-in parts, painted, until the parts sheets are cut -----------------------------------------------------------

interface Look { armor: string; armorHi: string; trim: string; tunic: string; hair: string; hairHi: string; hairLo: string; skin: string; curly: boolean; glasses: boolean }

const LOOKS: Record<Who, Look> = {
  tristan: { armor: "#1f1d24", armorHi: "#4a4552", trim: "#b3262c", tunic: "#8f1f25", hair: "#c4673a", hairHi: "#eb9a5f", hairLo: "#7f3a1f", skin: "#efc6a4", curly: true, glasses: true },
  henry: { armor: "#234887", armorHi: "#4a78c4", trim: "#d9aa3c", tunic: "#2b4e8e", hair: "#5b3520", hairHi: "#8a5634", hairLo: "#331d10", skin: "#d8a780", curly: false, glasses: false },
};

function paint(w: number, h: number, fn: (g: CanvasRenderingContext2D) => void): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  fn(c.getContext("2d")!);
  return c;
}

/** A vertical gradient from light to dark, for a lit-from-above feel. */
function shade(g: CanvasRenderingContext2D, x0: number, x1: number, light: string, dark: string) {
  const s = g.createLinearGradient(x0, 0, x1, 0);
  s.addColorStop(0, dark);
  s.addColorStop(0.45, light);
  s.addColorStop(1, dark);
  return s;
}

function hairMass(g: CanvasRenderingContext2D, L: Look, cx: number, top: number, w: number, bottom: number, shift = 0) {
  const grad = g.createLinearGradient(0, top, 0, bottom);
  grad.addColorStop(0, L.hairHi);
  grad.addColorStop(0.5, L.hair);
  grad.addColorStop(1, L.hairLo);
  g.fillStyle = grad;
  g.beginPath();
  if (L.curly) {
    // lumpy outline of curls
    const n = 16;
    for (let i = 0; i <= n; i++) {
      const a = Math.PI + (i / n) * Math.PI;
      const r = 1 + 0.07 * Math.sin(i * 2.7);
      g.lineTo(cx + shift + Math.cos(a) * (w / 2) * r, top + (bottom - top) * 0.5 + Math.sin(a) * (bottom - top) * 0.55 * r);
    }
    g.lineTo(cx + shift + w / 2 - 6, bottom - 10);
    for (let i = 0; i < 6; i++) g.lineTo(cx + shift + w / 2 - 6 - ((i + 0.5) * (w - 12)) / 6, bottom + (i % 2 ? -14 : 4));
    g.lineTo(cx + shift - w / 2 + 6, bottom - 10);
  } else {
    // a smooth mop with a straight-cut edge
    g.ellipse(cx + shift, top + (bottom - top) * 0.52, w / 2, (bottom - top) * 0.56, 0, Math.PI, 0);
    g.lineTo(cx + shift + w / 2 + 2, bottom - 4);
    for (let i = 0; i <= 10; i++) g.lineTo(cx + shift + w / 2 - (i * w) / 10, bottom + (i % 2 ? 2 : 8));
  }
  g.closePath();
  g.fill();
  // strands and curls
  g.strokeStyle = L.hairHi;
  g.globalAlpha = 0.5;
  g.lineWidth = 2.5;
  for (let i = 0; i < (L.curly ? 14 : 12); i++) {
    const x = cx + shift - w * 0.38 + (i / 12) * w * 0.76;
    g.beginPath();
    if (L.curly) g.arc(x, top + 24 + (i % 3) * 22, 10 + (i % 2) * 4, 0.3, 2.6);
    else { g.moveTo(x, top + 14); g.quadraticCurveTo(x + 4, (top + bottom) / 2, x + (x - cx) * 0.08, bottom - 6); }
    g.stroke();
  }
  g.globalAlpha = 1;
}

function headPart(L: Look, turned: boolean): HTMLCanvasElement {
  return paint(160, 175, (g) => {
    const cx = 80;
    // neck, in the shade of the hair
    g.fillStyle = L.skin;
    g.fillRect(cx - 15, 118, 30, 40);
    g.fillStyle = "rgba(70,30,15,0.45)";
    g.fillRect(cx - 15, 118, 30, 40);
    // ears
    for (const s of [-1, 1]) {
      g.fillStyle = L.skin;
      g.beginPath();
      g.ellipse(cx + s * 62 + (turned ? 6 : 0), 98, 11, 18, s * 0.2, 0, Math.PI * 2);
      g.fill();
    }
    // the cheek, when he turns his head right
    if (turned) {
      g.fillStyle = L.skin;
      g.beginPath();
      g.ellipse(cx + 52, 112, 18, 26, 0.2, 0, Math.PI * 2);
      g.fill();
    }
    hairMass(g, L, cx, 8, L.curly ? 150 : 140, L.curly ? 128 : 122, turned ? -6 : 0);
    if (L.glasses) {
      g.strokeStyle = "#1b2540";
      g.lineWidth = 4;
      for (const s of turned ? [1] : [-1, 1]) {
        g.beginPath();
        g.moveTo(cx + s * 66 + (turned ? 6 : 0), 84);
        g.quadraticCurveTo(cx + s * 60, 96, cx + s * 56, 104);
        g.stroke();
      }
      if (turned) {
        g.strokeStyle = "#1b2540";
        g.lineWidth = 4;
        g.beginPath();
        g.moveTo(cx + 70, 84);
        g.lineTo(cx + 76, 108);
        g.stroke();
      }
    }
  });
}

function torsoPart(L: Look): HTMLCanvasElement {
  return paint(200, 215, (g) => {
    // tunic at the collar and under the plate
    g.fillStyle = L.tunic;
    g.beginPath();
    g.roundRect(46, 170, 108, 45, 10);
    g.fill();
    // the back plate: broad at the shoulders, narrowing to the waist
    g.fillStyle = shade(g, 20, 180, L.armorHi, L.armor);
    g.beginPath();
    g.moveTo(70, 14);
    g.quadraticCurveTo(100, 24, 130, 14);
    g.quadraticCurveTo(176, 22, 182, 52);
    g.quadraticCurveTo(170, 130, 150, 186);
    g.quadraticCurveTo(100, 200, 50, 186);
    g.quadraticCurveTo(30, 130, 18, 52);
    g.quadraticCurveTo(24, 22, 70, 14);
    g.fill();
    g.strokeStyle = L.trim;
    g.lineWidth = 7;
    g.stroke();
    // spine ridge and a plate seam
    g.strokeStyle = "rgba(0,0,0,0.35)";
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(100, 28);
    g.lineTo(100, 186);
    g.moveTo(40, 120);
    g.quadraticCurveTo(100, 136, 160, 120);
    g.stroke();
    g.strokeStyle = "rgba(255,255,255,0.12)";
    g.beginPath();
    g.moveTo(104, 30);
    g.lineTo(104, 180);
    g.stroke();
  });
}

function hipsPart(L: Look): HTMLCanvasElement {
  return paint(180, 90, (g) => {
    g.fillStyle = L.tunic;
    g.beginPath();
    g.moveTo(34, 10);
    g.lineTo(146, 10);
    g.lineTo(158, 84);
    for (let i = 0; i <= 6; i++) g.lineTo(158 - (i * 136) / 6, 84 + (i % 2 ? -6 : 0));
    g.closePath();
    g.fill();
    g.strokeStyle = "rgba(0,0,0,0.25)";
    g.lineWidth = 2;
    for (let i = 1; i < 6; i++) {
      g.beginPath();
      g.moveTo(34 + i * 22, 30);
      g.lineTo(28 + i * 24, 82);
      g.stroke();
    }
    g.fillStyle = "#5b3b22";
    g.beginPath();
    g.roundRect(28, 2, 124, 24, 6);
    g.fill();
    g.fillStyle = L.trim;
    g.fillRect(84, 4, 12, 20);
  });
}

function upperArmPart(L: Look): HTMLCanvasElement {
  return paint(76, 172, (g) => {
    g.fillStyle = shade(g, 12, 64, L.tunic, "#2a0d10");
    g.beginPath();
    g.roundRect(18, 40, 40, 128, 18);
    g.fill();
    // the shoulder guard
    g.fillStyle = shade(g, 0, 76, L.armorHi, L.armor);
    g.beginPath();
    g.ellipse(38, 32, 36, 30, 0, Math.PI, 0);
    g.lineTo(74, 46);
    g.quadraticCurveTo(38, 62, 2, 46);
    g.closePath();
    g.fill();
    g.strokeStyle = L.trim;
    g.lineWidth = 5;
    g.stroke();
  });
}

function forearmPart(L: Look, grip: boolean): HTMLCanvasElement {
  return paint(60, 175, (g) => {
    // leather bracer
    g.fillStyle = shade(g, 10, 50, "#7a5232", "#3b2414");
    g.beginPath();
    g.roundRect(12, 0, 36, 118, 14);
    g.fill();
    g.strokeStyle = "rgba(0,0,0,0.35)";
    g.lineWidth = 2;
    for (const y of [30, 80]) { g.beginPath(); g.moveTo(14, y); g.lineTo(46, y); g.stroke(); }
    // hand
    g.fillStyle = L.skin;
    g.beginPath();
    if (grip) g.ellipse(30, 140, 20, 22, 0, 0, Math.PI * 2);
    else { g.roundRect(13, 118, 34, 40, 12); g.moveTo(16, 152); g.roundRect(16, 144, 28, 26, 10); }
    g.fill();
    g.fillStyle = "rgba(120,60,30,0.25)";
    if (grip) for (let i = 0; i < 3; i++) g.fillRect(16 + i * 10, 134, 2, 18);
  });
}

function thighPart(): HTMLCanvasElement {
  return paint(70, 155, (g) => {
    g.fillStyle = shade(g, 8, 62, "#5a4232", "#241812");
    g.beginPath();
    g.roundRect(8, 0, 54, 155, 24);
    g.fill();
  });
}

function shinPart(): HTMLCanvasElement {
  return paint(66, 175, (g) => {
    g.fillStyle = shade(g, 10, 56, "#5a4232", "#241812");
    g.beginPath();
    g.roundRect(13, 0, 40, 70, 18);
    g.fill();
    // boot, seen from behind: shaft, heel and sole
    g.fillStyle = shade(g, 6, 60, "#8a5a32", "#3c2412");
    g.beginPath();
    g.roundRect(8, 54, 50, 108, 16);
    g.fill();
    g.fillStyle = "#2a1a0e";
    g.beginPath();
    g.roundRect(6, 156, 54, 16, 6);
    g.fill();
    g.strokeStyle = "rgba(255,220,180,0.25)";
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(12, 64);
    g.lineTo(54, 64);
    g.stroke();
  });
}

function cutterPart(): HTMLCanvasElement {
  return paint(64, 130, (g) => {
    const brass = shade(g, 12, 52, "#f0cf7c", "#7a5418");
    g.fillStyle = brass;
    g.beginPath();
    g.roundRect(18, 20, 28, 96, 10);
    g.fill();
    g.fillStyle = "#5a3a1a";
    g.fillRect(20, 76, 24, 6);
    g.fillRect(20, 92, 24, 6);
    // the crystal lens
    const lens = g.createRadialGradient(32, 16, 2, 32, 16, 18);
    lens.addColorStop(0, "#ffffff");
    lens.addColorStop(0.4, "#9fe3ff");
    lens.addColorStop(1, "#2c6fa8");
    g.fillStyle = lens;
    g.beginPath();
    g.arc(32, 16, 15, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = "#c79b45";
    g.lineWidth = 4;
    g.stroke();
  });
}

function lanternPart(): HTMLCanvasElement {
  return paint(96, 150, (g) => {
    g.strokeStyle = "#b5893a";
    g.lineWidth = 5;
    g.beginPath();
    g.arc(48, 14, 10, 0, Math.PI * 2);
    g.stroke();
    const brass = shade(g, 14, 82, "#f0cf7c", "#7a5418");
    g.fillStyle = brass;
    g.beginPath();
    g.moveTo(26, 40);
    g.lineTo(70, 40);
    g.lineTo(60, 24);
    g.lineTo(36, 24);
    g.closePath();
    g.fill();
    // glass and flame
    const glow = g.createRadialGradient(48, 82, 4, 48, 82, 34);
    glow.addColorStop(0, "#fff6d0");
    glow.addColorStop(0.35, "#ffc65a");
    glow.addColorStop(1, "rgba(160,90,20,0.85)");
    g.fillStyle = glow;
    g.beginPath();
    g.roundRect(24, 40, 48, 82, 10);
    g.fill();
    g.strokeStyle = "#8a6224";
    g.lineWidth = 4;
    g.stroke();
    g.beginPath();
    g.moveTo(48, 40);
    g.lineTo(48, 122);
    g.stroke();
    g.fillStyle = brass;
    g.beginPath();
    g.roundRect(20, 120, 56, 18, 6);
    g.fill();
  });
}

/** Painted parts in the sheets' layout, so the boys can play before their sheets are cut. */
export function standInBoy(who: Who): { art: BoyArt; def: BoyDef } {
  const L = LOOKS[who];
  const art: BoyArt = {
    head: headPart(L, false), headTurn: headPart(L, true), torso: torsoPart(L), hips: hipsPart(L),
    upperArm: upperArmPart(L), forearmOpen: forearmPart(L, false), forearmGrip: forearmPart(L, true),
    thigh: thighPart(), shin: shinPart(), tool: who === "tristan" ? cutterPart() : lanternPart(),
  };
  const def: BoyDef = {
    scale: 1,
    head: { neck: V(80, 156) },
    headTurn: { neck: V(80, 156) },
    torso: { neck: V(100, 18), waist: V(100, 196), shoulder: V(166, 46) },
    hips: { waist: V(90, 12), hip: V(122, 62) },
    upperArm: { a: V(38, 30), b: V(38, 160) },
    forearmOpen: { a: V(30, 10), b: V(30, 140) },
    forearmGrip: { a: V(30, 10), b: V(30, 140) },
    thigh: { a: V(35, 14), b: V(35, 140) },
    shin: { a: V(33, 10), b: V(33, 152) },
    tool: who === "tristan" ? { grip: V(32, 96), tip: V(32, 14), hangs: false } : { grip: V(48, 14), tip: V(48, 82), hangs: true },
  };
  return { art, def };
}
