// Skybridge Crossing (Region 5, the Skybridge with G-Mom): a side-view platformer from left to right across mossy
// crags and old wooden bridges high in the mountains. Find the three beacon shards in each stretch and bring them to the beacon
// gate at the far end. Cracked planks fall, light planks fade in and out, some planks float back and forth, gusts of
// wind push sideways, and critters fly, pace, hide and zap (skyFoes.ts: B shoos them, a jump on one's back pops it). Fall
// into the chasm and you're back on the last safe footing, a heart down. G-Mom's lantern posts give a heart back.
//
// The boys are the same pixel heroes as The Climb, 4x; the world is Ryan's SSW_SET6 pixel tileset at the same scale
// (drops/minigames/skybridge/tiles_ssw_*.png and pixel_ssw_*.png, drawn by ../platformer/skyTerrain.ts): seven sky
// layers by day, at sunset or by night (each stretch has its own time), swaying trees and flowers, glowing crystals,
// ruins, mist in the chasm, and small life in the air. Rules in ../platformer/physics.ts, shared play in ../platformer/runner.ts, maps in
// skybridgeLevels.ts (the story's four) and skybridgeMoreLevels.ts (the Minigames page's other 36).

import { canvas, clamp, damp, rand, softLight, vignette, type Img } from "../framework/draw";
import type { Input } from "../framework/input";
import type { Hud, LevelContext, MinigameDef } from "../framework/types";
import { loadFx } from "../platformer/fx";
import { drawGlider, drawPlankRun, drawSky, drawSkyTerrain, MIST, plantScenery, SKY_LAYERS, SWAY, type Scenery, type Sway, type SwayKind, type Time } from "../platformer/skyTerrain";
import { loadHeroes } from "../platformer/hero";
import { Cell, crumblesUnder, P, riding, TILE, type Mover } from "../platformer/physics";
import { Runner, S, VIEW, type RunnerArt } from "../platformer/runner";
import { BEAT, GHOST, GUST, gustClock, moverAt, parse, STORY_STRETCHES, STRETCHES, TIMES, windAt, type Parsed, type Track } from "./skybridgeLevels";
import { loadSkyFoes, SkyFoes, type SkyFoeArt, type SkyFoeHost } from "./skyFoes";
import { GEMS_A_HEART, layGems, loadSkyFx, SkyFx, type Gem, type SkyFxArt } from "./skyFx";
import type { FxName } from "../platformer/fx";

const CRACK = { shake: 0.45, gone: 3.5 };
type PlankKind = "solid" | "cracked" | "ghost";

/** The tileset in one light: see platformer/skyTerrain.ts. */
interface World {
  main: Img | null;
  deco: Img | null;
  /** The sky, far to near. */
  sky: (Img | null)[];
  sway: Partial<Record<SwayKind, Img>>;
}

interface Art extends RunnerArt {
  worlds: Record<Time, World>;
  /** The candle stand (6 frames of 32 x 64) for G-Mom's lantern posts, lit and dim. */
  candle: Img | null;
  candleDim: HTMLCanvasElement | null;
  /** One plank tile lit gold, for the light planks. */
  ghostPlank: HTMLCanvasElement | null;
  beacon: HTMLCanvasElement;
  /** The beacon shard as Ryan's pixel gem turned gold, and dark for an empty socket (null without the fx sheet). */
  shard: HTMLCanvasElement | null;
  shardDim: HTMLCanvasElement | null;
  beaconGlow: HTMLCanvasElement;
  /** A small gold light: fireflies, light planks. */
  spark: HTMLCanvasElement;
  /** Pixel mist for the chasm, one strip for each time of day. */
  mist: Record<Time, HTMLCanvasElement>;
  /** Ryan's critter sheets (skyFoes.ts). */
  foes: SkyFoeArt;
  /** Gems and the gate's swirl (skyFx.ts). */
  sky: SkyFxArt;
  lantern: HTMLCanvasElement;
  cool: HTMLCanvasElement;
  vignette: Img;
  icon: string;
}

/** A firefly, butterfly, leaf or bit of fluff in the air, in view pixels (art px). */
interface Mote { x: number; y: number; z: number; p: number }

/** A run of plank cells drawn as one painted fragment. */
interface Fragment {
  kind: PlankKind;
  cx0: number;
  cx1: number;
  cy: number;
  /** Cracked: seconds since first stood on (-1 not yet), and seconds left gone. */
  t: number;
  gone: number;
}

interface Moving {
  m: Mover;
  track: Track;
}

class Skybridge extends Runner<Art> {
  hud: Hud;

  private L: Parsed;
  private frags: Fragment[] = [];
  private fragAt = new Map<number, Fragment>();
  private moving: Moving[];
  /** The moving planks' clock (slower in easy mode). */
  private moverT = 0;
  private foes: SkyFoes;
  private host: SkyFoeHost;
  private sky: SkyFx;
  private gems: Gem[];
  private gemCount = 0;
  /** Gems picked up in quick succession ring higher and higher. */
  private gemRun = { n: 0, t: 9 };
  private got: boolean[];
  private gotT: number[];
  private posts: { x: number; y: number; lit: number; used: boolean }[];
  private winds: { from: number; to: number; dir: 1 | -1; streaks: { x: number; y: number; len: number }[] }[];
  private cam = { x: 0, y: 0 };
  private gateNudge = -1;
  private beam = 0;
  private lastDt = 0;
  /** The rock, bridges and scenery drawn once (null without the tile sheet). */
  private terrain: HTMLCanvasElement | null = null;
  private scenery: Scenery = { still: [], back: [], front: [], crystals: [] };
  private time_: Time;
  private world: World;
  private motes: Mote[] = [];
  private starlight: { x: number; y: number; p: number }[] = [];
  private birds: { x: number; y: number; v: number; p: number }[] = [];
  private flutter: { x: number; y: number; p: number; hue: string }[] = [];
  constructor(c: LevelContext<Art>) {
    const stretch = STRETCHES[Math.min(c.level, STRETCHES.length - 1)];
    const L = parse(stretch.rows);
    super(c, L.grid, L.start);
    this.L = L;
    this.findFragments();
    this.moving = L.tracks.map((track) => ({ track, m: { x: track.x, y: track.y, w: track.w, dx: 0, dy: 0 } }));
    L.grid.movers = this.moving.map((v) => v.m);
    this.sky = new SkyFx(c.art.sky);
    this.gems = c.art.sky.gems ? layGems(L) : [];
    this.foes = new SkyFoes(L.foes, c.art.foes, c.level);
    this.host = this.foeHost();
    this.got = L.shards.map(() => false);
    this.gotT = L.shards.map(() => -1);
    this.posts = L.posts.map((p) => ({ ...p, lit: 0, used: false }));
    this.winds = (stretch.wind ?? []).map((w) => ({ ...w, streaks: [] }));
    const hearts = c.easy ? 5 : 3;
    this.hud = { hearts, heartsMax: hearts, progress: 0, goal: L.shards.length, icons: [c.art.icon], active: -1, note: "" };
    this.cam = this.camTarget();
    const keep = [L.start, L.gate, ...L.posts, ...L.shards, ...L.foes].map((p) => Math.floor(p.x / TILE));
    this.time_ = TIMES[Math.min(c.level, TIMES.length - 1)];
    this.world = c.art.worlds[this.time_];
    this.scenery = plantScenery(L.grid, keep, Math.floor(L.gate.x / TILE));
    if (this.world.main) this.terrain = drawSkyTerrain(L.grid, { main: this.world.main, deco: this.world.deco }, this.time_, this.scenery.still);
    for (let i = 0; i < 34; i++) this.motes.push({ x: rand(0, VIEW.w), y: rand(0, VIEW.h), z: rand(0.5, 1.1), p: rand(0, 6) });
    for (let i = 0; i < { day: 26, dusk: 44, night: 110 }[this.time_]; i++) this.starlight.push({ x: Math.floor(rand(0, VIEW.w)), y: Math.floor(rand(0, 1) ** 1.5 * 150), p: rand(0, 6) });
    if (this.time_ !== "night") {
      for (let i = 0; i < 5; i++) this.birds.push({ x: i * 13 + rand(0, 5), y: 40 + Math.abs(i - 2) * 7 + rand(0, 4), v: 9, p: rand(0, 6) });
      // butterflies about the flowers
      const flowers = [...this.scenery.back, ...this.scenery.front].filter((s) => s.kind === "flower1");
      flowers.forEach((f, i) => { if (i % 3 === 0) this.flutter.push({ x: f.x, y: f.y - 24, p: i * 1.7, hue: ["#ffd65a", "#f4f7ff", "#ff9ac2", "#8fd8ff"][(i / 3) % 4] }); });
    }
  }

