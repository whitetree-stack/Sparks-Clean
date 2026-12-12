// Cutout puppet rig for a story character standing in three-quarter view, facing screen right: one body per outfit,
// one head per emotion. Each emotion sets a pose (arms, hands, lean, shoulders, head tilt) and the joints spring
// toward it, so a change of feeling flows from one stance to the next instead of cutting. On top of the pose run the
// idle (breathing, weight shift, head drift, blinks) and the emotion's own motion (a fist pump, a laughing shake, a
// tremble), plus a talking nod while the character speaks.
//
// The art comes from two parts sheets cut by `npm run creatures`: <who>_heads (one head per emotion and a blink)
// and <who>_<outfit>_body (torso, legs, near and far upper arm, forearms with different hands). The arm closer to the
// viewer is drawn in front of the body, the far one behind it. Measurements are per sheet (figureDef.ts).
//
// No DOM or framework code beyond a canvas: give it images and a 2D context. Rig units are torso pixels.

import type { Img } from "./spider";

export type Vec = { x: number; y: number };

export const EMOTIONS = [
  "neutral", "smiling", "happy", "laughing", "cheering", "excited", "determined", "confused", "skeptical", "unsure",
  "worried", "nervous", "scared", "surprised", "frustrated",
] as const;
export type Emotion = (typeof EMOTIONS)[number];
export type Hand = "open" | "fist" | "point" | "palm" | "up";
export type FarHand = "open" | "fist" | "palm";

export interface FigureArt {
  heads: Record<Emotion | "blink", Img>;
  torso: Img; legs: Img; pauldron: Img | null;
  upperArm: Img; farUpperArm: Img;
  forearm: Record<Hand, Img>;
  farForearm: Record<FarHand, Img>;
}

/** Where things are in each cut part, in its own pixels; `scale` sizes the part against the torso. */
export interface FigureDef {
  torso: { belt: Vec; neck: Vec; shoulder: Vec; farShoulder: Vec };
  /** The near shoulder plate, lifted from the torso so the near arm can come out from under it: its corner on the torso. */
  pauldron?: { at: Vec };
  legs: { scale: number; top: Vec; foot: Vec };
  head: { scale: number; neck: Vec };
  upperArm: { scale: number; shoulder: Vec; elbow: Vec };
  farUpperArm: { scale: number; shoulder: Vec; elbow: Vec };
  forearm: { scale: number; elbow: Record<Hand, Vec> };
  farForearm: { scale: number; elbow: Record<FarHand, Vec> };
  /** Heads whose eyes are open and whose mouth matches the blink head, so a blink can be shown for a moment. */
  blinks: Emotion[];
}

/** What the body is doing. Angles in degrees: arms 0 = hanging, + swings forward (toward the way he faces). */
interface Pose {
  lean: number; tilt: number; lift: number; bob: number;
  nearU: number; nearF: number; farU: number; farF: number;
}
type Target = Partial<Pose> & { hand?: Hand; farHand?: FarHand };

const REST: Pose = { lean: 0, tilt: 0, lift: 0, bob: 0, nearU: 5, nearF: 10, farU: 3, farF: 9 };

/** Each emotion's stance. */
const STANCE: Record<Emotion, Target> = {
  neutral: {},
  smiling: { lean: -1, tilt: -1.5 },
  happy: { lean: -2, tilt: -3, nearU: -38, nearF: 112, hand: "fist" },
  laughing: { lean: -5, tilt: -7, nearU: 16, nearF: 98, farU: 8, farF: 62 },
  cheering: { lean: -2, tilt: -6, nearU: 168, nearF: 18, hand: "fist", farU: 22, farF: 105, farHand: "fist" },
  excited: { tilt: -3, nearU: 24, nearF: 118, hand: "fist", farU: 26, farF: 118, farHand: "fist" },
  determined: { lean: 3, tilt: 3, lift: -2, nearU: -4, nearF: 14, hand: "fist", farU: -3, farF: 14, farHand: "fist" },
  confused: { tilt: -9, nearU: -135, nearF: -80 },
  skeptical: { lean: -3, tilt: -5, nearU: 38, nearF: 138, farU: 14, farF: 88 },
  unsure: { tilt: -4, lift: 9, nearU: 6, nearF: 78, hand: "up", farU: 6, farF: 78, farHand: "palm" },
  worried: { tilt: 4, lift: 5, nearU: 22, nearF: 120, farU: 24, farF: 120 },
  nervous: { tilt: 5, lift: 4, nearU: -104, nearF: -120 },
  scared: { lean: -6, tilt: 2, lift: 8, nearU: 46, nearF: 70, hand: "palm", farU: 44, farF: 70, farHand: "palm" },
  surprised: { lean: -4, tilt: -3, lift: 4, nearU: 34, nearF: 96, hand: "palm", farU: 30, farF: 96, farHand: "palm" },
  frustrated: { lean: 2, tilt: 2, lift: 3, nearU: -3, nearF: 6, hand: "fist", farU: -3, farF: 6, farHand: "fist" },
};

