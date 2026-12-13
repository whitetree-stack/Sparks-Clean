// The Climb (Region 2, Ironwood Valley): a side-view platformer up the inside of a hollow metal tree, one screen wide
// and many tall. Run, jump (hold A to go higher), slide down walls and kick off them, grab ledges and pull up. Thorny
// crystal spikes, iron spiders bobbing on their threads, scrap falling from above and crumbling rock stand in the way;
// moss rings give back a heart. Reach the light at the top.
//
// Everything is drawn at the pixel art's own size and blown up 4x (480 x 270 art pixels on screen), from Ryan's tile
// sheets and the boys' old-build animation sheets. The rules are in ../platformer/physics.ts; the maps in climbLevels.ts.

import { canvas, clamp, damp, rand, shard, softLight, vignette, type Img } from "../framework/draw";
import type { Input } from "../framework/input";
import type { Hud, Level, LevelContext, MinigameDef, Player } from "../framework/types";
import { cutHero, drawHero, FEET, type Anim, type HeroArt } from "../platformer/hero";
import { Cell, crumblesUnder, newBody, P, step, TILE, type Body, type Pad } from "../platformer/physics";
import { crumbleTile, drawBackWall, drawTerrain, mossTile, type TerrainArt } from "../platformer/terrain";
import { parse, STORY_STRETCHES, STRETCHES, type Parsed } from "./climbLevels";

/** Screen pixels per art pixel, and the view in art pixels. */
const S = 4;
const VIEW = { w: 480, h: 270 };
const INVULN = 1.3;
const CRUMBLE = { shake: 0.5, gone: 3.5 };

interface Art {
  terrain: TerrainArt | null;
  heroes: Record<Player, HeroArt>;
  back: HTMLCanvasElement | null;
  crumble: HTMLCanvasElement | null;
  moss: HTMLCanvasElement | null;
  spider: HTMLCanvasElement[];
  scrap: HTMLCanvasElement;
  shard: Img;
  shardGlow: Img;
  warm: Img;
  vignette: Img;
  icon: string;
}

interface Spider {
  x: number;
  top: number;
  bottom: number;
  y: number;
  t: number;
  /** Shooed: zipping up the thread, then hiding a while. */
  away: number;
}

interface Dropper {
  x: number;
  y: number;
  wait: number;
  warn: number;
  rock: { y: number; vy: number; spin: number } | null;
}

interface Dot {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  colour: string;
  grav: number;
}

class Climb implements Level {
  hud: Hud;
  state: Level["state"] = "playing";
  shards = 0;

  private L: Parsed;
  private body: Body;
  private terrain: HTMLCanvasElement | null;
  private cam: number;
  private time = 0;
  private hurtT = -1;
  private invuln = 0;
  private lost = 0;
  private safe: { x: number; y: number; facing: 1 | -1 };
  private fade = 0;
  private respawnAt: { x: number; y: number; facing: 1 | -1 } | null = null;
  private crumbling = new Map<number, number>();
  private spiders: Spider[];
  private droppers: Dropper[];
  private rings: { x: number; y: number; used: boolean; glow: number }[];
  private shardAt: { x: number; y: number } | null;
  private shardT = -1;
  private dots: Dot[] = [];
  private tool = { t: -1, kind: "slash" as "slash" | "shine" };
  private landT = -1;
  private kickT = -1;
  private settle = 0;
  private runPhase = 0;
  private wonT = -1;
  private lostT = -1;
  private heightRows: number;
  private speed: number;

  constructor(private c: LevelContext<Art>) {
    const stretch = STRETCHES[Math.min(c.level, STRETCHES.length - 1)];
    this.L = parse(stretch.rows);
    this.body = newBody(this.L.start.x, this.L.start.y);
    this.body.mode = "ground";
    this.safe = { x: this.body.x, y: this.body.y, facing: 1 };
    this.terrain = c.art.terrain ? drawTerrain(this.L.grid, c.art.terrain) : null;
    this.cam = this.camTarget();
    this.speed = c.easy ? 0.75 : 1;
    this.spiders = this.L.spiders.map((s, i) => ({ ...s, y: s.top + 8, t: i * 1.3, away: 0 }));
    this.droppers = this.L.droppers.map((d, i) => ({ ...d, wait: 1.5 + i * 0.9, warn: 0, rock: null }));
    this.rings = this.L.checkpoints.map((k) => ({ ...k, used: false, glow: 0 }));
    this.shardAt = this.L.shard;
    const hearts = c.easy ? 5 : 3;
    this.heightRows = Math.max(1, Math.round((this.L.start.y - this.L.exitY) / TILE));
    this.hud = { hearts, heartsMax: hearts, progress: 0, goal: this.heightRows, icons: [c.art.icon], active: -1, note: "" };
  }

