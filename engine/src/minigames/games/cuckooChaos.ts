// Cuckoo Chaos (Region 4, the Clocktower). The great clock's little doors keep popping open: cheeky squirrels have
// moved into the works and are stuffing acorns into the gears. Each door has a button, laid out the way the buttons
// sit on the pad: A B X Y in a diamond on the right, and (from the fourth level) the d-pad's four on the left. Flash a
// squirrel with its door's button before it pushes its acorn in. Leave the clock's own cuckoo bird alone, though: it is
// only singing the hour. Later levels open two doors at once, and some squirrels peek out at one door and pop up at
// another.

import { canvas, clamp, damp, drawCentred, drawCover, easeBack, easeOut, lerp, Particles, pick, rand, shard, softLight, trimmed, twinkle, vignette, W, type Img } from "../framework/draw";
import type { Button, Input } from "../framework/input";
import type { Hud, Level, LevelContext, MinigameDef, Player } from "../framework/types";
import { BoyRig, scaleForHeight, type BoyArt, type BoyDef } from "../rig/boy";
import { loadBoy } from "../rig/boyDef";

// --- the doors -------------------------------------------------------------------------------------------------------

/** The opening's middle; the house around it is drawn from the cached picture. */
interface DoorDef {
  button: Button;
  x: number;
  y: number;
  /** Badge colour (pad colours for the faces, brass for the d-pad) and what it says. */
  colour: string;
  label: string;
  key: string;
  /** The d-pad doors, closed until the fourth level. */
  left: boolean;
}

const DOORS: DoorDef[] = [
  { button: "y", x: 1290, y: 380, colour: "255,210,100", label: "Y", key: "I", left: false },
  { button: "x", x: 1075, y: 560, colour: "110,180,255", label: "X", key: "U", left: false },
  { button: "b", x: 1505, y: 560, colour: "255,110,90", label: "B", key: "K", left: false },
  { button: "a", x: 1290, y: 740, colour: "120,230,120", label: "A", key: "Space", left: false },
  { button: "up", x: 640, y: 380, colour: "214,176,104", label: "▲", key: "↑", left: true },
  { button: "left", x: 425, y: 560, colour: "214,176,104", label: "◀", key: "←", left: true },
  { button: "right", x: 855, y: 560, colour: "214,176,104", label: "▶", key: "→", left: true },
  { button: "down", x: 640, y: 740, colour: "214,176,104", label: "▼", key: "↓", left: true },
];

/** The opening (an arch) and the house picture around it, in screen pixels. */
const OPEN = { w: 108, h: 124 };
const HOUSE = { w: 172, h: 214, ox: 86, oy: 116 };
const CLOCK = { x: 960, y: 250, r: 108 };
const LANTERN = { x: 1790, y: 300, h: 260 };
const GROUND = 1062;
const STAND: Record<Player, { x: number; height: number }> = { tristan: { x: 150, height: 290 }, henry: { x: 320, height: 275 } };

// --- the levels ------------------------------------------------------------------------------------------------------

interface Stage {
  name: string;
  goal: string;
  doors: 4 | 8;
  /** Squirrels to shoo. */
  shoo: number;
  /** Seconds between doors opening, and how long a squirrel waits before it pushes its acorn in. */
  gap: [number, number];
  stay: number;
  /** Chance that a door holds the cuckoo, that two open at once, and that a squirrel peeks first. */
  cuckoo: number;
  pair: number;
  peek: number;
}

const STAGES: Stage[] = [
  { name: "First Knock", goal: "Flash each squirrel with its door's button.", doors: 4, shoo: 8, gap: [1.3, 1.9], stay: 2.3, cuckoo: 0, pair: 0, peek: 0 },
  { name: "Cuckoo!", goal: "The clock's cuckoo pops out too. Leave the bird alone!", doors: 4, shoo: 10, gap: [1.1, 1.7], stay: 2.1, cuckoo: 0.28, pair: 0, peek: 0 },
  { name: "Two at Once", goal: "Sometimes two doors open together.", doors: 4, shoo: 12, gap: [1.05, 1.6], stay: 1.9, cuckoo: 0.22, pair: 0.3, peek: 0 },
  { name: "Eight Doors", goal: "The left doors open too: they go with the d-pad.", doors: 8, shoo: 12, gap: [1.05, 1.55], stay: 2.1, cuckoo: 0.2, pair: 0.12, peek: 0 },
  { name: "Peekaboo", goal: "Some squirrels peek out, duck, and pop up at another door.", doors: 8, shoo: 14, gap: [0.95, 1.45], stay: 1.9, cuckoo: 0.25, pair: 0.2, peek: 0.35 },
  { name: "Busy Hour", goal: "Quicker squirrels, and more of them.", doors: 8, shoo: 16, gap: [0.85, 1.25], stay: 1.65, cuckoo: 0.25, pair: 0.3, peek: 0.3 },
  { name: "Chime Storm", goal: "The cuckoo is singing a lot tonight. Careful!", doors: 8, shoo: 18, gap: [0.75, 1.15], stay: 1.5, cuckoo: 0.35, pair: 0.35, peek: 0.35 },
  { name: "Midnight Rush", goal: "Every door at once, nearly. Quick eyes!", doors: 8, shoo: 20, gap: [0.65, 1.05], stay: 1.35, cuckoo: 0.3, pair: 0.45, peek: 0.4 },
];
const STORY_STAGES = 5;
const COUNT_IN = 1.3;
/** After a flash at an empty door the lantern needs a moment, so mashing every button doesn't work. */
const FIZZLE = 0.28;

// --- art ---------------------------------------------------------------------------------------------------------------