/** The emotion's own movement on top of its stance, t in seconds since it began. */
const MOTION: Partial<Record<Emotion, (t: number) => Partial<Pose>>> = {
  laughing: (t) => ({ bob: -Math.abs(Math.sin(t * 11)) * 3, lean: Math.sin(t * 5.5) * 1.2, tilt: Math.sin(t * 11) * 1.2 }),
  cheering: (t) => { const p = Math.max(0, Math.sin(t * 7)); return { nearU: p * 10, nearF: p * 22, bob: -p * 6 }; },
  excited: (t) => ({ bob: -Math.abs(Math.sin(t * 8)) * 9, nearF: Math.sin(t * 8) * 6, farF: Math.sin(t * 8 + 0.6) * 6 }),
  confused: (t) => ({ nearF: Math.sin(t * 13) * 5 * (Math.sin(t * 1.6) > -0.2 ? 1 : 0) }),
  worried: (t) => ({ nearF: Math.sin(t * 2.4) * 4, farF: Math.sin(t * 2.4 + 1) * 4 }),
  nervous: (t) => ({ nearF: Math.sin(t * 9) * 4 * (Math.sin(t * 1.3) > 0 ? 1 : 0), lean: Math.sin(t * 1.7) * 1 }),
  scared: (t) => ({ lean: Math.sin(t * 31) * 0.5, nearU: Math.sin(t * 27) * 1.2, farU: Math.sin(t * 29) * 1.2 }),
  frustrated: (t) => { const k = Math.max(0, Math.sin(t * 2.2)); return { nearF: Math.sin(t * 15) * 4 * k, farF: Math.sin(t * 15 + 1) * 4 * k }; },
  determined: (t) => ({ lean: Math.sin(t * 0.9) * 0.6 }),
};

/** A kick at the start of an emotion, on top of the spring toward its stance (velocities, per second). */
const KICK: Partial<Record<Emotion, Partial<Pose>>> = {
  surprised: { lean: -70, bob: -260, lift: 60 },
  scared: { lean: -90, bob: -180, lift: 80 },
  cheering: { bob: -320 },
  excited: { bob: -200 },
  frustrated: { bob: 140, lean: 40 },
  laughing: { lean: -50 },
};

const KEYS = Object.keys(REST) as (keyof Pose)[];
const rad = (deg: number) => (deg * Math.PI) / 180;

export class FigureRig {
  /** Screen pixels per rig unit. */
  scale = 1;
  /** Where the feet stand, in screen pixels. */
  at: Vec = { x: 0, y: 0 };
  /** Mirrored: faces screen left. */
  flip = false;
  talking = false;
  /** Holds still apart from the stance (the player asked for less motion). */
  calm = false;
  /** Joint markers over the art. */
  bones = false;

  emotion: Emotion = "neutral";
  private since = 0;
  private time = 0;
  private pose: Pose = { ...REST };
  private vel: Pose = Object.fromEntries(KEYS.map((k) => [k, 0])) as unknown as Pose;
  private head: { now: Img; was: Img | null; fade: number };
  private hand: { now: Hand; was: Hand | null; fade: number } = { now: "open", was: null, fade: 1 };
  private farHand: { now: FarHand; was: FarHand | null; fade: number } = { now: "open", was: null, fade: 1 };
  private blinkAt = 2;
  private blinking = 0;

  constructor(private art: FigureArt, private def: FigureDef) {
    this.head = { now: art.heads.neutral, was: null, fade: 1 };
  }

