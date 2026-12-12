// Pendulum Timing (Region 4, the Clocktower). The great pendulum has stopped. Give it a push of light each time it
// swings through the mark: A for the pendulum (or the left one), B for the right one when there are two. A push right
// on the mark keeps the swing high; a push off the beat, or a beat left alone, costs a heart and the swing sags. Later
// pendulums change speed as their weight slides, and the last ones come in pairs on different beats.

import { canvas, clamp, damp, drawCentred, drawCover, lerp, Particles, rand, shard, softLight, trimmed, twinkle, vignette, W, type Img } from "../framework/draw";
import type { Input } from "../framework/input";
import type { Hud, Level, LevelContext, MinigameDef, Player } from "../framework/types";
import { BoyRig, scaleForHeight, type BoyArt, type BoyDef } from "../rig/boy";
import { loadBoy } from "../rig/boyDef";

/** One pendulum in a level: where it hangs, its button, and its period over the level (seconds per full swing). */
interface Swing {
  x: number;
  button: "a" | "b";
  /** Period at the start; if `to` is given it slides there and back over `every` seconds as the weight moves. */
  period: number;
  to?: number;
  every?: number;
}

interface Stage {
  name: string;
  goal: string;
  swings: Swing[];
  /** Good pushes to finish. */
  beats: number;
}

const STAGES: Stage[] = [
  { name: "Steady Tick", goal: "Press A as the pendulum swings through the mark.", swings: [{ x: 1120, button: "a", period: 2.6 }], beats: 8 },
  { name: "Quicker Tock", goal: "The same, a little quicker.", swings: [{ x: 1120, button: "a", period: 2 }], beats: 10 },
  { name: "Sliding Weight", goal: "The weight slides, so the beat speeds up and slows down. Watch the ring.", swings: [{ x: 1120, button: "a", period: 2.5, to: 1.7, every: 14 }], beats: 12 },
  { name: "Two Beats", goal: "Two pendulums: A for the left, B for the right.", swings: [{ x: 880, button: "a", period: 2.4 }, { x: 1440, button: "b", period: 3.4 }], beats: 14 },
  { name: "Grand Escapement", goal: "Two pendulums, and both weights slide.", swings: [{ x: 880, button: "a", period: 2.4, to: 1.9, every: 16 }, { x: 1440, button: "b", period: 3.2, to: 2.5, every: 12 }], beats: 16 },
  { name: "Off the Beat", goal: "Two pendulums, almost in step. Almost.", swings: [{ x: 880, button: "a", period: 2.2 }, { x: 1440, button: "b", period: 2.5 }], beats: 18 },
  { name: "Racing Weight", goal: "One pendulum, sliding fast and slow.", swings: [{ x: 1120, button: "a", period: 2.2, to: 1.3, every: 10 }], beats: 22 },
  { name: "Midnight Chime", goal: "Two quick pendulums, both sliding. Keep them swinging!", swings: [{ x: 880, button: "a", period: 1.9, to: 1.5, every: 12 }, { x: 1440, button: "b", period: 2.3, to: 1.8, every: 9 }], beats: 24 },
];
const STORY_STAGES = 5;

const PIVOT_Y = 30;
/** Pivot-to-disc length on screen at the base period; the art's ring and disc, in its own pixels. */
const LENGTH = 640;
const ART = { pivot: { x: 433, y: 45 }, disc: 755, discR: 165 };
const SWING = 0.42;
const COUNT_IN = 2;
const GROUND = 1062;
const STAND: Record<Player, { x: number; height: number }> = { tristan: { x: 250, height: 290 }, henry: { x: 470, height: 275 } };
const LANTERN = { x: 1790, y: 330, h: 270 };
const BUTTON = { a: { colour: "120,200,110", key: "Space" }, b: { colour: "225,85,70", key: "K" } } as const;