interface Art {
  backdrop: Img;
  house: Img;
  leaf: Img;
  face: Img;
  squirrel: Img;
  squirrelShard: Img;
  squirrelStartled: Img;
  cuckoo: Img;
  acorn: Img;
  lanternStopped: Img;
  lanternLit: Img;
  boys: Record<Player, { art: BoyArt; def: BoyDef }>;
  spark: Img;
  puff: Img;
  warm: Img;
  red: Img;
  shard: Img;
  shardGlow: Img;
  vignette: Img;
  icon: string;
}

// --- what's behind a door ------------------------------------------------------------------------------------------------

type Kind = "squirrel" | "peek" | "cuckoo";
type Phase = "out" | "shooed" | "steal" | "leave" | "ruffled";

interface Guest {
  kind: Kind;
  phase: Phase;
  /** Seconds in this phase, and in all. */
  t: number;
  age: number;
  stay: number;
  carry: "acorn" | "shard";
  /** Peekers: the door they pop up at next. */
  next: number;
}

interface Door {
  def: DoorDef;
  open: number;
  guest: Guest | null;
  flash: number;
  missFlash: number;
  shake: number;
}

interface Word {
  text: string;
  x: number;
  y: number;
  t: number;
  colour: string;
}

interface Flight {
  from: { x: number; y: number };
  t: number;
  shard: boolean;
}

class Cuckoo implements Level {
  hud: Hud;
  state: Level["state"] = "playing";
  shards = 0;

  private stage: Stage;
  private doors: Door[];
  private time = 0;
  private next = COUNT_IN;
  private shooed = 0;
  private spawned = 0;
  private misses = 0;
  private fizzle = 0;
  private pending: { door: number; at: number; carry: Guest["carry"] }[] = [];
  private stayK: number;
  private gapK: number;
  private shardAt: number;
  private words: Word[] = [];
  private flights: Flight[] = [];
  private fx = new Particles();
  private boys: Record<Player, BoyRig>;
  private aim = { x: 1290, y: 560 };
  private raise = 0;
  private pushT = 0;
  private sway = { t: 0, v: 0 };
  private beam: { k: number; t: number } | null = null;
  private jam = 0;
  private hands = 0;
  private wonT = -1;
  private lostT = -1;
  private shardT = -1;
  private shardFrom = { x: 0, y: 0 };
  private padSeen = false;
  private touch = typeof matchMedia !== "undefined" && matchMedia("(pointer: coarse)").matches;