  private findFragments(): void {
    const g = this.L.grid;
    const kindOf = (c: number): PlankKind | null => (c === Cell.Plank ? "solid" : c === Cell.Cracked ? "cracked" : c === Cell.Ghost ? "ghost" : null);
    for (let cy = 0; cy < g.h; cy++)
      for (let cx = 0; cx < g.w; cx++) {
        const kind = kindOf(g.cells[cy * g.w + cx]);
        if (!kind) continue;
        let end = cx;
        while (end + 1 < g.w && kindOf(g.cells[cy * g.w + end + 1]) === kind) end++;
        const f: Fragment = { kind, cx0: cx, cx1: end, cy, t: -1, gone: 0 };
        this.frags.push(f);
        for (let x = cx; x <= end; x++) this.fragAt.set(cy * g.w + x, f);
        cx = end;
      }
  }

  private camTarget(): { x: number; y: number } {
    const b = this.body, g = this.L.grid;
    return {
      x: clamp(b.x - VIEW.w * 0.4 + b.facing * 24, 0, g.w * TILE - VIEW.w),
      y: clamp(b.y - VIEW.h * 0.62, 0, Math.max(0, g.h * TILE - VIEW.h)),
    };
  }

  // --- play ----------------------------------------------------------------------------------------------------------

  update(dt: number, input: Input): void {
    this.time += dt;
    this.lastDt = dt;
    const b = this.body;
    const playing = this.playing;
    const pad = this.readPad(input);
    if (this.respawning(dt)) {
      this.cam = this.camTarget();
      // a plank that fell away under the safe spot comes back at once
      for (const f of this.frags) if (f.kind === "cracked" && f.gone > 0) this.restore(f);
    }

    this.updateGhosts();
    this.updateWind(dt);
    const thorns = this.physics(dt, pad, (h) => this.moveMovers(h), () => (this.respawnAt ? 0 : this.windAt(b.x)));

    if (playing) {
      if (thorns && this.invuln <= 0) this.hurt(true);
      this.startTool(input);
      if (this.toolOn) this.useTool();
      this.cracks(dt);
      this.foes.update(dt, this.host);
      this.updatePosts(dt);
      this.updateShards();
      this.updateGems(dt);
      this.trackSafe();
      this.updateGate(dt);
      if (b.y > this.L.grid.h * TILE + 24 && !this.respawnAt) {
        this.c.sfx.whoosh({ gain: 0.1, length: 0.4, from: 900, to: 200 });
        this.hurt(true);
      }
    }
    for (let i = 0; i < this.gotT.length; i++) if (this.gotT[i] >= 0) this.gotT[i] += dt;
    this.sky.update(dt);
    this.beam = damp(this.beam, this.wonT >= 0 ? 1 : 0, 3, dt);
    this.tick(dt);
    const t = this.camTarget();
    this.cam.x = damp(this.cam.x, t.x, 4, dt);
    this.cam.y = damp(this.cam.y, t.y, 5, dt);
  }

  private moveMovers(h: number): void {
    this.moverT += h * this.speed;
    for (const { m, track } of this.moving) {
      const to = moverAt(track, this.moverT);
      m.dx = to.x - m.x;
      m.dy = to.y - m.y;
      m.x = to.x;
      m.y = to.y;
    }
  }

  private ghostOn(f: Fragment): boolean {
    return BEAT.on(this.time, f.cx0);
  }

  private updateGhosts(): void {
    const g = this.L.grid;
    for (const f of this.frags) {
      if (f.kind !== "ghost") continue;
      const on = this.ghostOn(f);
      for (let x = f.cx0; x <= f.cx1; x++) {
        const i = f.cy * g.w + x;
        if (on) g.gone!.delete(i);
        else g.gone!.set(i, 1);
      }
    }
  }

  private windAt(x: number): number {
    return windAt(this.winds, x, this.time) * (this.c.easy ? 0.7 : 1);
  }

  private updateWind(dt: number): void {
    for (const [i, w] of this.winds.entries()) {
      const k = gustClock(i, this.time);
      const busy = k > GUST.calm ? (k > GUST.calm + GUST.warn ? 1 : 0.35) : 0;
      if (busy && Math.random() < dt * 40 * busy) {
        const x0 = w.dir > 0 ? Math.max(w.from * TILE, this.cam.x) - 20 : Math.min((w.to + 1) * TILE, this.cam.x + VIEW.w) + 20;
        w.streaks.push({ x: x0 + rand(0, 160) * (w.dir > 0 ? 1 : -1) * 0.3, y: this.cam.y + rand(10, VIEW.h - 30), len: rand(10, 26) });
      }
      for (const s of w.streaks) s.x += w.dir * (busy === 1 ? 320 : 200) * dt;
      w.streaks = w.streaks.filter((s) => s.x > w.from * TILE - 40 && s.x < (w.to + 1) * TILE + 40 && s.x > this.cam.x - 60 && s.x < this.cam.x + VIEW.w + 60);
    }
  }

  private restore(f: Fragment): void {
    const g = this.L.grid;
    f.gone = 0;
    f.t = -1;
    for (let x = f.cx0; x <= f.cx1; x++) g.gone!.delete(f.cy * g.w + x);
  }