interface Art {
  backdrop: Img;
  pendulum: Img | null;
  lanternStopped: Img;
  lanternLit: Img;
  boys: Record<Player, { art: BoyArt; def: BoyDef }>;
  spark: Img;
  warm: Img;
  red: Img;
  shard: Img;
  shardGlow: Img;
  vignette: Img;
  icon: string;
}

interface Pend {
  def: Swing;
  /** Where it hangs on this screen (closer in on a touch screen, clear of the buttons). */
  x: number;
  phase: number;
  /** Swing height, 0 to 1: pushes keep it up, misses let it sag. */
  energy: number;
  shownEnergy: number;
  /** Crossings so far (the bob through the middle). */
  crossings: number;
  /** The last crossing: when, and whether a push was judged against it. */
  last: { t: number; judged: boolean; n: number };
  /** A push made just before the next crossing, waiting for it. */
  early: number | null;
  flash: number;
  missFlash: number;
}

interface Word {
  text: string;
  x: number;
  y: number;
  t: number;
  colour: string;
}

class Clock implements Level {
  hud: Hud;
  state: Level["state"] = "playing";
  shards = 0;

  private stage: Stage;
  private pends: Pend[];
  private time = 0;
  private hits = 0;
  private misses = 0;
  private perfects = 0;
  private window: { perfect: number; good: number };
  private slow: number;
  private words: Word[] = [];
  private fx = new Particles();
  private boys: Record<Player, BoyRig>;
  private aim = { x: 960, y: 700 };
  private raise = 0;
  private pushT = 0;
  private sway = { t: 0, v: 0 };
  private beam: { k: number; t: number } | null = null;
  private wonT = -1;
  private lostT = -1;
  private shardBeat: number;
  private shardShown = -1;
  private shardT = -1;
  private padSeen = false;
  private touch = typeof matchMedia !== "undefined" && matchMedia("(pointer: coarse)").matches;

  constructor(private c: LevelContext<Art>) {
    this.stage = STAGES[Math.min(c.level, STAGES.length - 1)];
    this.slow = c.easy ? 1.25 : 1;
    this.window = c.easy ? { perfect: 0.11, good: 0.24 } : { perfect: 0.065, good: 0.14 };
    const xs = this.touch ? (this.stage.swings.length > 1 ? [720, 1220] : [980]) : this.stage.swings.map((sw) => sw.x);
    this.pends = this.stage.swings.map((def, k) => ({
      def,
      x: xs[k],
      // start at the top of a swing, so the first crossing comes a quarter swing in
      phase: -Math.PI / 2,
      energy: 1,
      shownEnergy: 1,
      crossings: 0,
      last: { t: -10, judged: true, n: -1 },
      early: null,
      flash: 0,
      missFlash: 0,
    }));
    const hearts = c.easy ? 5 : 3;
    this.hud = { hearts, heartsMax: hearts, progress: 0, goal: this.stage.beats, icons: [c.art.icon], active: -1, note: "" };
    this.boys = { tristan: this.makeBoy("tristan"), henry: this.makeBoy("henry") };
    // the shard glints on one beat in the second half: a perfect push on it catches it
    this.shardBeat = Math.floor(this.stage.beats * rand(0.5, 0.8));
  }

  private makeBoy(p: Player): BoyRig {
    const { art, def } = this.c.art.boys[p];
    const stand = STAND[p];
    const rig = new BoyRig(art, def, { scale: scaleForHeight(def, stand.height), pelvis: { x: stand.x, y: GROUND - stand.height * 0.45 } });
    const k = def.scale * rig.scale;
    const leg = rig.leg;
    const hipHalf = Math.abs(def.hips.hip.x - def.hips.waist.x) * k, stance = hipHalf + 3;
    const footY = GROUND - 6;
    const reach = (leg.thigh + leg.shin) * 0.998;
    const pelvisY = footY - Math.sqrt(reach * reach - (stance - hipHalf) ** 2) - (def.hips.hip.y - def.hips.waist.y) * k;
    rig.pose.pelvis = { x: stand.x, y: pelvisY };
    rig.pose.feet = [{ x: stand.x - stance, y: footY }, { x: stand.x + stance, y: footY }];
    return rig;
  }

