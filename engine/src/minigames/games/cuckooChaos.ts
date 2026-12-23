// Cuckoo Chaos (Region 4, the Clocktower). The great clock's little doors keep popping open: cheeky squirrels have
// moved into the works and are stuffing acorns into the gears. Each door has a button, laid out the way the buttons
// sit on the pad: A B X Y in a diamond on the right (FACES in framework/input.ts), and (from the fourth level) the d-pad's four on the left. Flash a
// squirrel with its door's button before it pushes its acorn in. Leave the clock's own cuckoo bird alone, though: it is
// only singing the hour. Later levels open two doors at once, and some squirrels peek out at one door and pop up at
// another. The hours themselves are in cuckooHours.ts.

import { loadClips, type Clips } from "../framework/clips";
import { canvas, clamp, damp, drawCentred, drawCover, easeBack, easeInOut, easeOut, lerp, Particles, pick, rand, shard, softLight, trimmed, twinkle, vignette, W, type Img } from "../framework/draw";
import { FACE_KEYS, FACES, type Button, type Input, type Spot } from "../framework/input";
import type { Hud, Level, LevelContext, MinigameDef, Player } from "../framework/types";
import { restored } from "../framework/progress";
import { BoyRig, scaleForHeight, type BoyArt, type BoyDef } from "../rig/boy";
import { loadBoy } from "../rig/boyDef";
import { HOURS, STORY_HOURS, type Hour } from "./cuckooHours";
import { LightBoy, loadLightBoy, type LightBoyArt } from "../rig/lightBoy";

// --- the doors -------------------------------------------------------------------------------------------------------

/** The doorway's middle; the house around it is drawn from the cached picture. */
interface DoorDef {
  button: Button;
  x: number;
  y: number;
  /** Badge colour (one for each spot of the faces, brass for the d-pad) and what it says. */
  colour: string;
  label: string;
  key: string;
  /** The d-pad doors, closed until the fourth level. */
  left: boolean;
}

/** A right-hand door, with the button the pad has at that spot. */
const face = (spot: Spot, x: number, y: number, colour: string): DoorDef => {
  const button = FACES[spot];
  return { button, x, y, colour, label: button.toUpperCase(), key: FACE_KEYS[button], left: false };
};

const DOORS: DoorDef[] = [
  face("top", 1300, 350, "255,210,100"),
  face("left", 1060, 562, "110,180,255"),
  face("right", 1540, 562, "255,110,90"),
  face("bottom", 1300, 774, "120,230,120"),
  { button: "up", x: 590, y: 350, colour: "214,176,104", label: "▲", key: "↑", left: true },
  { button: "left", x: 350, y: 562, colour: "214,176,104", label: "◀", key: "←", left: true },
  { button: "right", x: 830, y: 562, colour: "214,176,104", label: "▶", key: "→", left: true },
  { button: "down", x: 590, y: 774, colour: "214,176,104", label: "▼", key: "↓", left: true },
];

/** The most room a clock house may take, in screen pixels. The picture sets the shape. */
const HOUSE = { w: 228, h: 292 };
/** The clock's works between the two sets of doors: gears that turn, and stick when an acorn gets in. */
const WORKS = { x: 945, y: 236 };
/** How big the painted gears are drawn (both are cut to the same square), and their teeth. */
const GEAR = { size: 230, large: 20, medium: 15, reach: 164 };
const LANTERN = { x: 1790, y: 300, h: 260 };
const GROUND = 1062;
const STAND: Record<Player, { x: number; height: number }> = { tristan: { x: 150, height: 290 }, henry: { x: 320, height: 275 } };
/** The newer boys stand one on each side, so a lunge or the long Cutter never crosses the other brother. */
const LIGHT_STAND: Record<Player, { x: number; height: number }> = { tristan: { x: 130, height: 300 }, henry: { x: 1770, height: 285 } };

// --- the levels ------------------------------------------------------------------------------------------------------

/** The doors in the order a clock's hand passes them: the right four, then the left four. */
const ROUND = [0, 2, 3, 1, 4, 6, 7, 5];
/** The door with the same place on the other side. */
const mirrorOf = (k: number) => (k + 4) % 8;
const COUNT_IN = 1.3;
/** The cuckoo comes through the doorway this far along its rails: behind the frame before, in front of it after. */
const AT_SILL = 0.4;
/** How wide the cuckoo's picture is when it is right out, in doorways. */
const CUCKOO_WIDE = 1.32;
/** The throw, in seconds: he winds up, the acorn leaves his paw, he turns back, he is inside again. */
const THROW = { wind: 0.12, go: 0.46, back: 0.74, done: 0.98 };
/** Seconds an acorn is in the air. */
const FLIGHT = 0.7;
/** Where his throwing paw is in the throw picture, from the middle of his feet, and the acorn's height: in picture heights. */
const PAW = { x: -0.53, y: -0.69, size: 0.29 };
/** How far up a peeking squirrel comes: to his whiskers. */
const PEEK = 0.62;
/** After a flash at an empty door the lantern needs a moment, so mashing every button doesn't work. */
const FIZZLE = 0.28;

// --- art ---------------------------------------------------------------------------------------------------------------

interface Art {
  backdrop: Img;
  /** How much the backdrop is dimmed: the clock wall is painted dark already. */
  dim: number;
  house: House;
  gearLarge: Img;
  gearMedium: Img;
  gearLargeShade: Img;
  gearMediumShade: Img;
  squirrel: Img;
  squirrelShard: Img;
  squirrelStartled: Img;
  /** The throw: ready, wound up with the acorn behind his head, and just after it has left his paw; each with its soft shadow, and how far across his feet are. */
  throwing: Record<"ready" | "windup" | "thrown", { img: Img; shade: Img; feet: number }>;
  /** The clock's bird on its sled; a dark copy for when it is inside, and its soft shadow. */
  cuckoo: Img;
  cuckooDark: Img;
  cuckooShade: Img;
  acorn: Img;
  lanternStopped: Img;
  lanternLit: Img;
  boys: Record<Player, { art: BoyArt; def: BoyDef }>;
  /** The newer painted boys; used when both have all their pictures. */
  lightBoys: Record<Player, LightBoyArt> | null;
  spark: Img;
  puff: Img;
  warm: Img;
  /** The soft shadow under a squirrel's feet. */
  contact: Img;
  red: Img;
  badges: Img[];
  shard: Img;
  shardGlow: Img;
  vignette: Img;
  clips: Clips;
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
  /** What he holds; nothing once he has thrown it. */
  carry: "acorn" | "shard" | "none";
  /** Peekers: the door they pop up at next, and how many more peeks they take first. */
  next: number;
  more: number;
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
  /** Thrown into the works, rather than dropped. */
  steal: boolean;
  /** How tall it is as it leaves him. */
  size: number;
  from: { x: number; y: number };
  t: number;
  shard: boolean;
}

class Cuckoo implements Level {
  hud: Hud;
  state: Level["state"] = "playing";
  shards = 0;