  private cracks(dt: number): void {
    const g = this.L.grid, b = this.body;
    for (const i of crumblesUnder(g, b)) {
      const f = this.fragAt.get(i);
      if (f && f.kind === "cracked" && f.t < 0 && f.gone <= 0) { f.t = 0; this.c.sfx.crackle(0.1); }
    }
    for (const f of this.frags) {
      if (f.kind !== "cracked") continue;
      if (f.gone > 0) {
        f.gone -= dt;
        if (f.gone <= 0) {
          // comes back, but not into the hero
          const x0 = f.cx0 * TILE, x1 = (f.cx1 + 1) * TILE, y = f.cy * TILE;
          if (b.x + P.w / 2 > x0 && b.x - P.w / 2 < x1 && b.y > y && b.y - P.h < y + TILE) f.gone = 0.1;
          else this.restore(f);
        }
        continue;
      }
      if (f.t < 0) continue;
      f.t += dt;
      if (f.t >= CRACK.shake) {
        f.gone = CRACK.gone;
        for (let x = f.cx0; x <= f.cx1; x++) g.gone!.set(f.cy * g.w + x, CRACK.gone);
        this.c.sfx.thud(0.15);
        for (let k = 0; k < 10; k++) this.dots.push({ x: rand(f.cx0 * TILE, (f.cx1 + 1) * TILE), y: f.cy * TILE + rand(0, 6), vx: rand(-20, 20), vy: rand(0, 40), life: 0.8, max: 0.8, colour: "200,150,80", grav: 300 });
      }
    }
  }

  private useTool(): void {
    // their bodies, the same boxes that hurt him
    this.foes.hitWith((q) => this.toolHits(q), this.host);
  }

  /** What the critters see of the game. */
  private foeHost(): SkyFoeHost {
    const me = this;
    return {
      get body() { return me.body; },
      get grid() { return me.L.grid; },
      get speed() { return me.speed; },
      open: () => this.invuln <= 0 && !this.respawnAt && this.hurtT < 0,
      hurt: (from) => this.hurt(false, from),
      bounced: (x, y) => {
        const b = this.body;
        b.vy = -245;
        b.mode = "air";
        this.fx.play("stomp", x, y - 20);
        this.c.sfx.pop(0.14);
      },
      shooed: (x, y, pop) => this.shoo(x, y, pop),
      home: (x, y) => this.effect("puff", x, y, () => this.burst(x, y, 8, "200,220,240", 30, 0.6)),
      warn: (x, y) => void this.fx.play("alert", x, y, { scale: 0.5 }),
      dust: (x, y) => this.dust(x, y, 8),
      sound: (what) => {
        if (what === "zap") this.c.sfx.chime(14, { gain: 0.06, length: 0.25 });
        else this.c.sfx.crackle(what === "chomp" ? 0.12 : 0.07);
      },
    };
  }

  /** A critter sent home: a pop of colour (with the Cutter's hit first if it was the blade). */
  private shoo(x: number, y: number, pop: FxName): void {
    this.c.sfx.chime(9, { gain: 0.12, length: 0.4 });
    this.shooFx(x, y, false);
    if (!this.fx.play(pop, x, y, { delay: 0.04 }) && !this.fx.play("smoke", x, y - 6)) {
      this.burst(x, y, 14, "120,190,110", 60, 0.7);
      this.burst(x, y, 6, "255,240,200", 40, 0.4);
    }
  }

  private updatePosts(dt: number): void {
    const b = this.body;
    for (const p of this.posts) {
      p.lit = damp(p.lit, p.used ? 1 : 0.25, 3, dt);
      if (!p.used && Math.abs(p.x - b.x) < 14 && Math.abs(p.y - b.y) < 20) {
        p.used = true;
        if (this.hud.hearts < this.hud.heartsMax) this.hud.hearts++;
        this.c.sfx.chime(10, { gain: 0.16, length: 0.9 });
        this.c.sfx.sample("lantern_glow", 0.3);
        this.effect("heart", p.x, p.y - 30, () => this.burst(p.x, p.y - 30, 14, "255,214,140", 50, 0.9, -20));
      }
    }
  }

  private updateShards(): void {
    const b = this.body;
    this.L.shards.forEach((s, i) => {
      if (this.got[i] || Math.abs(s.x - b.x) >= 12 || s.y <= b.y - P.h - 4 || s.y >= b.y + 4) return;
      this.got[i] = true;
      this.gotT[i] = 0;
      this.hud.progress = this.got.filter(Boolean).length;
      this.c.sfx.chime(10 + this.hud.progress, { gain: 0.2, length: 1.4 });
      this.c.sfx.sample("shard_collect", 0.4);
      this.effect("sparkle", s.x, s.y, () => this.burst(s.x, s.y, 16, "200,230,255", 70, 0.8));
    });
  }

  /** Gems are extra: 25 of them give a heart back. */
  private updateGems(dt: number): void {
    const b = this.body, run = this.gemRun;
    run.t += dt;
    for (const m of this.gems) {
      if (m.got || Math.abs(m.x - b.x) > 14 || m.y < b.y - P.h - 8 || m.y > b.y + 6) continue;
      m.got = true;
      run.n = run.t < 1 ? Math.min(run.n + 1, 9) : 0;
      run.t = 0;
      this.gemCount++;
      this.c.sfx.chime(8 + run.n, { gain: 0.08, length: 0.35 });
      this.sky.play("glint", m.x, m.y);
      if (this.gemCount % GEMS_A_HEART === 0 && this.hud.hearts < this.hud.heartsMax) {
        this.hud.hearts++;
        this.c.sfx.chime(14, { gain: 0.16, length: 0.9 });
        this.effect("heart", b.x, b.y - 44, () => this.burst(b.x, b.y - 44, 14, "255,160,170", 50, 0.9, -20));
      }
      this.hud.note = `${this.gemCount} of ${this.gems.length} gems`;
    }
  }

  /** Remember the last good plank to stand on, for coming back after a fall. */
  private trackSafe(): void {
    const b = this.body, g = this.L.grid;
    if (b.mode !== "ground" || b.t < 0.15 || this.invuln > 0 || riding(g, b)) return;
    const cy = Math.floor((b.y + 0.5) / TILE);
    for (const dx of [-P.w / 2 + 1, 0, P.w / 2 - 1]) {
      const c = g.cells[cy * g.w + Math.floor((b.x + dx) / TILE)];
      if (c !== Cell.Plank && c !== Cell.Rock) return;
    }
    this.safe = { x: b.x, y: b.y, facing: b.facing };
  }

  private updateGate(dt: number): void {
    const b = this.body, gate = this.L.gate;
    if (this.gateNudge >= 0) { this.gateNudge += dt; if (this.gateNudge > 1.2) this.gateNudge = -1; }
    if (Math.abs(b.x - gate.x) > 14 || Math.abs(b.y - gate.y) > 20) return;
    if (this.got.every(Boolean)) this.win();
    else if (this.gateNudge < 0) {
      this.gateNudge = 0;
      this.c.sfx.chime(3, { gain: 0.1, length: 0.5 });
    }
  }

