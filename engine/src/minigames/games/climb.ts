// The Climb (Region 2, Ironwood Valley): a side-view platformer up the inside of a hollow metal tree, one screen wide
// and many tall. Run, jump (hold A to go higher), slide down walls and kick off them, grab ledges and pull up. Thorny
// crystal spikes, iron spiders bobbing on their threads and crumbling rock stand in the way (scrap falls too, but only for
// show), and the critters of climbFoes.ts, a new kind or two per story stretch from the second on. Coins mark the way: a
// pocketful (COINS) is worth a heart, even one over; moss rings give back a heart, and the last one touched is where he wakes when his hearts run out. A critter shooed is
// gone for good. Reach the light at the top.
//
// Everything is drawn at the pixel art's own size and blown up 4x (480 x 270 art pixels on screen), from Ryan's tile
// sheets and the boys' old-build animation sheets. The trunk is dark, lit by the boy's lantern, the crystals, the moss and
// the daylight at the top (../platformer/lighting.ts); everything that can hurt brings its own light, so it is always
// seen in time. The rules are in ../platformer/physics.ts; the maps in climbLevels.ts.

import { canvas, clamp, damp, rand, shard, softLight, type Img } from "../framework/draw";
import type { Input } from "../framework/input";
import type { Hud, LevelContext, MinigameDef, Player } from "../framework/types";
import { loadFx, type FxSheets } from "../platformer/fx";
import { loadHeroes, type HeroArt } from "../platformer/hero";
import { Dust, Lighting, type Lamp, type Rgb } from "../platformer/lighting";
import { Cell, crumblesUnder, P, TILE } from "../platformer/physics";
import { Runner, S, TOOL_TIME, VIEW } from "../platformer/runner";
import { crumbleTile, drawBackWall, drawLips, drawTerrain, mossRuns, mossTile, type TerrainArt, type TerrainLook } from "../platformer/terrain";
import { drawAnim, foeFrames, Foes, loadFoeSprites, type FoeArt, type FoeHost } from "./climbFoes";
import { coins, parse, STORY_STRETCHES, STRETCHES, type Parsed } from "./climbLevels";

/** The colours of the light. */
const LIGHT = {
  /** With no lamp near, at the bottom of a stretch and at its top. */
  low: [60, 74, 126] as Rgb,
  high: [112, 108, 136] as Rgb,
  lantern: { tristan: [255, 194, 128] as Rgb, henry: [255, 208, 136] as Rgb },
  reach: 128,
  day: [255, 226, 168] as Rgb,
  crystal: [120, 226, 255] as Rgb,
  moss: [128, 236, 140] as Rgb,
  shard: [120, 200, 255] as Rgb,
  danger: [255, 150, 130] as Rgb,
  foe: [255, 236, 224] as Rgb,
  eyes: [255, 60, 40] as Rgb,
  bat: [176, 120, 255] as Rgb,
  bolt: [255, 120, 170] as Rgb,
};

/** This many coins make a heart; hearts can go this far over what he starts with. */
const COINS = { heart: 25, over: 2 };

const CRUMBLE = { shake: 0.5, gone: 3.5 };

interface Art {
  terrain: TerrainArt | null;
  heroes: Record<Player, HeroArt>;
  back: HTMLCanvasElement | null;
  crumble: HTMLCanvasElement | null;
  moss: HTMLCanvasElement | null;
  spider: HTMLCanvasElement[];
  scrap: HTMLCanvasElement;
  foes: FoeArt;
  shard: Img;
  shardGlow: Img;
  warm: Img;
  fx: FxSheets;
  icon: string;
}

interface Spider {
  x: number;
  top: number;
  bottom: number;
  y: number;
  t: number;
  /** Shooed: it zips up its thread and stays there. */
  gone: boolean;
}

interface Dropper {
  x: number;
  y: number;
  wait: number;
  warn: number;
  rock: { y: number; vy: number; spin: number } | null;
}

class Climb extends Runner<Art> {
  hud: Hud;

  private L: Parsed;
  private terrain: HTMLCanvasElement | null;
  private lips: HTMLCanvasElement | null;
  private cam: number;
  private crumbling = new Map<number, number>();
  private spiders: Spider[];
  private droppers: Dropper[];
  private rings: { x: number; y: number; used: boolean; glow: number }[];
  /** The last moss ring touched. */
  private camp: { x: number; y: number } | null = null;
  private shardAt: { x: number; y: number } | null;
  private shardT = -1;
  private coins: { x: number; y: number }[];
  private purse = 0;
  private heartsFull: number;
  private heightRows: number;
  private foes: Foes;
  private foeHost: FoeHost;
  private lights: Lighting;
  private motes = new Dust(VIEW);
  /** Where the lantern's light is: it swings after the hand that holds it. */
  private lamp: { x: number; y: number };
  /** Runs on behind the cards too, for flicker and shimmer. */
  private shine = 0;
  protected springy = true;
  /** The usual frame time while playing. A screen that can't keep up loses the glows and the dust, never the light. */
  private pace = 1 / 60;
  private plain = false;

