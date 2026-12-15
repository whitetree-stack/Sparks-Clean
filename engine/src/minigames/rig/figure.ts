// A story character built from a few whole-body stances and a head per feeling, in three-quarter view facing screen
// right. Each feeling picks a stance and a head; a change of feeling crossfades the body into its new stance with a
// small settle, swaps the head, and lets the head spring to its new place on the neck. On top run the idle
// (breathing, a slow weight shift, head drift, blinks) and a talking nod while the character speaks.
//
// The art comes from parts sheets cut by `npm run creatures`: <who>_heads (one neckless head per feeling and a blink) and
// <who>_<outfit>_stances_1/_2 (three headless bodies each, ending in a long bare neck). Measurements are per sheet
// (figureDef.ts).
//
// No DOM or framework code beyond a canvas: give it images and a 2D context. Rig units are body-picture pixels.

import type { Img } from "./spider";
import { jawLine } from "./jaw";

export type Vec = { x: number; y: number };

/** A head on the heads sheet (by its name there), or a story face (`# face:`). */
export type Emotion = string;
/** A body on the stance sheets, by its name there. */
export type Stance = string;

/**
 * What one character's figure can show: the heads on its sheet, the bodies on its two stance sheets, which body and
 * head tilt each head goes with, and the story faces with no head of their own (a gesture like "presenting" is a
 * head on a stance of its own).
 */
export interface Kit {
  /** The heads sheet's cells in order, the blink last (not listed). */
  faces: readonly Emotion[];
  /** The stance sheets' cells in order: the first three on _stances_1, the rest on _stances_2. */
  stances: readonly Stance[];
  /** Which body each head stands in, and how the head sits on it (degrees, + tips the chin down). */
  feeling: Record<Emotion, { stance: Stance; tilt: number }>;
  /** Story faces with no head of their own: the head to show, and the body if it isn't that head's own. */
  aliases: Record<string, { face: Emotion; stance?: Stance }>;
}

/** Tristan and Henry. */
export const BOYS: Kit = {
  faces: ["neutral", "smiling", "happy", "laughing", "cheering", "excited", "determined", "confused", "skeptical", "unsure",
    "worried", "nervous", "scared", "surprised", "frustrated"],
  stances: ["relaxed", "hips", "cheer", "shrug", "startled", "crossed"],
  feeling: {
    neutral: { stance: "relaxed", tilt: 0 },
    smiling: { stance: "relaxed", tilt: -1.5 },
    happy: { stance: "relaxed", tilt: -3 },
    laughing: { stance: "relaxed", tilt: -7 },
    worried: { stance: "relaxed", tilt: 4 },
    nervous: { stance: "relaxed", tilt: 5 },
    determined: { stance: "hips", tilt: 3 },
    cheering: { stance: "cheer", tilt: -6 },
    excited: { stance: "cheer", tilt: -3 },
    unsure: { stance: "shrug", tilt: -4 },
    confused: { stance: "shrug", tilt: -9 },
    surprised: { stance: "startled", tilt: -4 },
    scared: { stance: "startled", tilt: 2 },
    skeptical: { stance: "crossed", tilt: -5 },
    frustrated: { stance: "crossed", tilt: 3 },
  },
  aliases: {
    proud: { face: "determined" }, annoyed: { face: "frustrated" }, offended: { face: "frustrated" }, angry: { face: "frustrated" },
    sad: { face: "worried" }, thinking: { face: "skeptical" }, shrug: { face: "unsure" }, "arms-crossed": { face: "skeptical" },
    sleepy: { face: "neutral" }, reaching: { face: "determined" },
  },
};

/** The heads everyone else's sheet holds (Character figures: art prompts). */
const FAMILY_FACES = ["neutral", "smiling", "happy", "laughing", "cheering", "excited", "proud", "sad", "worried", "nervous",
  "surprised", "frustrated", "skeptical", "thinking", "angry"] as const;