  private period(p: Pend): number {
    const d = p.def;
    let T = d.period;
    if (d.to !== undefined && d.every) T = lerp(d.period, d.to, 0.5 - 0.5 * Math.cos((this.time / d.every) * Math.PI * 2));
    return T * this.slow;
  }

  /** On-screen length grows with the period, as a real pendulum's does (gently, so it stays on the wall). */
  private length(p: Pend): number {
    const pair = this.pends.length > 1 ? (this.touch ? 0.68 : 0.8) : this.touch ? 0.85 : 1;
    return LENGTH * pair * clamp(Math.sqrt(this.period(p) / (p.def.period * this.slow)), 0.72, 1.12);
  }

  private bob(p: Pend): { x: number; y: number; angle: number } {
    const angle = SWING * (0.35 + 0.65 * p.shownEnergy) * Math.sin(p.phase);
    const L = this.length(p);
    return { x: p.x + Math.sin(angle) * L, y: PIVOT_Y + Math.cos(angle) * L, angle };
  }

  /** Seconds to the next crossing at today's speed. */
  private toNext(p: Pend): number {
    const omega = (Math.PI * 2) / this.period(p);
    const next = Math.ceil(p.phase / Math.PI + 1e-9) * Math.PI;
    return (next - p.phase) / omega;
  }

  // --- play ----------------------------------------------------------------------------------------------------------

  update(dt: number, input: Input): void {
    this.time += dt;
    this.padSeen = input.padSeen;
    const playing = this.state === "playing" && this.wonT < 0 && this.lostT < 0;
    for (const p of this.pends) {
      const omega = (Math.PI * 2) / this.period(p);
      const before = Math.floor(p.phase / Math.PI);
      p.phase += omega * dt;
      const after = Math.floor(p.phase / Math.PI);
      if (after > before) this.cross(p, playing);
      p.shownEnergy = damp(p.shownEnergy, p.energy, 3, dt);
      p.flash = Math.max(0, p.flash - dt * 2.5);
      p.missFlash = Math.max(0, p.missFlash - dt * 2);
      // a crossing left alone past the window is a missed beat
      if (playing && !p.last.judged && this.time - p.last.t > this.window.good) {
        p.last.judged = true;
        if (p.last.n >= COUNT_IN) this.miss(p, "Missed!");
      }
    }
    if (playing) {
      for (const p of this.pends) if (input.pressed(p.def.button)) this.push(p);
      // one pendulum: B pushes it too, so a small thumb can't press the wrong button
      if (this.pends.length === 1 && input.pressed("b")) this.push(this.pends[0]);
    }
    this.words = this.words.filter((w) => (w.t += dt) < 1.1);
    this.pushT = Math.max(0, this.pushT - dt);
    if (this.beam) { this.beam.t += dt; if (this.beam.t > 0.4) this.beam = null; }
    if (this.shardT >= 0) this.shardT += dt;
    this.poseBoys(dt);
    this.fx.update(dt);

    this.hud.progress = Math.min(this.hits, this.stage.beats);
    this.hud.note = this.pends.length > 1 ? "A: left · B: right" : "";
    if (this.wonT < 0 && this.hits >= this.stage.beats) {
      this.wonT = 0;
      this.c.sfx.fanfare();
      for (const p of this.pends) {
        const b = this.bob(p);
        this.fx.burst(b.x, b.y, this.c.art.spark, { count: 26, speed: 380, size: 42, life: 1, gravity: -20 });
      }
    }
    if (this.wonT >= 0) {
      this.wonT += dt;
      for (const p of this.pends) p.energy = 1;
      if (this.wonT > 1.4 && this.state === "playing") this.state = "won";
    }
    if (this.lostT >= 0) {
      this.lostT += dt;
      for (const p of this.pends) p.energy = Math.max(0, p.energy - dt * 0.6);
      if (this.lostT > 1.6 && this.state === "playing") this.state = "lost";
    }
  }