  // --- drawing -------------------------------------------------------------------------------------------------------

  draw(g: CanvasRenderingContext2D): void {
    const a = this.c.art;
    const cx = Math.round(this.cam.x * S) / S, cy = Math.round(this.cam.y * S) / S;
    const art = () => g.setTransform(S, 0, 0, S, -cx * S, -cy * S);
    g.save();
    g.imageSmoothingEnabled = false;
    // the sky, far to near, then the world in art pixels
    g.setTransform(S, 0, 0, S, 0, 0);
    const low = Math.max(0, this.L.grid.h * TILE - VIEW.h);
    if (this.world.sky.some(Boolean)) {
      drawSky(g, this.world.sky.slice(0, 1), cx, cy, low, VIEW.w, VIEW.h, this.time);
      this.drawStars(g, cx, cy);
      drawSky(g, [null, ...this.world.sky.slice(1)], cx, cy, low, VIEW.w, VIEW.h, this.time);
      this.drawBirds(g, cx);
    } else {
      g.fillStyle = "#9fb7af";
      g.fillRect(0, 0, VIEW.w, VIEW.h);
    }
    art();
    for (const s of this.scenery.back) this.drawSway(g, s, cx);
    if (this.terrain) g.drawImage(this.terrain, cx, cy, VIEW.w, VIEW.h, cx, cy, VIEW.w, VIEW.h);
    else this.drawPlainTerrain(g);
    this.drawCrystals(g, cx, cy);
    this.drawPosts(g, cx);
    this.drawFragments(g, cx);
    for (const v of this.moving) this.drawMover(g, v.m);
    // painted and code-drawn pieces in screen pixels
    g.setTransform(1, 0, 0, 1, 0, 0);
    this.drawPostGlow(g, cx, cy);
    this.drawGate(g, cx, cy, false);
    this.drawWind(g, cx, cy);
    art();
    this.drawGems(g, cx);
    this.foes.draw(g, cx, cx + VIEW.w, this.time);
    this.sky.draw(g);
    this.drawToolFx(g);
    this.drawHero(g);
    for (const s of this.scenery.front) this.drawSway(g, s, cx);
    this.drawFlutter(g, cx);
    this.drawMist(g, cx, cy);
    this.drawDots(g);
    g.setTransform(1, 0, 0, 1, 0, 0);
    this.drawGate(g, cx, cy, true);
    this.drawShards(g, cx, cy);
    this.drawMotes(g, cx, cy);
    g.drawImage(a.vignette, 0, 0);
    this.drawFade(g, MIST[this.time_]);
    g.restore();
  }

  /** Without the tile sheet: plain blocks and planks. */
  private drawPlainTerrain(g: CanvasRenderingContext2D): void {
    const grid = this.L.grid;
    for (let y = 0; y < grid.h; y++)
      for (let x = 0; x < grid.w; x++) {
        const c = grid.cells[y * grid.w + x];
        if (c === Cell.Rock) { g.fillStyle = "#2a3038"; g.fillRect(x * TILE, y * TILE, TILE, TILE); }
        else if (c === Cell.Plank) { g.fillStyle = "#6b5236"; g.fillRect(x * TILE, y * TILE, TILE, 6); }
      }
  }

  /** A swaying plant. The ones by his feet bend out of his way. */
  private drawSway(g: CanvasRenderingContext2D, s: Sway, cx: number): void {
    const img = this.world.sway[s.kind], k = SWAY[s.kind];
    if (!img || s.x + k.mid < cx || s.x - k.mid > cx + VIEW.w) return;
    const wind = this.windAt(s.x), small = k.w === 32 && s.kind !== "plant";
    const f = Math.floor(this.time * k.fps * (wind ? 1.8 : 1) + s.phase) % k.n;
    const dx = s.x - this.body.x, brushed = small && Math.abs(dx) < 11 && Math.abs(s.y - this.body.y) < 6;
    const lean = (brushed ? (dx >= 0 ? 1 : -1) * 0.45 * (1 - Math.abs(dx) / 16) : 0) + (small && wind ? Math.sign(wind) * 0.35 : 0);
    const top = s.kind === "plant" ? 0 : k.foot - k.h + (s.sunk ?? 0), h = k.h - (s.sunk ?? 0);
    g.save();
    g.translate(Math.round(s.x), s.y);
    if (lean) g.transform(1, 0, -lean, 1, 0, 0);
    if (s.flip) g.scale(-1, 1);
    g.drawImage(img as CanvasImageSource, (f % k.cols) * k.w, Math.floor(f / k.cols) * k.h, k.w, h, -k.mid, top, k.w, h);
    g.restore();
  }

  /** Crystals on the rock, with a slow glow (brighter as it gets dark) and a twinkle now and then. */
  private drawCrystals(g: CanvasRenderingContext2D, cx: number, cy: number): void {
    const deco = this.world.deco;
    if (!deco) return;
    const base = { day: 0.22, dusk: 0.42, night: 0.62 }[this.time_];
    for (const [i, c] of this.scenery.crystals.entries()) {
      if (c.x < cx - 60 || c.x > cx + VIEW.w + 60 || c.y < cy - 20 || c.y > cy + VIEW.h + 70) continue;
      const [sx, sy, w, h] = c.box, x = Math.round(c.x - w / 2), y = c.y - h;
      g.drawImage(deco as CanvasImageSource, sx, sy, w, h, x, y, w, h);
      g.save();
      g.globalCompositeOperation = "lighter";
      g.globalAlpha = base * (0.8 + 0.2 * Math.sin(this.time * 1.7 + i * 2.1));
      g.drawImage(this.c.art.cool, c.x - 40, c.y - h / 2 - 40, 80, 80);
      g.restore();
      const t = (this.time * 0.6 + i * 0.37) % 2;
      if (t < 0.35) this.twinkle(g, x + 5 + ((i * 7) % (w - 9)), y + 5 + ((i * 5) % 12), Math.sin((t / 0.35) * Math.PI) * 3);
    }
  }

  /** A four-pointed glint, `r` art px long in the arms. */
  private twinkle(g: CanvasRenderingContext2D, x: number, y: number, r: number): void {
    r = Math.round(r);
    g.fillStyle = "#ffffff";
    g.fillRect(x, y - r, 1, r * 2 + 1);
    g.fillRect(x - r, y, r * 2 + 1, 1);
  }