/** Everyone but the boys: the shared heads on this character's own six bodies. `at` puts each head on a body. */
export function familyKit(stances: Stance[], at: Partial<Record<(typeof FAMILY_FACES)[number], Stance>>, gestures: Record<string, Stance>): Kit {
  const tilt: Record<string, number> = {
    neutral: 0, smiling: -1.5, happy: -3, laughing: -7, cheering: -6, excited: -3, proud: -4, sad: 6, worried: 4,
    nervous: 5, surprised: -4, frustrated: 3, skeptical: -5, thinking: -6, angry: 4,
  };
  const feeling = Object.fromEntries(FAMILY_FACES.map((f) => [f, { stance: at[f] ?? stances[0], tilt: tilt[f] }]));
  const aliases: Kit["aliases"] = {
    determined: { face: "proud" }, confused: { face: "thinking" }, unsure: { face: "thinking" }, scared: { face: "nervous" },
    annoyed: { face: "frustrated" }, offended: { face: "frustrated" }, defeated: { face: "sad" }, powerful: { face: "angry" },
    sleepy: { face: "neutral" },
  };
  // Gestures: a story face that is a pose ("presenting") shows a fitting head on that pose.
  const gestureFace: Record<string, Emotion> = {
    presenting: "smiling", waving: "happy", shrug: "thinking", "arms-crossed": "skeptical", pointing: "angry",
    powerful: "angry", defeated: "sad", reaching: "smiling", offering: "smiling", zooming: "excited",
  };
  for (const [face, stance] of Object.entries(gestures)) aliases[face] = { face: gestureFace[face] ?? "neutral", stance };
  return { faces: FAMILY_FACES, stances, feeling, aliases };
}

/** How a story face shows on a kit: the head, the body and the tilt; null when the figure has no way to show it. */
export function showFace(kit: Kit, face: string): { face: Emotion; stance: Stance; tilt: number } | null {
  const own = kit.feeling[face];
  if (own && kit.faces.includes(face)) return { face, ...own };
  const alias = kit.aliases[face];
  const base = alias && kit.feeling[alias.face];
  return alias && base ? { face: alias.face, stance: alias.stance ?? base.stance, tilt: base.tilt } : null;
}

export interface FigureArt {
  heads: Record<Emotion | "blink", Img>;
  /** The same heads with the eyes lowered, for talking to someone shorter; null when there are none. */
  headsDown: Record<Emotion | "blink", Img> | null;
  bodies: Partial<Record<Stance, Img>>;
  /** The parts of a body drawn again over the head (a raised arm), cut out by the loader along `BodyDef.front`. */
  fronts?: Partial<Record<Stance, Img>>;
  /**
   * Each head's talking twin: the same picture with the mouth open (<who>_heads_talk, lined up on its head by
   * `npm run creatures`), for any head that has one.
   */
  talk?: Map<Img, Img>;
}

export interface BodyDef {
  /** The middle of the bottom of the boots. */
  foot: Vec;
  /** Where the head sits: the middle of the flat top of the body's long bare neck. */
  neck: Vec;
  /** How far the neck leans from upright, in degrees (+ toward screen right). */
  lean?: number;
  /** Sizes this body against the others when the sheet drew them a little differently. */
  scale?: number;
  /**
   * An outline (body-picture pixels) of the part of the body drawn again over the head: an arm raised beside the head
   * that the bigger story head would otherwise cover. Trace it along the part's own edge wherever the head can reach.
   */
  front?: Vec[];
}

export interface FigureDef {
  bodies: Partial<Record<Stance, BodyDef>>;
  /**
   * The neckless head pictures: their scale against the bodies, the point behind the jaw that sits on the body's neck
   * top (the head turns about it), and the eyes.
   */
  head: { scale: number; neck: Vec; eyes: Vec };
  /**
   * Long hair (Mom, Kayla): the head picture carries hair down past the shoulders. The hair hangs in front of the
   * shoulders as in their reference sheets, except under the jaw, where the neck is: `behind` outlines that part of
   * the picture (from the ear lobe along the underside of the jaw to the front of the chin, then down to two bottom
   * corners, in the head picture's pixels; `behindDown` for the lowered-eyes heads, which sit lower). That part is
   * drawn behind the body, so the neck comes out from under the jaw; the rest of the head is drawn in front. The jaw
   * part of the outline is only a guess: each picture's own jaw line is found in its pixels (jaw.ts, open mouths drop
   * the chin) and used instead. `tilt` scales the head's tilt (under 1) so the hair doesn't swing much.
   */
  hair?: { behind: Vec[]; behindDown?: Vec[]; tilt: number };
  /** The lowered-eyes heads' own scale and neck point, when their sheet was drawn at another size (the loader fits them to `head`). */
  headDown?: { scale: number; neck: Vec };
  /** Heads whose eyes are open and whose mouth matches the blink head, so a blink can be shown for a moment. */
  blinks: Emotion[];
  /** A stance with no art yet stands in for one that has it. */
  fallback: Stance;
  /** The heads and bodies this character's sheets hold. */
  kit: Kit;
}