  private camTarget(): number {
    const maxCam = this.L.grid.h * TILE - VIEW.h;
    return clamp(this.body.y - VIEW.h * 0.62, 0, maxCam);
  }

  // --- play ----------------------------------------------------------------------------------------------------------

  update(dt: number, input: Input): void {
    this.time += dt;
    const b = this.body;
    const playing = this.state === "playing" && this.wonT < 0 && this.lostT < 0;
    const pad: Pad = {
      x: input.x > 0.35 ? 1 : input.x < -0.35 ? -1 : 0,
      up: input.held("up") || input.y < -0.6,
      down: input.held("down") || input.y > 0.6,
      jump: input.pressed("a"),
      jumpHeld: input.held("a"),
    };
    if (!playing || this.respawnAt || this.hurtT >= 0) {
      pad.x = 0;
      pad.jump = pad.up = false;
      if (this.hurtT >= 0) pad.jumpHeld = false;
    }

    // the respawn fade: out, move, back in
    if (this.respawnAt) {
      this.fade = Math.min(1, this.fade + dt * 4);
      if (this.fade >= 1) {
        Object.assign(b, newBody(this.respawnAt.x, this.respawnAt.y), { mode: "ground", facing: this.respawnAt.facing });
        this.respawnAt = null;
        this.cam = this.camTarget();
      }
    } else this.fade = Math.max(0, this.fade - dt * 3);

    // physics, in steps no longer than a 60th
    const before = b.mode;
    let thorns = false;
    for (let left = dt; left > 1e-6; ) {
      const h = Math.min(left, 1 / 60);
      if (step(this.L.grid, b, pad, h)) thorns = true;
      this.events(b);
      pad.jump = false;
      left -= h;
    }
    if (before === "climb" && b.mode === "ground") this.settle = -3 * b.wallSide;
    this.settle = damp(this.settle, 0, 14, dt);
    if (b.mode === "ground" && Math.abs(b.vx) > 5) this.runPhase += (Math.abs(b.vx) / P.runMax) * dt * 14;

    if (playing) {
      if (thorns && this.invuln <= 0) this.hurt(true);
      if (input.pressed("b") && this.tool.t < 0 && b.mode !== "hang" && b.mode !== "climb") this.useTool();
      this.crumbles(dt);
      this.updateSpiders(dt);
      this.updateDroppers(dt);
      this.updateRings(dt);
      this.updateShard();
      this.trackSafe();
      if (b.y <= this.L.exitY) this.win();
    }
    // a long fall off the bottom of the view can't happen (the trunk has a floor), but just in case
    if (b.y > this.L.grid.h * TILE + 40) this.respawnAt = { ...this.safe };

    if (this.tool.t >= 0) { this.tool.t += dt; if (this.tool.t > 0.32) this.tool.t = -1; }
    if (this.hurtT >= 0) { this.hurtT += dt; if (this.hurtT > 0.4) this.hurtT = -1; }
    if (this.landT >= 0) { this.landT += dt; if (this.landT > 0.14) this.landT = -1; }
    if (this.kickT >= 0) { this.kickT += dt; if (this.kickT > 0.28) this.kickT = -1; }
    if (this.shardT >= 0) this.shardT += dt;
    this.invuln = Math.max(0, this.invuln - dt);
    this.dots = this.dots.filter((d) => {
      d.life -= dt;
      d.vy += d.grav * dt;
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      return d.life > 0;
    });
    this.cam = damp(this.cam, this.camTarget(), 6, dt);

    this.hud.progress = clamp(Math.round((this.L.start.y - Math.min(b.y, this.bestY())) / TILE), 0, this.heightRows);
    if (this.wonT >= 0) {
      this.wonT += dt;
      if (this.wonT > 1.4 && this.state === "playing") this.state = "won";
    }
    if (this.lostT >= 0) {
      this.lostT += dt;
      if (this.lostT > 1.4 && this.state === "playing") this.state = "lost";
    }
  }

  private best = Infinity;
  private bestY(): number {
    this.best = Math.min(this.best, this.body.y);
    return this.best;
  }