  /** Stars, even by day (the story says so), and at night one falls now and then. In view art px. */
  private drawStars(g: CanvasRenderingContext2D, cx: number, cy: number): void {
    const bright = { day: 0.5, dusk: 0.75, night: 1 }[this.time_];
    g.fillStyle = "#fffbe8";
    for (const s of this.starlight) {
      const x = (((s.x - cx * 0.02) % VIEW.w) + VIEW.w) % VIEW.w, tw = 0.55 + 0.45 * Math.sin(this.time * 2 + s.p * 3);
      g.globalAlpha = bright * tw;
      const y = Math.round(s.y - cy * 0.02);
      g.fillRect(Math.round(x), y, 1, 1);
      if (s.p > 5.2 && tw > 0.8) { g.fillRect(Math.round(x) - 1, y, 3, 1); g.fillRect(Math.round(x), y - 1, 1, 3); }
    }
    const t = this.time % 9;
    if (this.time_ === "night" && t < 0.7) {
      const n = Math.floor(this.time / 9), x0 = 80 + ((n * 137) % 300), k = t / 0.7;
      for (let i = 0; i < 16; i++) {
        g.globalAlpha = (1 - i / 16) * (1 - k * 0.6);
        g.fillRect(Math.round(x0 + k * 150 - i * 2), Math.round(18 + ((n * 31) % 40) + k * 50 - i * 0.67), 2, 1);
      }
    }
    g.globalAlpha = 1;
  }

  /** A few birds a long way off, crossing slowly. In view art px. */
  private drawBirds(g: CanvasRenderingContext2D, cx: number): void {
    g.fillStyle = this.time_ === "dusk" ? "#3a2348" : "#3f6f80";
    for (const b of this.birds) {
      const x = Math.round((((b.x + this.time * b.v - cx * 0.12) % (VIEW.w + 260)) + VIEW.w + 260) % (VIEW.w + 260)) - 60;
      const y = Math.round(b.y + Math.sin(this.time * 0.5) * 6), up = Math.floor(this.time * 5 + b.p) % 4;
      const lift = [2, 1, 0, 1][up];
      g.fillRect(x, y, 2, 1);
      g.fillRect(x - 2, y - lift + 1, 2, 1);
      g.fillRect(x + 2, y - lift + 1, 2, 1);
      if (lift === 2) { g.fillRect(x - 3, y - 2, 1, 1); g.fillRect(x + 4, y - 2, 1, 1); }
    }
  }

  /** Butterflies dancing about the flowers; they scatter up when he runs through. */
  private drawFlutter(g: CanvasRenderingContext2D, cx: number): void {
    for (const f of this.flutter) {
      if (f.x < cx - 30 || f.x > cx + VIEW.w + 30) continue;
      const shy = clamp(1 - Math.hypot(f.x - this.body.x, f.y + 8 - this.body.y) / 46, 0, 1), t = this.time + f.p;
      const x = Math.round(f.x + Math.sin(t * 0.9) * 14 + Math.sin(t * 2.3) * 4), y = Math.round(f.y + Math.sin(t * 1.4) * 7 - shy * 26);
      const wide = Math.floor(t * 11) % 3;
      g.fillStyle = f.hue;
      if (wide) { g.fillRect(x - wide, y - 1, wide, 2); g.fillRect(x + 1, y - 1, wide, 2); g.fillRect(x - wide, y - 2, 1, 1); g.fillRect(x + wide, y - 2, 1, 1); }
      g.fillStyle = "#2a1c24";
      g.fillRect(x, y - 1, 1, 3);
    }
  }

  /** Mist lying in the chasm, two sheets of it sliding past each other. */
  private drawMist(g: CanvasRenderingContext2D, cx: number, cy: number): void {
    const img = this.c.art.mist[this.time_], foot = this.L.grid.h * TILE;
    if (foot - 60 > cy + VIEW.h) return;
    g.save();
    for (const [v, k, up, a] of [[5, 0.15, 52, 0.55], [-8, -0.1, 34, 0.8]]) {
      g.globalAlpha = a;
      const off = (((cx * (1 + k) - cx + this.time * v) % img.width) + img.width) % img.width;
      for (let x = cx - off; x < cx + VIEW.w; x += img.width) g.drawImage(img, Math.round(x * S) / S, foot - up);
    }
    g.restore();
  }

  /** What's in the air: fluff by day, golden leaves at sunset, fireflies at night. All of it rides the gusts. */
  private drawMotes(g: CanvasRenderingContext2D, cx: number, cy: number): void {
    const t = this.time, kind = this.time_, spark = this.c.art.spark;
    g.save();
    if (kind === "night") g.globalCompositeOperation = "lighter";
    for (const [i, m] of this.motes.entries()) {
      m.x += this.windAt(this.body.x) * 3.5 * m.z * this.lastDt;
      const fall = kind === "night" ? -2 : kind === "dusk" ? 13 : 5, wide = VIEW.w + 20, high = VIEW.h + 20;
      const x = ((((m.x - cx * m.z - t * (kind === "night" ? 0 : 9) * m.z + Math.sin(t * 0.8 + m.p) * 12) % wide) + wide) % wide) - 10;
      const y = ((((m.y + t * fall * m.z - cy * m.z + Math.sin(t * 1.1 + m.p * 2) * 6) % high) + high) % high) - 10;
      const X = Math.round(x) * S, Y = Math.round(y) * S;
      if (kind === "night") {
        const a = Math.max(0, Math.sin(t * 1.3 + m.p * 4));
        if (i % 2 || a < 0.05) continue;
        g.globalAlpha = a;
        g.drawImage(spark, X - 26, Y - 26, 56, 56);
        g.fillStyle = "#fff8c8";
        g.fillRect(X, Y, S, S);
      } else if (kind === "dusk" ? i % 2 === 0 : i % 5 === 0) {
        // a leaf, turning over as it falls
        const flat = Math.floor(t * 4 + m.p * 3) % 3;
        g.fillStyle = kind === "dusk" ? (i % 4 ? "#ffc45a" : "#f08a48") : "#4fae56";
        g.fillRect(X, Y, (flat ? 3 : 2) * S, S);
        if (flat !== 1) g.fillRect(X + S, Y - S, S * 2, S);
      } else {
        g.globalAlpha = 0.65;
        g.fillStyle = "#fffdf0";
        g.fillRect(X, Y, S, S);
        g.globalAlpha = 1;
      }
    }
    g.restore();
  }

  private drawGems(g: CanvasRenderingContext2D, cx: number): void {
    for (const [i, m] of this.gems.entries())
      if (!m.got && m.x > cx - 16 && m.x < cx + VIEW.w + 16) this.sky.frame(g, "gems", this.time * 0.7 + i * 0.13, m.x, m.y + Math.sin(this.time * 3 + i * 0.7) * 1.5, m.colour);
  }

  /** A gliding stone, held up by a cushion of blue light. */
  private drawMover(g: CanvasRenderingContext2D, m: Mover): void {
    const main = this.world.main;
    if (!main) { this.drawPlank(g, "solid", m.x, m.y, m.w, 1); return; }
    g.save();
    g.globalCompositeOperation = "lighter";
    g.globalAlpha = 0.6 + 0.2 * Math.sin(this.time * 5);
    g.drawImage(this.c.art.cool, m.x - 8, m.y + 8, m.w + 16, 36);
    g.restore();
    drawGlider(g, main, m.x, m.y, m.w);
  }