/** A feeling's own movement on top of the idle, t in seconds since it began. */
const MOTION: Partial<Record<Emotion, (t: number) => { tilt?: number; bob?: number; sway?: number }>> = {
  laughing: (t) => ({ bob: -Math.abs(Math.sin(t * 11)) * 2.5, tilt: Math.sin(t * 11) * 1.5 }),
  cheering: (t) => ({ bob: -Math.max(0, Math.sin(t * 7)) * 5 }),
  excited: (t) => ({ bob: -Math.abs(Math.sin(t * 8)) * 7 }),
  scared: (t) => ({ sway: Math.sin(t * 31) * 0.25 }),
  nervous: (t) => ({ sway: Math.sin(t * 1.7) * 0.4 }),
  frustrated: (t) => ({ sway: Math.sin(t * 15) * 0.25 * Math.max(0, Math.sin(t * 2.2)) }),
};

/** A kick at the start of a feeling (velocity of the settle squash and the bob, per second). */
const KICK: Partial<Record<Emotion, { squash?: number; bob?: number }>> = {
  surprised: { bob: -220, squash: 0.25 },
  scared: { bob: -160, squash: 0.25 },
  cheering: { bob: -260 },
  excited: { bob: -180 },
  frustrated: { bob: 110 },
};

/**
 * How long a reaction stance is held before the body settles back to relaxed, in seconds (Ryan 2026-12-14: poses
 * were held far too long). The face stays; the gesture is a beat, not a state.
 */
const HOLD: Partial<Record<Stance, number>> = { cheer: 1.7, startled: 1.4, shrug: 1.9, hips: 2.4, crossed: 2.8, waving: 1.8, excited: 1.7 };
/** The same for any other body but the relaxed one (the other characters' own poses). */
const HOLD_OTHER = 2.4;

/** Big faces that ease to a calmer one after a beat (a laugh fades to a smile). */
const EASE: Partial<Record<Emotion, { after: number; to: Emotion }>> = {
  laughing: { after: 2.2, to: "happy" },
  cheering: { after: 2.0, to: "happy" },
  excited: { after: 2.4, to: "happy" },
  surprised: { after: 1.8, to: "neutral" },
  scared: { after: 2.6, to: "worried" },
};

/** Crossfade lengths, ms: a new face, a new stance, and the slower settle back to relaxed. */
const FADE = { head: 240, body: 260, settle: 420 };

/** Eases a 0..1 crossfade in and out, so a change starts and lands softly. */
const smooth = (f: number) => f * f * (3 - 2 * f);

const rad = (deg: number) => (deg * Math.PI) / 180;

/** A damped spring toward a goal. */
class Spring {
  v = 0;
  constructor(public x = 0, private stiff = 150, private damp = 0.75) {}
  step(goal: number, dt: number) {
    const c = 2 * Math.sqrt(this.stiff) * this.damp;
    this.v += (this.stiff * (goal - this.x) - c * this.v) * dt;
    this.x += this.v * dt;
    return this.x;
  }
}

export class FigureRig {
  /** Screen pixels per rig unit. */
  scale = 1;
  /** Where the feet stand, in screen pixels. */
  at: Vec = { x: 0, y: 0 };
  /** Mirrored: faces screen left. */
  flip = false;
  talking = false;
  /** The mouth is open this frame (src/ui/talk.ts): the head is drawn as its talking twin. */
  mouth = false;
  /** Holds still apart from the stance (the player asked for less motion). */
  calm = false;
  /** Marks the neck point over the art. */
  bones = false;
  /** Whose eyes he looks at, in screen pixels (a shorter listener tips his chin down), or null to look level. */
  lookAt: Vec | null = null;
  /** Keeps the pose and face asked for: no settling back to relaxed, no easing to a calmer face (preview page). */
  hold = false;
  /** A stance chosen apart from the face (preview page), or null for the one the face brings. */
  private pinned: Stance | null = null;