  constructor(c: LevelContext<Art>) {
    const L = parse(STRETCHES[Math.min(c.level, STRETCHES.length - 1)].rows);
    super(c, L.grid, L.start);
    this.L = L;
    this.terrain = c.art.terrain ? drawTerrain(this.L.grid, c.art.terrain, STRETCHES[Math.min(c.level, STRETCHES.length - 1)].look) : null;
    this.lips = this.terrain && drawLips(this.L.grid, this.terrain);
    this.cam = this.camTarget();
    this.spiders = this.L.spiders.map((s, i) => ({ ...s, y: s.top + 8, t: i * 1.3, gone: false }));
    this.droppers = this.L.droppers.map((d, i) => ({ ...d, wait: 1.5 + i * 0.9, warn: 0, rock: null }));
    this.rings = this.L.checkpoints.map((k) => ({ ...k, used: false, glow: 0 }));
    this.foes = new Foes(L.grid, L.foes);
    const sfx = c.sfx;
    this.foeHost = {
      body: this.body,
      speed: this.speed,
      canHurt: () => this.invuln <= 0 && !this.respawnAt,
      hurt: (from) => this.hurt(false, from),
      bounce: (x, y) => {
        const b = this.body;
        b.vy = -335;
        b.mode = "air";
        b.airJumps = 1;
        this.fx.play("toon", x, y);
        this.effect("stomp", x, y - 16, () => this.burst(x, y, 8, "255,240,200", 50, 0.35));
      },
      burst: (x, y, n, colour, speed, life, grav) => this.burst(x, y, n, colour, speed, life, grav),
      // the "!" at half size (Ryan): a nudge, not a sign
      fx: (what, x, y) => (what === "smoke" ? this.shooFx(x, y) : this.fx.play(what, x, y, { scale: what === "alert" ? 0.5 : 1 })),
      sound: (what) => {
        if (what === "spit") sfx.pop(0.07);
        else if (what === "hop") sfx.pop(0.05);
        else if (what === "shoo") sfx.chime(9, { gain: 0.12, length: 0.4 });
        else if (what === "zap") { sfx.chime(12, { gain: 0.05, length: 0.15 }); sfx.pop(0.05); }
        else if (what === "crack") sfx.crackle(0.12);
        else if (what === "squish") sfx.pop(0.12);
        else if (what === "flap") sfx.whoosh({ gain: 0.07, length: 0.35, from: 700, to: 300 });
        else if (what === "drop") sfx.whoosh({ gain: 0.06, length: 0.25, from: 1400, to: 500 });
        else sfx.whoosh({ gain: 0.08, length: 0.9, from: 300, to: 900 });
      },
    };
    this.shardAt = this.L.shard;
    this.lamp = this.lampAt();
    this.lights = this.lightUp(STRETCHES[Math.min(c.level, STRETCHES.length - 1)].look);
    const hearts = c.easy ? 5 : 3;
    this.heartsFull = hearts;
    this.coins = coins(STRETCHES[Math.min(c.level, STRETCHES.length - 1)].rows, L.exitY);
    this.heightRows = Math.max(1, Math.round((this.L.start.y - this.L.exitY) / TILE));
    this.hud = { hearts, heartsMax: hearts, progress: 0, goal: this.heightRows, icons: [c.art.icon], active: -1, note: this.purseNote() };
  }

  private purseNote(): string {
    return `Coins ${this.purse % COINS.heart} / ${COINS.heart}`;
  }

  /** Every light that stays put: the daylight, the crystals and the moss. */
  private lightUp(look?: TerrainLook): Lighting {
    const g = this.L.grid, lamps: Lamp[] = [];
    for (let cy = 0; cy < g.h; cy++)
      for (let cx = 0; cx < g.w; cx++) {
        const cell = g.cells[cy * g.w + cx];
        if (cell !== Cell.Thorns && cell !== Cell.ThornsDown) continue;
        const y = cy * TILE + (cell === Cell.Thorns ? 9 : 7);
        // a long row's lights add up, so each gives less
        let row = 0;
        for (let k = -2; k <= 2; k++) if (g.cells[cy * g.w + cx + k] === cell) row++;
        lamps.push({ x: cx * TILE + 8, y, r: 40, colour: LIGHT.crystal, power: 1.25 / (row + 1), bloom: 0.42 / (row + 1) });
      }
    for (const m of mossRuns(g, look))
      for (let cx = m.c0; cx <= m.c1; cx += 2)
        lamps.push({ x: (Math.min(cx + 0.5, m.c1) + 0.5) * TILE, y: m.cy * TILE - 3, r: 34, colour: LIGHT.moss, power: 0.34, bloom: 0.09 });
    const top = this.L.exitY / (g.h * TILE);
    const mix = (k: number): Rgb => {
      // the last stretch below the way out warms into day
      const day = clamp(1 - (1 - k - top) * g.h / 11, 0, 1) ** 2;
      const at = (i: number) => Math.round((LIGHT.low[i] + (LIGHT.high[i] - LIGHT.low[i]) * k) * (1 - day) + LIGHT.day[i] * day);
      return [at(0), at(1), at(2)];
    };
    return new Lighting(g, VIEW, mix, lamps);
  }

  /** The hand that holds the lantern. */
  private lampAt(): { x: number; y: number } {
    const b = this.body, out = this.lanternOut();
    if (out) return out;
    return b.mode === "hang" || b.mode === "climb" ? { x: b.x, y: b.y - 18 } : { x: b.x + b.facing * 4, y: b.y - 18 };
  }