  private drawFragments(g: CanvasRenderingContext2D, cx: number): void {
    for (const f of this.frags) {
      if (f.kind === "solid" && this.terrain) continue;
      const x = f.cx0 * TILE, w = (f.cx1 - f.cx0 + 1) * TILE, y = f.cy * TILE;
      if (x + w < cx - 10 || x > cx + VIEW.w + 10) continue;
      if (f.kind === "ghost") {
        const k = BEAT.at(this.time, f.cx0);
        const on = k < GHOST.on;
        const fadeIn = Math.min(1, k / 0.25);
        const blink = on && k > GHOST.on - GHOST.warn ? (Math.floor(k * 10) % 2 ? 0.45 : 0.9) : 0.95;
        this.drawPlank(g, "ghost", x, y, w, on ? blink * fadeIn : 0.15);
      } else if (f.kind === "cracked") {
        if (f.gone > 0) {
          // the halves tumble away into the chasm
          const k = clamp((CRACK.gone - f.gone) / 0.9, 0, 1);
          if (k < 1) this.drawPlank(g, "cracked", x, y + k * k * 60, w, 1 - k, k * 0.5);
          else if (f.gone < 0.6) this.drawPlank(g, "cracked", x, y, w, (0.6 - f.gone) / 0.6);
          continue;
        }
        const shake = f.t >= 0 ? Math.round(Math.sin(this.time * 70) * (f.t / CRACK.shake) * 1.5) : 0;
        this.drawPlank(g, "cracked", x + shake, y, w, 1);
      } else this.drawPlank(g, "solid", x, y, w, 1);
    }
  }

  /** Planks whose walking line is at art (x..x+w, y): wooden, old and cracked, or made of light. `split` breaks them in two. */
  private drawPlank(g: CanvasRenderingContext2D, kind: PlankKind, x: number, y: number, w: number, alpha: number, split = 0): void {
    if (alpha <= 0.01) return;
    const main = this.world.main;
    g.save();
    g.globalAlpha = alpha;
    const draw = () => {
      if (!main) {
        g.fillStyle = kind === "ghost" ? "#fff6d8" : kind === "cracked" ? "#8a6a48" : "#6b5236";
        g.fillRect(x, y, w, 6);
      } else if (kind === "ghost") {
        // planks of light: the wooden plank's shape, lit gold and see-through
        const img = this.c.art.ghostPlank!;
        g.globalCompositeOperation = "lighter";
        g.drawImage(this.c.art.spark, x - 14, y - 16, w + 28, 40);
        g.globalCompositeOperation = "source-over";
        for (let i = 0; i < w / TILE; i++) g.drawImage(img, Math.round(x) + i * TILE, Math.round(y) - 1);
      } else drawPlankRun(g, main, x, y, w, kind === "cracked" ? "loose" : "wood");
    };
    if (split > 0) {
      for (const side of [-1, 1]) {
        g.save();
        const mid = x + w / 2;
        g.beginPath();
        g.rect(side < 0 ? x - 4 : mid, y - 12, w / 2 + 4, 30);
        g.clip();
        g.translate(mid + side * split * 10, y);
        g.rotate(side * split);
        g.translate(-mid, -y);
        draw();
        g.restore();
      }
    } else draw();
    g.restore();
  }

  private drawWind(g: CanvasRenderingContext2D, cx: number, cy: number): void {
    g.save();
    g.fillStyle = "rgba(255,255,255,0.6)";
    for (const w of this.winds)
      for (const s of w.streaks) {
        const x0 = Math.min(s.x, s.x - w.dir * s.len);
        g.fillRect(Math.round(x0 - cx) * S, Math.round(s.y - cy) * S, Math.round(s.len) * S, S);
      }
    g.restore();
  }

  /** G-Mom's lantern posts: iron candle stands, dim until he reaches them, then burning bright (art px). */
  private drawPosts(g: CanvasRenderingContext2D, cx: number): void {
    const a = this.c.art;
    for (const p of this.posts) {
      if (p.x < cx - 40 || p.x > cx + VIEW.w + 40) continue;
      const sheet = p.used ? a.candle : a.candleDim;
      if (!sheet) {
        g.drawImage(a.lantern, p.x - a.lantern.width / 8, p.y - a.lantern.height / 4 + 1, a.lantern.width / 4, a.lantern.height / 4);
        continue;
      }
      const f = Math.floor(this.time * 9 + p.x) % 6;
      g.drawImage(sheet as CanvasImageSource, (f % 4) * 32, Math.floor(f / 4) * 64, 32, 64, Math.round(p.x - 16), p.y - 63, 32, 64);
    }
  }

  private drawPostGlow(g: CanvasRenderingContext2D, cx: number, cy: number): void {
    const a = this.c.art;
    for (const p of this.posts) {
      const X = (p.x - cx) * S, Y = (p.y - cy) * S;
      if (X < -100 || X > VIEW.w * S + 100) continue;
      g.save();
      g.globalCompositeOperation = "lighter";
      g.globalAlpha = 0.12 + 0.6 * p.lit;
      g.drawImage(a.warm, X - 90, Y - 290, 180, 180);
      g.restore();
    }
  }

  /**
   * The beacon gate: a ruined shrine with a socket on each of its three pillars, lit gold one per shard, and a swirl of
   * light at its foot once they're all home; `front` draws the light that goes over the hero.
   */
  private drawGate(g: CanvasRenderingContext2D, cx: number, cy: number, front: boolean): void {
    const gate = this.L.gate, a = this.c.art, deco = this.world.deco;
    const X = (gate.x - cx) * S, Y = (gate.y - cy) * S;
    if (X < -340 || X > VIEW.w * S + 340) return;
    const n = this.got.filter(Boolean).length, all = n === this.got.length;
    const nudge = this.gateNudge >= 0 ? Math.sin(this.gateNudge * 20) * (1.2 - this.gateNudge) * 6 : 0;
    const top = Y - 112 * S;
    if (front) {
      if (this.beam > 0.01) {
        g.save();
        g.globalCompositeOperation = "lighter";
        g.globalAlpha = this.beam;
        const grad = g.createLinearGradient(0, 0, 0, Y);
        grad.addColorStop(0, "rgba(255,240,200,0.15)");
        grad.addColorStop(1, "rgba(255,240,200,0.6)");
        g.fillStyle = grad;
        g.fillRect(X - 50, 0, 100, Y);
        g.drawImage(a.beaconGlow, X - 200, Y - 380, 400, 400);
        g.restore();
      }
      return;
    }
    g.save();
    g.translate(Math.round(X + nudge), Math.round(Y));
    g.globalCompositeOperation = "lighter";
    g.globalAlpha = all ? 0.95 : 0.3 + 0.15 * Math.sin(this.time * 3);
    g.drawImage(a.beaconGlow, -230, top - Y - 20, 460, 460);
    g.globalCompositeOperation = "source-over";
    g.globalAlpha = 1;
    if (deco) g.drawImage(deco as CanvasImageSource, 16, 112, 96, 112, -48 * S, -110 * S, 96 * S, 112 * S);
    else this.drawPlainArch(g);
    // every shard home: the shrine wakes, with a swirl of light to step into
    if (all) { g.save(); g.scale(S, S); this.sky.frame(g, "swirl", this.time, 0, 2); g.restore(); }
    // the sockets float above the pillars, lit one per shard
    for (let i = 0; i < 3; i++) {
      const sx = (i - 1) * 19 * S, sy = (i === 1 ? -122 : -92) * S + Math.round(Math.sin(this.time * 2 + i) * 1.5) * S;
      if (i < n) {
        g.save();
        g.globalCompositeOperation = "lighter";
        g.drawImage(a.beaconGlow, sx - 70, sy - 70, 140, 140);
        g.restore();
      }
      this.drawShard(g, sx, sy, 80, i < n ? 1 : 0);
    }
    g.restore();
  }