  /** The story face asked for. */
  emotion: Emotion = "neutral";
  /** The head that face shows as (showFace). */
  private want: Emotion = "neutral";
  /** The head shown: `want`, or the calmer one it has eased to (EASE). */
  private face: Emotion = "neutral";
  private since = 0;
  private time = 0;
  private body: { now: Stance; was: Stance | null; fade: number; ms: number };
  private head: { now: Img; was: Img | null; fade: number };
  private neckX = new Spring(); private neckY = new Spring(); private neckLean = new Spring();
  private tilt = new Spring(0, 120, 0.7);
  private bob = new Spring(0, 160, 0.6);
  private squash = new Spring(0, 220, 0.45);
  private blinkAt = 2;
  private blinking = 0;
  /** Showing the lowered-eyes heads. */
  private down = false;

  constructor(private art: FigureArt, private def: FigureDef) {
    const s = this.stanceFor("neutral");
    this.body = { now: s, was: null, fade: 1, ms: FADE.body };
    this.head = { now: art.heads[def.kit.faces[0]], was: null, fade: 1 };
    const n = this.neckOf(s);
    this.neckX.x = n.x; this.neckY.x = n.y; this.neckLean.x = n.lean;
  }

  /** How a story face shows: its head, body (one with art, else the fallback) and head tilt. */
  private shown(face: Emotion) {
    const kit = this.def.kit, r = showFace(kit, face) ?? showFace(kit, kit.faces[0])!;
    return { ...r, stance: this.art.bodies[r.stance] && this.def.bodies[r.stance] ? r.stance : this.def.fallback };
  }

  private stanceFor(face: Emotion): Stance {
    return this.shown(face).stance;
  }

  /** The neck point of a stance relative to the feet, in rig units. */
  private neckOf(s: Stance) {
    const b = this.def.bodies[s]!, k = b.scale ?? 1;
    return { x: (b.neck.x - b.foot.x) * k, y: (b.neck.y - b.foot.y) * k, lean: b.lean ?? 0 };
  }

  /** From the feet to the top of the head in the first stance, in rig units. */
  get tall(): number {
    const b = this.def.bodies[this.def.fallback]!;
    return (b.foot.y - b.neck.y) * (b.scale ?? 1) + this.def.head.neck.y * this.def.head.scale;
  }

  /** Where his eyes are now, in screen pixels. */
  get eyes(): Vec {
    const h = this.def.head, n = this.neckOf(this.body.now), k = this.scale;
    return { x: this.at.x + (n.x + (h.eyes.x - h.neck.x) * h.scale) * k * (this.flip ? -1 : 1), y: this.at.y + (n.y + (h.eyes.y - h.neck.y) * h.scale) * k };
  }

  /** The head's tilt for what is shown now: the face asked for, or the head it has eased to. */
  private tiltOf(): number {
    return this.face === this.want ? this.shown(this.emotion).tilt : this.def.kit.feeling[this.face]?.tilt ?? 0;
  }

  private headOf(e: Emotion | "blink"): Img {
    return (this.down && this.art.headsDown ? this.art.headsDown : this.art.heads)[e];
  }

  /**
   * Chin-down degrees to look at `lookAt`. Someone clearly shorter brings in the lowered-eyes heads, which already look
   * down, so the head tips only a little more; otherwise the level heads tip, capped, since a bigger tip reads as a
   * bent neck. The lowered eyes are never tipped back up.
   */
  private gaze(): number {
    const deg = this.lookAt ? (() => {
      const e = this.eyes, dx = Math.abs(this.lookAt!.x - e.x), dy = this.lookAt!.y - e.y;
      return (Math.atan2(dy, Math.max(dx, 1)) * 180) / Math.PI;
    })() : 0;
    const down = !!this.art.headsDown && (this.down ? deg > 3 : deg > 6);
    if (down !== this.down) {
      this.down = down;
      this.head = { now: this.headOf(this.face), was: this.head.now, fade: 0 };
    }
    return down ? Math.min(6, Math.max(0, deg - 9)) : Math.max(-8, Math.min(12, deg * 0.8));
  }

  /** Stands in a feeling at once, with nothing to flow from (a character arriving). */
  set(emotion: Emotion): void {
    const r = this.shown(emotion);
    this.emotion = emotion;
    this.want = this.face = r.face;
    this.since = 0;
    this.body = { now: r.stance, was: null, fade: 1, ms: FADE.body };
    this.head = { now: this.headOf(r.face), was: null, fade: 1 };
    const n = this.neckOf(r.stance);
    this.neckX.x = n.x; this.neckY.x = n.y; this.neckLean.x = n.lean;
    this.tilt.x = r.tilt;
  }