  private camTarget(): number {
    const maxCam = this.L.grid.h * TILE - VIEW.h;
    return clamp(this.body.y - VIEW.h * 0.62, 0, maxCam);
  }

  // --- play ----------------------------------------------------------------------------------------------------------

  update(dt: number, input: Input): void {
    this.time += dt;
    this.pace = damp(this.pace, dt, 0.8, dt);
    if (this.pace > 1 / 42) this.plain = true;
    const b = this.body;
    const playing = this.playing;
    const pad = this.readPad(input);
    if (this.respawning(dt)) this.cam = this.camTarget();
    const thorns = this.physics(dt, pad, undefined, () => (playing ? this.foes.push(b) : 0));

    if (playing) {
      if (thorns && this.invuln <= 0) this.hurt(true);
      this.startTool(input);
      if (this.toolOn) this.useTool();
      this.crumbles(dt);
      this.updateSpiders(dt);
      this.updateDroppers(dt);
      this.foeHost.body = this.body;
      this.foes.update(dt, this.foeHost);
      this.updateRings(dt);
      this.updateShard();
      this.updateCoins();
      this.trackSafe();
      if (b.y <= this.L.exitY) this.win();
    }
    // a long fall off the bottom of the view can't happen (the trunk has a floor), but just in case
    if (b.y > this.L.grid.h * TILE + 40) this.respawnAt = { ...this.safe };

    if (this.shardT >= 0) this.shardT += dt;
    this.tick(dt);
    this.cam = damp(this.cam, this.camTarget(), 6, dt);

    this.hud.progress = clamp(Math.round((this.L.start.y - Math.min(b.y, this.bestY())) / TILE), 0, this.heightRows);
  }

  private best = Infinity;
  private bestY(): number {
    this.best = Math.min(this.best, this.body.y);
    return this.best;
  }

  /** Remember the last good place to stand, for coming back after thorns. */
  private trackSafe(): void {
    const b = this.body;
    if (b.mode !== "ground" || b.t < 0.15 || this.invuln > 0) return;
    const g = this.L.grid, cy = Math.floor((b.y - 1) / TILE), under = Math.floor((b.y + 1) / TILE);
    for (let dx = -1; dx <= 1; dx++) {
      const cx = Math.floor(b.x / TILE) + dx;
      const here = g.cells[cy * g.w + cx], below = g.cells[under * g.w + cx];
      if (here === Cell.Thorns || here === Cell.ThornsDown || below === Cell.Crumble) return;
    }
    this.safe = { x: b.x, y: b.y, facing: b.facing };
  }

  private crumbles(dt: number): void {
    const g = this.L.grid;
    for (const i of crumblesUnder(g, this.body)) if (!this.crumbling.has(i)) { this.crumbling.set(i, 0); this.c.sfx.crackle(0.08); }
    for (const [i, t] of this.crumbling) {
      const nt = t + dt;
      this.crumbling.set(i, nt);
      if (t < CRUMBLE.shake && nt >= CRUMBLE.shake) {
        g.gone!.set(i, CRUMBLE.gone);
        const x = (i % g.w) * TILE + 8, y = Math.floor(i / g.w) * TILE + 8;
        this.fx.play("land", x, y, { scale: 0.75 });
        for (let k = 0; k < 7; k++) this.dots.push({ x: x + rand(-7, 7), y: y + rand(-6, 6), vx: rand(-20, 20), vy: rand(0, 40), life: 0.7, max: 0.7, colour: "120,95,90", grav: 400 });
        this.c.sfx.thud(0.15);
      }
    }
    for (const [i, left] of g.gone!) {
      const nl = left - dt;
      if (nl > 0) { g.gone!.set(i, nl); continue; }
      // grows back, but not into the hero
      const x = (i % g.w) * TILE, y = Math.floor(i / g.w) * TILE, b = this.body;
      if (b.x + P.w / 2 > x && b.x - P.w / 2 < x + TILE && b.y > y && b.y - P.h < y + TILE) continue;
      g.gone!.delete(i);
      this.crumbling.delete(i);
    }
  }

  private useTool(): void {
    this.foes.shoo((box) => this.toolHits(box), this.foeHost);
    for (const s of this.spiders) {
      if (s.gone) continue;
      // legs and all
      if (this.toolHits({ x0: s.x - 11, y0: s.y - 9, x1: s.x + 11, y1: s.y + 9 })) {
        s.gone = true;
        // the blade's impact (or sparks off the iron), and he shoots back up his thread
        if (!this.shooFx(s.x, s.y, false)) {
          this.burst(s.x, s.y, 14, "255,230,170", 110, 0.45, 120);
          this.burst(s.x, s.y, 6, "255,255,255", 60, 0.25);
        }
        this.c.sfx.thud(0.12);
        this.c.sfx.chime(9, { gain: 0.12, length: 0.4 });
      }
    }
  }

