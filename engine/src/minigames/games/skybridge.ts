// Skybridge Crossing (Region 5, the Skybridge with G-Mom): a side-view platformer from left to right across snowy
// crags and old wooden bridges high in the mountains. Find the three beacon shards in each stretch and bring them to the beacon
// gate at the far end. Cracked planks fall, light planks fade in and out, some planks float back and forth, gusts of
// wind push sideways, and shadow creatures drift and prowl (B shoos them; a jump on a crawler's head pops it). Fall
// into the chasm and you're back on the last safe footing, a heart down. G-Mom's lantern posts give a heart back.
//
// The boys are the same pixel heroes as The Climb, 4x; the world is Ryan's snowy pixel tileset at the same scale
// (drops/minigames/skybridge/tiles_*.png, drawn by ../platformer/skyTerrain.ts) with five parallax mountain layers,
// swaying grass and candle stands for G-Mom's lantern posts. Rules in ../platformer/physics.ts, shared play in ../platformer/runner.ts, maps in
// skybridgeLevels.ts.

import { canvas, clamp, damp, rand, softLight, vignette, type Img } from "../framework/draw";
import type { Input } from "../framework/input";
import type { Hud, LevelContext, MinigameDef } from "../framework/types";
import { loadFx } from "../platformer/fx";
import { PLANK_RISE, drawBackdrop, drawPlankRun, drawSkyTerrain } from "../platformer/skyTerrain";
import { loadHeroes } from "../platformer/hero";
import { Cell, crumblesUnder, P, riding, TILE, type Mover } from "../platformer/physics";
import { Runner, S, VIEW, type RunnerArt } from "../platformer/runner";
import { parse, STORY_STRETCHES, STRETCHES, type Parsed, type Track } from "./skybridgeLevels";

const CRACK = { shake: 0.45, gone: 3.5 };
/** Light planks: a 4 s beat, showing for the first 2.6 s (blinking in the last 0.6). */
const GHOST = { beat: 4, on: 2.6, warn: 0.6 };
/** Gusts: calm, streaks as a warning, then the push. */
const GUST = { calm: 2.6, warn: 0.8, blow: 1.8, push: 50 };
const MOVER_SPEED = 30;

type PlankKind = "solid" | "cracked" | "ghost";

interface Art extends RunnerArt {
  /** The tile sheet and the scenery sheet (skyTerrain.ts). */
  tiles: Img | null;
  deco: Img | null;
  /** The five mountain layers, far to near. */
  bg: (Img | null)[];
  /** Swaying grass sheets (6 frames of 32 px) and the candle stand (6 frames of 32 x 64), lit and dim. */
  grass: Img[];
  candle: Img | null;
  candleDim: HTMLCanvasElement | null;
  /** One snowy plank tile lit gold, for the light planks. */
  ghostPlank: HTMLCanvasElement | null;
  beacon: HTMLCanvasElement;
  beaconGlow: HTMLCanvasElement;
  wisp: HTMLCanvasElement[];
  crawler: HTMLCanvasElement[];
  lantern: HTMLCanvasElement;
  cool: HTMLCanvasElement;
  vignette: Img;
  icon: string;
}

/** A run of plank cells drawn as one painted fragment. */
interface Fragment {
  kind: PlankKind;
  cx0: number;
  cx1: number;
  cy: number;
  /** Cracked: seconds since first stood on (-1 not yet), and seconds left gone. */
  t: number;
  gone: number;
  /** Light planks: the beat's offset. */
  phase: number;
}

interface Moving {
  m: Mover;
  track: Track;
  period: number;
  t: number;
}

interface Wisp {
  x: number;
  y: number;
  hx: number;
  hy: number;
  t: number;
  away: number;
}

interface Crawler {
  x: number;
  y: number;
  lo: number;
  hi: number;
  dir: 1 | -1;
  away: number;
  t: number;
}

class Skybridge extends Runner<Art> {
  hud: Hud;