  constructor(private c: LevelContext<Art>) {
    this.stage = STAGES[Math.min(c.level, STAGES.length - 1)];
    this.stayK = c.easy ? 1.45 : 1;
    this.gapK = c.easy ? 1.25 : 1;
    this.doors = DOORS.map((def) => ({ def, open: 0, guest: null, flash: 0, missFlash: 0, shake: 0 }));
    const hearts = c.easy ? 5 : 3;
    this.hud = { hearts, heartsMax: hearts, progress: 0, goal: this.stage.shoo, icons: [c.art.icon], active: -1, note: "" };
    this.boys = { tristan: this.makeBoy("tristan"), henry: this.makeBoy("henry") };
    // one squirrel in the second half has a light shard instead of an acorn
    this.shardAt = Math.floor(this.stage.shoo * rand(0.45, 0.75));
    this.hands = rand(0, Math.PI * 2);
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

  private usable(k: number): boolean {
    return this.stage.doors === 8 || !DOORS[k].left;
  }

  private free(): number[] {
    const busy = new Set(this.pending.map((p) => p.door));
    return this.doors.map((_, k) => k).filter((k) => this.usable(k) && !this.doors[k].guest && this.doors[k].open < 0.15 && !busy.has(k));
  }

  /** Squirrels out, waiting to be shooed (or still on their way). */
  private squirrelsLeft(): number {
    return this.doors.filter((d) => d.guest && (d.guest.kind === "squirrel" || d.guest.kind === "peek") && (d.guest.phase === "out")).length + this.pending.length;
  }

  // --- play ----------------------------------------------------------------------------------------------------------

  update(dt: number, input: Input): void {
    this.time += dt;
    this.padSeen = input.padSeen;
    const playing = this.state === "playing" && this.wonT < 0 && this.lostT < 0;

    if (playing) {
      if (this.time >= this.next) this.spawn();
      for (const p of this.pending.filter((p) => this.time >= p.at)) {
        this.pending.splice(this.pending.indexOf(p), 1);
        if (!this.doors[p.door].guest) this.doors[p.door].guest = this.guest("squirrel", p.carry);
      }
    }

    for (const [k, d] of this.doors.entries()) {
      const g = d.guest;
      if (g) {
        g.t += dt;
        g.age += dt;
        if (g.phase === "out") {
          if (g.kind === "squirrel" && g.t > g.stay && playing) this.steal(k);
          else if (g.kind === "peek" && g.t > g.stay) this.duck(k);
          else if (g.kind === "cuckoo" && g.t > g.stay) { g.phase = "leave"; g.t = 0; }
        } else if (g.phase === "steal" && g.t > 0.55) { g.phase = "leave"; g.t = 0; }
        else if ((g.phase === "shooed" && g.t > 0.6) || (g.phase === "leave" && g.t > 0.28) || (g.phase === "ruffled" && g.t > 0.7)) d.guest = null;
        if (g.kind === "cuckoo" && g.phase === "out" && Math.floor((g.t - 0.2) / 0.55) !== Math.floor((g.t - 0.2 - dt) / 0.55) && g.t > 0.2 && g.t < 1.4) this.coo(d);
      }
      // the doors swing open fast and close with a clack
      const want = d.guest && !(d.guest.phase === "shooed" && d.guest.t > 0.42) && !(d.guest.phase === "leave" && d.guest.t > 0.12) ? 1 : 0;
      const was = d.open;
      d.open = damp(d.open, want, want ? 22 : 14, dt);
      if (was > 0.08 && d.open <= 0.08 && !want) this.c.sfx.thud(0.12);
      d.flash = Math.max(0, d.flash - dt * 2.5);
      d.missFlash = Math.max(0, d.missFlash - dt * 2);
      d.shake = Math.max(0, d.shake - dt * 3);
    }

    if (playing && this.fizzle <= 0) {
      for (const [k, d] of this.doors.entries()) if (this.usable(k) && input.pressed(d.def.button)) this.flash(k);
    }
    this.fizzle = Math.max(0, this.fizzle - dt);

    this.flights = this.flights.filter((f) => (f.t += dt) < 0.7);
    this.words = this.words.filter((w) => (w.t += dt) < 1.1);
    this.pushT = Math.max(0, this.pushT - dt);
    if (this.beam) { this.beam.t += dt; if (this.beam.t > 0.35) this.beam = null; }
    if (this.shardT >= 0) this.shardT += dt;
    this.jam = Math.max(0, this.jam - dt);
    this.hands += dt * (this.jam > 0 ? 0 : 0.25);
    this.poseBoys(dt);
    this.fx.update(dt);

    this.hud.progress = Math.min(this.shooed, this.stage.shoo);
    this.hud.note = this.stage.doors === 8 ? "◀▲▼▶ left doors · A B X Y right doors" : "";
    if (this.wonT < 0 && this.shooed >= this.stage.shoo) {
      this.wonT = 0;
      this.pending = [];
      this.c.sfx.fanfare();
      for (const d of this.doors) if (d.guest && d.guest.phase === "out") { d.guest.phase = "leave"; d.guest.t = 0; }
      this.fx.burst(CLOCK.x, CLOCK.y, this.c.art.spark, { count: 30, speed: 420, size: 44, life: 1.1, gravity: -20 });
      for (let i = 0; i < 4; i++) this.c.sfx.chime(4 + (i % 2) * 3, { gain: 0.14, length: 1, delay: 0.35 + i * 0.32 });
    }
    if (this.wonT >= 0) {
      this.wonT += dt;
      if (this.wonT > 1.6 && this.state === "playing") this.state = "won";
    }
    if (this.lostT >= 0) {
      this.lostT += dt;
      if (this.lostT > 1.6 && this.state === "playing") this.state = "lost";
    }
  }

  private guest(kind: Kind, carry: Guest["carry"] = "acorn"): Guest {
    const s = this.stage.stay * this.stayK;
    const stay = kind === "cuckoo" ? 1.55 : kind === "peek" ? 0.5 : s * rand(0.9, 1.1);
    return { kind, phase: "out", t: 0, age: 0, stay, carry, next: -1 };
  }

  /** Open a door or two. Squirrels stop coming once enough are out to finish the level. */
  private spawn(): void {
    const st = this.stage;
    this.next = this.time + rand(st.gap[0], st.gap[1]) * this.gapK;
    const need = st.shoo - this.shooed - this.squirrelsLeft();
    const free = this.free();
    if (!free.length) { this.next = this.time + 0.25; return; }
    const two = need > 1 && free.length > 1 && Math.random() < st.pair;
    const count = two ? 2 : 1;
    for (let i = 0; i < count; i++) {
      const open = this.free();
      if (!open.length) break;
      const k = pick(open);
      const cuckoo = this.spawned > 0 && Math.random() < st.cuckoo && !(i === 1 && this.doors.some((d) => d.guest?.kind === "cuckoo"));
      if (cuckoo || need - i <= 0) {
        if (need - i <= 0 && !cuckoo) break;
        this.doors[k].guest = this.guest("cuckoo");
        continue;
      }
      const carry = this.spawned === this.shardAt && !this.shards ? "shard" : "acorn";
      this.spawned++;
      if (Math.random() < st.peek && open.length > 1) {
        const g = this.guest("peek", carry);
        g.next = pick(open.filter((o) => o !== k));
        this.doors[k].guest = g;
      } else this.doors[k].guest = this.guest("squirrel", carry);
      this.chitter();
    }
  }

  /** A peeker ducks, and pops up at another door a moment later. */
  private duck(k: number): void {
    const g = this.doors[k].guest!;
    g.phase = "leave";
    g.t = 0;
    let to = g.next;
    if (to < 0 || this.doors[to].guest || this.pending.some((p) => p.door === to)) to = pick(this.free().filter((o) => o !== k).concat([k]));
    this.pending.push({ door: to, at: this.time + 0.4, carry: g.carry });
  }

  private flash(k: number): void {
    const d = this.doors[k], g = d.guest;
    this.pushT = 0.3;
    this.beam = { k, t: 0 };
    const visible = g && g.phase === "out" && g.t > 0.04;
    if (visible && g.kind !== "cuckoo") {
      g.phase = "shooed";
      g.t = 0;
      d.flash = 1;
      this.shooed++;
      const peek = g.kind === "peek";
      this.c.sfx.whoosh({ gain: 0.18, length: 0.35, from: 700, to: 1900 });
      this.c.sfx.chime(peek ? 11 : 7 + (this.shooed % 3), { gain: 0.16, length: 0.6 });
      this.fx.burst(d.def.x, d.def.y, this.c.art.spark, { count: 12, speed: 260, size: 34, life: 0.6, gravity: 0 });
      this.say(peek ? "Sharp eyes!" : pick(["Shoo!", "Scram!", "Off you go!", "Shoo!"]), d.def.x, d.def.y - 150, "255,222,140");
      // the acorn (or the shard) drops out as he tumbles back in
      this.flights.push({ from: { x: d.def.x + 18, y: d.def.y + 10 }, t: 0, shard: g.carry === "shard" });
      if (g.carry === "shard" && !this.shards) {
        this.shards = 1;
        this.shardT = 0;
        this.shardFrom = { x: d.def.x, y: d.def.y };
        this.c.sfx.chime(12, { gain: 0.2, length: 1.6 });
      }
    } else if (visible && g.kind === "cuckoo") {
      g.phase = "ruffled";
      g.t = 0;
      d.missFlash = 1;
      d.shake = 1;
      this.say("Not the cuckoo!", d.def.x, d.def.y - 150, "235,95,75");
      this.lose();
    } else {
      // nothing there: a fizzle, and a moment before the lantern is ready again
      this.fizzle = FIZZLE;
      this.c.sfx.whoosh({ gain: 0.05, length: 0.2, from: 900, to: 600 });
      this.fx.burst(d.def.x, d.def.y, this.c.art.puff, { count: 5, speed: 60, size: 40, life: 0.5, gravity: -30 });
    }
  }

  /** Too slow: the squirrel pushes his acorn into the works and the clock hands stick. */
  private steal(k: number): void {
    const d = this.doors[k], g = d.guest!;
    g.phase = "steal";
    g.t = 0;
    d.missFlash = 1;
    this.jam = 0.9;
    this.flights.push({ from: { x: d.def.x, y: d.def.y }, t: 0, shard: g.carry === "shard" });
    this.say("Acorn in the gears!", d.def.x, d.def.y - 150, "235,95,75");
    this.c.sfx.thud(0.4);
    this.lose();
    // he still has to be shooed... no: he's done, so another one comes to make up the count
    this.spawned = Math.max(0, this.spawned - 1);
  }

  private lose(): void {
    this.misses++;
    this.hud.hearts = Math.max(0, this.hud.hearts - 1);
    this.c.sfx.oops();
    if (this.hud.hearts === 0 && this.lostT < 0 && this.wonT < 0) {
      this.lostT = 0;
      this.pending = [];
    }
  }

  private chitter(): void {
    for (let i = 0; i < 3; i++) this.c.sfx.chime(14 + (i % 2), { gain: 0.04, length: 0.08, delay: i * 0.06 });
  }

  /** "Cu-ckoo": a falling third. */
  private coo(d: Door): void {
    this.c.sfx.chime(9, { gain: 0.12, length: 0.25 });
    this.c.sfx.chime(7, { gain: 0.12, length: 0.35, delay: 0.18 });
    if (d.guest && d.guest.t < 0.8) this.say("Cuckoo!", d.def.x, d.def.y - 150, "200,225,255");
  }

  private say(text: string, x: number, y: number, colour: string): void {
    this.words.push({ text, x, y, t: 0, colour });
  }

  stars(): number {
    return this.misses === 0 ? 3 : this.misses <= 2 ? 2 : 1;
  }

  /** The brother whose turn it is points his Cutter or lantern at the door he last flashed, or the next squirrel. */
  private poseBoys(dt: number): void {
    let target = this.beam ? this.doors[this.beam.k].def : null;
    if (!target) {
      const out = this.doors.filter((d) => d.guest?.phase === "out" && d.guest.kind !== "cuckoo").sort((p, q) => q.guest!.t - p.guest!.t);
      target = out[0]?.def ?? null;
    }
    if (target) {
      this.aim.x = damp(this.aim.x, target.x, 10, dt);
      this.aim.y = damp(this.aim.y, target.y, 10, dt);
    }
    this.raise = damp(this.raise, this.pushT > 0 ? 1 : 0.5, this.pushT > 0 ? 18 : 4, dt);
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
      const flash = this.beam ? this.doors[this.beam.k].flash : 0;
      rig.rim = active && flash > 0.02 && target ? { at: target, colour: "rgba(255,214,140,0.95)", strength: flash * 0.6 } : null;
    }
  }