  /** Change of feeling: the new head comes in at once (a quick crossfade), the body flows to its stance. */
  feel(emotion: Emotion): void {
    if (emotion === this.emotion) return;
    this.emotion = emotion;
    this.since = 0;
    this.head = { now: this.art.heads[emotion], was: this.head.now, fade: 0 };
    const s = STANCE[emotion];
    const hand = s.hand ?? "open", farHand = s.farHand ?? "open";
    if (hand !== this.hand.now) this.hand = { now: hand, was: this.hand.now, fade: 0 };
    if (farHand !== this.farHand.now) this.farHand = { now: farHand, was: this.farHand.now, fade: 0 };
    const kick = this.calm ? undefined : KICK[emotion];
    if (kick) for (const k of KEYS) this.vel[k] += kick[k] ?? 0;
  }

  update(dt: number): void {
    dt = Math.min(dt, 1 / 20);
    this.time += dt;
    this.since += dt;
    const t = this.time, calm = this.calm;
    const target: Pose = { ...REST, ...STANCE[this.emotion] } as Pose;
    const motion = calm ? {} : MOTION[this.emotion]?.(this.since) ?? {};
    // The idle: breathing lifts the shoulders, the weight drifts, the head wanders a little.
    const idle: Partial<Pose> = calm ? {} : {
      lift: Math.sin(t * 1.75) * 1.4,
      lean: Math.sin(t * 0.43) * 0.7,
      tilt: Math.sin(t * 0.61) * 1.1 + Math.sin(t * 1.37 + 2) * 0.5,
      nearU: Math.sin(t * 0.43 + 0.5) * 1.5,
      farU: Math.sin(t * 0.43 + 1.1) * 1.2,
    };
    const talk: Partial<Pose> = this.talking && !calm ? {
      tilt: (Math.sin(t * 6.1) + Math.sin(t * 3.7 + 1.3)) * 1.3,
      bob: Math.abs(Math.sin(t * 6.1)) * -1.5,
      nearF: Math.sin(t * 2.3) * 4,
    } : {};
    // Springs: a little overshoot so arms settle like arms.
    const stiff = 140, damp = 2 * Math.sqrt(stiff) * 0.72;
    for (const k of KEYS) {
      const goal = target[k] + (motion[k] ?? 0) + (idle[k] ?? 0) + (talk[k] ?? 0);
      this.vel[k] += (stiff * (goal - this.pose[k]) - damp * this.vel[k]) * dt;
      this.pose[k] += this.vel[k] * dt;
    }
    const fade = (f: number, ms: number) => Math.min(1, f + (dt * 1000) / ms);
    this.head.fade = fade(this.head.fade, 110);
    this.hand.fade = fade(this.hand.fade, 160);
    this.farHand.fade = fade(this.farHand.fade, 160);
    // Blinks, only on heads that have one.
    this.blinking = Math.max(0, this.blinking - dt);
    if (t > this.blinkAt) {
      this.blinkAt = t + 2.2 + Math.random() * 3.8;
      if (this.def.blinks.includes(this.emotion) && this.head.fade >= 1) this.blinking = 0.13;
    }
  }