  private L: Parsed;
  private frags: Fragment[] = [];
  private fragAt = new Map<number, Fragment>();
  private moving: Moving[];
  private wisps: Wisp[];
  private crawlers: Crawler[];
  private got: boolean[];
  private gotT: number[];
  private posts: { x: number; y: number; lit: number; used: boolean }[];
  private winds: { from: number; to: number; dir: 1 | -1; t: number; streaks: { x: number; y: number; len: number }[] }[];
  private cam = { x: 0, y: 0 };
  private gateNudge = -1;
  private beam = 0;
  /** The rock, bridges and scenery drawn once (null without the tile sheet). */
  private terrain: HTMLCanvasElement | null = null;
  private tufts: { x: number; y: number; kind: number; phase: number }[] = [];
  private flakes: { x: number; y: number; z: number; p: number }[] = [];
  /** The camera height the backdrop is laid out for: the middle of the map. */
  private midY: number;

  constructor(c: LevelContext<Art>) {
    const stretch = STRETCHES[Math.min(c.level, STRETCHES.length - 1)];
    const L = parse(stretch.rows);
    super(c, L.grid, L.start);
    this.L = L;
    this.findFragments();
    this.moving = L.tracks.map((track) => {
      const m: Mover = { x: track.x, y: track.y, w: track.w, dx: 0, dy: 0 };
      const span = Math.max(1, track.hi - track.lo);
      const period = Math.max(3, (2 * span) / MOVER_SPEED);
      // start the swing where the map put the plank
      const at = clamp(((track.axis === "x" ? track.x : track.y) - track.lo) / span, 0, 1);
      const t = (Math.acos(1 - 2 * at) / (2 * Math.PI)) * period;
      return { m, track, period, t };
    });
    L.grid.movers = this.moving.map((v) => v.m);
    this.wisps = L.wisps.map((w, i) => ({ x: w.x, y: w.y, hx: w.x, hy: w.y, t: i * 1.7, away: 0 }));
    this.crawlers = L.crawlers.map((k, i) => ({ x: k.x, y: k.y, lo: k.lo, hi: k.hi, dir: i % 2 ? -1 : 1, away: 0, t: 0 }));
    this.got = L.shards.map(() => false);
    this.gotT = L.shards.map(() => -1);
    this.posts = L.posts.map((p) => ({ ...p, lit: 0, used: false }));
    this.winds = (stretch.wind ?? []).map((w, i) => ({ ...w, t: i * 2.1, streaks: [] }));
    const hearts = c.easy ? 5 : 3;
    this.hud = { hearts, heartsMax: hearts, progress: 0, goal: L.shards.length, icons: [c.art.icon], active: -1, note: "" };
    this.cam = this.camTarget();
    this.midY = Math.max(0, (L.grid.h * TILE - VIEW.h) / 2);
    const keep = [L.start, L.gate, ...L.posts, ...L.shards, ...L.crawlers].map((p) => Math.floor(p.x / TILE));
    if (c.art.tiles) this.terrain = drawSkyTerrain(L.grid, { sky: c.art.tiles, deco: c.art.deco }, keep);
    // grass on the rock tops, now and then
    const g = L.grid, rockAt = (x: number, y: number) => g.cells[y * g.w + x] === Cell.Rock;
    for (let y = 1; y < g.h; y++)
      for (let x = 0; x < g.w; x++)
        if (rockAt(x, y) && !rockAt(x, y - 1) && g.cells[(y - 1) * g.w + x] === Cell.Empty && ((x * 7919 + y * 104729) % 100) < 22 && !keep.includes(x))
          this.tufts.push({ x: x * TILE + 8, y: y * TILE + 2, kind: (x + y) % 3, phase: (x * 13) % 6 });
    for (let i = 0; i < 70; i++) this.flakes.push({ x: rand(0, VIEW.w), y: rand(0, VIEW.h), z: rand(0.2, 1), p: rand(0, 6) });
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
        const f: Fragment = { kind, cx0: cx, cx1: end, cy, t: -1, gone: 0, phase: -cx * 0.11 };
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
      this.updateWisps(dt);
      this.updateCrawlers(dt);
      this.updatePosts(dt);
      this.updateShards();
      this.trackSafe();
      this.updateGate(dt);
      if (b.y > this.L.grid.h * TILE + 24 && !this.respawnAt) {
        this.c.sfx.whoosh({ gain: 0.1, length: 0.4, from: 900, to: 200 });
        this.hurt(true);
      }
    }
    for (let i = 0; i < this.gotT.length; i++) if (this.gotT[i] >= 0) this.gotT[i] += dt;
    this.beam = damp(this.beam, this.wonT >= 0 ? 1 : 0, 3, dt);
    this.tick(dt);
    const t = this.camTarget();
    this.cam.x = damp(this.cam.x, t.x, 4, dt);
    this.cam.y = damp(this.cam.y, t.y, 5, dt);
  }

  private moveMovers(h: number): void {
    for (const v of this.moving) {
      v.t += h * this.speed;
      const k = 0.5 - 0.5 * Math.cos((2 * Math.PI * v.t) / v.period);
      const pos = v.track.lo + (v.track.hi - v.track.lo) * k;
      const m = v.m;
      if (v.track.axis === "x") { m.dx = pos - m.x; m.dy = 0; m.x = pos; }
      else { m.dy = pos - m.y; m.dx = 0; m.y = pos; }
    }
  }

  private ghostOn(f: Fragment): boolean {
    const k = (((this.time + f.phase) % GHOST.beat) + GHOST.beat) % GHOST.beat;
    return k < GHOST.on;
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
    const cx = x / TILE;
    for (const w of this.winds) {
      if (cx < w.from || cx > w.to) continue;
      const k = w.t % (GUST.calm + GUST.warn + GUST.blow);
      if (k > GUST.calm + GUST.warn) return w.dir * GUST.push * (this.c.easy ? 0.7 : 1);
    }
    return 0;
  }

  private updateWind(dt: number): void {
    for (const w of this.winds) {
      w.t += dt;
      const k = w.t % (GUST.calm + GUST.warn + GUST.blow);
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
    for (const w of this.wisps) if (w.away <= 0 && this.toolHits({ x0: w.x - 10, y0: w.y - 9, x1: w.x + 10, y1: w.y + 9 })) this.shoo(w, w.x, w.y);
    for (const k of this.crawlers) if (k.away <= 0 && this.toolHits({ x0: k.x - 11, y0: k.y - 16, x1: k.x + 11, y1: k.y })) this.shoo(k, k.x, k.y - 8);
  }

  private shoo(thing: { away: number }, x: number, y: number): void {
    thing.away = 6;
    this.c.sfx.chime(9, { gain: 0.12, length: 0.4 });
    if (!this.shooFx(x, y)) {
      this.burst(x, y, 14, "70,50,110", 60, 0.7);
      this.burst(x, y, 6, "255,240,200", 40, 0.4);
    }
  }

  private updateWisps(dt: number): void {
    const b = this.body;
    for (const w of this.wisps) {
      w.t += dt * this.speed;
      if (w.away > 0) {
        w.away -= dt;
        if (w.away <= 0) this.effect("puff", w.hx, w.hy, () => this.burst(w.hx, w.hy, 8, "90,70,140", 30, 0.6));
        continue;
      }
      // a lazy figure of eight round home
      w.x = w.hx + 26 * Math.sin(w.t * 0.8);
      w.y = w.hy + 12 * Math.sin(w.t * 1.6);
      if (this.invuln <= 0 && !this.respawnAt && Math.abs(w.x - b.x) < 10 + P.w / 2 && w.y + 9 > b.y - P.h && w.y - 9 < b.y) this.hurt(false, w.x);
    }
  }

  private updateCrawlers(dt: number): void {
    const b = this.body;
    for (const k of this.crawlers) {
      if (k.away > 0) {
        k.away -= dt;
        if (k.away <= 0) this.effect("puff", k.x, k.y - 8, () => this.burst(k.x, k.y - 5, 8, "90,70,140", 30, 0.6));
        continue;
      }
      k.t += dt;
      k.x += k.dir * 26 * this.speed * dt;
      if (k.x > k.hi) { k.x = k.hi; k.dir = -1; }
      if (k.x < k.lo) { k.x = k.lo; k.dir = 1; }
      if (this.invuln > 0 || this.respawnAt) continue;
      const near = Math.abs(k.x - b.x) < 11 + P.w / 2;
      // a jump on his head pops him
      if (near && b.vy > 40 && b.y > k.y - 20 && b.y < k.y - 7) {
        this.shoo(k, k.x, k.y - 8);
        this.fx.play("stomp", k.x, k.y - 32);
        b.vy = -240;
        b.mode = "air";
        this.c.sfx.pop(0.14);
        continue;
      }
      if (near && b.y > k.y - 13 && b.y - P.h < k.y) this.hurt(false, k.x);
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
      this.effect("sparkle", s.x, s.y, () => this.burst(s.x, s.y, 16, "200,230,255", 70, 0.8));
    });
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
    // the snowy mountains, far to near, then the world in art pixels
    g.setTransform(S, 0, 0, S, 0, 0);
    if (a.bg.some(Boolean)) drawBackdrop(g, a.bg, cx, cy, VIEW.w, VIEW.h, this.midY);
    else {
      g.fillStyle = "#9fb7af";
      g.fillRect(0, 0, VIEW.w, VIEW.h);
    }
    art();
    if (this.terrain) g.drawImage(this.terrain, cx, cy, VIEW.w, VIEW.h, cx, cy, VIEW.w, VIEW.h);
    else this.drawPlainTerrain(g);
    this.drawGrass(g, cx);
    this.drawPosts(g, cx);
    this.drawFragments(g, cx);
    for (const v of this.moving) this.drawPlank(g, "solid", v.m.x, v.m.y, v.m.w, 1);
    // painted and code-drawn pieces in screen pixels
    g.setTransform(1, 0, 0, 1, 0, 0);
    this.drawPostGlow(g, cx, cy);
    this.drawGate(g, cx, cy, false);
    this.drawWind(g, cx, cy);
    this.drawShadows(g, cx, cy);
    art();
    this.drawToolFx(g);
    this.drawHero(g);
    this.drawDots(g);
    g.setTransform(1, 0, 0, 1, 0, 0);
    this.drawGate(g, cx, cy, true);
    this.drawShards(g, cx, cy);
    this.drawSnow(g, cx, cy);
    g.drawImage(a.vignette, 0, 0);
    this.drawFade(g, "235,240,255");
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

  /** Tufts of dry grass on the rock tops, swaying in the wind. */
  private drawGrass(g: CanvasRenderingContext2D, cx: number): void {
    const sheets = this.c.art.grass;
    if (!sheets.length) return;
    for (const t of this.tufts) {
      if (t.x < cx - 32 || t.x > cx + VIEW.w + 32) continue;
      const img = sheets[t.kind % sheets.length] as CanvasImageSource;
      const f = Math.floor(this.time * 8 + t.phase) % 6;
      g.drawImage(img, (f % 4) * 32, Math.floor(f / 4) * 32, 32, 32, Math.round(t.x - 16), t.y - 30, 32, 32);
    }
  }

  /** The sky beyond the snow: flakes drifting down, nearer ones bigger and faster. */
  private drawSnow(g: CanvasRenderingContext2D, cx: number, cy: number): void {
    g.save();
    for (const f of this.flakes) {
      const near = f.z > 0.7;
      const x = ((((f.x - cx * f.z + Math.sin(this.time * 0.8 + f.p) * 6) % VIEW.w) + VIEW.w) % VIEW.w);
      const y = ((((f.y + this.time * (10 + f.z * 24) - cy * f.z) % VIEW.h) + VIEW.h) % VIEW.h);
      g.fillStyle = near ? "rgba(255,255,255,0.85)" : "rgba(235,242,250,0.55)";
      const s = near ? 2 : 1;
      g.fillRect(Math.round(x) * S, Math.round(y) * S, s * S, s * S);
    }
    g.restore();
  }

  private drawFragments(g: CanvasRenderingContext2D, cx: number): void {
    for (const f of this.frags) {
      if (f.kind === "solid" && this.terrain) continue;
      const x = f.cx0 * TILE, w = (f.cx1 - f.cx0 + 1) * TILE, y = f.cy * TILE;
      if (x + w < cx - 10 || x > cx + VIEW.w + 10) continue;
      if (f.kind === "ghost") {
        const k = (((this.time + f.phase) % GHOST.beat) + GHOST.beat) % GHOST.beat;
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

  /** Planks whose walking line is at art (x..x+w, y): snowy, old and cracked, or made of light. `split` breaks them in two. */
  private drawPlank(g: CanvasRenderingContext2D, kind: PlankKind, x: number, y: number, w: number, alpha: number, split = 0): void {
    if (alpha <= 0.01) return;
    const sky = this.c.art.tiles;
    g.save();
    g.globalAlpha = alpha;
    const draw = () => {
      if (!sky) {
        g.fillStyle = kind === "ghost" ? "#fff6d8" : kind === "cracked" ? "#8a6a48" : "#6b5236";
        g.fillRect(x, y, w, 6);
      } else if (kind === "ghost") {
        // planks of light: the snowy plank's shape, lit gold and see-through
        const img = this.c.art.ghostPlank!;
        for (let i = 0; i < w / TILE; i++) g.drawImage(img, Math.round(x) + i * TILE, Math.round(y) - PLANK_RISE);
      } else drawPlankRun(g, sky, x, y, w, kind === "cracked" ? "bare" : "snow");
      if (kind === "cracked" && sky) {
        // splits in the old wood
        g.fillStyle = "#1b120c";
        for (let i = 0; i < w / TILE; i++) {
          const px = Math.round(x) + i * TILE + 5 + ((i * 7) % 6);
          g.fillRect(px, Math.round(y) + 1, 1, 3);
          g.fillRect(px + 1, Math.round(y) + 3, 1, 2);
        }
      }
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

  private drawShadows(g: CanvasRenderingContext2D, cx: number, cy: number): void {
    const a = this.c.art;
    for (const w of this.wisps) {
      if (w.away > 0) continue;
      const f = a.wisp[Math.floor(this.time * 8 + w.hx) % a.wisp.length];
      const X = (w.x - cx) * S, Y = (w.y - cy) * S;
      if (X < -100 || X > VIEW.w * S + 100) continue;
      const facing = Math.cos(w.t * 0.8) >= 0 ? 1 : -1;
      g.save();
      g.translate(X, Y);
      g.scale(facing, 1);
      g.drawImage(f, -f.width / 2, -f.height / 2);
      g.restore();
    }
    for (const k of this.crawlers) {
      if (k.away > 0) continue;
      const f = a.crawler[Math.floor(k.t * 8) % a.crawler.length];
      const X = (k.x - cx) * S, Y = (k.y - cy) * S;
      if (X < -100 || X > VIEW.w * S + 100) continue;
      g.save();
      g.translate(X, Y);
      g.scale(k.dir, 1);
      g.drawImage(f, -f.width / 2, -f.height + 9);
      g.restore();
    }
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

  /** The beacon gate: an arch with three sockets; `front` draws the light that goes over the hero. */
  private drawGate(g: CanvasRenderingContext2D, cx: number, cy: number, front: boolean): void {
    const gate = this.L.gate, a = this.c.art;
    const X = (gate.x - cx) * S, Y = (gate.y - cy) * S;
    if (X < -300 || X > VIEW.w * S + 300) return;
    const n = this.got.filter(Boolean).length, all = n === this.got.length;
    const nudge = this.gateNudge >= 0 ? Math.sin(this.gateNudge * 20) * (1.2 - this.gateNudge) * 6 : 0;
    if (front) {
      if (this.beam > 0.01) {
        g.save();
        g.globalCompositeOperation = "lighter";
        g.globalAlpha = this.beam;
        const grad = g.createLinearGradient(0, 0, 0, Y);
        grad.addColorStop(0, "rgba(255,240,200,0)");
        grad.addColorStop(1, "rgba(255,240,200,0.6)");
        g.fillStyle = grad;
        g.fillRect(X - 50, 0, 100, Y - 140);
        g.drawImage(a.beaconGlow, X - 160, Y - 300, 320, 320);
        g.restore();
      }
      return;
    }
    // pillars and arch, gold and pale stone
    g.save();
    g.translate(X + nudge, Y);
    const glow = all ? 0.9 : 0.3 + 0.15 * Math.sin(this.time * 3);
    g.globalCompositeOperation = "lighter";
    g.globalAlpha = glow;
    g.drawImage(a.beaconGlow, -150, -290, 300, 300);
    g.globalCompositeOperation = "source-over";
    g.globalAlpha = 1;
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
    // three sockets round the arch, lit one per shard
    for (let i = 0; i < 3; i++) {
      const ang = Math.PI + ((i + 1) / 4) * Math.PI;
      const sx = Math.cos(ang) * 62, sy = -190 + Math.sin(ang) * 62;
      g.fillStyle = "#3a2c1a";
      g.beginPath();
      g.arc(sx, sy, 12, 0, Math.PI * 2);
      g.fill();
      if (i < n) {
        g.save();
        g.globalCompositeOperation = "lighter";
        g.drawImage(a.beaconGlow, sx - 40, sy - 40, 80, 80);
        g.restore();
        g.drawImage(a.beacon, sx - 16, sy - 22, 32, 44);
      }
    }
    g.restore();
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
        g.drawImage(a.beacon, X - 24, Y - 34, 48, 68);
        g.restore();
        return;
      }
      const X = (s.x - cx) * S, Y = (s.y - cy) * S + Math.sin(this.time * 3 + i) * 8;
      if (X < -100 || X > VIEW.w * S + 100) return;
      g.save();
      g.globalCompositeOperation = "lighter";
      g.globalAlpha = 0.6 + 0.2 * Math.sin(this.time * 4 + i);
      g.drawImage(a.beaconGlow, X - 75, Y - 75, 150, 150);
      g.restore();
      g.drawImage(a.beacon, X - 24, Y - 34, 48, 68);
    });
  }
}

// --- pictures --------------------------------------------------------------------------------------------------------

/** The candle stand before it's lit: darkened, its flames out of sight under the shade. */
function dimmed(sheet: Img): HTMLCanvasElement {
  const c = canvas(sheet.width, sheet.height), g = c.getContext("2d")!;
  g.drawImage(sheet as CanvasImageSource, 0, 0);
  g.globalCompositeOperation = "source-atop";
  g.fillStyle = "rgba(20,26,34,0.62)";
  g.fillRect(0, 0, c.width, c.height);
  return c;
}

/** A snowy plank tile turned to light: pale gold, see-through at the edges. */
function lightPlank(tiles: Img): HTMLCanvasElement {
  const c = canvas(16, 20), g = c.getContext("2d")!;
  g.drawImage(tiles as CanvasImageSource, 1040, 120, 16, 20, 0, 0, 16, 20);
  g.globalCompositeOperation = "source-atop";
  g.fillStyle = "rgba(255,232,160,0.78)";
  g.fillRect(0, 0, 16, 20);
  g.fillStyle = "rgba(255,255,240,0.9)";
  g.fillRect(0, PLANK_RISE, 16, 1);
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

/** A shadow wisp: a smoky dark blot with a wispy tail and two pale eyes. A few frames of the smoke curling. */
function wispFrames(): HTMLCanvasElement[] {
  return [0, 1, 2, 3].map((f) => {
    const c = canvas(156, 117), g = c.getContext("2d")!;
    g.scale(1.3, 1.3);
    const blob = (x: number, y: number, r: number, a: number) => {
      const grad = g.createRadialGradient(x, y, 0, x, y, r);
      grad.addColorStop(0, `rgba(28,18,46,${a})`);
      grad.addColorStop(0.6, `rgba(40,26,70,${a * 0.75})`);
      grad.addColorStop(1, "rgba(40,26,70,0)");
      g.fillStyle = grad;
      g.beginPath();
      g.arc(x, y, r, 0, Math.PI * 2);
      g.fill();
    };
    // tail curling behind (to the left: the drawing faces right)
    for (let i = 0; i < 6; i++) {
      const t = i / 5;
      blob(52 - t * 40, 46 + Math.sin(t * 5 + f * 1.6) * 8, 20 - t * 12, 0.85 - t * 0.5);
    }
    blob(64, 44, 28, 0.95);
    blob(72, 38, 18, 0.9);
    // eyes: pale violet-white, a little narrowed
    for (const ex of [68, 82]) {
      const eg = g.createRadialGradient(ex, 40, 0, ex, 40, 9);
      eg.addColorStop(0, "rgba(255,240,255,1)");
      eg.addColorStop(0.4, "rgba(210,170,255,0.8)");
      eg.addColorStop(1, "rgba(160,110,255,0)");
      g.fillStyle = eg;
      g.fillRect(ex - 9, 31, 18, 18);
      g.fillStyle = "rgba(255,255,255,0.95)";
      g.beginPath();
      g.ellipse(ex, 40, 4, 2.4, ex > 75 ? -0.25 : 0.25, 0, Math.PI * 2);
      g.fill();
    }
    return c;
  });
}

/** A shadow crawler: a low, lumpy shadow on four little legs, eyes glowing, smoke rising off its back. */
function crawlerFrames(): HTMLCanvasElement[] {
  return [0, 1, 2, 3].map((f) => {
    const c = canvas(160, 116), g = c.getContext("2d")!;
    g.scale(1.45, 1.45);
    // legs, two pairs stepping
    g.strokeStyle = "rgba(24,16,38,0.95)";
    g.lineWidth = 7;
    g.lineCap = "round";
    const step = [0, 1, 0, -1][f];
    for (const [x, ph] of [[34, 1], [46, -1], [66, -1], [78, 1]]) {
      g.beginPath();
      g.moveTo(x, 58);
      g.lineTo(x + step * ph * 5, 74);
      g.stroke();
    }
    const blob = (x: number, y: number, rx: number, ry: number, a: number) => {
      const grad = g.createRadialGradient(x, y, 0, x, y, Math.max(rx, ry));
      grad.addColorStop(0, `rgba(26,16,42,${a})`);
      grad.addColorStop(0.7, `rgba(36,24,62,${a * 0.85})`);
      grad.addColorStop(1, "rgba(36,24,62,0)");
      g.fillStyle = grad;
      g.beginPath();
      g.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
      g.fill();
    };
    blob(56, 50, 36, 18, 1);
    blob(78, 44, 18, 15, 1);
    // smoke puffs off the back
    for (let i = 0; i < 3; i++) blob(36 + i * 14, 32 - ((f + i) % 4) * 3, 9, 9, 0.5);
    // a faint violet edge where the sky light catches it, so it reads against the clouds
    g.strokeStyle = "rgba(170,140,230,0.35)";
    g.lineWidth = 2;
    g.beginPath();
    g.ellipse(58, 47, 32, 14, 0, Math.PI * 1.05, Math.PI * 1.9);
    g.stroke();
    for (const ex of [80, 91]) {
      const eg = g.createRadialGradient(ex, 42, 0, ex, 42, 9);
      eg.addColorStop(0, "rgba(255,240,210,1)");
      eg.addColorStop(0.45, "rgba(255,180,90,0.85)");
      eg.addColorStop(1, "rgba(255,140,60,0)");
      g.fillStyle = eg;
      g.fillRect(ex - 9, 33, 18, 18);
      g.fillStyle = "#fffaf0";
      g.beginPath();
      g.ellipse(ex, 42, 3.4, 2.2, 0, 0, Math.PI * 2);
      g.fill();
    }
    return c;
  });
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
  hint: () => "Hold A for a longer jump. Light planks blink before they fade: wait for them to come back. Jump on a crawler's head to pop it.",
  controls: () => [
    ["◀ ▶", "run"],
    ["A", "jump (hold for longer)"],
    ["B", "Cutter / lantern: shoo shadows"],
    ["▼ + A", "drop through a plank"],
  ],
  doneText: "The beacon shards are home and the bridge of light is open!",

  async load(image) {
    const dir = "minigames/skybridge/";
    const [tiles, deco, heroes, fx, candle, ...rest] = await Promise.all([
      image(dir + "tiles_sky"),
      image(dir + "tiles_deco"),
      loadHeroes(image),
      loadFx(image),
      image(dir + "pixel_light2"),
      ...[1, 2, 3, 4, 5].map((i) => image(dir + "tiles_bg" + i)),
      ...["grassa1", "grassa2", "grassa3"].map((n) => image(dir + "pixel_" + n)),
    ]);
    const bg = rest.slice(0, 5);
    const grass = rest.slice(5).filter((i): i is Img => !!i);
    const beacon = beaconShard();
    const icon = canvas(80, 80);
    icon.getContext("2d")!.drawImage(beacon, 18, 2, 44, 76);
    return {
      heroes,
      tiles,
      deco,
      bg,
      grass,
      candle,
      candleDim: candle ? dimmed(candle) : null,
      ghostPlank: tiles ? lightPlank(tiles) : null,
      beacon,
      beaconGlow: softLight("rgba(200,230,255,0.9)", 128),
      wisp: wispFrames(),
      crawler: crawlerFrames(),
      lantern: lanternPost(),
      warm: softLight("rgba(255,200,120,0.85)", 128),
      cool: softLight("rgba(220,240,255,0.8)", 128),
      fx,
      vignette: vignette(0.25),
      icon: icon.toDataURL(),
    };
  },

  level: (context) => new Skybridge(context),
};
