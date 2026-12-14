// Hold the Light (Region 5, the Skybridge: Bedimurk's darkness): a wave-survival game. The boy stands on a snowy
// plateau at the end of the bridge of light while shadow critters pour out of Bedimurk's storm. His light shines by
// itself (Tristan's Cutter sweeps an arc, Henry's lantern sends out a ring); he only has to keep moving. Popped
// critters leave motes of light, and each time the bar fills he picks one of three new powers, shown with a picture
// and a few words. The brothers take a wave each and the powers carry over, so they build one light together. The
// story plays four waves; the Minigames page adds an endless mode with a best time.
//
// Everything is drawn in art px at 4x on the same pixel grid as the platformers: the boys' pixel sheets, the Climb's
// and the Skybridge's critter sheets, the pack's pixel effects, and Ryan's snowy scenery (tiles_deco).

import { canvas, clamp, pick, rand, softLight, type Img } from "../framework/draw";
import type { Input } from "../framework/input";
import type { Hud, Level, LevelContext, MinigameDef } from "../framework/types";
import { FX, FxPlayer, loadFx, type FxName, type FxSheets } from "../platformer/fx";
import { drawHero, FEET, heroMid, loadHeroes, type Anim as HeroAnim, type HeroArt } from "../platformer/hero";
import { loadFoeSprites, type Anim as FoeAnim, type FoeSprites } from "./climbFoes";
import { loadPickups, type PickupArt } from "./pickups";
import { loadSkyFoes, type SkyFoeArt } from "./skyFoes";

// --- tuning (art px and seconds) -----------------------------------------------------------------------------------

/** Screen px per art px: 3, a wider view than the platformers' 4, so he sees the critters coming. */
const S = 3;
const VIEW = { w: 640, h: 360 };
/** The plateau, and the part of it he can walk on (the trees and the storm are round the edge). */
const ARENA = { w: 1000, h: 660 };
const WALK = { x0: 50, y0: 122, x1: 950, y1: 612 };
/** Story waves, in seconds; the fifth level is endless. */
const WAVES = [90, 100, 110, 120];
const ENDLESS = WAVES.length;
const HERO = { speed: 74, r: 6, invuln: 1.25 };
const MOTE = { reach: 18, pull: 210, life: 40 };
const FLARE = { cool: 14, r: 80 };
const BEST_KEY = "sparks.hold_light.best";

type Kind = "rat" | "bat" | "mite" | "slime" | "flapper" | "biter" | "zapper" | "imp";

/** Each critter: hit points, speed, size, whether it flies, the pop it goes off in, motes dropped, the wave it starts. */
const KINDS: Record<Kind, { hp: number; speed: number; r: number; fly: boolean; pop: FxName; motes: number; from: number; weight: number }> = {
  rat: { hp: 1, speed: 30, r: 7, fly: false, pop: "popOrange", motes: 1, from: 0, weight: 3 },
  bat: { hp: 1, speed: 40, r: 6, fly: true, pop: "popPurple", motes: 1, from: 0, weight: 2 },
  mite: { hp: 2, speed: 27, r: 6, fly: false, pop: "popRed", motes: 1, from: 1, weight: 2 },
  slime: { hp: 3, speed: 34, r: 8, fly: false, pop: "popGreen", motes: 2, from: 1, weight: 2 },
  flapper: { hp: 1.5, speed: 46, r: 6, fly: true, pop: "popGreen", motes: 1, from: 2, weight: 2 },
  biter: { hp: 6, speed: 21, r: 10, fly: false, pop: "popGreen", motes: 3, from: 2, weight: 1 },
  zapper: { hp: 3, speed: 24, r: 13, fly: true, pop: "popPink", motes: 2, from: 3, weight: 1 },
  imp: { hp: 4, speed: 30, r: 12, fly: true, pop: "popRed", motes: 3, from: 3, weight: 1 },
};
const KIND_LIST = Object.keys(KINDS) as Kind[];

// --- the powers ----------------------------------------------------------------------------------------------------

type UpId = "bright" | "quick" | "orbit" | "darts" | "feet" | "magnet" | "heart" | "burst";

/** What each power is called and does, in words a 9-year-old reads to a 6-year-old. */
const UPS: Record<UpId, { name: string; text: string; first?: string; max: number }> = {
  bright: { name: "Brighter Light", text: "Your light reaches farther and hits harder.", max: 5 },
  quick: { name: "Quicker Light", text: "Your light shines more often.", max: 5 },
  orbit: { name: "Circling Sparks", first: "A spark flies round you and pops critters.", text: "One more spark flies round you.", max: 5 },
  darts: { name: "Light Darts", first: "Little darts of light zip at the nearest critter.", text: "One more light dart, more often.", max: 5 },
  feet: { name: "Swift Feet", text: "Run faster.", max: 5 },
  magnet: { name: "Mote Magnet", text: "Grab motes of light from farther away.", max: 5 },
  heart: { name: "Warm Heart", text: "One more heart, and one heart back now.", max: 3 },
  burst: { name: "Beacon Burst", text: "Your B flash gets bigger and comes back sooner.", max: 5 },
};
const UP_LIST = Object.keys(UPS) as UpId[];
/** When every power is full: G-Mom's carrot cake. */
const CAKE = { name: "Carrot Cake", text: "G-Mom's best! Two hearts back." };

/** What carries from wave to wave: the powers, the motes towards the next one, and powers still to pick. */
interface RunState {
  ups: Record<UpId, number>;
  xp: number;
  lvl: number;
  pending: number;
}

const freshRun = (): RunState => ({ ups: Object.fromEntries(UP_LIST.map((u) => [u, 0])) as Record<UpId, number>, xp: 0, lvl: 0, pending: 0 });
const copyRun = (r: RunState): RunState => ({ ...r, ups: { ...r.ups } });
/** Motes for the next power. */
const need = (lvl: number) => 6 + lvl * 5;

// --- art -----------------------------------------------------------------------------------------------------------

interface Art {
  heroes: Record<"tristan" | "henry", HeroArt>;
  fx: FxSheets;
  climb: FoeSprites;
  sky: SkyFoeArt;
  pickups: PickupArt;
  /** Snowy ground with the rune circle, baked once. */
  ground: HTMLCanvasElement;
  /** Trees and snow mounds round the edge, each standing on its own bottom middle. */
  scenery: { img: HTMLCanvasElement; x: number; y: number }[];
  icons: Record<UpId | "cake", Img>;
  warm: HTMLCanvasElement;
  cool: HTMLCanvasElement;
  /** A soft dark cloud puff for the storm. */
  puff: HTMLCanvasElement;
  clock: string;
  /** The shared run: the state a level started from (for a retry) and the state the last won level ended with. */
  run: { start: { level: number; state: RunState } | null; end: { level: number; state: RunState } | null };
}

// --- the level -----------------------------------------------------------------------------------------------------

interface Foe {
  kind: Kind;
  x: number;
  y: number;
  hp: number;
  t: number;
  /** Knocked back this fast; fades. */
  kx: number;
  ky: number;
  flash: number;
  flip: boolean;
  /** Orbiting sparks hit each critter at most this often. */
  orbT: number;
  /** Slime hop, zapper fire, imp blow: its own clock and phase. */
  act: number;
  phase: number;
  /** A ring critter heads for where he was when the ring formed. */
  ring?: { x: number; y: number };
  /** Popping in the wave's last chain, after this delay. */
  popAt: number;
  dead: boolean;
}

interface Mote { x: number; y: number; big: boolean; t: number; pulled: boolean }
interface Shot { x: number; y: number; vx: number; vy: number; life: number; kind: "dart" | "spark" }

class HoldLight implements Level {
  hud: Hud;
  state: Level["state"] = "playing";
  shards = 0;

  private run: RunState;
  private x = (WALK.x0 + WALK.x1) / 2;
  private y = (WALK.y0 + WALK.y1) / 2 + 20;
  private aim = { x: 1, y: 0 };
  private facing: 1 | -1 = 1;
  private moving = false;
  private runPhase = 0;
  private hearts: number;
  private heartsMax: number;
  private lostHearts = 0;
  private invuln = 0;
  private hurtT = -1;
  private push = { x: 0, y: 0 };
  private time = 0;
  /** Seconds into the wave. */
  private t = 0;
  private len: number;
  private wave: number;
  private endless: boolean;
  private foes: Foe[] = [];
  private motes: Mote[] = [];
  private shots: Shot[] = [];
  private fx: FxPlayer;
  private spawnAcc = 0;
  private rings = new Set<number>();
  /** The boy's light: Tristan's swing or Henry's ring, timer and which critters it has hit. */
  /** Which way the Cutter's swing goes (radians). */
  private swing = 0;
  private beam = { cd: 0.6, t: -1, hit: new Set<Foe>(), swung: false };
  private dartCd = 1;
  private flareCd = 3;
  private flareT = -1;
  private flareR = 0;
  private cam = { x: 0, y: 0 };
  private banner = { text: "", t: -1 };
  private choice: { options: (UpId | "cake")[]; at: number; t: number } | null = null;
  private wonT = -1;
  private lostT = -1;
  private storm = 1;
  private sounds = { pop: 0, mote: 0 };
  private dark: HTMLCanvasElement;
  private best: number;