  private updateSpiders(dt: number): void {
    const b = this.body;
    for (const s of this.spiders) {
      if (s.gone) { s.y = Math.max(s.top - 14, s.y - 260 * dt); continue; }
      // down the thread to the bottom, a pause, back up, a pause
      s.t += dt * this.speed;
      const T = 3.4, k = (s.t % T) / T;
      const reach = k < 0.35 ? k / 0.35 : k < 0.5 ? 1 : k < 0.85 ? 1 - (k - 0.5) / 0.35 : 0;
      const ease = reach * reach * (3 - 2 * reach);
      s.y = s.top + 10 + (s.bottom - 8 - (s.top + 10)) * ease;
      if (this.invuln <= 0 && Math.abs(s.x - b.x) < 6 + P.w / 2 && s.y + 6 > b.y - P.h && s.y - 6 < b.y) this.hurt(false, s.x);
    }
  }

  private updateDroppers(dt: number): void {
    const b = this.body, g = this.L.grid;
    for (const d of this.droppers) {
      if (d.rock) {
        d.rock.vy = Math.min(320, d.rock.vy + 700 * dt);
        d.rock.y += d.rock.vy * dt;
        d.rock.spin += dt * 6;
        const cy = Math.floor((d.rock.y + 4) / TILE), cx = Math.floor(d.x / TILE);
        const cell = g.cells[cy * g.w + cx];
        if (cy >= g.h || cell === Cell.Rock || cell === Cell.Crumble || cell === Cell.Plank) {
          for (let k = 0; k < 6; k++) this.dots.push({ x: d.x + rand(-4, 4), y: cy * TILE, vx: rand(-50, 50), vy: rand(-70, -20), life: 0.5, max: 0.5, colour: "150,120,95", grav: 300 });
          if (Math.abs(cy * TILE - (this.cam + VIEW.h / 2)) < VIEW.h) this.c.sfx.thud(0.12);
          d.rock = null;
          d.wait = rand(2.2, 3.4) / this.speed;
        } else if (Math.abs(d.x - b.x) < 5 + P.w / 2 && d.rock.y + 4 > b.y - P.h && d.rock.y - 4 < b.y) {
          // it falls too fast to dodge (Ryan), so it never hurts: it crumbles to dust on his head
          this.burst(d.x, d.rock.y, 14, "225,205,180", 60, 0.5, 200);
          this.c.sfx.pop(0.06);
          d.rock = null;
          d.wait = rand(2.2, 3.4) / this.speed;
        }
        continue;
      }
      if (d.warn > 0) {
        d.warn -= dt;
        if (Math.random() < dt * 30) this.dots.push({ x: d.x + rand(-4, 4), y: d.y + 2, vx: 0, vy: rand(20, 50), life: 0.6, max: 0.6, colour: "170,150,130", grav: 120 });
        // dropped from high above: a trickle of grit falls into view too, so it's never a surprise
        if (d.y < this.cam - 8 && Math.random() < dt * 30) this.dots.push({ x: d.x + rand(-3, 3), y: this.cam + rand(0, 6), vx: 0, vy: rand(60, 90), life: 0.7, max: 0.7, colour: "170,150,130", grav: 160 });
        if (d.warn <= 0) d.rock = { y: d.y + 4, vy: 0, spin: 0 };
        continue;
      }
      d.wait -= dt;
      if (d.wait <= 0) d.warn = 0.8 / this.speed;
    }
  }

  private updateRings(dt: number): void {
    const b = this.body;
    for (const r of this.rings) {
      r.glow = damp(r.glow, r.used ? 0.35 : 1, 3, dt);
      if (!r.used && Math.abs(r.x - b.x) < 14 && Math.abs(r.y - b.y) < 20) {
        r.used = true;
        this.camp = { x: r.x, y: r.y };
        this.hud.hearts = Math.min(this.hud.heartsMax, this.hud.hearts + 1);
        this.c.sfx.chime(10, { gain: 0.16, length: 0.9 });
        this.c.sfx.sample("item_pickup", 0.35);
        this.fx.play("cureBack", r.x, r.y - 26, { back: true });
        this.fx.play("cureFront", r.x, r.y - 26);
        this.effect("heart", r.x, r.y - 20, () => {
          for (let i = 0; i < 12; i++) this.dots.push({ x: r.x + rand(-10, 10), y: r.y - rand(0, 16), vx: rand(-20, 20), vy: rand(-60, -20), life: 0.9, max: 0.9, colour: "170,255,180", grav: -10 });
        });
      }
    }
  }

  /** Out of hearts: he wakes at the last moss ring with all of them back. Without one, the stretch starts over. */
  protected hurt(back: boolean, from?: number): void {
    super.hurt(back, from);
    if (this.hud.hearts > 0 || !this.camp) return;
    this.lostT = -1;
    this.hud.hearts = this.hud.heartsMax;
    this.safe = { ...this.camp, facing: 1 };
    this.respawnAt = { ...this.safe };
  }

  /** The stretches are long, so one bump still earns three stars. */
  stars(): number {
    return this.lost <= 1 ? 3 : this.lost <= 3 ? 2 : 1;
  }

  private updateShard(): void {
    const s = this.shardAt, b = this.body;
    if (!s || this.shards) return;
    if (Math.abs(s.x - b.x) < 12 && s.y > b.y - P.h - 4 && s.y < b.y + 4) {
      this.shards = 1;
      this.shardT = 0;
      this.fx.play("sparkle", s.x, s.y);
      this.c.sfx.chime(12, { gain: 0.2, length: 1.6 });
      this.c.sfx.sample("shard_collect", 0.4);
    }
  }