  /** The bob passes the mark: tick or tock, and an early push waiting for it is judged now. */
  private cross(p: Pend, playing: boolean): void {
    const n = p.crossings++;
    p.last = { t: this.time, judged: n < COUNT_IN || !playing, n };
    this.c.sfx.chime(n % 2 ? 2 : 4, { gain: n < COUNT_IN ? 0.12 : 0.06, length: 0.25 });
    if (n < COUNT_IN) {
      const b = this.bob(p);
      this.say(n === 0 ? "Tick…" : "Tock…", b.x, b.y - 210, "245,230,200");
      p.early = null;
      return;
    }
    if (p.early !== null && playing) {
      p.last.judged = true;
      this.judge(p, this.time - p.early);
      p.early = null;
    }
  }

  /** A or B: judged against the nearest crossing that hasn't been judged yet. */
  private push(p: Pend): void {
    this.pushT = 0.35;
    this.beam = { k: this.pends.indexOf(p), t: 0 };
    const since = p.last.judged ? Infinity : this.time - p.last.t;
    const ahead = this.toNext(p);
    const counting = p.crossings < COUNT_IN;
    if (since <= ahead && since <= this.window.good) {
      p.last.judged = true;
      this.judge(p, since);
    } else if (ahead <= this.window.good && !counting) {
      // a touch early: the crossing will judge it when it comes (so a perfect push still lands on the beat)
      p.early = this.time;
    } else if (Math.min(since, ahead) < 0.45 && !counting && p.early === null) {
      // clearly off the beat: it costs the crossing it was aimed at
      if (since < ahead) p.last.judged = true;
      else p.early = -Infinity;
      this.miss(p, since < ahead ? "Too late!" : "Too early!");
    } else this.c.sfx.whoosh({ gain: 0.05, length: 0.2, from: 900, to: 600 });
  }

  private judge(p: Pend, off: number): void {
    if (!Number.isFinite(off)) return; // an early push already counted as a miss
    const b = this.bob(p);
    const perfect = Math.abs(off) <= this.window.perfect;
    this.hits++;
    if (perfect) this.perfects++;
    p.energy = Math.min(1, p.energy + (perfect ? 0.35 : 0.2));
    p.flash = 1;
    this.c.sfx.chime(perfect ? 9 : 7, { gain: perfect ? 0.22 : 0.15, length: perfect ? 1 : 0.6 });
    this.fx.burst(b.x, b.y, this.c.art.spark, { count: perfect ? 16 : 9, speed: perfect ? 300 : 200, size: 34, life: 0.6, gravity: 0 });
    this.say(perfect ? "Perfect!" : "Good", b.x, b.y - 210, perfect ? "255,222,140" : "235,225,205");
    if (perfect && !this.shards && this.hits - 1 >= this.shardBeat && this.shardShown < 0) {
      // the shard rides the bob for one beat once it's shown; catch it with a perfect push
      this.shardShown = this.time;
    } else if (perfect && !this.shards && this.shardShown >= 0 && this.time - this.shardShown < 6) {
      this.shards = 1;
      this.shardT = 0;
      this.fx.burst(b.x, b.y, this.c.art.shard, { count: 8, speed: 260, size: 40, life: 0.9, gravity: 60 });
      this.c.sfx.chime(12, { gain: 0.2, length: 1.6 });
    }
  }