  // --- drawing -------------------------------------------------------------------------------------------------------

  draw(g: CanvasRenderingContext2D): void {
    const a = this.c.art;
    drawCover(g, a.backdrop);
    g.fillStyle = "rgba(14,8,2,0.35)";
    g.fillRect(0, 0, W, 1080);
    this.drawLantern(g);
    this.drawClock(g);
    for (const [k, d] of this.doors.entries()) this.drawDoor(g, d, k);
    this.drawFlights(g);
    this.drawBeam(g);
    for (const p of ["tristan", "henry"] as Player[]) if (p !== this.c.player) this.boys[p].draw(g);
    this.boys[this.c.player].draw(g);
    this.fx.draw(g, false);
    this.fx.draw(g, true);
    this.drawShard(g);
    this.drawWords(g);
    g.drawImage(a.vignette, 0, 0);
  }

  /** The great clock's face between the two sets of doors; its hands stick when an acorn gets in. */
  private drawClock(g: CanvasRenderingContext2D): void {
    const a = this.c.art;
    const shake = this.jam > 0 ? Math.sin(this.time * 70) * 4 * this.jam : 0;
    g.drawImage(a.face, CLOCK.x - CLOCK.r - 16 + shake, CLOCK.y - CLOCK.r - 16, (CLOCK.r + 16) * 2, (CLOCK.r + 16) * 2);
    const won = this.wonT >= 0 ? Math.min(1, this.wonT) : 0;
    g.save();
    g.translate(CLOCK.x + shake, CLOCK.y);
    g.lineCap = "round";
    g.strokeStyle = "#2a1a0c";
    for (const [len, w, ang] of [[CLOCK.r * 0.5, 9, this.hands / 12], [CLOCK.r * 0.78, 6, this.hands]] as const) {
      g.lineWidth = w;
      g.beginPath();
      g.moveTo(0, 0);
      g.lineTo(Math.sin(ang) * len, -Math.cos(ang) * len);
      g.stroke();
    }
    g.fillStyle = "#c9a24e";
    g.beginPath();
    g.arc(0, 0, 10, 0, Math.PI * 2);
    g.fill();
    g.restore();
    if (won > 0) {
      g.save();
      g.globalCompositeOperation = "lighter";
      g.globalAlpha = won * 0.8;
      g.drawImage(a.warm, CLOCK.x - 220, CLOCK.y - 220, 440, 440);
      g.restore();
    }
  }