  private stage: Hour;
  private doors: Door[];
  private time = 0;
  private next = COUNT_IN;
  private shooed = 0;
  private spawned = 0;
  private misses = 0;
  private fizzle = 0;
  private pending: { door: number; at: number; carry: Guest["carry"]; peeks: number }[] = [];
  /** Which way the doors have got to, for the hours that open them in an order. */
  private at = -1;
  private stayK: number;
  private gapK: number;
  private shardAt: number;
  private words: Word[] = [];
  private flights: Flight[] = [];
  private fx = new Particles();
  private boys: Record<Player, BoyRig>;
  private lightBoys: Record<Player, LightBoy> | null = null;
  private aim = { x: 1290, y: 560 };
  private raise = 0;
  private pushT = 0;
  private sway = { t: 0, v: 0 };
  private beam: { k: number; t: number } | null = null;
  private jam = 0;
  private turn = 0;
  private wonT = -1;
  private lostT = -1;
  private shardT = -1;
  private shardFrom = { x: 0, y: 0 };
  private padSeen = false;
  private touch = typeof matchMedia !== "undefined" && matchMedia("(pointer: coarse)").matches;

  constructor(private c: LevelContext<Art>) {
    this.stage = HOURS[Math.min(c.level, HOURS.length - 1)];
    this.stayK = c.easy ? 1.45 : 1;
    this.gapK = c.easy ? 1.25 : 1;
    this.doors = DOORS.map((def) => ({ def, open: 0, guest: null, flash: 0, missFlash: 0, shake: 0 }));
    const hearts = c.easy ? 5 : 3;
    this.hud = { hearts, heartsMax: hearts, progress: 0, goal: this.stage.shoo, icons: [c.art.icon], active: -1, note: "" };
    this.boys = { tristan: this.makeBoy("tristan"), henry: this.makeBoy("henry") };
    const light = c.art.lightBoys;
    if (light) this.lightBoys = { tristan: new LightBoy(light.tristan, { ...LIGHT_STAND.tristan, ground: GROUND - 8 }), henry: new LightBoy(light.henry, { ...LIGHT_STAND.henry, ground: GROUND - 8 }) };
    // one squirrel in the second half has a light shard instead of an acorn
    this.shardAt = Math.floor(this.stage.shoo * rand(0.45, 0.75));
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
    return DOORS[k].left ? this.stage.doors === 8 : !this.stage.leftOnly;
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
        if (!this.doors[p.door].guest) this.pop(p.door, p.carry, p.peeks);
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
        } else if (g.phase === "steal" && g.t > THROW.done) { g.phase = "leave"; g.t = 0; g.carry = "none"; }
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

    this.flights = this.flights.filter((f) => {
      f.t += dt;
      if (f.t < FLIGHT) return true;
      if (f.steal) this.jamGears();
      return false;
    });
    this.words = this.words.filter((w) => (w.t += dt) < 1.1);
    this.pushT = Math.max(0, this.pushT - dt);
    if (this.beam) { this.beam.t += dt; if (this.beam.t > 0.35) this.beam = null; }
    if (this.shardT >= 0) this.shardT += dt;
    this.jam = Math.max(0, this.jam - dt);
    this.turn += dt * (this.jam > 0 || this.lostT >= 0 ? 0 : 0.35 + Math.max(0, this.wonT) * 0.8);
    this.poseBoys(dt);
    this.fx.update(dt);

    this.hud.progress = Math.min(this.shooed, this.stage.shoo);
    this.hud.note = this.stage.leftOnly ? "◀▲▼▶ left doors" : this.stage.doors === 8 ? "◀▲▼▶ left doors · A B X Y right doors" : "";
    if (this.wonT < 0 && this.shooed >= this.stage.shoo) {
      this.wonT = 0;
      this.pending = [];
      this.c.sfx.fanfare();
      for (const d of this.doors) if (d.guest && d.guest.phase === "out") { d.guest.phase = "leave"; d.guest.t = 0; }
      this.fx.burst(WORKS.x, WORKS.y, this.c.art.spark, { count: 30, speed: 420, size: 44, life: 1.1, gravity: -20 });
      this.fx.clip(this.c.art.clips.clock, WORKS.x, WORKS.y, 460);
      [[430, 250, 0.5], [1460, 250, 0.8]].forEach(([x, y, delay]) => this.fx.clip(this.c.art.clips.firework_gold, x, y, 440, { delay }));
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
    return { kind, phase: "out", t: 0, age: 0, stay, carry, next: -1, more: 0 };
  }

  /** A squirrel turns up at a door: only peeking if he still has peeks to take. */
  private pop(k: number, carry: Guest["carry"], peeks: number): void {
    const elsewhere = this.free().filter((o) => o !== k);
    const g = this.guest(peeks > 0 && elsewhere.length ? "peek" : "squirrel", carry);
    if (g.kind === "peek") {
      g.next = pick(elsewhere);
      g.more = peeks - 1;
    }
    this.doors[k].guest = g;
  }

  /** The next door to open, out of the free ones. `first` is the one opened just before it, in the same moment. */
  private choose(open: number[], first: number): number {
    const { order } = this.stage;
    if (order === "round") {
      const ring = ROUND.filter((k) => this.usable(k));
      for (let i = 1; i <= ring.length; i++) {
        const at = (this.at + i) % ring.length;
        if (open.includes(ring[at])) { this.at = at; return ring[at]; }
      }
    }
    if (order === "sides") {
      this.at = this.at === 1 ? 0 : 1;
      const side = open.filter((k) => DOORS[k].left === (this.at === 1));
      if (side.length) return pick(side);
    }
    if (order === "mirror") {
      if (first >= 0 && open.includes(mirrorOf(first))) return mirrorOf(first);
      const both = open.filter((k) => open.includes(mirrorOf(k)));
      if (first < 0 && both.length) return pick(both);
    }
    return pick(open);
  }

  /** Open a door, or two or three. Squirrels stop coming once enough are out to finish the level. */
  private spawn(): void {
    const st = this.stage;
    this.next = this.time + rand(st.gap[0], st.gap[1]) * this.gapK;
    const need = st.shoo - this.shooed - this.squirrelsLeft();
    const free = this.free();
    if (!free.length) { this.next = this.time + 0.25; return; }
    if (need > 0 && free.length > 2 && Math.random() < (st.choir ?? 0)) return this.choir(free);
    const roll = Math.random(), triple = st.triple ?? 0;
    const count = Math.min(roll < triple ? 3 : roll < triple + st.pair ? 2 : 1, Math.max(1, need), free.length);
    let last = -1;
    for (let i = 0; i < count; i++) {
      const open = this.free();
      if (!open.length) break;
      const k = (last = this.choose(open, last));
      const cuckoo = this.spawned > 0 && Math.random() < st.cuckoo && !(i > 0 && this.doors.some((d) => d.guest?.kind === "cuckoo"));
      if (cuckoo || need - i <= 0) {
        if (need - i <= 0 && !cuckoo) break;
        this.doors[k].guest = this.guest("cuckoo");
        continue;
      }
      this.squirrel(k);
    }
  }