  /** Change of feeling: the head swaps at once (a quick crossfade); the body crossfades if the stance changes. */
  feel(emotion: Emotion): void {
    if (emotion === this.emotion) return;
    const r = this.shown(emotion);
    this.emotion = emotion;
    this.since = 0;
    if (r.face !== this.face) this.head = { now: this.headOf(r.face), was: this.head.now, fade: 0 };
    this.want = this.face = r.face;
    const s = this.pinned ?? r.stance;
    if (s !== this.body.now) {
      this.body = { now: s, was: this.body.now, fade: 0, ms: FADE.body };
      if (!this.calm) this.squash.v += 0.35;
    }
    const kick = this.calm ? undefined : KICK[r.face];
    if (kick) { this.bob.v += kick.bob ?? 0; this.squash.v += kick.squash ?? 0; }
  }

  /** Stands in one stance whatever the face, until `pose(null)` gives the body back to the face. */
  pose(stance: Stance | null): void {
    this.pinned = stance && this.art.bodies[stance] && this.def.bodies[stance] ? stance : null;
    const s = this.pinned ?? this.shown(this.emotion).stance;
    this.since = 0;
    if (s !== this.body.now) this.body = { now: s, was: this.body.now, fade: 0, ms: FADE.body };
  }

  update(dt: number): void {
    dt = Math.min(dt, 1 / 20);
    this.time += dt;
    this.since += dt;
    const t = this.time, calm = this.calm;
    // After a beat the gesture settles back to relaxed and a big face eases to a calmer one.
    const relaxed = this.stanceFor(this.def.kit.faces[0]), hold = HOLD[this.body.now] ?? HOLD_OTHER;
    if (hold && !this.hold && !this.pinned && this.body.now !== relaxed && this.since > hold && this.body.fade >= 1) {
      this.body = { now: relaxed, was: this.body.now, fade: 0, ms: FADE.settle };
      if (!calm) this.squash.v += 0.12;
    }
    const ease = EASE[this.face];
    if (ease && !this.hold && this.face === this.want && this.since > ease.after && this.head.fade >= 1) {
      this.face = ease.to;
      this.head = { now: this.headOf(this.face), was: this.head.now, fade: 0 };
    }
    const motion = calm || this.face !== this.want ? {} : MOTION[this.want]?.(this.since) ?? {};
    const talk = this.talking && !calm;
    const n = this.neckOf(this.body.now);
    this.neckX.step(n.x, dt); this.neckY.step(n.y, dt); this.neckLean.step(n.lean, dt);
    const drift = calm ? 0 : Math.sin(t * 0.61) * 1.1 + Math.sin(t * 1.37 + 2) * 0.5;
    const nod = talk ? (Math.sin(t * 6.1) + Math.sin(t * 3.7 + 1.3)) * 1.4 : 0;
    this.tilt.step(this.tiltOf() + this.gaze() + drift + nod + (motion.tilt ?? 0), dt);
    this.bob.step((motion.bob ?? 0) + (talk ? -Math.abs(Math.sin(t * 6.1)) * 1.2 : 0), dt);
    this.squash.step(0, dt);
    const fade = (f: number, ms: number) => Math.min(1, f + (dt * 1000) / ms);
    this.head.fade = fade(this.head.fade, FADE.head);
    this.body.fade = fade(this.body.fade, this.body.ms);
    this.blinking = Math.max(0, this.blinking - dt);
    if (t > this.blinkAt) {
      this.blinkAt = t + 2.2 + Math.random() * 3.8;
      if (this.def.blinks.includes(this.face) && this.head.fade >= 1) this.blinking = 0.13;
    }
  }