  private drawDoor(g: CanvasRenderingContext2D, d: Door, k: number): void {
    const a = this.c.art;
    const locked = !this.usable(k);
    const sx = d.shake > 0 ? Math.sin(this.time * 60) * 5 * d.shake : 0;
    const x = d.def.x + sx, y = d.def.y;
    g.save();
    if (locked) g.globalAlpha = 0.55;
    g.drawImage(a.house, x - HOUSE.ox, y - HOUSE.oy, HOUSE.w, HOUSE.h);
    g.restore();
    // what's inside, clipped to the arch
    if (d.guest && d.open > 0.05) {
      g.save();
      arch(g, x, y);
      g.clip();
      this.drawGuest(g, d.guest, x, y);
      g.restore();
    }
    // the two leaves swing out toward us and fold back against the frame
    const theta = d.open * 2;
    const half = OPEN.w / 2;
    for (const side of [-1, 1]) {
      const hinge = x + side * half;
      const width = half * Math.cos(theta);
      const shade = Math.max(0, Math.sin(theta)) * 0.55;
      g.save();
      g.translate(hinge, y);
      g.scale(-side * width / half || 0.001, 1);
      g.drawImage(a.leaf, 0, -OPEN.h / 2, half, OPEN.h);
      if (shade > 0.01) {
        g.fillStyle = `rgba(10,5,0,${shade})`;
        g.fillRect(0, -OPEN.h / 2, half, OPEN.h);
      }
      g.restore();
    }
    if (locked) {
      // a brass bar across the closed doors
      g.save();
      g.fillStyle = "rgba(150,120,70,0.9)";
      g.strokeStyle = "rgba(40,25,10,0.9)";
      g.lineWidth = 3;
      g.beginPath();
      g.roundRect(x - half - 12, y - 8, OPEN.w + 24, 16, 6);
      g.fill();
      g.stroke();
      g.restore();
    }
    for (const [amount, img] of [[d.flash, a.warm], [d.missFlash * 0.8, a.red]] as const) {
      if (amount <= 0) continue;
      g.save();
      g.globalCompositeOperation = "lighter";
      g.globalAlpha = amount;
      g.drawImage(img, x - 130, y - 130, 260, 260);
      g.restore();
    }
    if (!locked) this.drawBadge(g, d.def, x, y + 112);
  }

  private drawGuest(g: CanvasRenderingContext2D, guest: Guest, x: number, y: number): void {
    const a = this.c.art;
    const base = y + OPEN.h / 2;
    if (guest.kind === "cuckoo") {
      // slides out on its spring, bobs as it sings, slides back
      let out = guest.phase === "out" ? easeBack(clamp(guest.t / 0.28, 0, 1)) : guest.phase === "ruffled" ? 1 - easeOut(clamp(guest.t / 0.5, 0, 1)) : 1 - clamp(guest.t / 0.25, 0, 1);
      out = Math.max(0, out);
      const bob = guest.phase === "out" ? Math.sin(guest.t * 11.4) * 6 : 0;
      const ruffle = guest.phase === "ruffled" ? Math.sin(guest.t * 50) * 0.12 * (1 - guest.t / 0.7) : 0;
      drawCentred(g, a.cuckoo, x, base - 10 - out * 58 + bob, 92 * (0.7 + 0.3 * out), { rot: ruffle, sx: 1 + ruffle });
      return;
    }
    const img = guest.phase === "shooed" ? a.squirrelStartled : guest.carry === "shard" ? a.squirrelShard : a.squirrel;
    let up: number, rot = 0, scale = 1;
    if (guest.phase === "out") {
      const full = guest.kind === "peek" ? 0.5 : 1;
      const rise = easeBack(clamp(guest.t / 0.2, 0, 1)) * full;
      up = rise + (guest.kind === "squirrel" ? Math.sin(guest.t * 7) * 0.03 : 0);
      // he leans toward the gears as his time runs out
      if (guest.kind === "squirrel") rot = clamp((guest.t - guest.stay * 0.6) / (guest.stay * 0.4), 0, 1) * Math.sin(guest.t * 30) * 0.08;
    } else if (guest.phase === "shooed") {
      const t = guest.t / 0.6;
      up = 1 + Math.sin(Math.min(1, t * 2) * Math.PI) * 0.2 - easeOut(clamp(t * 1.4 - 0.3, 0, 1)) * 1.1;
      rot = -t * 2.4;
      scale = 1 - t * 0.35;
    } else if (guest.phase === "steal") {
      up = 1;
      rot = Math.sin((guest.t / 0.55) * Math.PI) * 0.25;
    } else {
      up = (guest.kind === "peek" ? 0.5 : 1) * (1 - clamp(guest.t / 0.25, 0, 1));
    }
    const h = 128 * scale;
    drawCentred(g, img, x, base + h * 0.5 + 6 - up * 112, h, { rot });
  }