  constructor(private c: LevelContext<Art>) {
    this.endless = c.level >= ENDLESS;
    this.wave = Math.min(c.level, ENDLESS);
    this.len = this.endless ? Infinity : WAVES[c.level];
    this.run = this.startRun();
    this.heartsMax = (c.easy ? 8 : 5) + this.run.ups.heart;
    this.hearts = this.heartsMax;
    this.fx = new FxPlayer(c.art.fx);
    this.best = this.endless ? Number(localStorage.getItem(BEST_KEY) ?? 0) || 0 : 0;
    this.hud = {
      hearts: this.hearts,
      heartsMax: this.heartsMax,
      progress: 0,
      goal: this.endless ? 0 : this.len,
      icons: [c.art.clock],
      active: -1,
      note: "seconds",
    };
    this.dark = canvas(VIEW.w / 2, VIEW.h / 2);
    this.camFollow(1);
    this.bannerSay(this.endless ? "How long can you hold the light?" : this.wave === WAVES.length - 1 ? "Last wave! Hold the light!" : `Wave ${this.wave + 1}`);
  }

  /** The powers this level starts with: a retry starts over from the same place; the next wave carries on. */
  private startRun(): RunState {
    const r = this.c.art.run, L = this.c.level;
    let state: RunState;
    if (r.start?.level === L) state = copyRun(r.start.state);
    else if (r.end && r.end.level === L - 1) state = copyRun(r.end.state);
    else {
      // started partway (from the Minigames page): a couple of powers per wave missed, picked at random
      state = freshRun();
      for (let i = 0; i < L * 2; i++) {
        const open = UP_LIST.filter((u) => state.ups[u] < UPS[u].max && u !== "heart");
        state.ups[pick(open)]++;
        state.lvl++;
      }
    }
    r.start = { level: L, state: copyRun(state) };
    return state;
  }

  private get playing(): boolean {
    return this.state === "playing" && this.wonT < 0 && this.lostT < 0;
  }

  // --- the loop ----------------------------------------------------------------------------------------------------

  update(dt: number, input: Input): void {
    if (this.choice) return this.choose(dt, input);
    this.time += dt;
    this.fx.update(dt);
    if (this.banner.t >= 0) this.banner.t += dt;
    this.sounds.pop = Math.max(0, this.sounds.pop - dt);
    this.sounds.mote = Math.max(0, this.sounds.mote - dt);
    if (this.playing) {
      this.t += dt;
      this.move(dt, input);
      this.spawn(dt);
      this.shine(dt);
      if (input.pressed("b")) this.flare();
      if (!this.endless && this.t >= this.len) this.clearWave();
    } else this.moving = false;
    this.flareCd = Math.max(0, this.flareCd - dt);
    if (this.flareT >= 0 && (this.flareT += dt) > 0.6) this.flareT = -1;
    this.updateFoes(dt);
    this.updateShots(dt);
    this.updateMotes(dt);
    if (this.hurtT >= 0 && (this.hurtT += dt) > 0.3) this.hurtT = -1;
    this.invuln = Math.max(0, this.invuln - dt);
    this.camFollow(dt);
    // the last wave's storm melts away
    // motes still flying in after the wave count towards the next power
    if (this.wonT >= 0 && !this.endless) this.c.art.run.end = { level: this.c.level, state: copyRun(this.run) };
    if (this.wonT >= 0) this.storm = Math.max(0, this.storm - dt * (this.wave === WAVES.length - 1 ? 0.8 : 2));
    if (this.wonT >= 0 && (this.wonT += dt) > 2.4 && this.state === "playing") this.state = "won";
    if (this.lostT >= 0 && (this.lostT += dt) > 1.3 && this.state === "playing") this.state = "lost";
    // a power to pick, once nothing else is going on
    if (this.playing && this.run.pending > 0 && this.t > 0.6) this.offer();
    this.hud.hearts = this.hearts;
    this.hud.heartsMax = this.heartsMax;
    this.hud.progress = Math.floor(this.t);
  }

  private move(dt: number, input: Input): void {
    const sp = HERO.speed * (1 + 0.12 * this.run.ups.feet);
    const ix = this.hurtT >= 0 ? 0 : input.x, iy = this.hurtT >= 0 ? 0 : input.y;
    const m = Math.hypot(ix, iy);
    this.moving = m > 0.15;
    if (this.moving) {
      this.aim = { x: ix / m, y: iy / m };
      if (Math.abs(ix) > 0.2) this.facing = ix > 0 ? 1 : -1;
      this.runPhase += dt * 14 * Math.min(1, m + 0.3);
    }
    this.x = clamp(this.x + (ix * sp + this.push.x) * dt, WALK.x0, WALK.x1);
    this.y = clamp(this.y + (iy * sp + this.push.y) * dt, WALK.y0, WALK.y1);
    this.push.x *= Math.exp(-3 * dt);
    this.push.y *= Math.exp(-3 * dt);
  }

  // --- critters ----------------------------------------------------------------------------------------------------

  /** Which wave's critters are about now: the story wave, or endless growing a step every 40 s. */
  private get stage(): number {
    return this.endless ? Math.floor(this.t / 40) : this.wave;
  }