  private miss(p: Pend, text: string): void {
    this.misses++;
    p.energy = Math.max(0.15, p.energy - 0.3);
    p.missFlash = 1;
    this.hud.hearts = Math.max(0, this.hud.hearts - 1);
    this.c.sfx.oops();
    const b = this.bob(p);
    this.say(text, b.x, b.y - 210, "235,95,75");
    if (this.hud.hearts === 0 && this.lostT < 0 && this.wonT < 0) this.lostT = 0;
  }

  private say(text: string, x: number, y: number, colour: string): void {
    this.words.push({ text, x, y, t: 0, colour });
  }

  stars(): number {
    return this.misses === 0 ? 3 : this.misses <= 2 ? 2 : 1;
  }

  /** The brother whose turn it is aims his Cutter or lantern at the bob, and thrusts it out on each push. */
  private poseBoys(dt: number): void {
    const target = this.pends.length === 1 ? this.pends[0] : this.pends[this.beam?.k ?? (this.toNext(this.pends[0]) < this.toNext(this.pends[1]) ? 0 : 1)];
    const b = this.bob(target);
    this.aim.x = damp(this.aim.x, b.x, 10, dt);
    this.aim.y = damp(this.aim.y, b.y, 10, dt);
    this.raise = damp(this.raise, this.pushT > 0 ? 1 : 0.55, this.pushT > 0 ? 16 : 4, dt);
    for (const p of ["tristan", "henry"] as Player[]) {
      const rig = this.boys[p];
      const active = p === this.c.player;
      const pose = rig.pose;
      const [shL, shR] = rig.shoulders;
      const arm = rig.arm, reach = arm.upper + arm.fore;
      const breathe = Math.sin(this.time * 2 + (p === "henry" ? 1.3 : 0)) * 2;
      rig.dim = damp(rig.dim, active ? 0 : 0.5, 6, dt);
      pose.lean = 0;
      pose.look = 0;
      pose.grips = [false, false];
      pose.toolHand = 1;
      const rest: [{ x: number; y: number }, { x: number; y: number }] = [
        { x: shL.x - reach * 0.2, y: shL.y + reach * 0.96 + breathe * 0.3 },
        { x: shR.x + reach * 0.2, y: shR.y + reach * 0.96 + breathe * 0.3 },
      ];
      const r = active ? this.raise : 0;
      if (p === "tristan") {
        const mid = { x: (shL.x + shR.x) / 2, y: (shL.y + shR.y) / 2 };
        const dx = this.aim.x - mid.x, dy = this.aim.y - mid.y, d = Math.hypot(dx, dy) || 1;
        const ux = dx / d, uy = dy / d;
        const half = (shR.x - shL.x) / 2;
        const out = Math.sqrt(Math.max(1, (reach * 0.985) ** 2 - half * half));
        const grip = { x: mid.x + ux * out, y: mid.y + uy * out + breathe * 0.5 };
        const up: [typeof grip, typeof grip] = [{ x: grip.x - ux * 12, y: grip.y - uy * 12 }, grip];
        pose.hands = [mix(rest[0], up[0], r), mix(rest[1], up[1], r)];
        pose.toolAngle = lerp(Math.PI * 0.85, Math.atan2(uy, ux) + Math.PI / 2, r);
      } else {
        // the lantern out to his right, so it stays in sight past his head
        const out = reach * 0.985;
        const ax = this.aim.x - shR.x, ay = this.aim.y - shR.y, ad = Math.hypot(ax, ay) || 1;
        let hx = ax / ad, hy = ay / ad;
        if (hx < 0.72) { hx = 0.72; hy = -Math.sqrt(1 - hx * hx); }
        const hand = mix(rest[1], { x: shR.x + hx * out, y: shR.y + hy * out + breathe }, r);
        const moved = hand.x - pose.hands[1].x;
        pose.hands = [rest[0], hand];
        this.sway.v += -moved * 0.004 - this.sway.t * 60 * dt - this.sway.v * 4 * dt;
        this.sway.t = clamp(this.sway.t + this.sway.v * dt, -0.5, 0.5);
        pose.toolAngle = this.sway.t;
      }
      const flash = Math.max(...this.pends.map((pp) => pp.flash));
      rig.rim = active && flash > 0.02 ? { at: b, colour: "rgba(255,214,140,0.95)", strength: flash * 0.6 } : null;
    }
  }