  /** Sounds and dust for what the body just did. */
  private events(b: Body): void {
    const sfx = this.c.sfx;
    if (b.jumped) { sfx.whoosh({ gain: 0.08, length: 0.25, from: 500, to: 1300 }); this.dust(b.x, b.y, 4); }
    if (b.kicked) { sfx.whoosh({ gain: 0.1, length: 0.25, from: 600, to: 1500 }); this.kickT = 0; this.dust(b.x + b.wallSide * 6, b.y - 14, 5); }
    if (b.landed > 120) { sfx.thud(Math.min(0.3, b.landed / 900)); this.landT = 0; this.dust(b.x, b.y, 6); }
    if (b.grabbed) sfx.thud(0.12);
    if (b.climbed) sfx.pop(0.08);
  }

  private dust(x: number, y: number, n: number): void {
    for (let i = 0; i < n; i++) this.dots.push({ x: x + rand(-5, 5), y: y - rand(0, 3), vx: rand(-30, 30), vy: rand(-30, -5), life: 0.4, max: 0.4, colour: "190,170,150", grav: 40 });
  }

  private hurt(thorns: boolean, from?: number): void {
    const b = this.body;
    this.lost++;
    this.hud.hearts = Math.max(0, this.hud.hearts - 1);
    this.invuln = INVULN;
    this.hurtT = 0;
    this.c.sfx.oops();
    for (let i = 0; i < 8; i++) this.dots.push({ x: b.x + rand(-6, 6), y: b.y - rand(5, 28), vx: rand(-60, 60), vy: rand(-80, -20), life: 0.5, max: 0.5, colour: "255,120,100", grav: 160 });
    if (this.hud.hearts === 0) {
      this.lostT = 0;
      return;
    }
    if (thorns) this.respawnAt = { ...this.safe };
    else {
      // a knock back and up, away from what hit him
      const dir = from !== undefined ? (b.x >= from ? 1 : -1) : -b.facing;
      if (b.mode === "hang" || b.mode === "climb" || b.mode === "wall") b.x -= b.wallSide * 2;
      b.mode = "air";
      b.vx = dir * 110;
      b.vy = -170;
      b.lock = 0.25;
      b.wallSide = (-dir) as 1 | -1;
    }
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
    const b = this.body;
    const henry = this.c.player === "henry";
    this.tool = { t: 0, kind: henry ? "shine" : "slash" };
    this.c.sfx.whoosh({ gain: 0.12, length: 0.25, from: henry ? 900 : 300, to: henry ? 2200 : 1500 });
    if (henry) for (let i = 0; i < 14; i++) { const a = rand(0, Math.PI * 2), v = rand(40, 110); this.dots.push({ x: b.x + b.facing * 8, y: b.y - 20, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.45, max: 0.45, colour: "255,214,130", grav: 0 }); }
    for (const s of this.spiders) {
      if (s.away > 0) continue;
      const dx = s.x - b.x, dy = s.y - (b.y - 16);
      const hit = henry ? Math.hypot(dx, dy) < 52 : dx * b.facing > -6 && dx * b.facing < 38 && Math.abs(dy) < 24;
      if (hit) {
        s.away = 5;
        this.c.sfx.chime(9, { gain: 0.12, length: 0.4 });
      }
    }
  }