  private updateCoins(): void {
    const b = this.body;
    let got = 0;
    this.coins = this.coins.filter((k) => {
      if (Math.abs(k.x - b.x) > 14 || k.y < b.y - P.h - 8 || k.y > b.y + 6) return true;
      got++;
      this.fx.play("glint", k.x, k.y);
      return false;
    });
    if (!got) return;
    // a run of coins climbs the scale
    this.c.sfx.chime(6 + (this.purse % 5), { gain: 0.09, length: 0.25 });
    const before = Math.floor(this.purse / COINS.heart);
    this.purse += got;
    this.hud.note = this.purseNote();
    if (Math.floor(this.purse / COINS.heart) === before) return;
    if (this.hud.hearts === this.hud.heartsMax) this.hud.heartsMax = Math.min(this.heartsFull + COINS.over, this.hud.heartsMax + 1);
    this.hud.hearts = Math.min(this.hud.heartsMax, this.hud.hearts + 1);
    this.fx.play("heart", b.x, b.y - 34);
    this.c.sfx.chime(11, { gain: 0.18, length: 0.9 });
    this.c.sfx.sample("item_pickup", 0.35);
  }

  /** Out at the top: streamers, fireworks and a big CLEAR! over the view. */
  protected win(): void {
    if (this.wonT >= 0) return;
    super.win();
    const x = VIEW.w / 2, y = this.camTarget() + 104;
    this.fx.play("clear", x, y, { delay: 0.15 });
    this.fx.play("party", x - 150, y + 60, { delay: 0.1 });
    this.fx.play("party", x + 150, y + 60, { delay: 0.1, flip: true });
    [[-120, -30, 0.35], [130, -10, 0.6], [-40, -50, 0.9], [70, 50, 1.2], [-150, 40, 1.5]].forEach(([dx, dy, delay]) => this.fx.play("firework", x + dx, y + dy, { delay }));
  }

  // --- drawing -------------------------------------------------------------------------------------------------------

  draw(g: CanvasRenderingContext2D, dt = 0): void {
    const a = this.c.art;
    this.shine += dt;
    const cam = Math.round(this.cam * S) / S;
    g.save();
    g.fillStyle = "#0b0810";
    g.fillRect(0, 0, VIEW.w * S, VIEW.h * S);
    g.imageSmoothingEnabled = false;
    g.setTransform(S, 0, 0, S, 0, 0);
    // the back wall drifts slower than the rock, for depth
    if (a.back) {
      const h = a.back.height, off = ((cam * 0.55) % h + h) % h;
      for (let y = -off; y < VIEW.h; y += h) g.drawImage(a.back, 0, Math.round(y * S) / S);
    }
    g.translate(0, -cam);
    if (this.terrain) g.drawImage(this.terrain, 0, cam, VIEW.w, VIEW.h, 0, cam, VIEW.w, VIEW.h);
    else this.drawPlainTerrain(g, cam);
    this.drawCrumbles(g);
    this.drawRings(g);
    this.drawDroppers(g);
    this.drawSpiders(g);
    this.foes.draw(g, this.c.art.foes, this.time, cam, cam + VIEW.h);
    this.light(cam, dt);
    g.translate(0, cam);
    this.lights.shade(g);
    g.globalAlpha = 0.34;
    if (this.lips) g.drawImage(this.lips, 0, cam, VIEW.w, VIEW.h, 0, 0, VIEW.w, VIEW.h);
    g.translate(0, -cam);
    this.drawCrumbles(g);
    // critters again over the dark, so none is ever hard to see
    g.globalAlpha = 0.4;
    this.drawDroppers(g);
    g.globalAlpha = 0.75;
    this.drawSpiders(g);
    this.foes.draw(g, this.c.art.foes, this.time, cam, cam + VIEW.h);
    g.globalAlpha = 1;
    g.translate(0, cam);
    if (!this.plain) this.lights.shine(g);
    g.translate(0, -cam);
    this.drawCoins(g);
    this.drawToolFx(g);
    this.drawHero(g);
    this.drawDots(g);
    g.translate(0, cam);
    if (!this.plain) this.drawDust(g, cam, dt);
    g.restore();
    this.drawShard(g, cam);
    this.drawFade(g);
  }