  /** A beacon shard centred on (x, y), `size` screen px: the gold pixel gem (or the drawn one); `lit` 0 is an empty socket. */
  private drawShard(g: CanvasRenderingContext2D, x: number, y: number, size: number, lit = 1): void {
    const a = this.c.art, img = lit ? a.shard ?? a.beacon : a.shardDim;
    if (!img) {
      g.fillStyle = "#3a2c1a";
      g.beginPath();
      g.arc(x, y, size / 5, 0, Math.PI * 2);
      g.fill();
      return;
    }
    const h = img === a.beacon ? size * 0.7 : size, w = (h * img.width) / img.height;
    g.drawImage(img, Math.round(x - w / 2), Math.round(y - h / 2), w, h);
  }

  /** Without the tile sheet: pale gold pillars and an arch. */
  private drawPlainArch(g: CanvasRenderingContext2D): void {
    const stone = g.createLinearGradient(-80, 0, 80, 0);
    stone.addColorStop(0, "#b99a62");
    stone.addColorStop(0.5, "#f3dfa8");
    stone.addColorStop(1, "#9a7c48");
    g.fillStyle = stone;
    g.strokeStyle = "#6b5028";
    g.lineWidth = 4;
    for (const side of [-1, 1]) {
      g.beginPath();
      g.rect(side * 62 - 14, -190, 28, 190);
      g.fill();
      g.stroke();
    }
    g.beginPath();
    g.arc(0, -190, 76, Math.PI, 0);
    g.arc(0, -190, 48, 0, Math.PI, true);
    g.closePath();
    g.fill();
    g.stroke();
  }

  private drawShards(g: CanvasRenderingContext2D, cx: number, cy: number): void {
    const a = this.c.art;
    this.L.shards.forEach((s, i) => {
      if (this.got[i]) {
        const t = this.gotT[i];
        if (t < 0 || t > 1) return;
        const X = (this.body.x - cx) * S, Y = (this.body.y - 44 - cy) * S - t * 160;
        g.save();
        g.globalAlpha = 1 - t;
        this.drawShard(g, X, Y, 96);
        g.restore();
        return;
      }
      const X = (s.x - cx) * S, Y = (s.y - cy) * S + Math.round(Math.sin(this.time * 3 + i) * 2) * 4;
      if (X < -100 || X > VIEW.w * S + 100) return;
      g.save();
      g.globalCompositeOperation = "lighter";
      g.globalAlpha = 0.6 + 0.2 * Math.sin(this.time * 4 + i);
      g.drawImage(a.beaconGlow, X - 75, Y - 75, 150, 150);
      g.restore();
      this.drawShard(g, X, Y, 96);
    });
  }

}

// --- pictures --------------------------------------------------------------------------------------------------------

/** The pack's blue gem recoloured by brightness into the beacon's golds. */
function goldGem(gem: Img): HTMLCanvasElement {
  const c = canvas(gem.width, gem.height), g = c.getContext("2d", { willReadFrequently: true })!;
  g.drawImage(gem as CanvasImageSource, 0, 0);
  const d = g.getImageData(0, 0, c.width, c.height), px = d.data;
  const ramp = [[74, 38, 10], [150, 84, 20], [222, 150, 40], [255, 210, 100], [255, 246, 214]];
  for (let i = 0; i < px.length; i += 4) {
    if (!px[i + 3]) continue;
    const l = (0.3 * px[i] + 0.55 * px[i + 1] + 0.15 * px[i + 2]) / 255;
    const k = Math.min(ramp.length - 1, Math.floor(l * ramp.length));
    [px[i], px[i + 1], px[i + 2]] = ramp[k];
  }
  g.putImageData(d, 0, 0);
  return c;
}

/** An empty socket: the gem's shape in dark stone. */
function socket(gem: HTMLCanvasElement): HTMLCanvasElement {
  const c = canvas(gem.width, gem.height), g = c.getContext("2d")!;
  g.drawImage(gem, 0, 0);
  g.globalCompositeOperation = "source-atop";
  g.fillStyle = "rgba(34,30,40,0.85)";
  g.fillRect(0, 0, c.width, c.height);
  return c;
}

/** The candle stand before it's lit: darkened, its flames out of sight under the shade. */
function dimmed(sheet: Img): HTMLCanvasElement {
  const c = canvas(sheet.width, sheet.height), g = c.getContext("2d")!;
  g.drawImage(sheet as CanvasImageSource, 0, 0);
  g.globalCompositeOperation = "source-atop";
  g.fillStyle = "rgba(20,26,34,0.62)";
  g.fillRect(0, 0, c.width, c.height);
  return c;
}

/** A plank tile turned to light: a bright walking line over gold that thins out downwards, with the plank's grain in it. */
function lightPlank(main: Img): HTMLCanvasElement {
  const c = canvas(16, 16), g = c.getContext("2d")!;
  g.drawImage(main as CanvasImageSource, 496, 508, 16, 16, 0, 0, 16, 16);
  g.globalCompositeOperation = "source-atop";
  g.fillStyle = "rgba(255,206,96,0.62)";
  g.fillRect(0, 0, 16, 16);
  g.globalCompositeOperation = "destination-out";
  for (let y = 5; y < 16; y++) { g.fillStyle = `rgba(0,0,0,${((y - 4) / 12) * 0.85})`; g.fillRect(0, y, 16, 1); }
  g.globalCompositeOperation = "source-over";
  g.fillStyle = "#fff6d0";
  g.fillRect(0, 1, 16, 2);
  g.fillStyle = "#ffd878";
  g.fillRect(0, 3, 16, 1);
  return c;
}