  private spawn(dt: number): void {
    const w = this.stage;
    const k = this.endless ? 1 + Math.min(2.5, this.t / 150) : 1 + 1.0 * (this.t / this.len);
    const rate = (0.9 + 0.35 * Math.min(w, 6)) * k * (this.c.easy ? 0.7 : 1);
    this.spawnAcc += rate * dt;
    const cap = 70 + 20 * Math.min(w, 5);
    while (this.spawnAcc >= 1) {
      this.spawnAcc--;
      if (this.foes.length >= cap) continue;
      this.add(this.kindFor(w), this.offScreen());
    }
    // swarms close in from all round at half way and near the end (endless: every 45 s)
    const marks = this.endless ? [Math.floor(this.t / 45)] : [this.t >= this.len * 0.5 ? 1 : 0, this.t >= this.len * 0.88 ? 2 : 0];
    for (const mark of marks) {
      if (mark <= 0 || this.rings.has(mark)) continue;
      this.rings.add(mark);
      const n = 14 + 4 * Math.min(w, 5), kind: Kind = w >= 2 ? "flapper" : "bat";
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2;
        const f = this.add(kind, { x: this.x + Math.cos(a) * 190, y: this.y + Math.sin(a) * 130 });
        f.ring = { x: this.x, y: this.y };
      }
      this.bannerSay("Here they come!");
      this.c.sfx.sample("htl_wave", 0.5);
    }
  }

  private kindFor(w: number): Kind {
    const open = KIND_LIST.filter((k) => KINDS[k].from <= w && !(k === "bat" && w === 0 && this.t < 12));
    const sum = open.reduce((s, k) => s + KINDS[k].weight, 0);
    let r = Math.random() * sum;
    for (const k of open) if ((r -= KINDS[k].weight) <= 0) return k;
    return open[0];
  }

  /** Just outside the view, mostly from the storm's side; at the plateau's edge they come out of the trees. */
  private offScreen(): { x: number; y: number } {
    const side = Math.random() < 0.45 ? 0 : Math.floor(rand(1, 4));
    const { x: cx, y: cy } = this.cam, m = 18;
    let x: number, y: number;
    if (side === 0) { x = rand(cx, cx + VIEW.w); y = cy - m; }
    else if (side === 1) { x = cx + VIEW.w + m; y = rand(cy, cy + VIEW.h); }
    else if (side === 2) { x = rand(cx, cx + VIEW.w); y = cy + VIEW.h + m; }
    else { x = cx - m; y = rand(cy, cy + VIEW.h); }
    x = clamp(x, WALK.x0 - 30, WALK.x1 + 30);
    y = clamp(y, WALK.y0 - 40, WALK.y1 + 24);
    if (x > this.cam.x - 4 && x < this.cam.x + VIEW.w + 4 && y > this.cam.y - 4 && y < this.cam.y + VIEW.h + 4) this.fx.play("puff", x, y - 6, { scale: 0.75 });
    return { x, y };
  }

  private add(kind: Kind, at: { x: number; y: number }): Foe {
    const hp = KINDS[kind].hp * (1 + 0.15 * Math.min(this.stage, 8));
    const f: Foe = { kind, x: at.x, y: at.y, hp, t: rand(0, 2), kx: 0, ky: 0, flash: 0, flip: false, orbT: 0, act: rand(0, 1.5), phase: 0, popAt: -1, dead: false };
    this.foes.push(f);
    return f;
  }

  private updateFoes(dt: number): void {
    const easy = this.c.easy ? 0.85 : 1;
    for (const f of this.foes) {
      f.t += dt;
      f.flash = Math.max(0, f.flash - dt);
      f.orbT = Math.max(0, f.orbT - dt);
      if (f.popAt >= 0) {
        if ((f.popAt -= dt) < 0) this.pop(f, false);
        continue;
      }
      const K = KINDS[f.kind];
      const tx = f.ring ? f.ring.x : this.x, ty = f.ring ? f.ring.y : this.y;
      const dx = tx - f.x, dy = ty - f.y, d = Math.hypot(dx, dy) || 1;
      let sp = K.speed * easy;
      let ux = dx / d, uy = dy / d;
      if (f.ring && d < 10) f.ring = undefined;
      switch (f.kind) {
        case "bat": {
          // a fluttering zigzag
          const s = Math.sin(f.t * 5) * 0.7;
          [ux, uy] = [ux - uy * s, uy + ux * s];
          break;
        }
        case "slime": {
          // squat, then hop
          f.act += dt;
          const k = f.act % 1.3;
          f.phase = k < 0.5 ? 0 : 1;
          sp = f.phase ? sp * 2.4 : 0;
          break;
        }
        case "zapper": {
          // keeps its distance and fires a slow spark
          if (d < 95) sp = d < 80 ? -sp * 0.6 : 0;
          f.act += dt;
          if (f.act > 3.6 && d < 220 && this.playing) {
            f.act = 0;
            f.phase = 0.9;
            this.shots.push({ x: f.x, y: f.y - 16, vx: (dx / d) * 62, vy: (dy / d) * 62, life: 4, kind: "spark" });
          }
          f.phase = Math.max(0, f.phase - dt);
          break;
        }
        case "imp": {
          // comes close, warns, then blows him across the snow
          f.act += dt;
          if (f.phase === 0 && d < 85 && f.act > 2.5) { f.phase = 1; f.act = 0; this.fx.play("alert", f.x, f.y - 34, { scale: 0.5 }); }
          else if (f.phase === 1 && f.act > 0.7) { f.phase = 2; f.act = 0; }
          else if (f.phase === 2) {
            sp = 0;
            if (d < 120 && this.playing) { this.push.x += (dx / d) * 260 * dt; this.push.y += (dy / d) * 260 * dt; }
            if (f.act > 1.3) { f.phase = 0; f.act = 0; }
          }
          if (f.phase === 1) sp = 0;
          break;
        }
      }
      if (!this.playing && this.lostT >= 0) sp *= 0.3;
      f.x += (ux * sp + f.kx) * dt;
      f.y += (uy * sp + f.ky) * dt;
      f.kx *= Math.exp(-6 * dt);
      f.ky *= Math.exp(-6 * dt);
      if (Math.abs(ux) > 0.15) f.flip = ux < 0;
      // a bump
      if (this.playing && this.invuln <= 0 && Math.hypot(this.x - f.x, this.y - 6 - (f.y - (K.fly ? 6 : 0))) < K.r + HERO.r) this.bump(f.x, f.y);
    }
    // critters jostle instead of piling up on one spot
    const list = this.foes;
    for (let i = 0; i < list.length; i++) {
      const a = list[i];
      for (let j = i + 1; j < list.length; j++) {
        const b = list[j], dx = b.x - a.x, dy = b.y - a.y, r = KINDS[a.kind].r + KINDS[b.kind].r - 2;
        if (Math.abs(dx) > r || Math.abs(dy) > r) continue;
        const d = Math.hypot(dx, dy);
        if (d >= r || d < 0.01) continue;
        const k = ((r - d) / d) * 0.5;
        a.x -= dx * k; a.y -= dy * k;
        b.x += dx * k; b.y += dy * k;
      }
    }
    this.foes = this.foes.filter((f) => !f.dead);
  }

  private hurtFoe(f: Foe, dmg: number, fromX: number, fromY: number, knock = 60): void {
    if (f.dead || f.popAt >= 0) return;
    f.hp -= dmg;
    f.flash = 0.12;
    const dx = f.x - fromX, dy = f.y - fromY, d = Math.hypot(dx, dy) || 1;
    const heavy = f.kind === "biter" ? 0.4 : 1;
    f.kx += (dx / d) * knock * heavy;
    f.ky += (dy / d) * knock * heavy;
    if (f.hp <= 0) this.pop(f, true);
  }

  private pop(f: Foe, drop: boolean): void {
    if (f.dead) return;
    f.dead = true;
    const lift = KINDS[f.kind].fly ? 18 : 8;
    if (!this.fx.play(KINDS[f.kind].pop, f.x, f.y - lift)) this.fx.play("smoke", f.x, f.y - lift, { scale: 0.6 });
    if (this.sounds.pop <= 0) { this.c.sfx.sample("htl_pop", 0.22); this.sounds.pop = 0.06; }
    if (!drop) return;
    const n = KINDS[f.kind].motes;
    if (n >= 3) this.motes.push({ x: f.x, y: f.y, big: true, t: 0, pulled: false });
    else for (let i = 0; i < n; i++) this.motes.push({ x: f.x + rand(-4, 4), y: f.y + rand(-3, 3), big: false, t: 0, pulled: false });
    if (this.hearts < this.heartsMax && Math.random() < 1 / 55) this.motes.push({ x: f.x + 4, y: f.y, big: false, t: -1, pulled: false });
  }

  private bump(fx: number, fy: number): void {
    this.hearts--;
    this.lostHearts++;
    this.invuln = HERO.invuln;
    this.hurtT = 0;
    if (!this.c.sfx.sample("htl_bump", 0.5)) this.c.sfx.thud(0.3);
    const dx = this.x - fx, dy = this.y - fy, d = Math.hypot(dx, dy) || 1;
    this.push.x += (dx / d) * 90;
    this.push.y += (dy / d) * 90;
    // the critters close by are pushed back, so he has room to get away
    for (const f of this.foes) {
      const ex = f.x - this.x, ey = f.y - this.y, e = Math.hypot(ex, ey) || 1;
      if (e < 46) { f.kx += (ex / e) * 140; f.ky += (ey / e) * 140; }
    }
    if (this.hearts <= 0) {
      this.hearts = 0;
      if (this.endless) this.endRun();
      else { this.lostT = 0; this.c.sfx.oops(); }
    }
  }

  // --- his light ---------------------------------------------------------------------------------------------------

  private get reach(): number {
    return (this.c.player === "henry" ? 46 : 44) * (1 + 0.15 * this.run.ups.bright);
  }

  private nearest(within: number): Foe | null {
    let best: Foe | null = null, bd = within;
    for (const f of this.foes) {
      if (f.popAt >= 0) continue;
      const d = Math.hypot(f.x - this.x, f.y - this.y);
      if (d < bd) { bd = d; best = f; }
    }
    return best;
  }
  private get power(): number {
    return 1 + 0.5 * this.run.ups.bright;
  }

  private shine(dt: number): void {
    const u = this.run.ups, henry = this.c.player === "henry";
    // the boy's own light, on its own beat
    this.beam.cd -= dt;
    if (this.beam.cd <= 0) {
      this.beam = { cd: (henry ? 1.3 : 1.05) * 0.86 ** u.quick, t: 0, hit: new Set(), swung: false };
      if (henry) this.c.sfx.sample("htl_shine", 0.18);
      else {
        // the Cutter swings at the nearest critter in reach, else the way he's going
        const near = this.nearest(this.reach * 1.6);
        this.swing = near ? Math.atan2(near.y - (this.y - 10), near.x - this.x) : Math.atan2(this.aim.y, this.aim.x);
        this.c.sfx.sample("htl_swing", 0.2);
      }
    }
    if (this.beam.t >= 0) {
      this.beam.t += dt;
      const R = this.reach, bx = this.x, by = this.y - 10;
      if (henry) {
        // the lantern's ring spreads out, touching each critter as it passes
        const r = R * Math.min(1, this.beam.t / 0.3);
        for (const f of this.foes) {
          if (this.beam.hit.has(f)) continue;
          if (Math.hypot(f.x - bx, f.y - by) - KINDS[f.kind].r <= r) { this.beam.hit.add(f); this.hurtFoe(f, this.power, bx, by); }
        }
      } else if (this.beam.t >= 0.05 && !this.beam.swung) {
        // the Cutter sweeps an arc in front of him, and catches anything right on top of him
        const a = this.swing;
        this.beam.swung = true;
        for (const f of this.foes) {
          const dx = f.x - bx, dy = f.y - by, d = Math.hypot(dx, dy);
          let da = Math.abs(Math.atan2(dy, dx) - a);
          if (da > Math.PI) da = Math.PI * 2 - da;
          if (d - KINDS[f.kind].r <= R && (da < 1.35 || d < 14)) {
            this.hurtFoe(f, this.power, bx, by, 80);
            if (this.fx.has("hit")) this.fx.play("hit", f.x, f.y - 8, { flip: dx < 0, scale: 0.5 });
          }
        }
      }
      if (this.beam.t > (henry ? 0.34 : 0.3)) this.beam.t = -1;
    }
    // circling sparks
    if (u.orbit) {
      const n = u.orbit, R = 26 + n * 2;
      for (let i = 0; i < n; i++) {
        const a = this.time * 2.6 + (i / n) * Math.PI * 2, ox = this.x + Math.cos(a) * R, oy = this.y - 10 + Math.sin(a) * R * 0.8;
        for (const f of this.foes) if (f.orbT <= 0 && Math.hypot(f.x - ox, f.y - (KINDS[f.kind].fly ? 14 : 4) - oy) < KINDS[f.kind].r + 5) { f.orbT = 0.45; this.hurtFoe(f, 1, ox, oy, 40); }
        for (const s of this.shots) if (s.kind === "spark" && Math.hypot(s.x - ox, s.y - oy) < 7) s.life = 0;
      }
    }
    // light darts
    if (u.darts) {
      this.dartCd -= dt;
      if (this.dartCd <= 0) {
        this.dartCd = 1.7 * 0.9 ** u.darts;
        const near = [...this.foes].filter((f) => f.popAt < 0).sort((a, b) => Math.hypot(a.x - this.x, a.y - this.y) - Math.hypot(b.x - this.x, b.y - this.y)).slice(0, u.darts);
        for (const f of near) {
          if (Math.hypot(f.x - this.x, f.y - this.y) > 190) continue;
          const tx = f.x, ty = f.y - (KINDS[f.kind].fly ? 14 : 5), sx = this.x, sy = this.y - 14, d = Math.hypot(tx - sx, ty - sy) || 1;
          this.shots.push({ x: sx, y: sy, vx: ((tx - sx) / d) * 210, vy: ((ty - sy) / d) * 210, life: 1.1, kind: "dart" });
        }
      }
    }
  }

  /** B: the Beacon flash, popping everything near and pushing the rest back. */
  private flare(): void {
    if (this.flareCd > 0) return;
    const lv = this.run.ups.burst;
    this.flareCd = FLARE.cool - 1.6 * lv;
    this.flareR = FLARE.r + 16 * lv;
    this.flareT = 0;
    this.c.sfx.sample("htl_shine", 0.5);
    this.c.sfx.whoosh({ gain: 0.2 });
    this.fx.play("flare", this.x, this.y - 12, { scale: Math.max(1, Math.round((this.flareR / 50) * 2) / 2) });
    for (const f of this.foes) {
      const d = Math.hypot(f.x - this.x, f.y - this.y);
      if (d < this.flareR) this.hurtFoe(f, 8 + 2 * lv, this.x, this.y, 200);
      else if (d < this.flareR * 1.6) { f.kx += ((f.x - this.x) / d) * 160; f.ky += ((f.y - this.y) / d) * 160; }
    }
    for (const s of this.shots) if (s.kind === "spark" && Math.hypot(s.x - this.x, s.y - this.y) < this.flareR) s.life = 0;
  }

  private updateShots(dt: number): void {
    for (const s of this.shots) {
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.life -= dt;
      if (s.life <= 0) continue;
      if (s.kind === "dart") {
        for (const f of this.foes) {
          if (f.dead || f.popAt >= 0) continue;
          if (Math.hypot(f.x - s.x, f.y - (KINDS[f.kind].fly ? 14 : 5) - s.y) < KINDS[f.kind].r + 3) {
            this.hurtFoe(f, 1 + 0.25 * this.run.ups.bright, s.x - s.vx, s.y - s.vy, 50);
            s.life = 0;
            break;
          }
        }
      } else if (this.playing && this.invuln <= 0 && Math.hypot(s.x - this.x, s.y - (this.y - 12)) < 7) {
        s.life = 0;
        this.bump(s.x - s.vx, s.y - s.vy);
      }
    }
    this.shots = this.shots.filter((s) => s.life > 0);
  }

  private updateMotes(dt: number): void {
    const reach = MOTE.reach + 14 * this.run.ups.magnet;
    for (const m of this.motes) {
      const heart = m.t < 0;
      if (!heart) m.t += dt;
      const dx = this.x - m.x, dy = this.y - 10 - m.y, d = Math.hypot(dx, dy) || 1;
      if (!m.pulled && (d < (heart ? reach * 0.6 : reach) || this.wonT >= 0)) m.pulled = true;
      if (m.pulled && this.lostT < 0) {
        const sp = MOTE.pull * (this.wonT >= 0 ? 1.6 : 1);
        m.x += (dx / d) * Math.min(d, sp * dt);
        m.y += (dy / d) * Math.min(d, sp * dt);
      }
      if (d < 7 && this.lostT < 0 && this.state === "playing") {
        m.t = heart ? -2 : 99;
        if (heart) {
          if (this.hearts < this.heartsMax) this.hearts++;
          else this.gain(3);
          this.fx.play("heart", this.x, this.y - 14, { scale: 0.5 });
          this.c.sfx.sample("htl_heart", 0.5);
        } else this.gain(m.big ? 4 : 1);
      }
    }
    this.motes = this.motes.filter((m) => m.t !== 99 && m.t !== -2 && m.t < MOTE.life);
  }

  private gain(n: number): void {
    if (this.sounds.mote <= 0) {
      this.c.sfx.sample(n > 1 ? "htl_mote2" : "htl_mote", 0.18);
      this.sounds.mote = 0.05;
    }
    this.run.xp += n;
    while (this.run.xp >= need(this.run.lvl)) {
      this.run.xp -= need(this.run.lvl);
      this.run.lvl++;
      this.run.pending++;
    }
  }

  // --- picking a power ---------------------------------------------------------------------------------------------

  private offer(): void {
    const open = UP_LIST.filter((u) => this.run.ups[u] < UPS[u].max);
    const options: (UpId | "cake")[] = [];
    const pool = [...open];
    // the very first pick always offers sparks or darts, so it feels big
    if (!this.run.ups.orbit && !this.run.ups.darts) {
      const big = pick(["orbit", "darts"] as const);
      options.push(big);
      pool.splice(pool.indexOf(big), 1);
    }
    while (options.length < 3 && pool.length) options.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
    if (options.length < 3) options.push("cake");
    this.choice = { options, at: 1, t: 0 };
    this.c.sfx.sample("htl_levelup", 0.45);
  }

  private choose(dt: number, input: Input): void {
    const ch = this.choice!;
    ch.t += dt;
    this.fx.update(dt * 0.25);
    if (ch.t < 0.35) return;
    const n = ch.options.length;
    if (input.pressed("left")) { ch.at = (ch.at + n - 1) % n; this.c.sfx.pop(0.12); }
    if (input.pressed("right")) { ch.at = (ch.at + 1) % n; this.c.sfx.pop(0.12); }
    if (!input.pressed("a")) return;
    const id = ch.options[ch.at];
    if (id === "cake") this.hearts = Math.min(this.heartsMax, this.hearts + 2);
    else {
      this.run.ups[id]++;
      if (id === "heart") { this.heartsMax++; this.hearts = Math.min(this.heartsMax, this.hearts + 1); }
      if (id === "burst") this.flareCd = Math.min(this.flareCd, 1);
    }
    this.run.pending--;
    this.choice = null;
    this.invuln = Math.max(this.invuln, 0.8);
    if (!this.c.sfx.sample("htl_upgrade", 0.45)) this.c.sfx.chime(8, { gain: 0.2 });
    this.fx.play("sparkle", this.x, this.y - 14);
  }

  // --- the ends ----------------------------------------------------------------------------------------------------

  /** The wave is held: every critter pops in a chain out from him, and the darkness pulls back. */
  private clearWave(): void {
    this.wonT = 0;
    this.shards = 1;
    const by = [...this.foes].sort((a, b) => Math.hypot(a.x - this.x, a.y - this.y) - Math.hypot(b.x - this.x, b.y - this.y));
    by.forEach((f, i) => (f.popAt = 0.15 + i * Math.max(0.012, 1.2 / Math.max(1, by.length))));
    this.shots = [];
    this.fx.play("flare", this.x, this.y - 12, { scale: 2 });
    this.flareT = 0;
    this.flareR = 200;
    this.c.sfx.fanfare();
    this.bannerSay(this.wave === WAVES.length - 1 ? "The light holds!" : "Wave held!");
    this.c.art.run.end = { level: this.c.level, state: copyRun(this.run) };
  }

  /** Endless: the hearts are gone, so the run ends, and the time is what counts. */
  private endRun(): void {
    this.wonT = 0;
    const secs = Math.floor(this.t);
    const record = secs > this.best;
    if (record) {
      this.best = secs;
      try { localStorage.setItem(BEST_KEY, String(secs)); } catch { /* private mode: the best just isn't kept */ }
    }
    this.bannerSay(record ? `New best: ${clock(secs)}!` : `You held it ${clock(secs)}`);
    this.c.sfx.chime(5, { gain: 0.25, length: 1.2 });
    this.c.art.run.end = null;
  }

  stars(): number {
    if (this.endless) return this.t >= 300 ? 3 : this.t >= 150 ? 2 : 1;
    return this.lostHearts === 0 ? 3 : this.lostHearts <= 2 ? 2 : 1;
  }

  private bannerSay(text: string): void {
    this.banner = { text, t: 0 };
  }

  private camFollow(dt: number): void {
    const tx = clamp(this.x - VIEW.w / 2, 0, ARENA.w - VIEW.w), ty = clamp(this.y - 12 - VIEW.h / 2, 0, ARENA.h - VIEW.h);
    const k = 1 - Math.exp(-8 * dt);
    this.cam.x += (tx - this.cam.x) * k;
    this.cam.y += (ty - this.cam.y) * k;
  }

  // --- drawing -----------------------------------------------------------------------------------------------------

  draw(g: CanvasRenderingContext2D): void {
    const a = this.c.art;
    const cx = Math.round(this.cam.x * S) / S, cy = Math.round(this.cam.y * S) / S;
    const art = () => g.setTransform(S, 0, 0, S, -cx * S, -cy * S);
    g.save();
    g.imageSmoothingEnabled = false;
    art();
    g.drawImage(a.ground, cx, cy, VIEW.w, VIEW.h, cx, cy, VIEW.w, VIEW.h);
    this.drawMotes(g, true);
    this.drawShadows(g);
    this.fx.draw(g, true);
    this.drawBeamUnder(g);
    // scenery, critters and the boy, back to front
    const items: { y: number; draw: () => void }[] = [];
    for (const s of a.scenery) if (s.x + s.img.width / 2 > cx - 8 && s.x - s.img.width / 2 < cx + VIEW.w + 8 && s.y - s.img.height < cy + VIEW.h) items.push({ y: s.y, draw: () => g.drawImage(s.img, Math.round(s.x - s.img.width / 2), Math.round(s.y - s.img.height)) });
    for (const f of this.foes) if (f.x > cx - 40 && f.x < cx + VIEW.w + 40 && f.y > cy - 40 && f.y < cy + VIEW.h + 60) items.push({ y: f.y, draw: () => this.drawFoe(g, f) });
    items.push({ y: this.y, draw: () => this.drawBoy(g) });
    items.sort((p, q) => p.y - q.y);
    for (const it of items) it.draw();
    this.drawMotes(g, false);
    this.drawSparks(g);
    this.drawShots(g);
    this.fx.draw(g);
    // the storm and the dark, then the light, in screen px
    g.setTransform(1, 0, 0, 1, 0, 0);
    this.drawStorm(g, cx, cy);
    this.drawDark(g, cx, cy);
    this.drawGlows(g, cx, cy);
    this.drawFlashMeter(g);
    this.drawXpBar(g);
    if (this.endless) this.drawTimer(g);
    this.drawBanner(g);
    if (this.choice) this.drawChoice(g);
    g.restore();
  }

  private drawShadows(g: CanvasRenderingContext2D): void {
    g.fillStyle = "rgba(40,60,90,0.22)";
    const blob = (x: number, y: number, r: number) => {
      g.beginPath();
      g.ellipse(Math.round(x), Math.round(y), r, Math.max(1.5, r * 0.4), 0, 0, Math.PI * 2);
      g.fill();
    };
    for (const f of this.foes) if (f.popAt < 0) blob(f.x, f.y, KINDS[f.kind].r * (KINDS[f.kind].fly ? 0.7 : 1));
    blob(this.x, this.y, 7);
  }

  private anim(f: Foe): FoeAnim | null {
    const c = this.c.art.climb, s = this.c.art.sky;
    switch (f.kind) {
      case "rat": return c.beetle?.run ?? null;
      case "bat": return c.bat?.fly ?? null;
      case "slime": return (f.phase ? c.hopper?.jump : c.hopper?.idle) ?? null;
      case "imp": return (f.phase === 2 ? c.gust?.blow : f.phase === 1 ? c.gust?.puff : c.gust?.idle) ?? null;
      case "mite": return s.mite?.walk ?? null;
      case "flapper": return s.flapper?.fly ?? null;
      case "biter": return s.biter?.walk ?? null;
      case "zapper": return (f.phase > 0 ? s.zapper?.zap : s.zapper?.idle) ?? null;
    }
  }

  private drawFoe(g: CanvasRenderingContext2D, f: Foe): void {
    if (f.popAt >= 0 && f.popAt < 0.05) return;
    const K = KINDS[f.kind], an = this.anim(f);
    const bob = K.fly ? 12 + Math.sin(f.t * 4) * 2 : 0;
    const x = Math.round(f.x), y = Math.round(f.y - bob);
    if (!an) {
      g.fillStyle = f.flash > 0 ? "#fff" : "#2a1d3a";
      g.beginPath();
      g.arc(x, y - K.r, K.r, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = "#ffe36a";
      g.fillRect(x - 3, y - K.r - 2, 2, 2);
      g.fillRect(x + 1, y - K.r - 2, 2, 2);
      return;
    }
    let fr: number;
    if (f.kind === "slime" && f.phase) fr = Math.min(an.frames.length - 1, Math.floor((((f.act % 1.3) - 0.5) / 0.8) * an.frames.length));
    else if (f.kind === "zapper" && f.phase > 0) fr = Math.min(an.frames.length - 1, Math.floor((1 - f.phase / 0.9) * an.frames.length));
    else fr = Math.floor(f.t * an.fps) % an.frames.length;
    // the imp's sheet is anchored on the back of its head (it hovers off a wall in the Climb): draw it by its middle
    const ax = f.kind === "imp" ? an.ax + 20 : an.ax;
    const ay = an.ay;
    g.save();
    g.translate(x, f.kind === "bat" || f.kind === "flapper" || f.kind === "zapper" || f.kind === "imp" ? y - 4 : y);
    if (f.flip) g.scale(-1, 1);
    g.drawImage(an.frames[fr], -ax, -ay);
    if (f.flash > 0) {
      g.globalCompositeOperation = "lighter";
      g.globalAlpha = 0.7;
      g.drawImage(an.frames[fr], -ax, -ay);
    }
    g.restore();
  }

  private drawBoy(g: CanvasRenderingContext2D): void {
    const art = this.c.art.heroes[this.c.player];
    let anim: HeroAnim = "idle", frame = Math.floor(this.time * 8) % art.idle.length;
    if (this.hurtT >= 0) { anim = "hurt"; frame = Math.min(art.hurt.length - 1, Math.floor(this.hurtT * 14)); }
    else if (this.c.player === "tristan" && this.beam.t >= 0) { anim = "slash"; frame = Math.min(art.slash.length - 1, Math.floor((this.beam.t / 0.3) * art.slash.length)); }
    else if (this.moving) { anim = "run"; frame = Math.floor(this.runPhase) % art.run.length; }
    const blink = this.invuln > 0 && this.hurtT < 0 && Math.floor(this.time * 14) % 2 === 0;
    const facing: 1 | -1 = anim === "slash" ? (Math.cos(this.swing) >= 0 ? 1 : -1) : this.facing;
    drawHero(g, art[anim][frame], this.x, this.y, facing, { x: heroMid(art, anim), y: FEET.y }, blink ? 0.35 : 1);
  }

  /** The Cutter's sweep and the lantern's ring, under the critters. */
  private drawBeamUnder(g: CanvasRenderingContext2D): void {
    if (this.beam.t < 0) return;
    const R = this.reach, x = this.x, y = this.y - 10;
    g.save();
    if (this.c.player === "henry") {
      const k = Math.min(1, this.beam.t / 0.3);
      g.globalAlpha = 1 - k * 0.8;
      g.strokeStyle = "#ffe9a8";
      g.lineWidth = 2;
      g.beginPath();
      g.ellipse(x, y, R * k, R * k * 0.85, 0, 0, Math.PI * 2);
      g.stroke();
      g.strokeStyle = "rgba(255,200,110,0.5)";
      g.lineWidth = 4;
      g.beginPath();
      g.ellipse(x, y, Math.max(1, R * k - 3), Math.max(1, (R * k - 3) * 0.85), 0, 0, Math.PI * 2);
      g.stroke();
    } else {
      const k = Math.min(1, this.beam.t / 0.16), a = this.swing;
      g.globalAlpha = 1 - Math.max(0, (this.beam.t - 0.12) / 0.18);
      g.lineCap = "round";
      for (const [w, col, r] of [[5, "rgba(255,120,80,0.45)", R - 4], [2, "#fff4e0", R - 2]] as const) {
        g.strokeStyle = col;
        g.lineWidth = w;
        g.beginPath();
        g.arc(x, y, r, a - 1.3, a - 1.3 + 2.6 * k);
        g.stroke();
      }
    }
    g.restore();
  }

  private drawSparks(g: CanvasRenderingContext2D): void {
    const n = this.run.ups.orbit;
    if (!n) return;
    const R = 26 + n * 2;
    for (let i = 0; i < n; i++) {
      const a = this.time * 2.6 + (i / n) * Math.PI * 2, ox = Math.round(this.x + Math.cos(a) * R), oy = Math.round(this.y - 10 + Math.sin(a) * R * 0.8);
      g.fillStyle = "#ffd36a";
      g.fillRect(ox - 2, oy, 5, 1);
      g.fillRect(ox, oy - 2, 1, 5);
      g.fillStyle = "#fffbe8";
      g.fillRect(ox - 1, oy - 1, 3, 3);
    }
  }

  private drawShots(g: CanvasRenderingContext2D): void {
    for (const s of this.shots) {
      const x = Math.round(s.x), y = Math.round(s.y);
      if (s.kind === "dart") {
        const d = Math.hypot(s.vx, s.vy) || 1;
        g.strokeStyle = "rgba(255,230,160,0.8)";
        g.lineWidth = 1;
        g.beginPath();
        g.moveTo(x - (s.vx / d) * 6, y - (s.vy / d) * 6);
        g.lineTo(x, y);
        g.stroke();
        g.fillStyle = "#fffbe8";
        g.fillRect(x - 1, y - 1, 2, 2);
      } else {
        const p = Math.floor(this.time * 12) % 2;
        g.fillStyle = p ? "#ff7ad9" : "#b44dff";
        g.fillRect(x - 2, y - 2, 4, 4);
        g.fillStyle = "#ffe6fb";
        g.fillRect(x - 1, y - 1, 2, 2);
      }
    }
  }

  /** Motes of light (little blue diamonds, big gold ones) and hearts; `under` is the ones lying on the snow. */
  private drawMotes(g: CanvasRenderingContext2D, under: boolean): void {
    for (const m of this.motes) {
      if (m.pulled === under) continue;
      const fade = m.t > MOTE.life - 3 && Math.floor(m.t * 8) % 2 ? 0.4 : 1;
      const x = Math.round(m.x), y = Math.round(m.y - 3 - (Math.sin(this.time * 4 + m.x) > 0.6 ? 1 : 0));
      g.globalAlpha = fade;
      if (m.t < 0) {
        // a heart
        g.fillStyle = "#c81e3c";
        g.fillRect(x - 3, y - 2, 2, 2); g.fillRect(x + 1, y - 2, 2, 2);
        g.fillRect(x - 4, y - 1, 8, 2); g.fillRect(x - 3, y + 1, 6, 1); g.fillRect(x - 2, y + 2, 4, 1); g.fillRect(x - 1, y + 3, 2, 1);
        g.fillStyle = "#ff9aa8";
        g.fillRect(x - 3, y - 1, 1, 1);
      } else if (m.big) {
        g.fillStyle = "#b8741c";
        g.fillRect(x - 1, y - 4, 3, 9); g.fillRect(x - 3, y - 2, 7, 5);
        g.fillStyle = "#ffd36a";
        g.fillRect(x, y - 3, 1, 7); g.fillRect(x - 2, y - 1, 5, 3);
        g.fillStyle = "#fffbe8";
        g.fillRect(x - 1, y - 1, 1, 1);
      } else {
        g.fillStyle = "#3f8fd8";
        g.fillRect(x, y - 2, 1, 5); g.fillRect(x - 1, y - 1, 3, 3);
        g.fillStyle = "#bfeaff";
        g.fillRect(x, y - 1, 1, 2);
      }
      g.globalAlpha = 1;
    }
  }

  /** Bedimurk's storm along the top of the plateau, squinting out at all the light. */
  private drawStorm(g: CanvasRenderingContext2D, cx: number, cy: number): void {
    if (this.storm <= 0) return;
    const top = (0 - cy) * S, bottom = (64 - cy) * S;
    if (bottom < 0) return;
    g.save();
    g.globalAlpha = this.storm;
    const grad = g.createLinearGradient(0, top, 0, bottom + 60);
    grad.addColorStop(0, "rgba(22,12,40,0.95)");
    grad.addColorStop(0.7, "rgba(40,22,66,0.75)");
    grad.addColorStop(1, "rgba(40,22,66,0)");
    g.fillStyle = grad;
    g.fillRect(0, top, VIEW.w * S, bottom + 60 - top);
    // rolling cloud puffs
    for (let i = 0; i < 34; i++) {
      const wx = i * 32 + Math.sin(this.time * 0.6 + i) * 8, wy = 44 + Math.sin(this.time * 0.9 + i * 1.7) * 6 + (i % 3) * 5;
      const X = (wx - cx) * S, Y = (wy - cy) * S, r = (16 + (i % 4) * 5) * S;
      if (X < -r || X > VIEW.w * S + r) continue;
      g.drawImage(this.c.art.puff, X - r * 1.6, Y - r * 1.6, r * 3.2, r * 3.2);
    }
    // two narrowed eyes in the dark, blinking now and then
    const ex = (ARENA.w / 2 - cx) * S, ey = (26 - cy) * S;
    const open = (this.time % 5.2) > 0.15;
    if (open && ex > -200 && ex < VIEW.w * S + 200) {
      g.fillStyle = "#ffd84a";
      g.shadowColor = "#ffcc33";
      g.shadowBlur = 24;
      for (const side of [-1, 1]) {
        g.beginPath();
        g.ellipse(ex + side * 70, ey, 30, 7, side * 0.18, 0, Math.PI * 2);
        g.fill();
      }
    }
    g.restore();
  }

  /** The dark closing in, worse each wave, with a hole of light round the boy that grows with Brighter Light. */
  private drawDark(g: CanvasRenderingContext2D, cx: number, cy: number): void {
    const amount = (0.2 + 0.07 * Math.min(this.stage, 5)) * (this.wonT >= 0 ? Math.max(0, 1 - this.wonT) : 1);
    if (amount <= 0.01) return;
    const d = this.dark, dg = d.getContext("2d")!, k = d.width / VIEW.w;
    dg.globalCompositeOperation = "source-over";
    dg.clearRect(0, 0, d.width, d.height);
    dg.fillStyle = `rgba(16,10,40,${amount})`;
    dg.fillRect(0, 0, d.width, d.height);
    dg.globalCompositeOperation = "destination-out";
    const hole = (x: number, y: number, r: number, a = 1) => {
      const grad = dg.createRadialGradient(x, y, r * 0.2, x, y, r);
      grad.addColorStop(0, `rgba(0,0,0,${a})`);
      grad.addColorStop(1, "rgba(0,0,0,0)");
      dg.fillStyle = grad;
      dg.fillRect(x - r, y - r, r * 2, r * 2);
    };
    hole((this.x - cx) * k, (this.y - 12 - cy) * k, (90 + 10 * this.run.ups.bright) * k);
    if (this.flareT >= 0) hole((this.x - cx) * k, (this.y - 12 - cy) * k, this.flareR * 1.4 * k, 1 - this.flareT / 0.6);
    g.save();
    g.imageSmoothingEnabled = true;
    g.drawImage(d, 0, 0, VIEW.w * S, VIEW.h * S);
    g.restore();
  }

  private drawGlows(g: CanvasRenderingContext2D, cx: number, cy: number): void {
    const a = this.c.art, X = (this.x - cx) * S, Y = (this.y - 14 - cy) * S;
    g.save();
    g.globalCompositeOperation = "lighter";
    g.globalAlpha = 0.28;
    const r = 120;
    g.drawImage(a.warm, X - r, Y - r, r * 2, r * 2);
    if (this.flareT >= 0) {
      const k = this.flareT / 0.6, rr = this.flareR * S * (0.5 + k);
      g.globalAlpha = (1 - k) * 0.8;
      g.drawImage(a.warm, X - rr, Y - rr, rr * 2, rr * 2);
    }
    g.globalAlpha = 0.5;
    for (const m of this.motes) {
      const mx = (m.x - cx) * S, my = (m.y - 3 - cy) * S;
      if (mx < -20 || mx > VIEW.w * S + 20 || my < -20 || my > VIEW.h * S + 20) continue;
      const s = m.big ? 44 : 26;
      g.drawImage(m.big || m.t < 0 ? a.warm : a.cool, mx - s / 2, my - s / 2, s, s);
    }
    g.restore();
  }

  /** The B flash, bottom left: a lantern that fills as it charges. */
  private drawFlashMeter(g: CanvasRenderingContext2D): void {
    const lv = this.run.ups.burst, total = FLARE.cool - 1.6 * lv, k = 1 - this.flareCd / total;
    const x = 90, y = 990, r = 46;
    g.save();
    g.fillStyle = "rgba(14,10,30,0.6)";
    g.beginPath();
    g.arc(x, y, r + 8, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = k >= 1 ? "#ffd36a" : "rgba(255,211,106,0.55)";
    g.lineWidth = 8;
    g.beginPath();
    g.arc(x, y, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * clamp(k, 0, 1));
    g.stroke();
    g.fillStyle = k >= 1 ? "#fff4d0" : "rgba(255,244,208,0.5)";
    g.font = `700 44px "Cinzel Variable", Georgia, serif`;
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText("B", x, y + 2);
    if (k >= 1) {
      g.globalCompositeOperation = "lighter";
      g.globalAlpha = 0.3 + 0.2 * Math.sin(this.time * 5);
      g.drawImage(this.c.art.warm, x - 90, y - 90, 180, 180);
    }
    g.restore();
  }

  /** Motes towards the next power, along the bottom. */
  private drawXpBar(g: CanvasRenderingContext2D): void {
    const k = clamp(this.run.xp / need(this.run.lvl), 0, 1);
    const x0 = 180, x1 = 1740, y = 1028, h = 22;
    g.save();
    g.fillStyle = "rgba(14,10,30,0.65)";
    g.beginPath();
    g.roundRect(x0 - 6, y - 6, x1 - x0 + 12, h + 12, 16);
    g.fill();
    const grad = g.createLinearGradient(x0, 0, x1, 0);
    grad.addColorStop(0, "#5fb4ff");
    grad.addColorStop(1, "#ffe08a");
    g.fillStyle = grad;
    g.beginPath();
    g.roundRect(x0, y, Math.max(h, (x1 - x0) * k), h, 11);
    g.fill();
    g.fillStyle = "#fff4d0";
    g.font = `700 30px "Cinzel Variable", Georgia, serif`;
    g.textAlign = "right";
    g.textBaseline = "middle";
    g.fillText(`Power ${this.run.lvl + 1}`, x1 + 2, y - 26);
    g.restore();
  }

  private drawTimer(g: CanvasRenderingContext2D): void {
    g.save();
    g.font = `700 54px "Cinzel Variable", Georgia, serif`;
    g.textAlign = "center";
    g.textBaseline = "top";
    g.lineWidth = 8;
    g.strokeStyle = "rgba(14,10,30,0.8)";
    const text = clock(Math.floor(this.t)) + (this.best ? `   ·   best ${clock(this.best)}` : "");
    g.strokeText(text, 960, 150);
    g.fillStyle = "#fff4d0";
    g.fillText(text, 960, 150);
    g.restore();
  }

  private drawBanner(g: CanvasRenderingContext2D): void {
    const t = this.banner.t;
    if (t < 0 || t > 2.6) return;
    const a = Math.min(1, t / 0.25) * Math.min(1, (2.6 - t) / 0.5);
    g.save();
    g.globalAlpha = a;
    g.font = `700 92px "Cinzel Variable", Georgia, serif`;
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.lineWidth = 12;
    g.strokeStyle = "rgba(14,10,30,0.85)";
    const y = 330 - (1 - Math.min(1, t / 0.3)) * 30;
    g.strokeText(this.banner.text, 960, y);
    g.fillStyle = "#fff4d0";
    g.fillText(this.banner.text, 960, y);
    g.restore();
  }

  /** Three power cards, each a picture with its name and a line saying what it does. */
  private drawChoice(g: CanvasRenderingContext2D): void {
    const ch = this.choice!, a = this.c.art;
    const appear = Math.min(1, ch.t / 0.25);
    g.save();
    g.fillStyle = `rgba(10,6,24,${0.6 * appear})`;
    g.fillRect(0, 0, VIEW.w * S, VIEW.h * S);
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.font = `700 70px "Cinzel Variable", Georgia, serif`;
    g.fillStyle = "#fff4d0";
    g.globalAlpha = appear;
    g.fillText("Pick a new power!", 960, 150);
    const n = ch.options.length, w = 460, h = 600, gap = 50, x0 = 960 - (n * w + (n - 1) * gap) / 2;
    ch.options.forEach((id, i) => {
      const on = i === ch.at;
      const x = x0 + i * (w + gap), y = 250 + (1 - appear) * 60 - (on ? 14 : 0);
      g.save();
      g.globalAlpha = appear;
      g.fillStyle = on ? "rgba(58,40,22,0.96)" : "rgba(30,22,40,0.92)";
      g.strokeStyle = on ? "#ffd36a" : "rgba(255,230,180,0.35)";
      g.lineWidth = on ? 8 : 3;
      if (on) { g.shadowColor = "rgba(255,200,90,0.8)"; g.shadowBlur = 40; }
      g.beginPath();
      g.roundRect(x, y, w, h, 28);
      g.fill();
      g.shadowBlur = 0;
      g.stroke();
      // the picture, with a glow
      const icon = a.icons[id], s = 210, ix = x + w / 2, iy = y + 160;
      g.globalCompositeOperation = "lighter";
      g.globalAlpha = appear * (on ? 0.6 : 0.3);
      g.drawImage(id === "orbit" || id === "magnet" || id === "darts" ? a.cool : a.warm, ix - 170, iy - 170, 340, 340);
      g.globalCompositeOperation = "source-over";
      g.globalAlpha = appear;
      const pixel = icon.width <= 64;
      g.imageSmoothingEnabled = !pixel;
      const k = s / Math.max(icon.width, icon.height) * (pixel ? 0.8 : 1);
      g.drawImage(icon, ix - (icon.width * k) / 2, iy - (icon.height * k) / 2 + (on ? Math.sin(this.time * 4) * 6 : 0), icon.width * k, icon.height * k);
      // name, level and words
      const info = id === "cake" ? CAKE : UPS[id];
      g.fillStyle = on ? "#ffe9a8" : "#f4e6c8";
      g.font = `700 46px "Cinzel Variable", Georgia, serif`;
      g.fillText(info.name, ix, y + 335);
      if (id !== "cake") {
        const lv = this.run.ups[id];
        g.font = `600 30px "Alegreya Variable", Georgia, serif`;
        g.fillStyle = "rgba(255,230,180,0.7)";
        g.fillText(lv ? `Level ${lv} → ${lv + 1}` : "New!", ix, y + 385);
      }
      g.font = `500 36px "Alegreya Variable", Georgia, serif`;
      g.fillStyle = "#fff8ec";
      const words = id === "cake" ? CAKE.text : (this.run.ups[id] === 0 && UPS[id].first) || UPS[id].text;
      wrap(g, words, w - 60).forEach((line, k2) => g.fillText(line, ix, y + 450 + k2 * 44));
      g.restore();
    });
    g.globalAlpha = appear;
    g.font = `600 36px "Alegreya Variable", Georgia, serif`;
    g.fillStyle = "rgba(255,244,208,0.85)";
    g.fillText("◀ ▶ choose     A take it", 960, 950);
    g.restore();
  }
}

// --- helpers -------------------------------------------------------------------------------------------------------

const clock = (secs: number) => `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, "0")}`;

function wrap(g: CanvasRenderingContext2D, text: string, width: number): string[] {
  const lines: string[] = [];
  let line = "";
  for (const word of text.split(" ")) {
    const next = line ? `${line} ${word}` : word;
    if (g.measureText(next).width > width && line) { lines.push(line); line = word; }
    else line = next;
  }
  if (line) lines.push(line);
  return lines;
}

/** A piece of a pixel sheet, cropped exactly to its drawn pixels (whole pixels, so it stays crisp at 4x). */
function cut(img: Img, x: number, y: number, w: number, h: number): HTMLCanvasElement | null {
  const c = canvas(w, h), g = c.getContext("2d", { willReadFrequently: true })!;
  g.drawImage(img as CanvasImageSource, x, y, w, h, 0, 0, w, h);
  const px = g.getImageData(0, 0, w, h).data;
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++)
      if (px[(j * w + i) * 4 + 3] > 8) { x0 = Math.min(x0, i); x1 = Math.max(x1, i); y0 = Math.min(y0, j); y1 = Math.max(y1, j); }
  if (x1 < 0) return null;
  const out = canvas(x1 - x0 + 1, y1 - y0 + 1);
  out.getContext("2d")!.drawImage(c, x0, y0, out.width, out.height, 0, 0, out.width, out.height);
  return out;
}