  private updateSpiders(dt: number): void {
    const b = this.body;
    for (const s of this.spiders) {
      if (s.away > 0) {
        s.away -= dt;
        s.y = Math.max(s.top - 14, s.y - 260 * dt);
        if (s.away <= 0) s.t = 0;
        continue;
      }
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
        } else if (this.invuln <= 0 && Math.abs(d.x - b.x) < 5 + P.w / 2 && d.rock.y + 4 > b.y - P.h && d.rock.y - 4 < b.y) {
          this.hurt(false, d.x);
          d.rock = null;
          d.wait = rand(2.2, 3.4) / this.speed;
        }
        continue;
      }
      if (d.warn > 0) {
        d.warn -= dt;
        if (Math.random() < dt * 30) this.dots.push({ x: d.x + rand(-4, 4), y: d.y + 2, vx: 0, vy: rand(20, 50), life: 0.6, max: 0.6, colour: "170,150,130", grav: 120 });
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
        this.hud.hearts = Math.min(this.hud.heartsMax, this.hud.hearts + 1);
        this.c.sfx.chime(10, { gain: 0.16, length: 0.9 });
        for (let i = 0; i < 12; i++) this.dots.push({ x: r.x + rand(-10, 10), y: r.y - rand(0, 16), vx: rand(-20, 20), vy: rand(-60, -20), life: 0.9, max: 0.9, colour: "170,255,180", grav: -10 });
      }
    }
  }

  private updateShard(): void {
    const s = this.shardAt, b = this.body;
    if (!s || this.shards) return;
    if (Math.abs(s.x - b.x) < 12 && s.y > b.y - P.h - 4 && s.y < b.y + 4) {
      this.shards = 1;
      this.shardT = 0;
      this.c.sfx.chime(12, { gain: 0.2, length: 1.6 });
    }
  }

  private win(): void {
    if (this.wonT >= 0) return;
    this.wonT = 0;
    this.c.sfx.fanfare();
  }

  stars(): number {
    return this.lost === 0 ? 3 : this.lost === 1 ? 2 : 1;
  }

  // --- drawing -------------------------------------------------------------------------------------------------------

  draw(g: CanvasRenderingContext2D): void {
    const a = this.c.art;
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
    this.drawLight(g, cam);
    g.translate(0, -cam);
    if (this.terrain) g.drawImage(this.terrain, 0, cam, VIEW.w, VIEW.h, 0, cam, VIEW.w, VIEW.h);
    else this.drawPlainTerrain(g, cam);
    this.drawCrumbles(g);
    this.drawRings(g);
    this.drawDroppers(g);
    this.drawSpiders(g);
    this.drawHero(g);
    this.drawToolFx(g);
    for (const d of this.dots) {
      g.fillStyle = `rgba(${d.colour},${clamp(d.life / d.max, 0, 1)})`;
      g.fillRect(Math.round(d.x), Math.round(d.y), 1, 1);
    }
    g.restore();
    this.drawShard(g, cam);
    g.drawImage(a.vignette, 0, 0);
    if (this.fade > 0) {
      g.fillStyle = `rgba(6,4,8,${this.fade})`;
      g.fillRect(0, 0, VIEW.w * S, VIEW.h * S);
    }
  }

  /** Daylight pouring in at the top of the trunk. */
  private drawLight(g: CanvasRenderingContext2D, cam: number): void {
    const top = this.L.exitY - 2 * TILE - cam;
    if (top > VIEW.h) return;
    const grad = g.createLinearGradient(0, top - 20, 0, top + 160);
    grad.addColorStop(0, "rgba(255,230,170,0.55)");
    grad.addColorStop(1, "rgba(255,210,140,0)");
    g.fillStyle = grad;
    g.fillRect(0, top - 20, VIEW.w, 180);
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
    for (let i = 0; i < grid.cells.length; i++) {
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
      g.save();
      g.globalCompositeOperation = "lighter";
      g.globalAlpha = 0.5 * r.glow;
      g.drawImage(this.c.art.warm, r.x - 22, r.y - 34, 44, 44);
      g.restore();
      if (moss) g.drawImage(moss, Math.round(r.x - moss.width / 4), r.y - 6, moss.width / 2, moss.height);
      // the ring: a hoop of glowing moss
      g.strokeStyle = `rgba(150,240,160,${0.35 + 0.55 * r.glow})`;
      g.lineWidth = 2;
      g.beginPath();
      g.ellipse(r.x, r.y - 16, 9, 13, 0, 0, Math.PI * 2);
      g.stroke();
    }
  }

  private drawSpiders(g: CanvasRenderingContext2D): void {
    const frames = this.c.art.spider;
    for (const s of this.spiders) {
      if (s.y < s.top - 12) continue;
      g.fillStyle = "rgba(210,210,220,0.55)";
      g.fillRect(Math.round(s.x), s.top, 1, Math.max(0, Math.round(s.y - s.top - 4)));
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

  private heroAnim(): { anim: Anim; frame: number; anchor: { x: number; y: number }; x: number; y: number; facing: 1 | -1 } {
    const b = this.body, art = this.c.art.heroes[this.c.player];
    const at = (anim: Anim, frame: number) => Math.min(art[anim].length - 1, Math.max(0, Math.floor(frame)));
    const base = { anchor: FEET, x: b.x + this.settle, y: b.y, facing: b.facing };
    if (this.hurtT >= 0) return { ...base, anim: "hurt", frame: at("hurt", this.hurtT * 14) };
    if (b.mode === "hang") return { anim: "grab", frame: at("grab", b.t * 22), anchor: { x: 75, y: 48 }, x: b.corner.x, y: b.corner.y, facing: b.wallSide };
    if (b.mode === "climb") return { anim: "climb", frame: at("climb", (b.t / P.climbTime) * 11), anchor: { x: 75, y: 48 }, x: b.corner.x, y: b.corner.y, facing: b.wallSide };
    if (b.mode === "wall") return { ...base, anim: "wall", frame: Math.floor(this.time * 8) % 4, anchor: { x: 71, y: 80 }, facing: b.wallSide };
    if (this.tool.t >= 0) {
      const anim = this.tool.kind === "slash" ? "slash" : "shine";
      return { ...base, anim, frame: at(anim, (this.tool.t / 0.3) * art[anim].length) };
    }
    if (b.mode === "ground") {
      if (this.landT >= 0) return { ...base, anim: "land", frame: at("land", this.landT * 28) };
      if (Math.abs(b.vx) > 8) return { ...base, anim: "run", frame: Math.floor(this.runPhase) % art.run.length };
      return { ...base, anim: "idle", frame: Math.floor(this.time * 8) % art.idle.length };
    }
    if (this.kickT >= 0) return { ...base, anim: "kick", frame: at("kick", this.kickT * 14) };
    if (b.vy < -70) return { ...base, anim: "rise", frame: at("rise", (1 - Math.min(1, -b.vy / P.jump)) * 5) };
    if (b.vy < 70) return { ...base, anim: "apex", frame: at("apex", ((b.vy + 70) / 140) * 4) };
    return { ...base, anim: "fall", frame: Math.floor(this.time * 10) % 3 };
  }

  private drawHero(g: CanvasRenderingContext2D): void {
    const h = this.heroAnim();
    const blink = this.invuln > 0 && this.hurtT < 0 && Math.floor(this.time * 14) % 2 === 0;
    const frame = this.c.art.heroes[this.c.player][h.anim][h.frame];
    drawHero(g, frame, h.x, h.y, h.facing, h.anchor, blink ? 0.35 : 1);
  }

  /** Henry's lantern flare: a soft burst of light around him. */
  private drawToolFx(g: CanvasRenderingContext2D): void {
    if (this.tool.t < 0 || this.tool.kind !== "shine") return;
    const b = this.body, k = this.tool.t / 0.32;
    g.save();
    g.globalCompositeOperation = "lighter";
    g.globalAlpha = (1 - k) * 0.9;
    const r = 20 + k * 50;
    g.drawImage(this.c.art.warm, b.x + b.facing * 8 - r, b.y - 20 - r, r * 2, r * 2);
    g.restore();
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
      g.drawImage(a.shard, x - 30, y - 30, 60, 60);
    } else if (this.shardT >= 0 && this.shardT < 1) {
      const x = this.body.x * S, y = (this.body.y - 40 - cam) * S - this.shardT * 160;
      g.save();
      g.globalAlpha = 1 - this.shardT;
      g.drawImage(a.shard, x - 34, y - 34, 68, 68);
      g.restore();
    }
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

/** If a boy's sheet is missing: a plain little figure in his colours for every frame. */
function standInHero(colour: string): HeroArt {
  const fig = canvas(128, 128), g = fig.getContext("2d")!;
  g.fillStyle = colour;
  g.fillRect(FEET.x - 6, FEET.y - 26, 12, 22);
  g.fillStyle = "#e8c0a0";
  g.fillRect(FEET.x - 5, FEET.y - 36, 10, 10);
  g.fillStyle = "#222";
  g.fillRect(FEET.x - 5, FEET.y - 4, 4, 4);
  g.fillRect(FEET.x + 1, FEET.y - 4, 4, 4);
  const anims: Anim[] = ["idle", "run", "rise", "apex", "fall", "land", "wall", "kick", "grab", "climb", "hurt", "slash", "shine"];
  return Object.fromEntries(anims.map((a) => [a, [fig]])) as HeroArt;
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
  hint: () => "Hold A for a higher jump. Jump at a wall and keep pushing toward it to grab the ledge. Slide down a wall and press A to kick off it.",
  controls: () => [
    ["◀ ▶", "run"],
    ["A", "jump (hold for higher), kick off walls"],
    ["B", "Cutter / lantern: shoo spiders"],
    ["▼ + A", "drop through a plank"],
  ],
  doneText: "You made it to the top of the tree!",

  async load(image) {
    const [main, back, tristan, henry] = await Promise.all([
      image("minigames/climb/tiles_main"),
      image("minigames/climb/tiles_back"),
      image("minigames/climb/pixel_tristan"),
      image("minigames/climb/pixel_henry"),
    ]);
    const terrain = main && back ? { main, back } : null;
    const heroes = {
      tristan: tristan ? cutHero(tristan, "tristan") : standInHero("#b01818"),
      henry: henry ? cutHero(henry, "henry") : standInHero("#2f6fc0"),
    };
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
      shard: shard(),
      shardGlow: softLight("rgba(255,240,190,0.9)", 128),
      warm: softLight("rgba(255,200,120,0.85)", 128),
      vignette: vignette(0.35),
      icon: icon.toDataURL(),
    };
  },

  level: (context) => new Climb(context),
};