  draw(g: CanvasRenderingContext2D): void {
    const d = this.def, a = this.art, t = this.time, calm = this.calm;
    const motion = calm || this.face !== this.want ? {} : MOTION[this.want]?.(this.since) ?? {};
    // Breathing stretches the body a touch from the feet; the weight shift rocks it on them.
    const breath = calm ? 0 : Math.sin(t * 1.75) * 0.0045;
    const sway = calm ? 0 : Math.sin(t * 0.43) * 0.35 + (motion.sway ?? 0);
    const sy = 1 + breath - this.squash.x * 0.04, sx = 1 + this.squash.x * 0.02;
    g.save();
    g.translate(this.at.x, this.at.y);
    g.scale(this.scale * (this.flip ? -1 : 1), this.scale);
    g.rotate(rad(sway));
    g.translate(0, this.bob.x);
    g.imageSmoothingQuality = "high";

    // Bodies: the old stance stays under the new one until it is covered.
    const drawBody = (s: Stance, alpha: number, pics = a.bodies) => {
      const b = d.bodies[s]!, img = pics?.[s], k = b.scale ?? 1;
      if (!img) return;
      g.globalAlpha = alpha;
      g.save();
      g.scale(sx, sy);
      g.drawImage(img, -b.foot.x * k, -b.foot.y * k, img.width * k, img.height * k);
      g.restore();
    };

    // Head on the neck, crossfading from the last face. With long hair, `layer` draws only the part under the jaw
    // ("back", before the body) or everything else ("front").
    const hs = d.head.scale, talk = (img: Img) => (this.mouth && a.talk?.get(img)) || img;
    const lowered = new Set<Img>(a.headsDown ? Object.values(a.headsDown) : []);
    const drawHeads = (layer: "all" | "back" | "front") => {
      g.save();
      g.translate(this.neckX.x * sx, this.neckY.x * sy);
      g.rotate(rad(this.neckLean.x + this.tilt.x * (d.hair?.tilt ?? 1)));
      const drawHead = (img: Img, alpha: number) => {
        const shown = talk(img);
        g.save();
        if (layer !== "all" && d.hair) {
          const outline = jawOutline(shown, (lowered.has(img) && d.hair.behindDown) || d.hair.behind);
          g.beginPath();
          // Outside the outline: a huge box around it, filled even-odd.
          if (layer === "front") g.rect(-1e5, -1e5, 2e5, 2e5);
          outline.forEach((p, i) => {
            const x = (p.x - d.head.neck.x) * hs, y = (p.y - d.head.neck.y) * hs;
            if (i) g.lineTo(x, y); else g.moveTo(x, y);
          });
          g.closePath();
          g.clip("evenodd");
        }
        g.globalAlpha = alpha;
        g.drawImage(shown, -d.head.neck.x * hs, -d.head.neck.y * hs, shown.width * hs, shown.height * hs);
        g.restore();
      };
      const face = this.blinking > 0 ? this.headOf("blink") : this.head.now;
      if (this.head.was && this.head.fade < 1) drawHead(this.head.was, 1);
      drawHead(face, this.head.was ? smooth(this.head.fade) : 1);
      g.globalAlpha = 1;
      if (this.bones && layer !== "back") { g.fillStyle = "#f6a"; g.beginPath(); g.arc(0, 0, 5 / this.scale, 0, Math.PI * 2); g.fill(); }
      g.restore();
    };

    if (d.hair) drawHeads("back");
    if (this.body.was && this.body.fade < 1) drawBody(this.body.was, 1);
    drawBody(this.body.now, this.body.was ? smooth(this.body.fade) : 1);
    g.globalAlpha = 1;
    drawHeads(d.hair ? "front" : "all");

    // Raised arms that belong in front of the head.
    if (a.fronts) {
      if (this.body.was && this.body.fade < 1) drawBody(this.body.was, 1 - smooth(this.body.fade), a.fronts);
      drawBody(this.body.now, this.body.was ? smooth(this.body.fade) : 1, a.fronts);
      g.globalAlpha = 1;
    }
    g.restore();
  }
}

/**
 * A hair outline (`FigureDef.hair`) with its jaw part replaced by the jaw line found in `img`: the jaw runs from the
 * first point to the last but two, the last two are the bottom corners.
 */
function jawOutline(img: Img, guess: Vec[]): Vec[] {
  const jaw = guess.slice(0, -2), ys = jaw.map((p) => p.y), span = jaw[jaw.length - 1].x - jaw[0].x;
  const line = jawLine(img, jaw[0].x, jaw[jaw.length - 1].x, Math.min(...ys) - 0.6 * span, Math.max(...ys) + 0.25 * span);
  return line ? [...line, ...guess.slice(-2)] : guess;
}