  private drawBadge(g: CanvasRenderingContext2D, def: DoorDef, x: number, y: number): void {
    g.save();
    g.fillStyle = `rgba(${def.colour},0.95)`;
    g.strokeStyle = "rgba(30,20,10,0.85)";
    g.lineWidth = 4;
    g.beginPath();
    g.arc(x, y, 26, 0, Math.PI * 2);
    g.fill();
    g.stroke();
    g.fillStyle = "#fffaf0";
    g.font = def.left ? "700 26px Alegreya Variable, serif" : "700 32px Cinzel Variable, serif";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText(def.label, x, y + 2);
    if (!this.padSeen && !this.touch) {
      g.font = "600 22px Alegreya Variable, serif";
      g.strokeStyle = "rgba(20,12,4,0.85)";
      g.lineWidth = 5;
      g.strokeText(def.key, x + 52, y + 2);
      g.fillStyle = "#f3e6c4";
      g.fillText(def.key, x + 52, y + 2);
    }
    g.restore();
  }

  /** Acorns: one falling from a shooed squirrel, or one flying into the clock's works. */
  private drawFlights(g: CanvasRenderingContext2D): void {
    for (const f of this.flights) {
      const t = f.t / 0.7;
      if (f.shard) continue;
      const steal = this.doors.some((d) => d.guest?.phase === "steal" && Math.hypot(d.def.x - f.from.x, d.def.y - f.from.y) < 2);
      let x: number, y: number;
      if (steal) {
        x = lerp(f.from.x, CLOCK.x, easeOut(t));
        y = lerp(f.from.y, CLOCK.y, t) - Math.sin(t * Math.PI) * 120;
      } else {
        x = f.from.x + t * 40;
        y = f.from.y + t * t * 260;
      }
      drawCentred(g, this.c.art.acorn, x, y, 34, { rot: t * 6, alpha: 1 - Math.max(0, t - 0.8) * 5 });
    }
  }

  /** The shard floats up out of the door and off to the HUD. */
  private drawShard(g: CanvasRenderingContext2D): void {
    if (this.shardT < 0 || this.shardT > 1.2) return;
    const a = this.c.art, t = this.shardT / 1.2;
    const x = this.shardFrom.x, y = this.shardFrom.y - easeOut(t) * 180;
    g.save();
    g.globalAlpha = 1 - Math.max(0, t - 0.7) / 0.3;
    g.globalCompositeOperation = "lighter";
    g.drawImage(a.shardGlow, x - 70, y - 70, 140, 140);
    g.globalCompositeOperation = "source-over";
    g.drawImage(a.shard, x - 34, y - 34, 68, 68);
    g.restore();
  }