  /** This frame's lights: the lantern, and a pool round everything that moves. */
  private light(cam: number, dt: number): void {
    const L = this.lights, to = this.lampAt(), t = this.shine;
    if (Math.hypot(to.x - this.lamp.x, to.y - this.lamp.y) > 60) this.lamp = to;
    this.lamp.x = damp(this.lamp.x, to.x, 16, dt);
    this.lamp.y = damp(this.lamp.y, to.y, 22, dt);
    L.begin(cam, 0.85 + 0.15 * Math.sin(t * 1.6));
    this.daylight(cam);
    // a flame's flicker, and the B tool's flash on top (Henry's flare reaches far; the Cutter only sparks)
    const flash = this.tool.t < 0 ? 0 : (1 - this.tool.t / TOOL_TIME[this.tool.kind]) * (this.tool.kind === "shine" ? 1 : 0.25);
    const r = LIGHT.reach * (1 + 0.025 * Math.sin(t * 9) + 0.02 * Math.sin(t * 23.7) + 0.55 * flash);
    const flame = LIGHT.lantern[this.c.player];
    L.lantern(this.lamp.x, this.lamp.y, r, flame, 0.92, 0.15);
    if (this.hiddenT <= 0) L.glow(this.lamp.x, this.lamp.y, 26, flame, 0.3 + 0.04 * Math.sin(t * 13));

    for (const s of this.spiders) {
      if (s.y < s.top - 12) continue;
      L.pool(s.x, s.y, 40, LIGHT.danger, 0.85);
      // Will's spider hangs head down, the stand-in head up
      const own = this.c.art.foes.sprites?.spider;
      L.glow(s.x, s.y + (own ? 8 : -3), own ? 5 : 7, LIGHT.eyes, 0.45);
    }
    for (const f of this.foes.list) {
      if (f.gone) continue;
      const k = this.foes.box(f);
      L.pool((k.x0 + k.x1) / 2, (k.y0 + k.y1) / 2, 22 + (k.x1 - k.x0) * 0.8, LIGHT.foe, 0.85);
      // a dusky bat on dusky stone needs a halo
      if (f.kind === "bat") L.glow(f.x, f.y, 24, LIGHT.bat, 0.4);
      // a gazer's eye lights up before it fires
      if (f.kind === "gazer" && f.phase >= 2) L.glow((k.x0 + k.x1) / 2, (k.y0 + k.y1) / 2, 16, LIGHT.bolt, 0.6);
    }
    for (const s of this.foes.seeds) {
      const colour = s.bolt ? LIGHT.bolt : LIGHT.moss;
      L.pool(s.x, s.y, 26, colour, 0.9);
      L.glow(s.x, s.y, 10, colour, 0.6);
    }
    for (const k of this.rings) {
      L.pool(k.x, k.y - 14, 62, LIGHT.moss, 0.75 * k.glow);
      L.glow(k.x, k.y - 16, 30, LIGHT.moss, (0.36 + 0.06 * Math.sin(t * 2.2 + k.x)) * k.glow);
    }
    if (this.shardAt && !this.shards) L.pool(this.shardAt.x, this.shardAt.y, 58 + 4 * Math.sin(t * 3), LIGHT.shard, 0.8);
  }

  /** Daylight pouring in at the top of the trunk, in slow slanting shafts. */
  private daylight(cam: number): void {
    const top = -cam, long = 246, g = this.lights.air;
    if (top + long < 0) return;
    const grad = g.createLinearGradient(0, top, 0, top + long);
    grad.addColorStop(0, "rgba(255,226,168,0.5)");
    grad.addColorStop(0.35, "rgba(255,214,150,0.2)");
    grad.addColorStop(1, "rgba(255,200,130,0)");
    g.fillStyle = grad;
    g.globalAlpha = 0.45;
    g.fillRect(0, top, VIEW.w, long);
    for (let i = 0; i < 6; i++) {
      const x = 50 + i * 76 + Math.sin(this.shine * 0.21 + i * 2.1) * 12, w = 16 + ((i * 37) % 26);
      g.globalAlpha = 0.34 + 0.2 * Math.sin(this.shine * 0.6 + i * 1.7);
      g.beginPath();
      g.moveTo(x, top);
      g.lineTo(x + w, top);
      g.lineTo(x + w * 1.7 - 58, top + long);
      g.lineTo(x - w * 0.5 - 58, top + long);
      g.fill();
    }
  }

  private drawDust(g: CanvasRenderingContext2D, cam: number, dt: number): void {
    const b = this.body, lx = this.lamp.x, ly = this.lamp.y - cam, day = this.L.exitY - cam;
    this.motes.draw(g, dt, cam, { x: b.x, y: b.y - 15 - cam, vx: b.vx, vy: b.vy }, LIGHT.day, (x, y) =>
      Math.min(1, 0.1 + 0.85 * Math.max(0, 1 - Math.hypot(x - lx, y - ly) / LIGHT.reach) + 0.6 * clamp(1 - (y - day) / 180, 0, 1)));
  }

  private drawPlainTerrain(g: CanvasRenderingContext2D, cam: number): void {
    const grid = this.L.grid;
    for (let cy = Math.floor(cam / TILE); cy <= Math.floor((cam + VIEW.h) / TILE); cy++)
      for (let cx = 0; cx < grid.w; cx++) {
        const c = grid.cells[cy * grid.w + cx];
        if (c === Cell.Rock) g.fillStyle = "#3a2c30";
        else if (c === Cell.Plank) g.fillStyle = "#6e4a2a";
        else if (c === Cell.Thorns || c === Cell.ThornsDown) g.fillStyle = "#c8e8e8";
        else continue;
        g.fillRect(cx * TILE, cy * TILE, TILE, c === Cell.Plank ? 4 : TILE);
      }
  }