  // --- drawing -------------------------------------------------------------------------------------------------------

  draw(g: CanvasRenderingContext2D): void {
    const a = this.c.art;
    drawCover(g, a.backdrop);
    g.fillStyle = "rgba(14,8,2,0.3)";
    g.fillRect(0, 0, W, 1080);
    this.drawLantern(g);
    for (const p of this.pends) this.drawMark(g, p);
    for (const p of this.pends) this.drawPendulum(g, p);
    this.drawBeam(g);
    for (const p of ["tristan", "henry"] as Player[]) if (p !== this.c.player) this.boys[p].draw(g);
    this.boys[this.c.player].draw(g);
    this.fx.draw(g, false);
    this.fx.draw(g, true);
    this.drawWords(g);
    g.drawImage(a.vignette, 0, 0);
  }

  /** The mark under the swing, with its button, and a ring closing in on the next beat. */
  private drawMark(g: CanvasRenderingContext2D, p: Pend): void {
    const L = this.length(p), x = p.x, y = PIVOT_Y + L;
    const discR = (ART.discR / (ART.disc - ART.pivot.y)) * L;
    const btn = BUTTON[p.def.button];
    // the floor-mark: a brass chevron under the bottom of the swing
    const my = y + discR + 50;
    g.save();
    g.fillStyle = `rgba(${p.missFlash > 0 ? "235,90,70" : "230,190,110"},${0.8 + 0.2 * p.flash})`;
    g.shadowColor = "rgba(0,0,0,0.6)";
    g.shadowBlur = 10;
    g.beginPath();
    g.moveTo(x, my - 26);
    g.lineTo(x + 30, my + 14);
    g.lineTo(x - 30, my + 14);
    g.closePath();
    g.fill();
    g.restore();
    // the approach ring: big when the beat is far, the size of the disc on the beat
    const counting = p.crossings < COUNT_IN;
    const t = clamp(this.toNext(p) / (this.period(p) / 2), 0, 1);
    const r = discR * (1 + 1.6 * t);
    g.save();
    g.strokeStyle = `rgba(${counting ? "245,230,200" : btn.colour},${0.25 + 0.6 * (1 - t)})`;
    g.lineWidth = 6 + 6 * (1 - t);
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.stroke();
    g.restore();
    if (p.flash > 0) {
      g.save();
      g.globalCompositeOperation = "lighter";
      g.globalAlpha = p.flash;
      g.drawImage(this.c.art.warm, x - discR * 2, y - discR * 2, discR * 4, discR * 4);
      g.restore();
    }
    if (p.missFlash > 0) {
      g.save();
      g.globalCompositeOperation = "lighter";
      g.globalAlpha = p.missFlash * 0.8;
      g.drawImage(this.c.art.red, x - discR * 2, y - discR * 2, discR * 4, discR * 4);
      g.restore();
    }
    // the button that pushes it, on a coloured badge (keys too when there's no pad and no touch screen)
    const bx = x + 74, by = my + 4;
    g.save();
    g.fillStyle = `rgba(${btn.colour},0.95)`;
    g.strokeStyle = "rgba(30,20,10,0.8)";
    g.lineWidth = 4;
    g.beginPath();
    g.arc(bx, by, 30, 0, Math.PI * 2);
    g.fill();
    g.stroke();
    g.fillStyle = "#fffaf0";
    g.font = "700 36px Cinzel, serif";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText(p.def.button.toUpperCase(), bx, by + 2);
    if (!this.padSeen && !this.touch) {
      g.font = "600 24px Alegreya, serif";
      g.strokeStyle = "rgba(20,12,4,0.85)";
      g.lineWidth = 5;
      g.strokeText(`key ${btn.key}`, bx, by + 50);
      g.fillStyle = "#f3e6c4";
      g.fillText(`key ${btn.key}`, bx, by + 50);
    }
    g.restore();
  }