/** Where things are on Ryan's scenery sheet (tiles_deco, 1024 x 288). */
const DECO = {
  bare: [[16, 16, 108, 112], [124, 8, 98, 152], [220, 8, 92, 152], [318, 16, 108, 112]],
  pines: [[836, 16, 168, 144], [8, 160, 80, 128], [88, 188, 66, 100], [160, 224, 52, 64], [222, 236, 48, 52]],
  thicket: [[456, 16, 156, 176], [640, 16, 166, 176]],
  mounds: [[284, 200, 98, 56], [390, 228, 96, 28], [286, 258, 94, 30], [380, 258, 108, 30]],
} as const;

/** A random that gives the same plateau every time. */
function seeded(seed: number): () => number {
  let s = seed;
  return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
}

function buildScenery(deco: Img | null): { ground: HTMLCanvasElement; scenery: Art["scenery"] } {
  const R = seeded(7);
  const ground = canvas(ARENA.w, ARENA.h), g = ground.getContext("2d")!;
  // snow, in soft drifts with a few specks
  g.fillStyle = "#dbe5ee";
  g.fillRect(0, 0, ARENA.w, ARENA.h);
  for (let i = 0; i < 420; i++) {
    const x = Math.floor(R() * ARENA.w), y = Math.floor(R() * ARENA.h), w = 6 + Math.floor(R() * 26), h = 2 + Math.floor(R() * 4);
    g.fillStyle = R() < 0.5 ? "#cfdbe6" : "#eaf1f6";
    g.fillRect(x, y, w, h);
    g.fillRect(x + 2, y - 1, w - 4, 1);
    g.fillRect(x + 2, y + h, w - 4, 1);
  }
  for (let i = 0; i < 500; i++) {
    g.fillStyle = R() < 0.6 ? "#b9c9d8" : "#ffffff";
    g.fillRect(Math.floor(R() * ARENA.w), Math.floor(R() * ARENA.h), 1, 1);
  }
  // the old rune circle in the middle, where the boy starts
  const cx = Math.round((WALK.x0 + WALK.x1) / 2), cy = Math.round((WALK.y0 + WALK.y1) / 2 + 20);
  g.fillStyle = "#b7a676";
  for (let a = 0; a < Math.PI * 2; a += 0.012) {
    g.fillRect(Math.round(cx + Math.cos(a) * 46), Math.round(cy + Math.sin(a) * 26), 1, 1);
    g.fillRect(Math.round(cx + Math.cos(a) * 38), Math.round(cy + Math.sin(a) * 21), 1, 1);
  }
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2, x = Math.round(cx + Math.cos(a) * 42), y = Math.round(cy + Math.sin(a) * 23.5);
    g.fillRect(x - 1, y - 1, 3, 1);
    g.fillRect(x, y - 2, 1, 3);
  }
  const scenery: Art["scenery"] = [];
  if (!deco) return { ground, scenery };
  const pieces = (list: readonly (readonly number[])[]) => list.map(([x, y, w, h]) => cut(deco, x, y, w, h)).filter((c): c is HTMLCanvasElement => !!c);
  const bare = pieces(DECO.bare), pines = pieces(DECO.pines), thicket = pieces(DECO.thicket), mounds = pieces(DECO.mounds);
  const trees = [...bare, ...pines, ...pines];
  if (!trees.length) return { ground, scenery };
  const place = (img: HTMLCanvasElement, x: number, y: number) => scenery.push({ img, x, y });
  const any = (list: HTMLCanvasElement[]) => list[Math.floor(R() * list.length)];
  // a wall of trees along the top under the storm, thickets in its corners
  for (let x = 10; x < ARENA.w; x += 28 + R() * 20) place(any(trees), x, WALK.y0 - 18 + R() * 8);
  if (thicket[0]) place(thicket[0], 40, WALK.y0 - 6);
  if (thicket[1]) place(thicket[1], ARENA.w - 50, WALK.y0 - 4);
  // smaller trees down the sides, and only low pines and drifts along the bottom, so they don't hide him
  for (let y = WALK.y0 + 40; y < ARENA.h; y += 30 + R() * 18) {
    place(any([...bare, ...pines.slice(1)]), 8 + R() * 16, y);
    place(any([...bare, ...pines.slice(1)]), ARENA.w - 8 - R() * 16, y);
  }
  if (mounds.length) for (let x = 0; x < ARENA.w; x += 40 + R() * 24) place(any(mounds), x, ARENA.h + 12 + R() * 6);
  // a few low drifts out on the snow, kept off the middle
  for (let i = 0; i < 8; i++) {
    const list = mounds;
    if (!list.length) continue;
    let x = 0, y = 0;
    do { x = WALK.x0 + 40 + R() * (WALK.x1 - WALK.x0 - 80); y = WALK.y0 + 40 + R() * (WALK.y1 - WALK.y0 - 60); } while (Math.hypot(x - cx, (y - cy) * 1.6) < 110);
    place(list[Math.floor(R() * list.length)], x, y);
  }
  return { ground, scenery };
}