  private squirrel(k: number): void {
    const carry = this.spawned === this.shardAt && !this.shards ? "shard" : "acorn";
    this.spawned++;
    this.pop(k, carry, Math.random() < this.stage.peek ? this.stage.peeks ?? 1 : 0);
    this.chitter();
  }

  /** Two or three cuckoos sing together, with one squirrel among them. */
  private choir(free: number[]): void {
    const doors = [...free];
    const take = () => doors.splice(Math.floor(Math.random() * doors.length), 1)[0];
    this.squirrel(take());
    for (let n = Math.min(doors.length, Math.random() < 0.5 ? 2 : 3); n > 0; n--) this.doors[take()].guest = this.guest("cuckoo");
  }

  /** A peeker ducks, and pops up at another door a moment later. */
  private duck(k: number): void {
    const g = this.doors[k].guest!;
    g.phase = "leave";
    g.t = 0;
    let to = g.next;
    if (to < 0 || this.doors[to].guest || this.pending.some((p) => p.door === to)) to = pick(this.free().filter((o) => o !== k).concat([k]));
    this.pending.push({ door: to, at: this.time + 0.4, carry: g.carry, peeks: g.more });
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
      this.fx.clip(this.c.art.clips.stars, d.def.x, d.def.y, 330);
      this.say(peek ? "Sharp eyes!" : pick(["Shoo!", "Scram!", "Off you go!", "Shoo!"]), d.def.x, d.def.y - 172, "255,222,140");
      // the acorn (or the shard) drops out as he tumbles back in
      this.flights.push({ from: { x: d.def.x + 18, y: d.def.y + 10 }, t: 0, shard: g.carry === "shard", steal: false, size: 42 });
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
      this.fx.clip(this.c.art.clips.dizzy, d.def.x, d.def.y - 90, 80, { additive: false, alpha: 1 });
      this.say("Not the cuckoo!", d.def.x, d.def.y - 172, "235,95,75");
      this.lose();
    } else {
      // nothing there: a fizzle, and a moment before the lantern is ready again
      this.fizzle = FIZZLE;
      this.c.sfx.whoosh({ gain: 0.05, length: 0.2, from: 900, to: 600 });
      this.fx.burst(d.def.x, d.def.y, this.c.art.puff, { count: 5, speed: 60, size: 40, life: 0.5, gravity: -30 });
    }
  }

  /** Too slow: the squirrel pushes his acorn into the works and the gears stick. */
  private steal(k: number): void {
    const d = this.doors[k], g = d.guest!;
    d.missFlash = 1;
    this.lose();
    // he still has to be shooed... no: he's done, so another one comes to make up the count
    this.spawned = Math.max(0, this.spawned - 1);
    g.t = 0;
    if (g.carry === "shard") {
      // a shard is worth keeping: he ducks back in with it
      g.phase = "leave";
      this.say("He got away!", d.def.x, d.def.y - 172, "255,150,120");
      return;
    }
    g.phase = "steal";
    // the acorn leaves his paw at the end of the throw, and the gears jam when it lands
    const { paw, size } = this.throwPose(THROW.go, d.def.x, d.def.y + this.c.art.house.open.h / 2);
    this.flights.push({ from: paw, t: -THROW.go, shard: false, steal: true, size });
    this.c.sfx.whoosh({ gain: 0.16, length: 0.35, from: 500, to: 1500, delay: THROW.go - 0.08 });
  }

  /** The acorn lands in the works. */
  private jamGears(): void {
    this.jam = 0.9;
    this.c.sfx.thud(0.4);
    this.say("Acorn in the gears!", WORKS.x, WORKS.y + 20, "255,150,120");
    this.fx.burst(WORKS.x, WORKS.y, this.c.art.spark, { count: 10, speed: 300, size: 26, life: 0.45, gravity: 200 });
    this.fx.clip(this.c.art.clips.stars, WORKS.x, WORKS.y, 260);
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
    if (d.guest && d.guest.t < 0.8) this.say("Cuckoo!", d.def.x, d.def.y - 172, "200,225,255");
  }

  private say(text: string, x: number, y: number, colour: string): void {
    this.words.push({ text, x, y, t: 0, colour });
  }

  rest(dt: number): void {
    this.fx.update(dt);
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
    if (this.lightBoys) {
      const flash = this.beam ? this.doors[this.beam.k].flash : 0;
      for (const p of ["tristan", "henry"] as Player[]) {
        const boy = this.lightBoys[p], active = p === this.c.player;
        boy.dim = damp(boy.dim, active ? 0 : 0.5, 6, dt);
        boy.aim = { ...this.aim };
        // between flashes the light stays nearly up, ready for the next one
        boy.raise = active ? 0.7 + this.raise * 0.3 : 0;
        boy.lunging = active && this.pushT > 0;
        boy.lit = active && flash > 0.02 && target ? { at: target, colour: "rgba(255,214,140,0.95)", strength: flash * 0.6 } : null;
        boy.update(dt);
      }
      return;
    }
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
    g.fillStyle = `rgba(14,8,2,${a.dim})`;
    g.fillRect(0, 0, W, 1080);
    this.drawLantern(g);
    this.drawWorks(g);
    for (const [k, d] of this.doors.entries()) this.drawDoor(g, d, k);
    this.drawFlights(g);
    this.drawBeam(g);
    const boys = this.lightBoys ?? this.boys;
    for (const p of ["tristan", "henry"] as Player[]) {
      this.lightBoys?.[p].drawShadow(g);
      if (p !== this.c.player) boys[p].draw(g);
    }
    boys[this.c.player].draw(g);
    this.fx.draw(g, false);
    this.fx.draw(g, true);
    this.drawShard(g);
    this.drawWords(g);
    g.drawImage(a.vignette, 0, 0);
  }

  /** The clock's works between the two sets of doors; they shudder and stick when an acorn gets in. */
  private drawWorks(g: CanvasRenderingContext2D): void {
    const a = this.c.art, deg = Math.PI / 180;
    const x = WORKS.x + (this.jam > 0 ? Math.sin(this.time * 70) * 4 * this.jam : 0), y = WORKS.y;
    const turn = this.turn / deg;
    const pitch = 360 / GEAR.large, small = 360 / GEAR.medium;
    // each small gear is turned so that its gaps meet the big gear's teeth (angles run clockwise from the top)
    const gears = [-113, 113].map((at) => ({
      img: a.gearMedium,
      shade: a.gearMediumShade,
      x: x + Math.sin(at * deg) * GEAR.reach,
      y: y - Math.cos(at * deg) * GEAR.reach,
      rot: at + 180 - small / 2 + (small / pitch) * (at - turn),
    }));
    gears.push({ img: a.gearLarge, shade: a.gearLargeShade, x, y, rot: turn });
    for (const w of gears) drawCentred(g, w.shade, w.x + 7, w.y + 11, GEAR.size, { rot: w.rot * deg, alpha: 0.5 });
    for (const w of gears) drawCentred(g, w.img, w.x, w.y, GEAR.size, { rot: w.rot * deg });
    // a little darker than the doors, which are what to watch
    for (const w of gears) drawCentred(g, w.shade, w.x, w.y, GEAR.size, { rot: w.rot * deg, alpha: 0.28 });
    const won = this.wonT >= 0 ? Math.min(1, this.wonT) : 0;
    for (const [amount, img] of [[won * 0.8, a.warm], [Math.min(1, this.jam) * 0.7, a.red]] as const) {
      if (amount <= 0) continue;
      g.save();
      g.globalCompositeOperation = "lighter";
      g.globalAlpha = amount;
      g.drawImage(img, x - 220, y - 220, 440, 440);
      g.restore();
    }
  }

  private drawDoor(g: CanvasRenderingContext2D, d: Door, k: number): void {
    const a = this.c.art, house = a.house;
    const x = d.def.x + (d.shake > 0 ? Math.sin(this.time * 60) * 5 * d.shake : 0), y = d.def.y;
    if (!this.usable(k)) {
      g.drawImage(house.asleep, x - house.ox, y - house.oy, house.w, house.h);
      return;
    }
    const { w, h } = house.open, half = w / 2;
    if (d.open > 0.05) {
      // the guest stands behind the house's front, so the doorway's own edge trims him
      g.drawImage(house.hollow, x - half, y - h / 2, w, h);
      if (d.guest) {
        g.save();
        g.beginPath();
        g.rect(x - half, y - h / 2, w, h);
        g.clip();
        this.drawGuest(g, d.guest, x, y);
        g.restore();
      }
      g.drawImage(house.gloom, x - half, y - h / 2, w, h);
    }
    g.drawImage(house.front, x - house.ox, y - house.oy, house.w, house.h);
    // the two leaves swing out toward us and fold back against the frame
    const theta = d.open * 2, shade = Math.max(0, Math.sin(theta)) * 0.55;
    const wide = half + house.hinge;
    for (const [side, leaf] of house.leaves.entries()) {
      g.save();
      g.translate(x + (side ? half : -half), y - h / 2);
      g.scale(Math.cos(theta) || 0.001, 1);
      g.drawImage(leaf.lit, side ? -half : -house.hinge, 0, wide, h);
      if (shade > 0.01) {
        g.globalAlpha = shade;
        g.drawImage(leaf.dark, side ? -half : -house.hinge, 0, wide, h);
      }
      g.restore();
    }
    if (d.guest?.kind === "cuckoo") {
      const z = cuckooReach(d.guest);
      if (z >= AT_SILL) this.drawCuckoo(g, d.guest, z, x, y + h / 2);
    }
    for (const [amount, img] of [[d.flash, a.warm], [d.missFlash * 0.8, a.red]] as const) {
      if (amount <= 0) continue;
      g.save();
      g.globalCompositeOperation = "lighter";
      g.globalAlpha = amount;
      g.drawImage(img, x - 160, y - 160, 320, 320);
      g.restore();
    }
    if (d.guest?.phase === "steal") this.drawThrow(g, d.guest, x, y + h / 2);
    this.drawBadge(g, k, x, y + house.foot + 30);
  }

  private drawGuest(g: CanvasRenderingContext2D, guest: Guest, x: number, y: number): void {
    const a = this.c.art, { w, h } = a.house.open;
    const base = y + h / 2;
    if (guest.kind === "cuckoo") {
      const z = cuckooReach(guest);
      // the sled's two brass rails, running back into the clock
      g.lineCap = "round";
      for (const side of [-1, 1]) {
        for (const [colour, wide] of [["#3a2208", 6], ["#c08e42", 3]] as const) {
          g.strokeStyle = colour;
          g.lineWidth = wide;
          g.beginPath();
          g.moveTo(x + side * w * 0.17, base - h * 0.13);
          g.lineTo(x + side * w * 0.31, base);
          g.stroke();
        }
      }
      if (z < AT_SILL) this.drawCuckoo(g, guest, z, x, base);
      return;
    }
    if (guest.phase === "steal") return; // he is out in front: drawThrow
    const img = guest.phase === "shooed" ? a.squirrelStartled : guest.carry === "none" ? a.throwing.thrown.img : guest.carry === "shard" ? a.squirrelShard : a.squirrel;
    let up: number, rot = 0, scale = 1;
    if (guest.phase === "out") {
      const full = guest.kind === "peek" ? PEEK : 1;
      const rise = easeBack(clamp(guest.t / 0.2, 0, 1)) * full;
      up = rise + (guest.kind === "squirrel" ? Math.sin(guest.t * 7) * 0.03 : 0);
      // he leans toward the gears as his time runs out
      if (guest.kind === "squirrel") rot = clamp((guest.t - guest.stay * 0.6) / (guest.stay * 0.4), 0, 1) * Math.sin(guest.t * 30) * 0.08;
    } else if (guest.phase === "shooed") {
      const t = guest.t / 0.6;
      up = 1 + Math.sin(Math.min(1, t * 2) * Math.PI) * 0.2 - easeOut(clamp(t * 1.4 - 0.3, 0, 1)) * 1.1;
      rot = -t * 2.4;
      scale = 1 - t * 0.35;
    } else {
      up = (guest.kind === "peek" ? PEEK : 1) * (1 - clamp(guest.t / 0.25, 0, 1));
    }
    // one scale for all his pictures, set by the first, so he never changes size; his feet stand on the sill
    const unit = this.squirrelUnit();
    const tall = img.height * unit * scale;
    const feet = base - h * 0.03 + (1 - up) * h;
    if (up > 0.6) {
      const near = clamp((up - 0.6) / 0.4, 0, 1) * (guest.phase === "shooed" ? 1 - guest.t / 0.6 : 1);
      g.save();
      g.globalAlpha = near;
      g.drawImage(a.contact, x - w * 0.54, base - h * 0.155, w * 1.0, h * 0.22);
      g.restore();
    }
    if (guest.carry === "none") {
      // on his way in after the throw: his feet stay where the throw left them
      const wide = (tall * img.width) / img.height, dir = facing(x);
      drawCentred(g, img, x + dir * (this.stance() - (a.throwing.thrown.feet - 0.5) * wide), feet - tall / 2, tall, { flip: dir < 0 });
    } else drawCentred(g, img, x, feet - tall / 2, tall, { rot });
  }

  /** Screen pixels to one of the squirrel pictures' pixels. */
  private squirrelUnit(): number {
    const { house, squirrel } = this.c.art, { w, h } = house.open;
    return Math.min((h * 0.95) / squirrel.height, (w * 1.08) / squirrel.width);
  }

  /** Where the middle of his feet goes, from the middle of the doorway, so the poses of the throw share one spot. */
  private stance(): number {
    const { ready } = this.c.art.throwing;
    return (ready.feet - 0.5) * ready.img.width * this.squirrelUnit();
  }

  /** A throwing squirrel `t` seconds in: which picture, how far out he is, how he stands, and where his empty paw is. */
  private throwPose(t: number, x: number, base: number) {
    const { house, throwing } = this.c.art;
    const z = t < THROW.back ? easeOut(clamp(t / 0.26, 0, 1)) : 1 - easeInOut(clamp((t - THROW.back) / (THROW.done - THROW.back), 0, 1));
    const pose = t < THROW.wind ? throwing.ready : t < THROW.go ? throwing.windup : throwing.thrown;
    // he dips, leans back as he winds up, then whips forward and settles
    let lean: number, stretch: number;
    if (t < THROW.wind) {
      const k = t / THROW.wind;
      lean = -0.04 * k;
      stretch = 1 - 0.07 * k;
    } else if (t < THROW.go) {
      const k = easeOut((t - THROW.wind) / (THROW.go - THROW.wind));
      lean = -0.04 - 0.1 * k;
      stretch = 0.95 + 0.08 * k;
    } else {
      const k = easeOut(clamp((t - THROW.go) / (THROW.back - THROW.go), 0, 1));
      lean = 0.17 * (1 - k);
      stretch = 0.93 + 0.07 * k;
    }
    const tall = pose.img.height * this.squirrelUnit() * lerp(1, 1.1, z);
    const foot = lerp(base - house.open.h * 0.03, base + 6, z);
    // painted throwing left; at the left-hand doors he turns round, toward the gears
    const dir = facing(x);
    const at = x + dir * this.stance();
    const paw = { x: at + dir * (PAW.x + lean * PAW.y) * tall, y: foot + PAW.y * tall * stretch };
    return { pose, z, tall, foot, lean, stretch, dir, at, paw, size: PAW.size * tall };
  }

  /** The squirrel out over the sill, in front of the frame, throwing his acorn at the gears. */
  private drawThrow(g: CanvasRenderingContext2D, guest: Guest, x: number, base: number): void {
    const p = this.throwPose(guest.t, x, base), { img, shade } = p.pose;
    const wide = (p.tall * img.width) / img.height;
    const put = (picture: Img, dx: number, dy: number, alpha: number) => {
      g.save();
      g.globalAlpha = alpha;
      g.transform(p.dir, 0, p.dir * p.lean, p.stretch, p.at + dx, p.foot + dy);
      g.drawImage(picture, -wide * p.pose.feet, -p.tall, wide, p.tall);
      g.restore();
    };
    put(shade, 9, 11, 0.5 * p.z);
    g.save();
    g.globalAlpha = 0.6 + 0.4 * p.z;
    g.drawImage(this.c.art.contact, p.at - wide * 0.5, p.foot - 11, wide, 22);
    g.restore();
    put(img, 0, 0, 1);
  }

  /** The cuckoo on its sled, `z` of the way from the back of the clock (0) to right out over the sill (1). */
  private drawCuckoo(g: CanvasRenderingContext2D, guest: Guest, z: number, x: number, base: number): void {
    const a = this.c.art, { w, h } = a.house.open;
    const scale = lerp(0.56, 1, z), wide = w * CUCKOO_WIDE * scale, tall = (wide * a.cuckoo.height) / a.cuckoo.width;
    const foot = lerp(base - h * 0.1, base + 7, z);
    // it bows as it sings, and shudders when it is flashed; the sled stays put
    const bow = guest.phase === "out" && guest.t > 0.42 ? Math.max(0, Math.sin((guest.t - 0.42) * 11.4)) * 0.09 : 0;
    const lean = guest.phase === "ruffled" ? Math.sin(guest.t * 50) * 0.1 * (1 - guest.t / 0.7) : bow;
    const put = (img: Img, dx: number, dy: number, alpha: number) => {
      if (alpha <= 0) return;
      g.save();
      g.globalAlpha = alpha;
      g.transform(1, 0, lean, 1 - bow * 0.5, x + dx, foot + dy);
      g.drawImage(img, -wide / 2, -tall, wide, tall);
      g.restore();
    };
    if (z >= AT_SILL) {
      // out in front of the house: its shadow falls on the frame behind it and on the shelf below
      const out = (z - AT_SILL) / (1 - AT_SILL);
      put(a.cuckooShade, 5 + 7 * out, 6 + 8 * out, 0.55 * Math.min(1, out * 2));
      g.save();
      g.globalAlpha = Math.min(1, out * 2);
      g.drawImage(a.contact, x - wide * 0.5, foot - 9, wide, 22);
      g.restore();
    }
    put(a.cuckoo, 0, 0, 1);
    put(a.cuckooDark, 0, 0, clamp(1 - z / AT_SILL, 0, 1) * 0.7);
  }

  private drawBadge(g: CanvasRenderingContext2D, k: number, x: number, y: number): void {
    const { def } = this.doors[k], badge = this.c.art.badges[k];
    g.drawImage(badge, x - BADGE / 2, y - BADGE / 2, BADGE, BADGE);
    g.save();
    g.fillStyle = "#fffaf0";
    g.strokeStyle = "rgba(30,18,6,0.75)";
    g.lineWidth = 5;
    g.lineJoin = "round";
    g.font = def.left ? "700 26px Alegreya Variable, serif" : "700 32px Cinzel Variable, serif";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.strokeText(def.label, x, y + 2);
    g.fillText(def.label, x, y + 2);
    if (!this.padSeen && !this.touch) {
      g.font = "600 22px Alegreya Variable, serif";
      g.strokeStyle = "rgba(20,12,4,0.85)";
      g.lineWidth = 5;
      g.textAlign = "left";
      g.strokeText(def.key, x + 42, y + 2);
      g.fillStyle = "#f3e6c4";
      g.fillText(def.key, x + 42, y + 2);
    }
    g.restore();
  }

  /** Acorns: one falling from a shooed squirrel, or one thrown into the works. */
  private drawFlights(g: CanvasRenderingContext2D): void {
    for (const f of this.flights) {
      if (f.t < 0 || f.shard) continue; // still in his paw; a dropped shard has its own moment
      const t = f.t / FLIGHT, img = this.c.art.acorn;
      if (f.steal) {
        // off the way he throws and up, bending over into the works; nearest us in the middle
        const dir = facing(f.from.x);
        const bend = { x: f.from.x - dir * Math.max(70, Math.abs(f.from.x - WORKS.x) * 0.5), y: Math.min(f.from.y, lerp(f.from.y, WORKS.y, 0.6)) - 100 };
        const q = 1 - t, x = q * q * f.from.x + 2 * q * t * bend.x + t * t * WORKS.x, y = q * q * f.from.y + 2 * q * t * bend.y + t * t * WORKS.y;
        const size = lerp(f.size, 34, t) * (1 + 0.35 * Math.sin(t * Math.PI));
        drawCentred(g, img, x, y, size, { rot: -dir * t * 9 });
      } else {
        drawCentred(g, img, f.from.x + t * 40, f.from.y + t * t * 260, f.size, { rot: t * 6, alpha: 1 - Math.max(0, t - 0.8) * 5 });
      }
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
    const from = this.lightBoys?.[this.c.player].tip ?? (rig.tip.x || rig.tip.y ? rig.tip : rig.shoulders[1]);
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
    const light = restored(this.c.level, STORY_HOURS, this.shooed / this.stage.shoo);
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

/** Which way a throwing squirrel is turned at `x`: 1 as painted (to the left), -1 mirrored, so it is always toward the gears. */
const facing = (x: number) => (x < WORKS.x ? -1 : 1);

/** How far out the cuckoo's sled is: 0 at the back of the clock, 1 right out over the sill. */
function cuckooReach({ phase, t }: Guest): number {
  if (phase === "out") return easeInOut(clamp(t / 0.42, 0, 1));
  if (phase === "ruffled") return t < 0.22 ? 1 : 1 - easeOut(clamp((t - 0.22) / 0.3, 0, 1));
  return 1 - clamp(t / 0.22, 0, 1);
}

const mix = (p: { x: number; y: number }, q: { x: number; y: number }, t: number) => ({ x: lerp(p.x, q.x, t), y: lerp(p.y, q.y, t) });

// --- the clock house, made ready once ----------------------------------------------------------------------------------

/** Pictures are kept at twice the size they are drawn, so they stay sharp on a bigger screen. */
const FINE = 2;
const BADGE = 76;

interface House {
  /** The front with its shadow on the wall and the doorway cut out, how big it is drawn, and where in it the doorway's middle is. */
  front: Img;
  w: number;
  h: number;
  ox: number;
  oy: number;
  /** From the doorway's middle down to the bottom of the house. */
  foot: number;
  /** The doorway's size on screen, and the dark inside. */
  open: { w: number; h: number };
  hollow: Img;
  /** Laid over whoever is inside: the frame's shade, deepest under the arch. */
  gloom: Img;
  /** The left and right doors, and a dark copy of each that shades them as they swing. */
  leaves: { lit: Img; dark: Img }[];
  /** How far the doors' hinges reach past the doorway on each side. */
  hinge: number;
  /** The whole house shut and dim: the d-pad's doors before their level. */
  asleep: Img;
}

/**
 * Finds the doorway in a picture of a house: the black (or see-through) patch its middle sits in. Returns its box and
 * a mask of it, or null when the middle isn't a doorway.
 */
function findDoorway(house: HTMLCanvasElement): { x: number; y: number; w: number; h: number; mask: HTMLCanvasElement } | null {
  const { width, height } = house;
  const px = house.getContext("2d")!.getImageData(0, 0, width, height).data;
  const dark = (i: number) => px[i * 4 + 3] < 40 || px[i * 4] * 0.3 + px[i * 4 + 1] * 0.59 + px[i * 4 + 2] * 0.11 < 20;
  // start from the middle, or a little below it (a tall roof puts the doorway low)
  const from = [0.5, 0.56, 0.62, 0.68].map((v) => Math.round(height * v) * width + (width >> 1)).find(dark);
  if (from === undefined) return null;
  const seen = new Uint8Array(width * height), stack = [from];
  seen[from] = 1;
  let x0 = width, y0 = height, x1 = 0, y1 = 0, count = 0;
  while (stack.length) {
    const i = stack.pop()!, x = i % width, y = (i / width) | 0;
    if (x === 0 || y === 0 || x === width - 1 || y === height - 1) return null; // leaked out past the house
    count++;
    if (x < x0) x0 = x;
    if (x > x1) x1 = x;
    if (y < y0) y0 = y;
    if (y > y1) y1 = y;
    for (const j of [i - 1, i + 1, i - width, i + width]) if (!seen[j] && dark(j)) { seen[j] = 1; stack.push(j); }
  }
  const w = x1 - x0 + 1, h = y1 - y0 + 1;
  if (w < width * 0.25 || h < height * 0.25 || count < w * h * 0.6) return null;
  const mask = canvas(width, height), m = mask.getContext("2d")!, out = m.createImageData(width, height);
  for (let i = 0; i < seen.length; i++) if (seen[i]) out.data[i * 4 + 3] = 255;
  m.putImageData(out, 0, 0);
  return { x: x0, y: y0, w, h, mask };
}

/** The same shape, filled with near-black: for shadows and shading. */
function silhouette(img: Img): HTMLCanvasElement {
  const c = canvas(img.width, img.height), g = c.getContext("2d")!;
  g.drawImage(img, 0, 0);
  g.globalCompositeOperation = "source-in";
  g.fillStyle = "#0a0500";
  g.fillRect(0, 0, c.width, c.height);
  return c;
}

/** A copy with soft edges; `by` is a part of its width. Made once: a live blur is too slow on a handheld. */
function blurred(img: Img, by: number): HTMLCanvasElement {
  const c = canvas(img.width, img.height), g = c.getContext("2d")!;
  g.filter = `blur(${Math.max(1, Math.round(img.width * by))}px)`;
  g.drawImage(img, 0, 0);
  return c;
}

/** A copy `tall` pixels high: the shard squirrel is from another sheet, so it is brought to the size of the rest. */
function resized(img: Img, tall: number): HTMLCanvasElement {
  const c = canvas(Math.round((img.width * tall) / img.height), tall), g = c.getContext("2d")!;
  g.imageSmoothingQuality = "high";
  g.drawImage(img, 0, 0, c.width, c.height);
  return c;
}

/** How far across a picture (0 to 1) the middle of the feet is, from its lowest rows. */
function footing(img: Img): number {
  const deep = Math.ceil(img.height * 0.05), c = canvas(img.width, deep), g = c.getContext("2d")!;
  g.drawImage(img, 0, deep - img.height);
  const px = g.getImageData(0, 0, c.width, deep).data;
  let from = c.width, to = -1;
  for (let i = 0; i < c.width * deep; i++) if (px[i * 4 + 3] > 128) { from = Math.min(from, i % c.width); to = Math.max(to, i % c.width); }
  return to < 0 ? 0.5 : (from + to + 1) / 2 / c.width;
}

/** A pair of doors measured just above their foot: how wide they are there, and where their middle is. */
function bodyWidth(doors: Img): { w: number; middle: number } {
  const row = canvas(doors.width, 1), g = row.getContext("2d")!;
  g.drawImage(doors, 0, -Math.round(doors.height * 0.95));
  const px = g.getImageData(0, 0, row.width, 1).data;
  let from = -1, to = -1;
  for (let x = 0; x < row.width; x++) if (px[x * 4 + 3] > 128) { if (from < 0) from = x; to = x; }
  if (to - from < doors.width / 2) return { w: doors.width, middle: doors.width / 2 };
  return { w: to - from + 1, middle: (from + to + 1) / 2 };
}

/** Sizes the house, cuts its doorway out, and fits the doors to it. Null when no doorway can be found in the picture. */
function buildHouse(picture: Img, doors: Img): House | null {
  const s = Math.min(HOUSE.w / picture.width, HOUSE.h / picture.height);
  const pw = Math.round(picture.width * s * FINE), ph = Math.round(picture.height * s * FINE);
  const plain = canvas(pw, ph);
  plain.getContext("2d")!.drawImage(picture, 0, 0, pw, ph);
  const door = findDoorway(plain);
  if (!door) return null;

  const pad = 28 * FINE;
  const front = canvas(pw + pad * 2, ph + pad * 2), f = front.getContext("2d")!;
  f.save();
  f.shadowColor = "rgba(0,0,0,0.7)";
  f.shadowBlur = 16 * FINE;
  f.shadowOffsetX = 6 * FINE;
  f.shadowOffsetY = 9 * FINE;
  f.drawImage(plain, 0, 0, pw, ph, pad, pad, pw, ph);
  f.restore();
  f.globalCompositeOperation = "destination-out";
  // a pixel wider all round, so no black rim is left
  for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) f.drawImage(door.mask, pad + dx, pad + dy);

  // inside: a dim wooden box with a low warm light, and a floor for the guest to stand on
  const hollow = canvas(door.w, door.h), n = hollow.getContext("2d")!;
  const floor = door.h * 0.86;
  const back = n.createRadialGradient(door.w / 2, door.h * 0.62, 0, door.w / 2, door.h * 0.62, door.h * 0.7);
  back.addColorStop(0, "#80502a");
  back.addColorStop(0.5, "#4a2b15");
  back.addColorStop(1, "#1a0d06");
  n.fillStyle = back;
  n.fillRect(0, 0, door.w, door.h);
  n.fillStyle = "rgba(20,9,3,0.45)";
  for (let i = 1; i < 6; i++) n.fillRect((door.w * i) / 6 - FINE / 2, 0, FINE, floor);
  const boards = n.createLinearGradient(0, floor, 0, door.h);
  boards.addColorStop(0, "#3a2110");
  boards.addColorStop(1, "#8a5a30");
  n.fillStyle = boards;
  n.fillRect(0, floor, door.w, door.h - floor);

  const gloom = canvas(door.w, door.h), o = gloom.getContext("2d")!;
  for (const [x0, y0, x1, y1, dark] of [[0, 0, 0, door.h * 0.5, 0.6], [0, 0, door.w * 0.22, 0, 0.5], [door.w, 0, door.w * 0.78, 0, 0.5]]) {
    const edge = o.createLinearGradient(x0, y0, x1, y1);
    edge.addColorStop(0, `rgba(14,6,2,${dark})`);
    edge.addColorStop(1, "rgba(14,6,2,0)");
    o.fillStyle = edge;
    o.fillRect(0, 0, door.w, door.h);
  }

  // the doors' own width is read near their foot, below the hinges, which lap over the frame
  const body = bodyWidth(doors), k = door.w / body.w;
  const hinge = Math.round(((doors.width - body.w) / 2) * k);
  const leaves = [0, 1].map((side) => {
    const lit = canvas(Math.round(door.w / 2) + hinge, door.h);
    const w = lit.width / k;
    lit.getContext("2d")!.drawImage(doors, side ? body.middle : body.middle - w, 0, w, doors.height, 0, 0, lit.width, lit.height);
    return { lit, dark: silhouette(lit) };
  });

  const asleep = canvas(front.width, front.height), z = asleep.getContext("2d")!;
  z.drawImage(hollow, pad + door.x, pad + door.y);
  z.drawImage(front, 0, 0);
  leaves.forEach(({ lit }, side) => z.drawImage(lit, pad + door.x + (side ? door.w - lit.width + hinge : -hinge), pad + door.y));
  z.globalCompositeOperation = "source-atop";
  z.fillStyle = "rgba(12,7,3,0.62)";
  z.fillRect(0, 0, asleep.width, asleep.height);

  return {
    front, hollow, gloom, leaves, asleep,
    hinge: hinge / FINE,
    w: front.width / FINE, h: front.height / FINE,
    ox: (pad + door.x + door.w / 2) / FINE, oy: (pad + door.y + door.h / 2) / FINE,
    foot: (ph - door.y - door.h / 2) / FINE,
    open: { w: door.w / FINE, h: door.h / FINE },
  };
}

/** A door's button: a coloured stone in a brass ring. The letter is drawn over it. */
function drawButton(colour: string): HTMLCanvasElement {
  const s = BADGE * FINE, c = canvas(s, s), g = c.getContext("2d")!, m = s / 2;
  const disc = (r: number, fill: string | CanvasGradient) => { g.fillStyle = fill; g.beginPath(); g.arc(m, m, r * FINE, 0, Math.PI * 2); g.fill(); };
  g.save();
  g.shadowColor = "rgba(0,0,0,0.7)";
  g.shadowBlur = 5 * FINE;
  g.shadowOffsetY = 3 * FINE;
  const brass = g.createLinearGradient(0, m - 30 * FINE, 0, m + 30 * FINE);
  brass.addColorStop(0, "#f3d58c");
  brass.addColorStop(0.45, "#a87a34");
  brass.addColorStop(1, "#5e3d14");
  disc(30, brass);
  g.restore();
  disc(25, "#2a1a0a");
  disc(23.5, `rgb(${colour})`);
  const round = g.createRadialGradient(m, m - 12 * FINE, 2 * FINE, m, m, 24 * FINE);
  round.addColorStop(0, "rgba(255,255,255,0.4)");
  round.addColorStop(0.5, "rgba(255,255,255,0)");
  round.addColorStop(1, "rgba(30,10,0,0.55)");
  disc(23.5, round);
  return c;
}

// --- stand-in pictures, drawn once (real art replaces each one when it's in) -----------------------------------------

/** The stand-in house's measurements: its doorway, with the house around it. */
const PLAIN = { w: 172, h: 214, ox: 86, oy: 116, open: { w: 108, h: 124 } };

/** A doorway: straight sides and a round top. */
function arch(g: CanvasRenderingContext2D, x: number, y: number): void {
  const { w, h } = PLAIN.open, hw = w / 2, top = y - h / 2 + hw;
  g.beginPath();
  g.moveTo(x - hw, y + h / 2);
  g.lineTo(x - hw, top);
  g.arc(x, top, hw, Math.PI, 0);
  g.lineTo(x + hw, y + h / 2);
  g.closePath();
}

function drawHouse(): HTMLCanvasElement {
  const c = canvas(PLAIN.w * FINE, PLAIN.h * FINE), g = c.getContext("2d")!;
  g.scale(FINE, FINE);
  const x = PLAIN.ox, y = PLAIN.oy;
  // roof
  g.fillStyle = "#4a2c16";
  g.strokeStyle = "#2a170a";
  g.lineWidth = 4;
  g.beginPath();
  g.moveTo(6, y - 58);
  g.lineTo(x, 4);
  g.lineTo(PLAIN.w - 6, y - 58);
  g.closePath();
  g.fill();
  g.stroke();
  // carved trim on the roof edge
  g.strokeStyle = "#c9a24e";
  g.lineWidth = 3;
  g.beginPath();
  g.moveTo(18, y - 62);
  g.lineTo(x, 16);
  g.lineTo(PLAIN.w - 18, y - 62);
  g.stroke();
  // the front
  const body = g.createLinearGradient(0, y - 60, 0, PLAIN.h);
  body.addColorStop(0, "#7a4a24");
  body.addColorStop(1, "#4e2e14");
  g.fillStyle = body;
  g.strokeStyle = "#2a170a";
  g.lineWidth = 4;
  g.beginPath();
  g.roundRect(14, y - 62, PLAIN.w - 28, PLAIN.h - (y - 62) - 22, 6);
  g.fill();
  g.stroke();
  // the doorway: black, which buildHouse cuts out
  g.fillStyle = "#000";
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
  g.roundRect(x - PLAIN.open.w / 2 - 14, y + PLAIN.open.h / 2 - 2, PLAIN.open.w + 28, 14, 4);
  g.fill();
  g.stroke();
  return c;
}

/** Both doors, shut. */
function drawDoors(): HTMLCanvasElement {
  const { w, h } = PLAIN.open;
  const c = canvas(w * FINE, h * FINE), g = c.getContext("2d")!;
  g.scale(FINE, FINE);
  const wood = g.createLinearGradient(0, 0, w, 0);
  wood.addColorStop(0, "#8e5a2c");
  wood.addColorStop(0.5, "#6e4220");
  wood.addColorStop(1, "#8e5a2c");
  g.fillStyle = wood;
  g.strokeStyle = "#2a170a";
  g.lineWidth = 3;
  arch(g, w / 2, h / 2);
  g.fill();
  g.stroke();
  g.lineWidth = 2;
  for (const px of [0.18, 0.34, 0.5, 0.66, 0.82]) {
    g.beginPath();
    g.moveTo(px * w, 14);
    g.lineTo(px * w, h - 4);
    g.stroke();
  }
  g.fillStyle = "#d9b25e";
  for (const px of [w / 2 - 9, w / 2 + 9]) {
    g.beginPath();
    g.arc(px, h * 0.6, 4.5, 0, Math.PI * 2);
    g.fill();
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
  levels: HOURS.length,
  storyLevels: STORY_HOURS,
  touchPad: "stickFaces",
  levelName: (i) => `Hour ${i + 1}`,
  goal: (i) => (HOURS[i] ? `${HOURS[i].name}. ${HOURS[i].goal} Shoo ${HOURS[i].shoo} squirrels.` : "Shoo the squirrels out of the clock."),
  hint: () => "Watch for the tail, then press the button under that door. The blue bird is the clock's cuckoo: let it sing.",
  controls: (i) => [
    ...((HOURS[i]?.leftOnly ? [] : [["A B X Y", "flash the door with that button"]]) as [string, string][]),
    ...(((HOURS[i]?.doors ?? 4) === 8 ? [["◀ ▲ ▼ ▶", "flash the left doors"]] : []) as [string, string][]),
  ],
  doneText: "Every squirrel is shooed, the acorns are out of the gears, and the cuckoo sings the hour in peace!",
  music: ["arcade", "game_cuckoo_chaos_2", "game_book_catch_2"],

  async load(image) {
    const want = (name: string, pad?: number) => image(`minigames/cuckoo_chaos/${name}`).then((img) => (img ? trimmed(img, pad) : null));
    const [wall, interior, gearLarge, gearMedium, stopped, lit, houseArt, doorsArt, squirrelArt, shardArt, startledArt, windupArt, throwArt, cuckooArt, acornArt] = await Promise.all([
      image("minigames/cuckoo_chaos/bg"),
      image("minigames/clocktower/interior"),
      image("minigames/gear_fit/gear_large"),
      image("minigames/gear_fit/gear_medium"),
      image("minigames/shared/lantern_time_stopped"),
      image("minigames/shared/lantern_time_lit"),
      want("house"),
      want("doors", 0),
      want("squirrel"),
      want("squirrel_shard"),
      want("squirrel_startled"),
      want("squirrel_windup"),
      want("squirrel_throw"),
      want("cuckoo"),
      want("acorn"),
    ]);
    const [tristan, henry] = await Promise.all([loadBoy(image, "tristan"), loadBoy(image, "henry")]);
    const [lightT, lightH] = await Promise.all([loadLightBoy(image, "tristan"), loadLightBoy(image, "henry")]);
    const acorn = acornArt ?? drawAcorn();
    const shardImg = shard();
    const squirrel = squirrelArt ?? drawSquirrel("acorn", acorn, shardImg);
    const shaded = (img: Img) => ({ img, shade: blurred(silhouette(img), 0.02), feet: footing(img) });
    const cuckoo = cuckooArt ?? drawCuckoo();
    const none = canvas(1, 1);
    const icon = canvas(80, 80);
    drawCentred(icon.getContext("2d")!, squirrel, 40, 40, Math.min(80, (80 * squirrel.height) / squirrel.width));
    return {
      backdrop: wall ?? interior ?? standIn(1920, 1080, "#3a2a18"),
      dim: wall ? 0.12 : 0.35,
      house: (houseArt && doorsArt && buildHouse(houseArt, doorsArt)) || buildHouse(drawHouse(), drawDoors())!,
      gearLarge: gearLarge ?? none,
      gearMedium: gearMedium ?? none,
      gearLargeShade: gearLarge ? silhouette(gearLarge) : none,
      gearMediumShade: gearMedium ? silhouette(gearMedium) : none,
      squirrel,
      squirrelShard: shardArt ? resized(shardArt, squirrel.height) : drawSquirrel("shard", acorn, shardImg),
      squirrelStartled: startledArt ?? drawSquirrel("startled", acorn, shardImg),
      throwing: { ready: shaded(squirrel), windup: shaded(windupArt ?? squirrel), thrown: shaded(throwArt ?? squirrel) },
      cuckoo,
      cuckooDark: silhouette(cuckoo),
      cuckooShade: blurred(silhouette(cuckoo), 0.02),
      acorn,
      lanternStopped: stopped ? trimmed(stopped) : standIn(120, 240, "#8a7a5a"),
      lanternLit: lit ? trimmed(lit) : standIn(120, 240, "#f0d08a"),
      boys: { tristan, henry },
      lightBoys: lightT && lightH ? { tristan: lightT, henry: lightH } : null,
      spark: twinkle("255,214,130"),
      puff: softLight("rgba(200,190,170,0.6)", 64),
      contact: softLight("rgba(4,1,0,1)", 64),
      warm: softLight("rgba(255,200,120,0.85)", 128),
      red: softLight("rgba(235,70,50,0.9)", 128),
      badges: DOORS.map((d) => drawButton(d.colour)),
      shard: shardImg,
      shardGlow: softLight("rgba(255,240,190,0.9)", 128),
      vignette: vignette(0.4),
      clips: await loadClips(image, ["stars", "dizzy", "clock", "firework_gold"]),
      icon: icon.toDataURL(),
    };
  },

  level: (context) => new Cuckoo(context),
};