  private drawPendulum(g: CanvasRenderingContext2D, p: Pend): void {
    const img = this.c.art.pendulum, b = this.bob(p), L = this.length(p);
    g.save();
    g.translate(p.x, PIVOT_Y);
    g.rotate(-b.angle);
    if (img) {
      const k = L / (ART.disc - ART.pivot.y);
      g.shadowColor = "rgba(0,0,0,0.55)";
      g.shadowBlur = 24;
      g.shadowOffsetX = 14;
      g.shadowOffsetY = 18;
      g.drawImage(img, -ART.pivot.x * k, -ART.pivot.y * k, img.width * k, img.height * k);
    } else {
      g.strokeStyle = "#b08a3c";
      g.lineWidth = 12;
      g.beginPath();
      g.moveTo(0, 0);
      g.lineTo(0, L);
      g.stroke();
      g.fillStyle = "#d4a64e";
      g.beginPath();
      g.arc(0, L, 70, 0, Math.PI * 2);
      g.fill();
    }
    g.restore();
    // a warm sheen on the disc while it swings well
    g.save();
    g.globalCompositeOperation = "lighter";
    g.globalAlpha = 0.12 + 0.25 * p.flash;
    g.drawImage(this.c.art.warm, b.x - 120, b.y - 120, 240, 240);
    g.restore();
    // the shard rides the disc for a while: a perfect push catches it
    if (this.shardShown >= 0 && !this.shards && this.time - this.shardShown < 6 && p === this.pends[0]) {
      const a = this.c.art;
      g.save();
      g.globalCompositeOperation = "lighter";
      g.globalAlpha = 0.6;
      g.drawImage(a.shardGlow, b.x - 70, b.y - 70, 140, 140);
      g.restore();
      g.drawImage(a.shard, b.x - 34, b.y - 34, 68, 68);
    }
    if (this.shards && this.shardT >= 0 && this.shardT < 1 && p === this.pends[0]) {
      g.save();
      g.globalAlpha = 1 - this.shardT;
      g.drawImage(this.c.art.shard, b.x - 40, b.y - 40 - this.shardT * 160, 80, 80);
      g.restore();
    }
  }

  /** A pulse of light from the tool to the disc on each push. */
  private drawBeam(g: CanvasRenderingContext2D): void {
    if (!this.beam) return;
    const rig = this.boys[this.c.player];
    const from = rig.tip.x || rig.tip.y ? rig.tip : rig.shoulders[1];
    const to = this.bob(this.pends[this.beam.k]);
    const t = this.beam.t / 0.4;
    const colour = this.c.player === "henry" ? "255,214,130" : "255,150,110";
    g.save();
    g.globalCompositeOperation = "lighter";
    g.lineCap = "round";
    for (const [w, alpha] of [[24, 0.25], [8, 0.9]] as const) {
      g.strokeStyle = `rgba(${colour},${alpha * (1 - t)})`;
      g.lineWidth = w * (1 - t * 0.5);
      g.beginPath();
      g.moveTo(from.x, from.y);
      g.quadraticCurveTo((from.x + to.x) / 2, Math.min(from.y, to.y) - 80, to.x, to.y);
      g.stroke();
    }
    g.restore();
  }

  private drawWords(g: CanvasRenderingContext2D): void {
    g.save();
    g.textAlign = "center";
    g.textBaseline = "middle";
    for (const w of this.words) {
      const t = w.t / 1.1;
      g.globalAlpha = t < 0.15 ? t / 0.15 : 1 - (t - 0.15) / 0.85;
      g.font = `700 ${Math.round(54 + 10 * (1 - t))}px Cinzel, serif`;
      g.lineWidth = 8;
      g.strokeStyle = "rgba(20,12,4,0.85)";
      g.strokeText(w.text, w.x, w.y - t * 60);
      g.fillStyle = `rgb(${w.colour})`;
      g.fillText(w.text, w.x, w.y - t * 60);
    }
    g.restore();
  }