  private drawBeam(g: CanvasRenderingContext2D): void {
    if (!this.beam) return;
    const rig = this.boys[this.c.player];
    const from = rig.tip.x || rig.tip.y ? rig.tip : rig.shoulders[1];
    const to = this.doors[this.beam.k].def;
    const t = this.beam.t / 0.35;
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
      g.font = `700 ${Math.round(46 + 8 * (1 - t))}px Cinzel Variable, serif`;
      g.lineWidth = 8;
      g.strokeStyle = "rgba(20,12,4,0.85)";
      g.strokeText(w.text, w.x, w.y - t * 50);
      g.fillStyle = `rgb(${w.colour})`;
      g.fillText(w.text, w.x, w.y - t * 50);
    }
    g.restore();
  }

  private drawLantern(g: CanvasRenderingContext2D): void {
    const a = this.c.art;
    const light = clamp((this.c.cleared + Math.min(1, this.shooed / this.stage.shoo)) / this.c.levels, 0, 1);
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

/** The door's opening: straight sides and a round top. */
function arch(g: CanvasRenderingContext2D, x: number, y: number): void {
  const hw = OPEN.w / 2, top = y - OPEN.h / 2 + hw;
  g.beginPath();
  g.moveTo(x - hw, y + OPEN.h / 2);
  g.lineTo(x - hw, top);
  g.arc(x, top, hw, Math.PI, 0);
  g.lineTo(x + hw, y + OPEN.h / 2);
  g.closePath();
}

// --- stand-in pictures, drawn once (real art replaces each one when it's in) -----------------------------------------

function drawHouse(): HTMLCanvasElement {
  const c = canvas(HOUSE.w, HOUSE.h), g = c.getContext("2d")!;
  const x = HOUSE.ox, y = HOUSE.oy;
  // roof
  g.fillStyle = "#4a2c16";
  g.strokeStyle = "#2a170a";
  g.lineWidth = 4;
  g.beginPath();
  g.moveTo(6, y - 58);
  g.lineTo(x, 4);
  g.lineTo(HOUSE.w - 6, y - 58);
  g.closePath();
  g.fill();
  g.stroke();
  // carved trim on the roof edge
  g.strokeStyle = "#c9a24e";
  g.lineWidth = 3;
  g.beginPath();
  g.moveTo(18, y - 62);
  g.lineTo(x, 16);
  g.lineTo(HOUSE.w - 18, y - 62);
  g.stroke();
  // the front
  const body = g.createLinearGradient(0, y - 60, 0, HOUSE.h);
  body.addColorStop(0, "#7a4a24");
  body.addColorStop(1, "#4e2e14");
  g.fillStyle = body;
  g.strokeStyle = "#2a170a";
  g.lineWidth = 4;
  g.beginPath();
  g.roundRect(14, y - 62, HOUSE.w - 28, HOUSE.h - (y - 62) - 22, 6);
  g.fill();
  g.stroke();
  // the hollow behind the doors
  const hollow = g.createRadialGradient(x, y + 10, 10, x, y, OPEN.h * 0.7);
  hollow.addColorStop(0, "#2a1a10");
  hollow.addColorStop(1, "#0c0704");
  g.fillStyle = hollow;
  arch(g, x, y);
  g.fill();
  g.strokeStyle = "#c9a24e";
  g.lineWidth = 5;
  g.stroke();
  // the little perch under the door
  g.fillStyle = "#8a5a2c";
  g.strokeStyle = "#2a170a";
  g.lineWidth = 3;
  g.beginPath();
  g.roundRect(x - OPEN.w / 2 - 14, y + OPEN.h / 2 - 2, OPEN.w + 28, 14, 4);
  g.fill();
  g.stroke();
  return c;
}

function drawLeaf(): HTMLCanvasElement {
  const w = OPEN.w / 2, h = OPEN.h;
  const c = canvas(w, h), g = c.getContext("2d")!;
  // the leaf hinges at x = 0 (its outer edge); the arch top is cut from its far side
  g.save();
  g.translate(w, 0);
  g.scale(-1, 1);
  g.beginPath();
  g.moveTo(0, h);
  g.lineTo(0, w);
  g.arc(w, w, w, Math.PI, Math.PI * 1.5);
  g.lineTo(w, h);
  g.closePath();
  g.restore();
  const wood = g.createLinearGradient(0, 0, w, 0);
  wood.addColorStop(0, "#8e5a2c");
  wood.addColorStop(1, "#6e4220");
  g.fillStyle = wood;
  g.fill();
  g.strokeStyle = "#2a170a";
  g.lineWidth = 3;
  g.stroke();
  g.strokeStyle = "rgba(40,22,8,0.5)";
  g.lineWidth = 2;
  for (const px of [w * 0.35, w * 0.7]) {
    g.beginPath();
    g.moveTo(px, 14);
    g.lineTo(px, h - 4);
    g.stroke();
  }
  // the knob, near the middle edge
  g.fillStyle = "#d9b25e";
  g.beginPath();
  g.arc(w - 10, h * 0.6, 5, 0, Math.PI * 2);
  g.fill();
  return c;
}

function drawFace(r: number): HTMLCanvasElement {
  const s = (r + 16) * 2, c = canvas(s, s), g = c.getContext("2d")!;
  const m = s / 2;
  g.fillStyle = "#3a2410";
  g.beginPath();
  g.arc(m, m, r + 14, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = "#c9a24e";
  g.lineWidth = 6;
  g.stroke();
  const face = g.createRadialGradient(m, m - 20, 10, m, m, r);
  face.addColorStop(0, "#f6ead0");
  face.addColorStop(1, "#d8c49c");
  g.fillStyle = face;
  g.beginPath();
  g.arc(m, m, r, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = "#3a2410";
  for (let i = 0; i < 12; i++) {
    const ang = (i / 12) * Math.PI * 2;
    const big = i % 3 === 0;
    g.save();
    g.translate(m + Math.sin(ang) * (r - 16), m - Math.cos(ang) * (r - 16));
    g.rotate(ang);
    g.fillRect(-(big ? 4 : 2), -(big ? 12 : 7), big ? 8 : 4, big ? 24 : 14);
    g.restore();
  }
  return c;
}

/** A plump squirrel sitting up, holding an acorn or a shard (or with his paws up, startled). */
function drawSquirrel(hold: "acorn" | "shard" | "startled", acorn: Img, shardImg: Img): HTMLCanvasElement {
  const c = canvas(150, 160), g = c.getContext("2d")!;
  const fur = "#a0602c", dark = "#6e3e18", belly = "#e8c89a";
  // tail, a big curl behind
  g.fillStyle = dark;
  g.beginPath();
  g.ellipse(112, 70, 30, 58, 0.25, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = fur;
  g.beginPath();
  g.ellipse(108, 66, 22, 50, 0.25, 0, Math.PI * 2);
  g.fill();
  // body
  g.fillStyle = fur;
  g.beginPath();
  g.ellipse(70, 112, 38, 46, 0, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = belly;
  g.beginPath();
  g.ellipse(64, 118, 22, 34, 0, 0, Math.PI * 2);
  g.fill();
  // head
  g.fillStyle = fur;
  g.beginPath();
  g.ellipse(62, 52, 30, 27, 0, 0, Math.PI * 2);
  g.fill();
  for (const ex of [44, 74]) {
    g.beginPath();
    g.moveTo(ex - 8, 34);
    g.lineTo(ex, 12);
    g.lineTo(ex + 9, 32);
    g.closePath();
    g.fill();
  }
  g.fillStyle = belly;
  g.beginPath();
  g.ellipse(52, 62, 14, 11, 0, 0, Math.PI * 2);
  g.fill();
  // eyes: round and wide when startled, bright and cheeky otherwise
  g.fillStyle = "#1a0d04";
  const wide = hold === "startled";
  for (const ex of [48, 70]) {
    g.beginPath();
    g.arc(ex, 46, wide ? 7 : 5, 0, Math.PI * 2);
    g.fill();
  }
  g.fillStyle = "#fff";
  for (const ex of [49, 71]) {
    g.beginPath();
    g.arc(ex + 1.5, 44, 1.8, 0, Math.PI * 2);
    g.fill();
  }
  g.fillStyle = "#3a1e0a";
  g.beginPath();
  g.arc(46, 60, 3.5, 0, Math.PI * 2);
  g.fill();
  if (wide) {
    g.beginPath();
    g.ellipse(52, 70, 4, 5, 0, 0, Math.PI * 2);
    g.fill();
  }
  // paws: up in the air, or clutching what he carries
  g.fillStyle = dark;
  if (hold === "startled") {
    for (const px of [34, 88]) {
      g.beginPath();
      g.ellipse(px, 70, 7, 14, px < 60 ? -0.5 : 0.5, 0, Math.PI * 2);
      g.fill();
    }
  } else {
    g.drawImage(hold === "shard" ? shardImg : acorn, hold === "shard" ? 34 : 40, hold === "shard" ? 66 : 74, hold === "shard" ? 44 : 34, hold === "shard" ? 44 : 34);
    for (const px of [44, 68]) {
      g.beginPath();
      g.ellipse(px, 92, 8, 6, 0, 0, Math.PI * 2);
      g.fill();
    }
  }
  return c;
}

function drawCuckoo(): HTMLCanvasElement {
  const c = canvas(130, 100), g = c.getContext("2d")!;
  // a carved wooden bird on its spring, painted soft blue
  g.fillStyle = "#6a86a8";
  g.beginPath();
  g.ellipse(66, 58, 40, 28, -0.15, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = "#4e6a8c";
  g.beginPath();
  g.ellipse(80, 60, 26, 14, -0.3, 0, Math.PI * 2);
  g.fill();
  g.beginPath();
  g.moveTo(100, 54);
  g.lineTo(128, 40);
  g.lineTo(124, 62);
  g.closePath();
  g.fill();
  g.fillStyle = "#6a86a8";
  g.beginPath();
  g.arc(36, 40, 22, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = "#e6c9a0";
  g.beginPath();
  g.ellipse(52, 70, 18, 12, -0.2, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = "#e89a3c";
  g.beginPath();
  g.moveTo(16, 34);
  g.lineTo(0, 30);
  g.lineTo(4, 42);
  g.lineTo(18, 44);
  g.closePath();
  g.fill();
  g.fillStyle = "#1a0d04";
  g.beginPath();
  g.arc(30, 36, 3.6, 0, Math.PI * 2);
  g.fill();
  return c;
}

function drawAcorn(): HTMLCanvasElement {
  const c = canvas(48, 56), g = c.getContext("2d")!;
  g.fillStyle = "#b8742c";
  g.beginPath();
  g.ellipse(24, 34, 16, 19, 0, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = "#6a4420";
  g.beginPath();
  g.ellipse(24, 20, 20, 10, 0, 0, Math.PI * 2);
  g.fill();
  g.fillRect(22, 4, 4, 10);
  g.fillStyle = "rgba(255,235,200,0.4)";
  g.beginPath();
  g.ellipse(18, 34, 4, 8, -0.3, 0, Math.PI * 2);
  g.fill();
  return c;
}

function standIn(w: number, h: number, colour: string): HTMLCanvasElement {
  const c = canvas(w, h);
  const g = c.getContext("2d")!;
  g.fillStyle = colour;
  g.fillRect(0, 0, w, h);
  return c;
}

export const cuckooChaos: MinigameDef<Art> = {
  id: "cuckoo_chaos",
  title: "Cuckoo Chaos",
  place: "The Clocktower · Dad",
  levels: STAGES.length,
  storyLevels: STORY_STAGES,
  touchPad: "stickFaces",
  levelName: (i) => `Hour ${i + 1}`,
  goal: (i) => (STAGES[i] ? `${STAGES[i].name}. ${STAGES[i].goal} Shoo ${STAGES[i].shoo} squirrels.` : "Shoo the squirrels out of the clock."),
  hint: () => "Watch for the tail, then press the button under that door. The blue bird is the clock's cuckoo: let it sing.",
  controls: (i) => [
    ["A B X Y", "flash the door with that button"],
    ...(((STAGES[i]?.doors ?? 4) === 8 ? [["◀ ▲ ▼ ▶", "flash the left doors"]] : []) as [string, string][]),
  ],
  doneText: "Every squirrel is shooed, the acorns are out of the gears, and the cuckoo sings the hour in peace!",
  music: ["arcade", "game_cuckoo_chaos_2", "game_book_catch_2"],

  async load(image) {
    const want = (name: string) => image(`minigames/cuckoo_chaos/${name}`).then((img) => (img ? trimmed(img) : null));
    const [backdrop, stopped, lit, squirrelArt, shardArt, startledArt, cuckooArt, acornArt] = await Promise.all([
      image("minigames/clocktower/interior"),
      image("minigames/shared/lantern_time_stopped"),
      image("minigames/shared/lantern_time_lit"),
      want("squirrel"),
      want("squirrel_shard"),
      want("squirrel_startled"),
      want("cuckoo"),
      want("acorn"),
    ]);
    const [tristan, henry] = await Promise.all([loadBoy(image, "tristan"), loadBoy(image, "henry")]);
    const acorn = acornArt ?? drawAcorn();
    const shardImg = shard();
    const squirrel = squirrelArt ?? drawSquirrel("acorn", acorn, shardImg);
    const icon = canvas(80, 80);
    icon.getContext("2d")!.drawImage(squirrel, 0, 0, 80, 80 * (squirrel.height / squirrel.width));
    return {
      backdrop: backdrop ?? standIn(1920, 1080, "#3a2a18"),
      house: drawHouse(),
      leaf: drawLeaf(),
      face: drawFace(CLOCK.r),
      squirrel,
      squirrelShard: shardArt ?? drawSquirrel("shard", acorn, shardImg),
      squirrelStartled: startledArt ?? drawSquirrel("startled", acorn, shardImg),
      cuckoo: cuckooArt ?? drawCuckoo(),
      acorn,
      lanternStopped: stopped ? trimmed(stopped) : standIn(120, 240, "#8a7a5a"),
      lanternLit: lit ? trimmed(lit) : standIn(120, 240, "#f0d08a"),
      boys: { tristan, henry },
      spark: twinkle("255,214,130"),
      puff: softLight("rgba(200,190,170,0.6)", 64),
      warm: softLight("rgba(255,200,120,0.85)", 128),
      red: softLight("rgba(235,70,50,0.9)", 128),
      shard: shardImg,
      shardGlow: softLight("rgba(255,240,190,0.9)", 128),
      vignette: vignette(0.4),
      icon: icon.toDataURL(),
    };
  },

  level: (context) => new Cuckoo(context),
};