  private drawCrumbles(g: CanvasRenderingContext2D): void {
    const grid = this.L.grid, tile = this.c.art.crumble;
    // only the rows in view
    const from = Math.max(0, Math.floor(this.cam / TILE) - 1) * grid.w, to = Math.min(grid.cells.length, from + (Math.ceil(VIEW.h / TILE) + 2) * grid.w);
    for (let i = from; i < to; i++) {
      if (grid.cells[i] !== Cell.Crumble || grid.gone!.has(i)) continue;
      const t = this.crumbling.get(i);
      const shake = t !== undefined && t < CRUMBLE.shake ? Math.round(Math.sin(this.time * 70) * (t / CRUMBLE.shake) * 1.5) : 0;
      const x = (i % grid.w) * TILE + shake, y = Math.floor(i / grid.w) * TILE;
      if (tile) g.drawImage(tile, x, y);
      else { g.fillStyle = "#5a4440"; g.fillRect(x, y, TILE, TILE); }
    }
  }

  private drawRings(g: CanvasRenderingContext2D): void {
    const moss = this.c.art.moss;
    for (const r of this.rings) {
      if (moss) g.drawImage(moss, Math.round(r.x - moss.width / 4), r.y - 6, moss.width / 2, moss.height);
      // the ring: a hoop of glowing moss
      g.strokeStyle = `rgba(150,240,160,${0.35 + 0.55 * r.glow})`;
      g.lineWidth = 2;
      g.beginPath();
      g.ellipse(r.x, r.y - 16, 9, 13, 0, 0, Math.PI * 2);
      g.stroke();
    }
  }

  private drawCoins(g: CanvasRenderingContext2D): void {
    const coin = this.c.art.fx.coin as CanvasImageSource | undefined;
    for (const k of this.coins) {
      if (k.y < this.cam - 10 || k.y > this.cam + VIEW.h + 10) continue;
      // each a little behind the last, so a row ripples
      const f = Math.floor(this.time * 15 + k.x * 0.1) % 14;
      if (coin) g.drawImage(coin, f * 16, 0, 16, 16, k.x - 8, k.y - 8, 16, 16);
      else { g.fillStyle = "#ffd35a"; g.fillRect(k.x - 3, k.y - 4, 6, 8); }
    }
  }

  private drawSpiders(g: CanvasRenderingContext2D): void {
    const frames = this.c.art.spider, own = this.c.art.foes.sprites?.spider;
    for (const s of this.spiders) {
      if (s.y < s.top - 12 || s.y < this.cam - 20 || s.top > this.cam + VIEW.h) continue;
      g.fillStyle = "rgba(210,210,220,0.55)";
      g.fillRect(Math.round(s.x), s.top, 1, Math.max(0, Math.round(s.y - s.top - 4)));
      if (own) {
        if (own.web) g.drawImage(own.web, Math.round(s.x - own.web.width / 2), s.top);
        // which way it's going along its thread (see updateSpiders)
        const k = (s.t % 3.4) / 3.4, up = s.gone || k >= 0.5, still = !s.gone && ((k >= 0.35 && k < 0.5) || k >= 0.85);
        drawAnim(g, up ? own.up : own.down, still ? 0 : Math.floor(this.time * 15), s.x, s.y, false);
        continue;
      }
      const f = frames[Math.floor(this.time * 6 + s.x) % frames.length];
      g.drawImage(f, Math.round(s.x - f.width / 2), Math.round(s.y - f.height / 2));
    }
  }

  private drawDroppers(g: CanvasRenderingContext2D): void {
    const scrap = this.c.art.scrap;
    for (const d of this.droppers) {
      if (!d.rock) continue;
      g.save();
      g.translate(Math.round(d.x), Math.round(d.rock.y));
      g.rotate(Math.round(d.rock.spin * 2) * (Math.PI / 4));
      g.drawImage(scrap, -scrap.width / 2, -scrap.height / 2);
      g.restore();
    }
  }

  private drawShard(g: CanvasRenderingContext2D, cam: number): void {
    const a = this.c.art, s = this.shardAt;
    if (!s) return;
    if (!this.shards) {
      const x = s.x * S, y = (s.y - cam) * S + Math.sin(this.time * 3) * 8;
      if (y < -100 || y > VIEW.h * S + 100) return;
      g.save();
      g.globalCompositeOperation = "lighter";
      g.globalAlpha = 0.6 + 0.2 * Math.sin(this.time * 4);
      g.drawImage(a.shardGlow, x - 70, y - 70, 140, 140);
      g.restore();
      this.drawGem(g, x, y, 1);
    } else if (this.shardT >= 0 && this.shardT < 1) {
      const x = this.body.x * S, y = (this.body.y - 40 - cam) * S - this.shardT * 160;
      this.drawGem(g, x, y, 1 - this.shardT);
    }
  }

  /** The light shard (screen px): the pack's blue gem, 3 screen px per icon px so it stays crisp; else the drawn one. */
  private drawGem(g: CanvasRenderingContext2D, x: number, y: number, alpha: number): void {
    const a = this.c.art, gem = a.fx?.gem, spin = a.fx?.gemspin;
    g.save();
    g.globalAlpha = alpha;
    g.imageSmoothingEnabled = false;
    if (spin) g.drawImage(spin as CanvasImageSource, (Math.floor(this.time * 10) % 7) * 32, 0, 32, 32, Math.round(x - 48), Math.round(y - 48), 96, 96);
    else if (gem) g.drawImage(gem as CanvasImageSource, Math.round(x - 48), Math.round(y - 48), 96, 96);
    else g.drawImage(a.shard, x - 30, y - 30, 60, 60);
    g.restore();
  }
}