  draw(g: CanvasRenderingContext2D): void {
    const d = this.def, a = this.art, p = this.pose;
    const breath = this.calm ? 1 : 1 + Math.sin(this.time * 1.75) * 0.006;
    g.save();
    g.translate(this.at.x, this.at.y);
    g.scale(this.scale * (this.flip ? -1 : 1), this.scale);
    g.translate(0, p.bob);
    g.imageSmoothingQuality = "high";

    // Legs stand on the feet; the torso hangs from the belt over the top of the legs.
    const L = d.legs.scale;
    const hip = { x: (d.legs.top.x - d.legs.foot.x) * L, y: (d.legs.top.y - d.legs.foot.y) * L };
    const t = d.torso;
    const torsoFrame = () => { g.translate(hip.x, hip.y); g.rotate(rad(p.lean)); };
    const fromBelt = (v: Vec) => ({ x: v.x - t.belt.x, y: v.y - t.belt.y });
    const lift = { x: 0, y: -p.lift };
    const shoulder = (v: Vec) => { const o = fromBelt(v); return { x: o.x + lift.x, y: o.y * breath + lift.y }; };

    const arm = (sh: Vec, up: { img: Img; def: FigureDef["upperArm"] }, u: number, f: number,
      fore: { img: Img; elbow: Vec; scale: number; alpha: number }[], between?: () => void) => {
      g.save();
      torsoFrame();
      const s = shoulder(sh);
      g.translate(s.x, s.y);
      g.rotate(-rad(u));
      const us = up.def.scale;
      g.drawImage(up.img, -up.def.shoulder.x * us, -up.def.shoulder.y * us, up.img.width * us, up.img.height * us);
      const elbow = { x: (up.def.elbow.x - up.def.shoulder.x) * us, y: (up.def.elbow.y - up.def.shoulder.y) * us };
      if (between) { g.save(); g.rotate(rad(u)); g.translate(-s.x, -s.y); between(); g.restore(); }
      g.translate(elbow.x, elbow.y);
      g.rotate(-rad(f));
      for (const fa of fore) {
        if (fa.alpha <= 0) continue;
        g.globalAlpha = fa.alpha;
        g.drawImage(fa.img, -fa.elbow.x * fa.scale, -fa.elbow.y * fa.scale, fa.img.width * fa.scale, fa.img.height * fa.scale);
      }
      g.globalAlpha = 1;
      g.restore();
    };
    const forearms = <H extends string>(state: { now: H; was: H | null; fade: number }, imgs: Record<H, Img>, def: { scale: number; elbow: Record<H, Vec> }) => [
      ...(state.was && state.fade < 1 ? [{ img: imgs[state.was], elbow: def.elbow[state.was], scale: def.scale, alpha: 1 }] : []),
      { img: imgs[state.now], elbow: def.elbow[state.now], scale: def.scale, alpha: state.was ? state.fade : 1 },
    ];

    // Far arm, behind everything, a shade darker.
    g.save();
    g.filter = "brightness(0.78)";
    arm(t.farShoulder, { img: a.farUpperArm, def: d.farUpperArm }, p.farU, p.farF, forearms(this.farHand, a.farForearm, d.farForearm));
    g.restore();

    g.drawImage(a.legs, -d.legs.foot.x * L, -d.legs.foot.y * L, a.legs.width * L, a.legs.height * L);

    // Torso, breathing from the belt.
    g.save();
    torsoFrame();
    g.scale(1, breath);
    g.drawImage(a.torso, -t.belt.x, -t.belt.y);
    g.restore();

    // Head on the neck, crossfading from the last face.
    g.save();
    torsoFrame();
    const n = shoulder(t.neck);
    g.translate(n.x, n.y);
    g.rotate(rad(p.tilt));
    const hs = d.head.scale;
    const drawHead = (img: Img, alpha: number) => {
      g.globalAlpha = alpha;
      g.drawImage(img, -d.head.neck.x * hs, -d.head.neck.y * hs, img.width * hs, img.height * hs);
    };
    const face = this.blinking > 0 ? a.heads.blink : this.head.now;
    if (this.head.was && this.head.fade < 1) drawHead(this.head.was, 1);
    drawHead(face, this.head.was ? this.head.fade : 1);
    g.globalAlpha = 1;
    g.restore();

    // Near arm in front, coming out from under its shoulder plate.
    const plate = a.pauldron && d.pauldron ? () => {
      const o = fromBelt(d.pauldron!.at);
      g.translate(0, -p.lift * 0.8);
      g.drawImage(a.pauldron!, o.x, o.y * breath);
    } : undefined;
    arm(t.shoulder, { img: a.upperArm, def: d.upperArm }, p.nearU, p.nearF, forearms(this.hand, a.forearm, d.forearm), plate);

    if (this.bones) this.drawBones(g, hip, torsoFrame, shoulder);
    g.restore();
  }

  private drawBones(g: CanvasRenderingContext2D, hip: Vec, torsoFrame: () => void, shoulder: (v: Vec) => Vec) {
    const t = this.def.torso;
    const dot = (v: Vec, c: string) => { g.fillStyle = c; g.beginPath(); g.arc(v.x, v.y, 5 / this.scale, 0, Math.PI * 2); g.fill(); };
    dot({ x: 0, y: 0 }, "#7cf");
    dot(hip, "#fc4");
    g.save();
    torsoFrame();
    for (const v of [t.shoulder, t.farShoulder, t.neck]) dot(shoulder(v), "#f6a");
    g.restore();
  }
}