/** One frame of a pixel effect sheet, for a power's picture. */
function frameOf(sheet: Img | undefined, name: "gem" | FxName, f = 0): HTMLCanvasElement {
  const c = canvas(32, 32);
  if (!sheet) return c;
  if (name === "gem") { c.getContext("2d")!.drawImage(sheet as CanvasImageSource, 0, 0); return c; }
  const { w, h } = FX[name as FxName];
  const out = canvas(w, h);
  out.getContext("2d")!.drawImage(sheet as CanvasImageSource, f * w, 0, w, h, 0, 0, w, h);
  return out;
}

/** A little clock face for the HUD. */
function clockIcon(): string {
  const c = canvas(80, 80), g = c.getContext("2d")!;
  g.fillStyle = "#fff4d0";
  g.strokeStyle = "#8a6a2a";
  g.lineWidth = 6;
  g.beginPath();
  g.arc(40, 40, 30, 0, Math.PI * 2);
  g.fill();
  g.stroke();
  g.lineCap = "round";
  g.beginPath();
  g.moveTo(40, 40);
  g.lineTo(40, 20);
  g.moveTo(40, 40);
  g.lineTo(54, 46);
  g.stroke();
  return c.toDataURL();
}

export const holdLight: MinigameDef<Art> = {
  id: "hold_light",
  title: "Hold the Light",
  place: "The Skybridge · Bedimurk",
  levels: WAVES.length + 1,
  storyLevels: WAVES.length,
  touchPad: "stick",
  levelName: (i) => (i < WAVES.length ? `Wave ${i + 1}` : "Endless"),
  goal: (i) =>
    i < WAVES.length
      ? `Hold the light for ${WAVES[i]} seconds! Your light shines by itself: just keep moving. Grab the motes the critters leave, and pick a new power each time the bar fills.`
      : "How long can you hold the light? The shadows never stop coming. Beat your best time!",
  hint: () => "Keep moving and run round the critters, not through them. When they crowd in, press B for a big flash!",
  controls: () => [
    ["◀ ▶ ▲ ▼", "run (your light shines by itself)"],
    ["B", "Beacon flash, when it's charged"],
    ["◀ ▶ + A", "pick a new power"],
  ],
  doneText: "The shadows are gone. The light holds!",
  music: "bedimurk",
  sounds: ["htl_mote", "htl_mote2", "htl_levelup", "htl_pop", "htl_upgrade", "htl_bump", "htl_wave", "htl_heart", "htl_shine", "htl_swing"],

  async load(image) {
    const [heroes, fx, climb, sky, pickups, deco] = await Promise.all([
      loadHeroes(image),
      loadFx(image),
      loadFoeSprites(image),
      loadSkyFoes(image),
      loadPickups(image),
      image("minigames/skybridge/tiles_deco"),
    ]);
    const { ground, scenery } = buildScenery(deco);
    const icons: Record<UpId | "cake", Img> = {
      bright: pickups.ward,
      quick: pickups.quickfire,
      orbit: pickups.twin,
      darts: pickups.flare_shard,
      feet: pickups.featherleaf,
      magnet: frameOf(fx.gem, "gem"),
      heart: frameOf(fx.heart, "heart", 9),
      burst: pickups.beacon_ward,
      cake: frameOf(fx.heart, "heart", 12),
    };
    return {
      heroes,
      fx,
      climb,
      sky,
      pickups,
      ground,
      scenery,
      icons,
      warm: softLight("rgba(255,200,120,0.85)", 128),
      cool: softLight("rgba(170,215,255,0.85)", 128),
      puff: softLight("rgba(30,16,54,0.9)", 128),
      clock: clockIcon(),
      run: { start: null, end: null },
    };
  },

  level: (context) => new HoldLight(context),
};