// --- stand-in and code-drawn pictures ----------------------------------------------------------------------------------

/** An iron spider, front on, in pixels: two leg frames. */
function spiderFrames(): HTMLCanvasElement[] {
  return [0, 1].map((f) => {
    const c = canvas(21, 15), g = c.getContext("2d")!;
    const px = (x: number, y: number, col: string) => { g.fillStyle = col; g.fillRect(x, y, 1, 1); };
    // legs: four a side, bent at the knee, tips down
    const legs = f ? [[-2, -3], [-1, -1], [1, 1], [2, 3]] : [[-3, -2], [-1, 0], [0, 2], [3, 3]];
    legs.forEach(([up, down], i) => {
      const y0 = 5 + i * 1.5;
      for (const side of [-1, 1]) {
        const kneeX = 10 + side * (5 + (i % 2)), kneeY = Math.round(y0 - 3 + up * 0.5);
        const tipX = 10 + side * (9 - Math.abs(i - 1.5)), tipY = Math.round(y0 + 5 + down * 0.6);
        const line = (x0: number, y0_: number, x1: number, y1: number) => {
          const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0_));
          for (let k = 0; k <= n; k++) px(Math.round(x0 + ((x1 - x0) * k) / n), Math.round(y0_ + ((y1 - y0_) * k) / n), k < n / 2 ? "#4a4650" : "#2a2630");
        };
        line(10 + side * 2, Math.round(y0), kneeX, kneeY);
        line(kneeX, kneeY, tipX, tipY);
      }
    });
    // body: head, then a big round abdomen behind, dark iron with a sheen
    g.fillStyle = "#1c1a22";
    g.fillRect(8, 3, 5, 4);
    g.fillRect(7, 6, 7, 6);
    g.fillRect(8, 12, 5, 1);
    g.fillStyle = "#5a5866";
    g.fillRect(9, 7, 2, 1);
    g.fillRect(8, 8, 1, 2);
    // eyes
    px(9, 4, "#ff3a2a");
    px(11, 4, "#ff3a2a");
    px(10, 5, "#c01a10");
    return c;
  });
}

function scrapArt(): HTMLCanvasElement {
  const c = canvas(9, 7), g = c.getContext("2d")!;
  g.fillStyle = "#4a3a36";
  g.fillRect(1, 1, 7, 5);
  g.fillStyle = "#7a6458";
  g.fillRect(2, 1, 4, 1);
  g.fillStyle = "#2a1e1c";
  g.fillRect(1, 5, 7, 1);
  g.fillRect(0, 2, 1, 3);
  return c;
}

export const climb: MinigameDef<Art> = {
  id: "climb",
  title: "The Climb",
  place: "Ironwood Valley · Uncle Ryan",
  levels: STRETCHES.length,
  storyLevels: STORY_STRETCHES,
  touchPad: "stick",
  levelName: (i) => `Stretch ${i + 1}`,
  goal: (i) => (STRETCHES[i] ? `${STRETCHES[i].name}. ${STRETCHES[i].goal}` : "Climb to the light at the top."),
  hint: (i) =>
    i < 2
      ? "Hold A for a higher jump. Jump at a wall and keep pushing toward it to grab the ledge. On a wall, just tap A: he springs across to the other side by himself."
      : "Jump on a critter's back to bounce up high; a grub never minds. B shoos any critter for good. 25 coins make a heart. Moss rings are where you wake up if you run out of hearts. Watch for the warnings: a twitch, a cobra rearing, an imp puffing up, an eye glowing.",
  controls: () => [
    ["◀ ▶", "run"],
    ["A", "jump (hold for higher); on a wall, tap to spring across"],
    ["B", "swing the Cutter / lantern: shoo spiders and critters"],
    ["▼ + A", "drop through a plank"],
  ],
  doneText: "You made it to the top of the tree!",
  music: ["game_climb", "game_climb_2", "game_climb_3"],
  sounds: ["jump", "item_pickup", "shard_collect"],

  async load(image) {
    const [main, back, heroes, foeSprites, fx] = await Promise.all([image("minigames/climb/tiles_main"), image("minigames/climb/tiles_back"), loadHeroes(image), loadFoeSprites(image), loadFx(image)]);
    const terrain = main && back ? { main, back } : null;
    const icon = canvas(80, 80);
    {
      const g = icon.getContext("2d")!;
      g.imageSmoothingEnabled = false;
      g.drawImage(heroes.tristan.idle[0], 33, 35, 32, 50, 4, 0, 52, 80);
    }
    return {
      terrain,
      heroes,
      back: terrain ? drawBackWall(terrain, VIEW.w) : null,
      crumble: terrain ? crumbleTile(terrain) : null,
      moss: terrain ? mossTile(terrain) : null,
      spider: spiderFrames(),
      scrap: scrapArt(),
      foes: { ...foeFrames(), sprites: foeSprites },
      shard: shard(),
      shardGlow: softLight("rgba(255,240,190,0.9)", 128),
      warm: softLight("rgba(255,200,120,0.85)", 128),
      fx,
      icon: icon.toDataURL(),
    };
  },

  level: (context) => new Climb(context),
};