/** A strip of rolling mist in hard pixels: puffs heaped along the bottom, joined up at its ends. */
function mistStrip(rgb: string): HTMLCanvasElement {
  const w = 384, h = 64, c = canvas(w, h), g = c.getContext("2d")!;
  for (const [a, lift] of [[0.35, 0], [0.5, 9], [0.9, 20]]) {
    g.fillStyle = `rgba(${rgb},${a})`;
    for (let x = 0; x < w; x++) {
      const u = (x / w) * Math.PI * 2;
      const y = 14 + lift + 5 * Math.sin(u * 3 + lift) + 4 * Math.abs(Math.sin(u * 8 + lift * 2)) + 2 * Math.abs(Math.sin(u * 17));
      g.fillRect(x, Math.round(y), 1, h);
    }
  }
  return c;
}

/** A beacon shard: a tall pale-blue crystal with a gold heart, so it reads apart from the hidden light shards. */
function beaconShard(): HTMLCanvasElement {
  const c = canvas(64, 88), g = c.getContext("2d")!;
  const pts = [[32, 2], [50, 30], [44, 70], [32, 86], [20, 70], [14, 30]];
  const facets = ["#f4fbff", "#cfe8ff", "#8ec2f2", "#b5d8fa", "#e6f4ff", "#ffffff"];
  pts.forEach((a, i) => {
    const b = pts[(i + 1) % pts.length];
    g.fillStyle = facets[i];
    g.beginPath();
    g.moveTo(32, 44);
    g.lineTo(a[0], a[1]);
    g.lineTo(b[0], b[1]);
    g.closePath();
    g.fill();
  });
  const core = g.createRadialGradient(32, 46, 0, 32, 46, 14);
  core.addColorStop(0, "rgba(255,225,140,1)");
  core.addColorStop(1, "rgba(255,200,100,0)");
  g.fillStyle = core;
  g.fillRect(14, 28, 36, 36);
  g.strokeStyle = "rgba(60,90,140,0.6)";
  g.lineWidth = 1.5;
  g.beginPath();
  pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.closePath();
  g.stroke();
  return c;
}

/** G-Mom's lantern post: a slim gold post with a lantern hanging from its crook. */
function lanternPost(): HTMLCanvasElement {
  const c = canvas(70, 200), g = c.getContext("2d")!;
  g.strokeStyle = "#7a5a2a";
  g.lineWidth = 7;
  g.lineCap = "round";
  g.beginPath();
  g.moveTo(22, 196);
  g.lineTo(22, 26);
  g.quadraticCurveTo(22, 10, 40, 12);
  g.lineTo(48, 16);
  g.stroke();
  g.strokeStyle = "#e8c070";
  g.lineWidth = 2;
  g.beginPath();
  g.moveTo(20, 194);
  g.lineTo(20, 28);
  g.stroke();
  // lantern
  g.strokeStyle = "#5a4020";
  g.lineWidth = 2;
  g.beginPath();
  g.moveTo(48, 16);
  g.lineTo(48, 30);
  g.stroke();
  g.fillStyle = "#6b4a22";
  g.fillRect(36, 30, 24, 6);
  g.fillRect(38, 64, 20, 6);
  const glass = g.createRadialGradient(48, 50, 2, 48, 50, 16);
  glass.addColorStop(0, "#fff6d8");
  glass.addColorStop(0.5, "#ffd27a");
  glass.addColorStop(1, "#c88a3a");
  g.fillStyle = glass;
  g.fillRect(39, 36, 18, 28);
  g.strokeStyle = "#6b4a22";
  g.strokeRect(39, 36, 18, 28);
  g.fillStyle = "#6b4a22";
  g.fillRect(8, 192, 28, 8);
  return c;
}

export const skybridge: MinigameDef<Art> = {
  id: "skybridge",
  title: "Skybridge Crossing",
  place: "The Skybridge · G-Mom",
  levels: STRETCHES.length,
  storyLevels: STORY_STRETCHES,
  touchPad: "stick",
  levelName: (i) => `Stretch ${i + 1}`,
  goal: (i) => (STRETCHES[i] ? `${STRETCHES[i].name}. ${STRETCHES[i].goal}` : "Find the three beacon shards and light the beacon gate."),
  hint: () => "Hold A for a longer jump. Light planks blink before they fade: wait for them to come back. Jump on a critter's back to pop it, but watch out: some bushes bite! 25 gems give a heart back.",
  controls: () => [
    ["◀ ▶", "run"],
    ["A", "jump (hold for longer)"],
    ["B", "Cutter / lantern: shoo critters"],
    ["▼ + A", "drop through a plank"],
  ],
  doneText: "The beacon shards are home and the bridge of light is open!",
  music: ["skybridge", "game_skybridge_2"],
  sounds: ["jump", "shard_collect", "lantern_glow"],

  async load(image) {
    const dir = "minigames/skybridge/";
    const times: Time[] = ["day", "dusk", "night"];
    const world = async (t: Time): Promise<World> => {
      const kinds = Object.keys(SWAY) as SwayKind[];
      const [main, deco, sky, sway] = await Promise.all([
        image(`${dir}tiles_ssw_main_${t}`),
        image(`${dir}tiles_ssw_deco_${t}`),
        Promise.all(SKY_LAYERS(t).map((n) => image(dir + n))),
        Promise.all(kinds.map((k) => image(`${dir}pixel_ssw_${k}_${t}`))),
      ]);
      return { main, deco, sky, sway: Object.fromEntries(kinds.map((k, i) => [k, sway[i]]).filter(([, i]) => i)) };
    };
    const [sky, heroes, fx, foes, candle, ...worlds] = await Promise.all([
      loadSkyFx(image),
      loadHeroes(image),
      loadFx(image),
      loadSkyFoes(image),
      image(dir + "pixel_light2"),
      ...times.map(world),
    ]);
    const beacon = beaconShard();
    const shard = fx.gem ? goldGem(fx.gem) : null;
    const icon = canvas(80, 80), ig = icon.getContext("2d")!;
    if (shard) { ig.imageSmoothingEnabled = false; ig.drawImage(shard, 0, 0, 80, 80); }
    else ig.drawImage(beacon, 18, 2, 44, 76);
    return {
      heroes,
      worlds: { day: worlds[0], dusk: worlds[1], night: worlds[2] },
      candle,
      candleDim: candle ? dimmed(candle) : null,
      ghostPlank: worlds[0].main ? lightPlank(worlds[0].main) : null,
      beacon,
      shard,
      shardDim: shard ? socket(shard) : null,
      beaconGlow: softLight("rgba(255,226,150,0.9)", 128),
      spark: softLight("rgba(255,220,110,0.8)", 32),
      mist: { day: mistStrip(MIST.day), dusk: mistStrip(MIST.dusk), night: mistStrip(MIST.night) },
      foes,
      sky,
      lantern: lanternPost(),
      warm: softLight("rgba(255,200,120,0.85)", 128),
      cool: softLight("rgba(110,200,255,0.8)", 128),
      fx,
      vignette: vignette(0.25),
      icon: icon.toDataURL(),
    };
  },

  level: (context) => new Skybridge(context),
};