  private drawLantern(g: CanvasRenderingContext2D): void {
    const a = this.c.art;
    const light = clamp((this.c.cleared + Math.min(1, this.hits / this.stage.beats)) / this.c.levels, 0, 1);
    if (light > 0.02) {
      g.save();
      g.globalCompositeOperation = "lighter";
      g.globalAlpha = light * 0.8;
      g.drawImage(a.warm, LANTERN.x - 180, LANTERN.y - 180, 360, 360);
      g.restore();
    }
    drawCentred(g, a.lanternStopped, LANTERN.x, LANTERN.y, LANTERN.h, { alpha: 1 - light });
    drawCentred(g, a.lanternLit, LANTERN.x, LANTERN.y, LANTERN.h, { alpha: light });
  }
}

const mix = (p: { x: number; y: number }, q: { x: number; y: number }, t: number) => ({ x: lerp(p.x, q.x, t), y: lerp(p.y, q.y, t) });

function standIn(w: number, h: number, colour: string): HTMLCanvasElement {
  const c = canvas(w, h);
  const g = c.getContext("2d")!;
  g.fillStyle = colour;
  g.fillRect(0, 0, w, h);
  return c;
}

export const pendulum: MinigameDef<Art> = {
  id: "pendulum",
  title: "Pendulum Timing",
  place: "The Clocktower · Dad",
  levels: STAGES.length,
  storyLevels: STORY_STAGES,
  touchPad: "faces",
  levelName: (i) => `Swing ${i + 1}`,
  goal: (i) => (STAGES[i] ? `${STAGES[i].name}. ${STAGES[i].goal} ${STAGES[i].beats} good pushes start the clock.` : "Push the pendulum on the mark."),
  hint: () => "Don't watch the pendulum, watch the ring: press as it closes onto the disc. Tick… tock… push!",
  controls: (i) => [
    ["A", (STAGES[i]?.swings.length ?? 1) > 1 ? "push the left pendulum" : "push the pendulum"],
    ...(((STAGES[i]?.swings.length ?? 1) > 1 ? [["B", "push the right pendulum"]] : []) as [string, string][]),
  ],
  doneText: "The great pendulum swings on its own, and the clocktower keeps time again!",

  async load(image) {
    const [backdrop, pend, stopped, lit] = await Promise.all([
      image("minigames/clocktower/interior"),
      image("minigames/pendulum/pendulum"),
      image("minigames/shared/lantern_time_stopped"),
      image("minigames/shared/lantern_time_lit"),
    ]);
    const [tristan, henry] = await Promise.all([loadBoy(image, "tristan"), loadBoy(image, "henry")]);
    const icon = canvas(40, 100);
    if (pend) icon.getContext("2d")!.drawImage(pend, 268, 16, 330, 975, 0, 0, 40, 100);
    return {
      backdrop: backdrop ?? standIn(1920, 1080, "#3a2a18"),
      pendulum: pend,
      lanternStopped: stopped ? trimmed(stopped) : standIn(120, 240, "#8a7a5a"),
      lanternLit: lit ? trimmed(lit) : standIn(120, 240, "#f0d08a"),
      boys: { tristan, henry },
      spark: twinkle("255,214,130"),
      warm: softLight("rgba(255,200,120,0.85)", 128),
      red: softLight("rgba(235,70,50,0.9)", 128),
      shard: shard(),
      shardGlow: softLight("rgba(255,240,190,0.9)", 128),
      vignette: vignette(0.4),
      icon: icon.toDataURL(),
    };
  },

  level: (context) => new Clock(context),
};
