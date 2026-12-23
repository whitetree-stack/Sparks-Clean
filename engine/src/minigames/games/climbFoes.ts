// The Climb's critters beyond the spiders and the falling scrap. Each has its own way of getting in the way, and they
// are meant to be put together so their ways add up (a gust imp blowing you toward a bat's path, cobras spitting
// across a wall-kick shaft, a lurker dropping onto the ledge a slime guards). None of them is ever hurt: the Cutter or
// the lantern shoos them off, and a jump on a rat's, a bat's or a slime's back sends it scuttling and bounces the hero up
// higher than a jump. Once shooed they stay away for the rest of the try (Ryan), so no way up may need one to bounce on:
// tools/climb-test.mjs climbs every stretch without them.
//
// Map letters (games/climbLevels.ts); the code names are the first stand-ins', the pictures are Ryan's sprites:
//   b  beetle   a rat: runs its ledge or plank end to end; stomp it for a high bounce
//   a  bat      flies across the shaft and back, bobbing; a jump on its back bounces
//   p  spitter  a cobra coiled on a ledge: turns to the boy, rears, then spits a glob straight along its row
//   h  hopper   a spiked slime on a ledge: when a boy comes near it crouches, then leaps at him; squishy, so a
//               stomp bounces
//   l  lurker   hides under rock; drops on its thread when a boy passes below, then slowly reels back up
//   g  gust     an imp hovering by a wall: puffs up, then blows along its row, pushing (never hurting)
//   d  ember    a red bat asleep under rock: opens its wings when a boy comes near, swoops at where he was, flies home
//   u  grub     a slow armoured crawler: its back is a trampoline that never wears out (a stomp doesn't shoo it)
//   o  ooze     a big snail of slime: a stomp bursts it to its seed, harmless, and a little later it grows back
//   n  nest     a spider's egg: cracks when a boy comes near, and the spiderling scuttles after him along its ledge
//   z  gazer    a crystal eye on a wall (or the floor, or a ceiling): opens, glows, then fires a spark straight out
//
// Ryan's pixel sheets (drops/minigames/climb/pixel_foe_*.png, see SHEETS) are cut by `loadFoeSprites`; any kind
// whose sheet is missing falls back to the stand-in drawn in code (`foeFrames`). The last five, the lurker's spider and
// the spiders on threads (climb.ts) come from Will Tice's monster packs, packed one animation to a row.

import { canvas, type Img } from "../framework/draw.ts";
import { Cell, cellAt, P, TILE, type Body, type Grid } from "../platformer/physics.ts";
import type { FoeKind, FoeSpot } from "./climbLevels.ts";


interface Foe {
  kind: FoeKind;
  /** Middle of the critter (bat, lurker, gust) or its feet (rat, cobra, slime). */
  x: number;
  y: number;
  hx: number;
  hy: number;
  dir: 1 | -1;
  vx: number;
  vy: number;
  t: number;
  /** What it's doing now and for how long: see each kind's update. */
  phase: number;
  timer: number;
  /** Shooed, for good. */
  gone: boolean;
  /** The lurker's lowest point; the gust's reach. */
  reach: number;
  /** Which way a gazer looks, in quarter turns from up (1 is right, 3 left, 2 down). */
  turn: number;
}

/** A box in art px. */
export interface Box {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

interface Seed {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  /** A gazer's spark, not a cobra's glob. */
  bolt?: boolean;
}

/** What the foes need from the game they're in. */
export interface FoeHost {
  body: Body;
  speed: number;
  canHurt: () => boolean;
  hurt: (from: number) => void;
  /** A stomp: bounce the hero up. */
  bounce: (x: number, y: number) => void;
  burst: (x: number, y: number, n: number, colour: string, speed?: number, life?: number, grav?: number) => void;
  sound: (what: "spit" | "shoo" | "drop" | "hop" | "gust" | "zap" | "crack" | "squish" | "flap") => void;
  /** A pixel effect (platformer/fx.ts): the smoke when shooed, the "!" warning. False if missing. */
  fx?: (what: "smoke" | "alert" | "hatch" | "boltpop", x: number, y: number) => boolean;
}

const solid = (c: Cell) => c === Cell.Rock || c === Cell.Crumble;
const floorCell = (c: Cell) => c === Cell.Rock || c === Cell.Crumble || c === Cell.Plank;
/** Critters whose point is their feet (the rest are placed by their middle). */
const FEET: FoeKind[] = ["beetle", "hopper", "spitter", "grub", "ooze", "nest"];
const onFeet = (f: Foe) => FEET.includes(f.kind);

// sizes are the sprites' drawn bodies: rat 15x10, bat 17 wide and 11 tall (wings 15-19), cobra 16x14, slime 20x14,
// imp 48x40 (the box leaves out its horns and tail)
export const BEETLE = { speed: 28, w: 16, h: 10, bounce: 335 };
export const BAT = { speed: 40, bob: 6, r: 8, h: 14 };
/** `mouth`: how far above its feet the glob flies. */
export const SPITTER = { wait: 2.2, warn: 0.55, seed: 82, mouth: 10, w: 15, h: 14 };
export const HOPPER = { see: 96, crouch: 0.45, leapX: 72, leapY: 255, rest: 1.3, w: 19, h: 14 };
export const LURKER = { drop: 280, hold: 0.8, reel: 55, twitch: 0.3 };
export const GUST = { calm: 2.3, warn: 0.75, blow: 1.7, push: 72, w: 44, h: 30 };
/** `see`: how far off to the side a boy wakes it, and how far below. */
export const EMBER = { see: 92, below: 176, wake: 0.45, dive: 165, home: 80, rest: 1.6, r: 9, h: 14 };
export const GRUB = { speed: 13, w: 42, h: 18 };
/** `burst` and `grow` are as long as the sheet's animations at 15 frames a second. */
export const OOZE = { speed: 15, w: 34, h: 24, burst: 22 / 15, seed: 2.4, grow: 35 / 15 };
export const NEST = { see: 84, crack: 0.6, speed: 52, w: 20, h: 11 };
export const GAZER = { shut: 1.7, open: 0.55, charge: 0.55, fire: 0.3, bolt: 118 };

/** Critters further up or down than this (art px) are off the screen, and sleep: no moves, no sounds. */
const AWAKE = 230;

export class Foes {
  list: Foe[];
  seeds: Seed[] = [];
  /** The imps' wind: streaks racing along the row, from the mouth to the far wall. */
  private streaks: { x: number; y: number; len: number; vx: number; end: number; life: number; thick: number }[] = [];
  private grid: Grid;

  constructor(grid: Grid, spots: FoeSpot[]) {
    this.grid = grid;
    this.list = spots.map((s, i) => this.make(s, i));
  }

  private make(s: FoeSpot, i: number): Foe {
    const g = this.grid, mid = s.cx * TILE + TILE / 2;
    const f: Foe = { kind: s.kind, x: mid, y: 0, hx: mid, hy: 0, dir: i % 2 ? -1 : 1, vx: 0, vy: 0, t: i * 0.7, phase: 0, timer: 0, gone: false, reach: 0, turn: 0 };
    if (onFeet(f)) f.y = (s.cy + 1) * TILE;
    else if (s.kind === "lurker") {
      f.y = s.cy * TILE + 5;
      let cy = s.cy;
      while (cy < g.h - 1 && !floorCell(cellAt(g, s.cx, cy + 1))) cy++;
      f.reach = (cy + 1) * TILE - 8;
    } else if (s.kind === "ember") f.y = s.cy * TILE + EMBER.h / 2 + 1;
    else if (s.kind === "gazer") {
      // stuck to a wall if there's one beside it, else to the floor, else to the ceiling; (x, y) is where its base sits
      const wall = solid(cellAt(g, s.cx - 1, s.cy)) ? 1 : solid(cellAt(g, s.cx + 1, s.cy)) ? 3 : floorCell(cellAt(g, s.cx, s.cy + 1)) ? 0 : 2;
      f.turn = wall;
      f.x = (s.cx + (wall === 1 ? 0 : wall === 3 ? 1 : 0.5)) * TILE;
      f.y = (s.cy + (wall === 0 ? 1 : wall === 2 ? 0 : 0.5)) * TILE;
      f.timer = (GAZER.shut * (i % 3)) / 3;
    } else f.y = s.cy * TILE + TILE / 2;
    if (s.kind === "gust") {
      // face away from the wall it hovers by, and reach to the first rock across
      f.dir = solid(cellAt(g, s.cx - 1, s.cy)) ? 1 : -1;
      f.x = s.cx * TILE + (f.dir > 0 ? 3 : TILE - 3);
      let cx = s.cx + f.dir;
      while (cx > 0 && cx < g.w - 1 && !solid(cellAt(g, cx, s.cy))) cx += f.dir;
      f.reach = f.dir > 0 ? cx * TILE : (cx + 1) * TILE;
    }
    if (s.kind === "spitter" || s.kind === "gust") f.timer = (SPITTER.wait * (i % 3)) / 3;
    if (s.kind === "spitter") f.dir = solid(cellAt(g, s.cx - 1, s.cy)) ? 1 : solid(cellAt(g, s.cx + 1, s.cy)) ? -1 : f.dir;
    if (s.kind === "hopper") f.timer = 0.5;
    f.hx = f.x;
    f.hy = f.y;
    return f;
  }

  /** The B tool: shoos every critter whose body it touches (called each frame of the swing or flash). */
  shoo(hits: (box: Box) => boolean, host: FoeHost): void {
    for (const f of this.list) if (!f.gone && hits(this.box(f))) this.sendAway(f, host);
    // a slash or a flash knocks globs out of the air
    this.seeds = this.seeds.filter((s) => !hits({ x0: s.x - 3, y0: s.y - 3, x1: s.x + 3, y1: s.y + 3 }));
  }

  /**
   * The critter's body, in art px, measured from its sprite (the drawn pixels of its frames): what hurts the boy, and
   * what the Cutter or the lantern has to touch.
   */
  box(f: Foe): Box {
    const at = (l: number, r: number, t: number, b: number): Box => ({ x0: f.x - l, x1: f.x + r, y0: f.y - t, y1: f.y + b });
    switch (f.kind) {
      case "beetle": return at(BEETLE.w / 2, BEETLE.w / 2, BEETLE.h, 0);
      case "bat": return at(BAT.r, BAT.r, BAT.h / 2, BAT.h / 2);
      case "spitter": return at(SPITTER.w / 2, SPITTER.w / 2, SPITTER.h, 0);
      case "hopper": return at(HOPPER.w / 2, HOPPER.w / 2, HOPPER.h, 0);
      case "lurker": return at(6, 6, 6, 7);
      // the imp hovers off its wall: its back at f.x, its face toward dir
      case "ember": return at(EMBER.r, EMBER.r, EMBER.h / 2, EMBER.h / 2);
      case "grub": return at(GRUB.w / 2, GRUB.w / 2, GRUB.h, 0);
      // burst, only its seed is left, and it hurts nobody
      case "ooze": return f.phase === 0 ? at(OOZE.w / 2, OOZE.w / 2, OOZE.h, 0) : at(8, 8, 15, 0);
      case "nest": return f.phase < 2 ? at(6, 6, 13, 0) : at(NEST.w / 2, NEST.w / 2, NEST.h, 0);
      case "gazer": return f.turn === 0 ? at(9, 9, 11, 0) : f.turn === 2 ? at(9, 9, 0, 11) : f.turn === 1 ? at(0, 11, 9, 9) : at(11, 0, 9, 9);
      case "gust": return f.dir > 0 ? at(0, GUST.w, GUST.h / 2, GUST.h / 2) : at(GUST.w, 0, GUST.h / 2, GUST.h / 2);
    }
  }

  private sendAway(f: Foe, host: FoeHost): void {
    f.gone = true;
    host.sound("shoo");
    const y = onFeet(f) ? f.y - 6 : f.y;
    if (!host.fx?.("smoke", f.x, y)) host.burst(f.x, y, 12, "255,235,190", 70, 0.5);
  }

  update(dt: number, host: FoeHost): void {
    for (const s of this.streaks) { s.x += s.vx * dt; s.life -= dt; }
    this.streaks = this.streaks.filter((s) => s.life > 0 && (s.vx > 0 ? s.x - s.len < s.end : s.x + s.len > s.end));
    const b = host.body;
    for (const f of this.list) {
      if (f.gone || Math.abs(f.y - b.y) > AWAKE) continue;
      f.t += dt * host.speed;
      if (f.kind === "beetle") this.beetle(f, dt, host);
      else if (f.kind === "bat") this.bat(f, dt, host);
      else if (f.kind === "spitter") this.spitter(f, dt, host);
      else if (f.kind === "hopper") this.hopper(f, dt, host);
      else if (f.kind === "lurker") this.lurker(f, dt, host, b);
      else if (f.kind === "ember") this.ember(f, dt, host, b);
      else if (f.kind === "grub") this.grub(f, dt, host);
      else if (f.kind === "ooze") this.ooze(f, dt, host);
      else if (f.kind === "nest") this.nest(f, dt, host, b);
      else if (f.kind === "gazer") this.gazer(f, dt, host);
      else this.gust(f, dt, host);
    }
    // seeds fly straight until they hit rock or a boy
    for (const s of this.seeds) {
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.life -= dt;
      if (solid(cellAt(this.grid, Math.floor(s.x / TILE), Math.floor(s.y / TILE)))) {
        s.life = 0;
        if (!s.bolt || !host.fx?.("boltpop", s.x, s.y)) host.burst(s.x, s.y, 4, s.bolt ? "255,150,170" : "120,170,90", 40, 0.3);
      }
      else if (host.canHurt() && Math.abs(s.x - b.x) < 3 + P.w / 2 && s.y > b.y - P.h && s.y < b.y) { s.life = 0; host.hurt(s.x - (Math.sign(s.vx) || b.facing) * 10); }
    }
    this.seeds = this.seeds.filter((s) => s.life > 0);
  }

  /** The wind on the hero this step (art px/s, + is right), from every blowing gust bloom whose row he's in. */
  push(b: Body): number {
    let p = 0;
    for (const f of this.list) {
      if (f.kind !== "gust" || f.gone || f.phase !== 2) continue;
      if (b.y - P.h > f.y + TILE * 1.5 || b.y < f.y - TILE * 1.5) continue;
      const lo = Math.min(f.x, f.reach), hi = Math.max(f.x, f.reach);
      if (b.x < lo || b.x > hi) continue;
      p += f.dir * GUST.push;
    }
    return p;
  }

  /** The boy's box overlaps the critter's body (a pixel in from each side, so a graze that looks like a miss is one). */
  private touch(f: Foe, host: FoeHost): boolean {
    const b = host.body, k = this.box(f);
    return host.canHurt() && b.x + P.w / 2 > k.x0 + 1 && b.x - P.w / 2 < k.x1 - 1 && b.y > k.y0 + 1 && b.y - P.h < k.y1 - 1;
  }

  /** Stomped from above: true if the hero came down on its back (his feet falling onto the top of its body). `keep`: it
   *  isn't shooed by it. */
  private stomped(f: Foe, host: FoeHost, keep = false): boolean {
    const b = host.body, k = this.box(f);
    if (b.vy <= 30 || b.x + P.w / 2 <= k.x0 || b.x - P.w / 2 >= k.x1) return false;
    if (b.y < k.y0 - 10 || b.y > k.y0 + Math.min(6, (k.y1 - k.y0) / 2)) return false;
    if (!keep) this.sendAway(f, host);
    host.bounce(f.x, k.y0);
    return true;
  }

  /** The way it's facing is clear to walk: ground ahead and no wall, for a critter this wide. */
  private clearAhead(f: Foe, w: number): boolean {
    const cx = Math.floor((f.x + f.dir * (w / 2 + 1)) / TILE), feet = Math.floor(f.y / TILE);
    return !solid(cellAt(this.grid, cx, feet - 1)) && floorCell(cellAt(this.grid, cx, feet));
  }

  /** Walk to and fro, turning at a wall or at the end of what it's walking on. */
  private pace(f: Foe, w: number, speed: number, dt: number): void {
    if (!this.clearAhead(f, w)) {
      f.dir = (-f.dir) as 1 | -1;
      if (!this.clearAhead(f, w)) return; // no room either way: it stays put
    }
    f.x += f.dir * speed * dt;
  }

  private beetle(f: Foe, dt: number, host: FoeHost): void {
    this.pace(f, BEETLE.w, BEETLE.speed * host.speed, dt);
    if (this.stomped(f, host)) return;
    if (this.touch(f, host)) host.hurt(f.x);
  }

  private bat(f: Foe, dt: number, host: FoeHost): void {
    const g = this.grid;
    const next = f.x + f.dir * (BAT.r + 2);
    if (solid(cellAt(g, Math.floor(next / TILE), Math.floor(f.y / TILE))) || Math.abs(next - f.hx) > 7 * TILE) f.dir = (-f.dir) as 1 | -1;
    f.x += f.dir * BAT.speed * host.speed * dt;
    f.y = f.hy + Math.sin(f.t * 3.1) * BAT.bob;
    // Ryan: bats can be jumped on too
    if (this.stomped(f, host)) return;
    if (this.touch(f, host)) host.hurt(f.x);
  }

  private ember(f: Foe, dt: number, host: FoeHost, b: Body): void {
    // 0 asleep, 1 waking (the warning), 2 swooping at where he was, 3 flying home
    f.timer = Math.max(0, f.timer - dt * host.speed);
    if (f.phase === 0) {
      if (f.timer <= 0 && Math.abs(b.x - f.x) < EMBER.see && b.y > f.y + 10 && b.y - f.y < EMBER.below) {
        f.phase = 1;
        f.timer = EMBER.wake;
        f.dir = b.x > f.x ? 1 : -1;
        host.fx?.("alert", f.x, f.y + 18);
      }
      return; // asleep, it hurts nobody
    }
    if (f.phase === 1) {
      if (f.timer > 0) return;
      const tx = b.x - f.x, ty = b.y - 14 - f.y, d = Math.hypot(tx, ty) || 1;
      f.phase = 2;
      f.vx = (tx / d) * EMBER.dive;
      f.vy = (ty / d) * EMBER.dive;
      f.dir = tx > 0 ? 1 : -1;
      f.reach = d + 12;
      host.sound("flap");
    } else if (f.phase === 2) {
      const h = host.speed * dt, nx = f.x + f.vx * h, ny = f.y + f.vy * h;
      f.reach -= EMBER.dive * h;
      // it turns back at rock, so the way home is always clear
      if (f.reach <= 0 || floorCell(cellAt(this.grid, Math.floor((nx + Math.sign(f.vx) * EMBER.r) / TILE), Math.floor((ny + EMBER.h / 2) / TILE)))) f.phase = 3;
      else { f.x = nx; f.y = ny; }
    } else {
      const tx = f.hx - f.x, ty = f.hy - f.y, d = Math.hypot(tx, ty), h = EMBER.home * host.speed * dt;
      f.dir = tx > 0 ? 1 : -1;
      if (d <= h) { f.x = f.hx; f.y = f.hy; f.phase = 0; f.timer = EMBER.rest; return; }
      f.x += (tx / d) * h;
      f.y += (ty / d) * h;
    }
    if (this.stomped(f, host)) return;
    if (this.touch(f, host)) host.hurt(f.x);
  }

  private grub(f: Foe, dt: number, host: FoeHost): void {
    this.pace(f, GRUB.w, GRUB.speed * host.speed, dt);
    f.timer = Math.max(0, f.timer - dt);
    // armoured: he bounces off its back as often as he likes
    if (this.stomped(f, host, true)) { f.timer = 0.25; host.sound("squish"); return; }
    if (f.timer <= 0 && this.touch(f, host)) host.hurt(f.x);
  }

  private ooze(f: Foe, dt: number, host: FoeHost): void {
    // 0 whole, 1 bursting, 2 only the seed, 3 growing back
    if (f.phase === 0) {
      this.pace(f, OOZE.w, OOZE.speed * host.speed, dt);
      if (this.stomped(f, host, true)) { f.phase = 1; f.timer = 0; host.sound("squish"); }
      else if (this.touch(f, host)) host.hurt(f.x);
      return;
    }
    f.timer += dt;
    if (f.timer < [0, OOZE.burst, OOZE.seed, OOZE.grow][f.phase]) return;
    f.timer = 0;
    f.phase = (f.phase + 1) % 4;
  }

  private nest(f: Foe, dt: number, host: FoeHost, b: Body): void {
    // 0 an egg, 1 cracking (the warning), 2 a spiderling out hunting along its ledge
    if (f.phase === 0) {
      if (Math.abs(b.x - f.x) < NEST.see && Math.abs(b.y - f.y) < 56) { f.phase = 1; f.timer = NEST.crack; host.sound("crack"); }
      return;
    }
    if (f.phase === 1) {
      f.timer -= dt * host.speed;
      if (f.timer <= 0) { f.phase = 2; f.timer = 0.35; host.fx?.("hatch", f.x, f.y - 8); }
      return;
    }
    f.timer = Math.max(0, f.timer - dt);
    // it runs at him while he's near its height, else wanders
    const chasing = Math.abs(b.y - f.y) < 40 && Math.abs(b.x - f.x) < 130;
    if (chasing && Math.abs(b.x - f.x) > 6) f.dir = b.x > f.x ? 1 : -1;
    if (chasing) { if (this.clearAhead(f, NEST.w)) f.x += f.dir * NEST.speed * host.speed * dt; }
    else this.pace(f, NEST.w, NEST.speed * 0.5 * host.speed, dt);
    if (this.stomped(f, host)) return;
    if (f.timer <= 0 && this.touch(f, host)) host.hurt(f.x);
  }

  private gazer(f: Foe, dt: number, host: FoeHost): void {
    // 0 shut, 1 opening and 2 glowing (the warning), 3 firing
    f.timer += dt * host.speed;
    if (f.timer >= [GAZER.shut, GAZER.open, GAZER.charge, GAZER.fire][f.phase]) {
      f.timer = 0;
      f.phase = (f.phase + 1) % 4;
      if (f.phase === 3) {
        const [dx, dy] = [[0, -1], [1, 0], [0, 1], [-1, 0]][f.turn];
        this.seeds.push({ x: f.x + dx * 12, y: f.y + dy * 12, vx: dx * GAZER.bolt * host.speed, vy: dy * GAZER.bolt * host.speed, life: 5, bolt: true });
        host.sound("zap");
      }
    }
    if (this.touch(f, host)) host.hurt(f.x);
  }

  private spitter(f: Foe, dt: number, host: FoeHost): void {
    f.timer += dt * host.speed;
    // 0 waiting, 1 rearing (the warning: it turns to the boy first), then it spits along its row and waits again
    if (f.phase === 0 && f.timer >= SPITTER.wait) {
      f.phase = 1;
      f.timer = 0;
      f.dir = host.body.x >= f.x ? 1 : -1;
      host.fx?.("alert", f.x, f.y - 24);
    } else if (f.phase === 1 && f.timer >= SPITTER.warn) {
      f.phase = 0;
      f.timer = 0;
      this.seeds.push({ x: f.x + f.dir * 9, y: f.y - SPITTER.mouth, vx: f.dir * SPITTER.seed * host.speed, vy: 0, life: 6 });
      host.sound("spit");
    }
    if (this.touch(f, host)) host.hurt(f.x);
  }

  private hopper(f: Foe, dt: number, host: FoeHost): void {
    const g = this.grid, b = host.body;
    f.timer -= dt * host.speed;
    if (f.phase === 0) {
      // sitting: watching for a boy close by
      const near = Math.abs(b.x - f.x) < HOPPER.see && b.y > f.y - 64 && b.y < f.y + 24;
      if (near && f.timer <= 0) { f.phase = 1; f.timer = HOPPER.crouch; f.dir = b.x > f.x ? 1 : -1; }
    } else if (f.phase === 1) {
      if (f.timer <= 0) { f.phase = 2; f.vx = f.dir * HOPPER.leapX; f.vy = -HOPPER.leapY; host.sound("hop"); }
    } else {
      // in the air: simple falling body, stopped by walls and landing on anything to stand on
      f.vy = Math.min(260, f.vy + 880 * dt);
      const nx = f.x + f.vx * dt;
      if (solid(cellAt(g, Math.floor((nx + f.dir * 6) / TILE), Math.floor((f.y - 4) / TILE)))) f.vx = 0;
      else f.x = nx;
      const ny = f.y + f.vy * dt, cy = Math.floor(ny / TILE);
      if (f.vy > 0 && Math.floor(f.y / TILE) < cy + 1 && floorCell(cellAt(g, Math.floor(f.x / TILE), cy)) && f.y <= cy * TILE + 1) {
        f.y = cy * TILE; f.vx = 0; f.vy = 0; f.phase = 0; f.timer = HOPPER.rest;
      } else f.y = ny;
      if (f.y > g.h * TILE) { f.x = f.hx; f.y = f.hy; f.phase = 0; f.vy = 0; }
    }
    if (this.stomped(f, host)) return;
    if (this.touch(f, host)) host.hurt(f.x);
  }

  private lurker(f: Foe, dt: number, host: FoeHost, b: Body): void {
    // 0 hiding, 1 twitching (the warning), 2 dropping, 3 hanging at the bottom, 4 reeling back up
    if (f.phase === 0) {
      if (Math.abs(b.x - f.hx) < 14 && b.y > f.hy && b.y - P.h < f.reach + 8) { f.phase = 1; f.timer = LURKER.twitch; host.fx?.("alert", f.x, f.y + 18); }
    } else if (f.phase === 1) {
      f.timer -= dt * host.speed;
      if (f.timer <= 0) { f.phase = 2; host.sound("drop"); }
    } else if (f.phase === 2) {
      f.y = Math.min(f.reach, f.y + LURKER.drop * host.speed * dt);
      if (f.y >= f.reach) { f.phase = 3; f.timer = LURKER.hold; }
    } else if (f.phase === 3) {
      f.timer -= dt * host.speed;
      if (f.timer <= 0) f.phase = 4;
    } else {
      f.y = Math.max(f.hy, f.y - LURKER.reel * host.speed * dt);
      if (f.y <= f.hy) { f.phase = 0; }
    }
    if (f.phase >= 2 && this.touch(f, host)) host.hurt(f.x);
  }

  private gust(f: Foe, dt: number, host: FoeHost): void {
    f.timer += dt * host.speed;
    // 0 calm, 1 warning puffs, 2 blowing
    const len = [GUST.calm, GUST.warn, GUST.blow][f.phase];
    if (f.timer >= len) {
      f.phase = (f.phase + 1) % 3;
      f.timer = 0;
      if (f.phase === 2) host.sound("gust");
      if (f.phase === 1) host.fx?.("alert", f.x + f.dir * (GUST.w / 2), f.y - 24);
    }
    // wind streaks racing along the row (Ryan: make it obvious): a few short wisps while it puffs up, then a rush of
    // long ones from its mouth all the way to the far wall while it blows
    const blowing = f.phase === 2;
    if (f.phase >= 1 && Math.random() < dt * (blowing ? 34 : 8)) {
      const mouth = f.x + f.dir * GUST.w * 0.8, len = blowing ? 14 + Math.random() * 18 : 6 + Math.random() * 6;
      this.streaks.push({
        x: mouth + f.dir * (blowing ? Math.random() * 30 : Math.random() * 12),
        y: Math.round(f.y + (Math.random() - 0.5) * TILE * 2.2),
        len, vx: f.dir * (blowing ? 260 + Math.random() * 80 : 90), end: f.reach, life: blowing ? 2 : 0.35,
        thick: blowing && Math.random() < 0.4 ? 2 : 1,
      });
    }
  }

  /** Draws what's between `top` and `bottom` (art px down the map). */
  draw(g: CanvasRenderingContext2D, art: FoeArt, time: number, top = -Infinity, bottom = Infinity): void {
    // the wind first, so the imps sit over their own breath
    for (const s of this.streaks) {
      const a = Math.min(1, s.life * 4) * (s.thick > 1 ? 0.9 : 0.7);
      const x0 = Math.round(s.vx > 0 ? s.x - s.len : s.x), w = Math.round(s.len);
      g.fillStyle = `rgba(235,245,255,${a})`;
      g.fillRect(x0, s.y, w, s.thick);
      // a brighter head and a faint curl at the tail
      g.fillStyle = `rgba(255,255,255,${a})`;
      g.fillRect(s.vx > 0 ? x0 + w - 3 : x0, s.y, 3, s.thick);
      g.fillStyle = `rgba(235,245,255,${a * 0.5})`;
      g.fillRect(s.vx > 0 ? x0 - 3 : x0 + w, s.y - 1, 3, 1);
    }
    const sp = art.sprites ?? {};
    for (const f of this.list) {
      if (f.gone || f.y < top - 40 || f.y > bottom + 40) continue;
      const own = sp[f.kind];
      if (own) { this.drawSprite(g, f, own, time); continue; }
      const frames = art[STAND_IN[f.kind] ?? (f.kind as keyof FoeArt & FoeKind)] as HTMLCanvasElement[];
      if (STAND_IN[f.kind]) {
        const fr = frames[0];
        flipDraw(g, fr, f.x, onFeet(f) ? f.y - fr.height + 1 : f.y - fr.height / 2, f.dir < 0);
        continue;
      }
      if (f.kind === "beetle") {
        const fr = frames[Math.floor(time * 8 + f.hx) % 2];
        flipDraw(g, fr, f.x, f.y - fr.height + 1, f.dir < 0);
      } else if (f.kind === "bat") {
        const fr = frames[Math.floor(time * 10 + f.hx) % 2];
        flipDraw(g, fr, f.x, f.y - fr.height / 2, f.dir < 0);
      } else if (f.kind === "spitter") {
        const fr = frames[f.phase === 1 ? 1 : 0];
        const swell = f.phase === 1 ? Math.round(Math.sin(f.timer * 40)) : 0;
        flipDraw(g, fr, f.x + swell, f.y - fr.height + 1, f.dir < 0);
      } else if (f.kind === "hopper") {
        const fr = frames[f.phase === 1 ? 1 : f.phase === 2 ? 2 : 0];
        flipDraw(g, fr, f.x, f.y - fr.height + 1, f.dir < 0);
      } else if (f.kind === "lurker") {
        if (f.y > f.hy + 1) { g.fillStyle = "rgba(220,215,200,0.55)"; g.fillRect(Math.round(f.x), Math.round(f.hy - 5), 1, Math.round(f.y - f.hy)); }
        const shake = f.phase === 1 ? Math.round(Math.sin(time * 60)) : 0;
        const fr = frames[f.phase === 0 ? 0 : 1];
        g.drawImage(fr, Math.round(f.x - fr.width / 2 + shake), Math.round(f.y - fr.height / 2));
      } else {
        const fr = frames[f.phase === 2 ? 1 : 0];
        const quiver = f.phase === 1 ? Math.round(Math.sin(time * 50)) : 0;
        flipDraw(g, fr, f.x + f.dir * (fr.width / 2 - 3) + quiver, f.y - fr.height / 2, f.dir < 0);
      }
    }
    for (const s of this.seeds) {
      const bolt = s.bolt && art.sprites?.bolt;
      if (bolt) { drawAnim(g, bolt, Math.floor(time * bolt.fps), s.x, s.y, false); continue; }
      const fr = art.seed[0];
      g.drawImage(fr, Math.round(s.x - fr.width / 2), Math.round(s.y - fr.height / 2));
    }
  }

  /** One critter from Ryan's sheets: picks the animation and frame for what it's doing now. */
  private drawSprite(g: CanvasRenderingContext2D, f: Foe, set: Record<string, Anim>, time: number): void {
    const loop = (a: Anim, t = time + f.hx * 0.013) => drawAnim(g, a, Math.floor(t * a.fps), f.x, f.y, f.dir < 0);
    const step = (a: Anim, from: number, to: number, k: number) => drawAnim(g, a, from + Math.min(to - from, Math.floor(Math.max(0, k) * (to - from + 1))), f.x, f.y, f.dir < 0);
    if (f.kind === "beetle") loop(set.run);
    else if (f.kind === "bat") loop(set.fly);
    else if (f.kind === "spitter") {
      // rears up through the warning, spits, then settles back
      if (f.phase === 1) step(set.spit, 0, 2, f.timer / SPITTER.warn);
      else if (f.timer < 0.3 && f.t > 0.3) step(set.spit, 3, 5, f.timer / 0.3);
      else loop(set.idle);
    } else if (f.kind === "hopper") {
      if (f.phase === 1) step(set.jump, 0, 1, 1 - f.timer / HOPPER.crouch);
      else if (f.phase === 2) drawAnim(g, set.jump, f.vy < -80 ? 2 : f.vy < 40 ? 3 : f.vy < 140 ? 4 : 5, f.x, f.y, f.dir < 0);
      else if (f.timer > HOPPER.rest - 0.16) step(set.jump, 6, 7, (HOPPER.rest - f.timer) / 0.16);
      else loop(set.idle);
    } else if (f.kind === "lurker") {
      // a spider: peeping out from under the rock, then down its thread and back up
      if (f.y > f.hy + 1) { g.fillStyle = "rgba(220,215,200,0.55)"; g.fillRect(Math.round(f.x), Math.round(f.hy - 5), 1, Math.round(f.y - f.hy)); }
      const shake = f.phase === 1 ? Math.round(Math.sin(time * 60)) : 0;
      const a = f.phase === 4 ? set.up : set.down;
      drawAnim(g, a, f.phase === 0 || f.phase === 3 ? 0 : Math.floor(time * a.fps), f.x + shake, f.y, false);
    } else if (f.kind === "ember") {
      const quiver = f.phase === 1 ? Math.round(Math.sin(time * 45)) : 0;
      // asleep it hangs upside down, wings folded
      if (f.phase < 2) drawAnim(g, set.hang, 0, f.x + quiver, f.y, f.dir < 0, true);
      else loop(set.fly);
    } else if (f.kind === "grub") {
      // squashed for a moment by each bounce
      if (f.timer > 0) {
        g.save();
        g.translate(Math.round(f.x), Math.round(f.y));
        g.scale(1 + f.timer * 0.5, 1 - f.timer * 1.6);
        drawAnim(g, set.crawl, Math.floor(time * set.crawl.fps), 0, 0, f.dir < 0);
        g.restore();
      } else loop(set.crawl);
    } else if (f.kind === "ooze") {
      if (f.phase === 0) loop(set.crawl);
      else if (f.phase === 2) loop(set.seed);
      else step(f.phase === 1 ? set.burst : set.grow, 0, (f.phase === 1 ? set.burst : set.grow).frames.length - 1, f.timer / (f.phase === 1 ? OOZE.burst : OOZE.grow));
    } else if (f.kind === "nest") {
      if (f.phase === 0) drawAnim(g, set.egg, 0, f.x, f.y, false);
      else if (f.phase === 1) step(set.egg, 1, 6, 1 - f.timer / NEST.crack);
      else loop(set.run);
    } else if (f.kind === "gazer") {
      const a = [set.shut, set.open, set.charge, set.fire][f.phase], long = [GAZER.shut, GAZER.open, GAZER.charge, GAZER.fire][f.phase];
      // just after firing it folds shut again
      const shutting = f.phase === 0 && f.timer < 0.5 && f.t > 1;
      const [an, k] = shutting ? [set.close, f.timer / 0.5] : [a, f.timer / long];
      g.save();
      g.translate(Math.round(f.x), Math.round(f.y));
      g.rotate((f.turn * Math.PI) / 2);
      drawAnim(g, an, Math.min(an.frames.length - 1, Math.floor(k * an.frames.length)), 0, 0, false);
      g.restore();
    } else if (f.kind === "gust") {
      // it hovers off its wall, puffs up for the warning, then blows with its mouth wide
      const bob = Math.round(Math.sin(f.t * 2.4) * 2);
      const a = f.phase === 2 ? set.blow : f.phase === 1 ? set.puff : set.idle;
      drawAnim(g, a, Math.floor((time + f.hx * 0.013) * a.fps), f.x, f.y + bob, f.dir < 0);
    }
  }
}

/** Draws frame `i` (wrapping) of an animation with its anchor on (x, y), mirrored when `flip` (sheets face right), and
 *  head down when `over`. */
export function drawAnim(g: CanvasRenderingContext2D, a: Anim, i: number, x: number, y: number, flip: boolean, over = false): void {
  const n = a.frames.length, img = a.frames[((i % n) + n) % n];
  if (over) {
    g.save();
    g.translate(Math.round(x), Math.round(y));
    g.scale(1, -1);
    drawAnim(g, a, i, 0, 0, flip);
    g.restore();
    return;
  }
  const top = Math.round(y - a.ay);
  if (!flip) { g.drawImage(img, Math.round(x - a.ax), top); return; }
  g.save();
  g.translate(Math.round(x + a.ax), top);
  g.scale(-1, 1);
  g.drawImage(img, 0, 0);
  g.restore();
}

function flipDraw(g: CanvasRenderingContext2D, img: HTMLCanvasElement, cx: number, top: number, flip: boolean): void {
  const x = Math.round(cx - img.width / 2), y = Math.round(top);
  if (!flip) { g.drawImage(img, x, y); return; }
  g.save();
  g.translate(x + img.width, y);
  g.scale(-1, 1);
  g.drawImage(img, 0, 0);
  g.restore();
}

// --- stand-in pictures, drawn pixel by pixel, all facing right ----------------------------------------------------------

/** The newer critters borrow an older one's stand-in. */
const STAND_IN: Partial<Record<FoeKind, "bat" | "beetle" | "hopper" | "spitter">> = { ember: "bat", grub: "beetle", ooze: "hopper", nest: "beetle", gazer: "spitter" };
export type FoeArt = Record<Exclude<FoeKind, "ember" | "grub" | "ooze" | "nest" | "gazer"> | "seed", HTMLCanvasElement[]> & { sprites?: FoeSprites };

// --- Ryan's sprite sheets ----------------------------------------------------------------------------------------------

/** One animation cut from a sheet: same-size frames, and the anchor in a frame that sits on the critter's point. */
export interface Anim {
  frames: HTMLCanvasElement[];
  ax: number;
  ay: number;
  fps: number;
}
export type FoeSprites = Partial<Record<FoeKind, Record<string, Anim>>> & {
  /** A gazer's spark. */
  bolt?: Anim;
  /** The spiders on threads (climb.ts): down and up. */
  spider?: { down: Anim; up: Anim; web: Img | null };
};

type Anchor = "feet" | "middle" | "back";
/**
 * Where each kind's frames are on its sheet: square cells of `cell` px, frames as [column, row]. The anchor is found
 * from the drawn pixels of all an animation's frames together, so it doesn't jitter: the feet (bottom middle), the
 * middle, or the back of the head (left middle, for the imp hovering off its wall). All sheets face right.
 * `ground`: the sheet draws the hop's height into the frames; each frame is dropped so its lowest pixel sits on the
 * common floor line, because the game moves the critter itself (else it floats above its body in the air).
 * `h`: cells that aren't square. `pivot`: the anchor by hand, for one whose frames differ too much to measure.
 */
interface Sheet {
  file: string;
  cell: number;
  h?: number;
  anchor: Anchor;
  pivot?: [number, number];
  anims: Record<string, { at: [number, number][]; fps: number; ground?: boolean }>;
}
/** The first `n` cells of a row. */
const row = (r: number, n: number, fps = 15): { at: [number, number][]; fps: number } => ({ at: Array.from({ length: n }, (_, c) => [c, r]), fps });
export const SHEETS: Partial<Record<FoeKind, Sheet>> = {
  beetle: { file: "pixel_foe_rat", cell: 64, anchor: "feet", anims: { run: { at: [[0, 0], [1, 0], [2, 0], [3, 0], [0, 1], [1, 1]], fps: 12 } } },
  bat: { file: "pixel_foe_bat", cell: 64, anchor: "middle", anims: { fly: { at: [[0, 0], [1, 0], [2, 0], [3, 0]], fps: 10 } } },
  spitter: {
    file: "pixel_foe_cobra", cell: 32, anchor: "feet",
    anims: { idle: { at: [0, 1, 2, 3, 4, 5, 6, 7].map((c) => [c, 0]), fps: 8 }, spit: { at: [0, 1, 2, 3, 4, 5].map((c) => [c, 2]), fps: 10 } },
  },
  hopper: {
    file: "pixel_foe_slime", cell: 64, anchor: "feet",
    anims: { idle: { at: [[0, 0], [1, 0], [2, 0], [3, 0]], fps: 6 }, jump: { at: [[0, 1], [1, 1], [2, 1], [3, 1], [0, 2], [1, 2], [2, 2], [3, 2]], fps: 10, ground: true } },
  },
  gust: {
    file: "pixel_foe_gust", cell: 64, anchor: "back",
    anims: {
      idle: { at: [0, 1, 2, 3, 4, 5].map((c) => [c, 0]), fps: 8 },
      puff: { at: [0, 1, 2, 3].map((c) => [c, 2]), fps: 8 },
      blow: { at: [0, 1, 2, 3, 4, 5].map((c) => [c, 1]), fps: 12 },
    },
  },
  lurker: { file: "pixel_foe_spinner", cell: 32, anchor: "middle", pivot: [16, 14], anims: { down: row(0, 6), up: row(1, 6) } },
  ember: { file: "pixel_foe_ember", cell: 32, anchor: "middle", pivot: [16, 14], anims: { fly: row(0, 6), hang: { at: [[3, 0]], fps: 1 } } },
  grub: { file: "pixel_foe_grub", cell: 52, h: 24, anchor: "feet", pivot: [26, 24], anims: { crawl: row(1, 12, 12) } },
  ooze: {
    file: "pixel_foe_ooze", cell: 48, h: 34, anchor: "feet", pivot: [27, 34],
    anims: { crawl: row(1, 8, 10), burst: row(2, 22), seed: row(3, 10, 12), grow: row(4, 35) },
  },
  nest: { file: "pixel_foe_spinner", cell: 32, anchor: "feet", pivot: [16, 26], anims: { run: row(2, 4), egg: row(3, 7) } },
  gazer: {
    file: "pixel_foe_gazer", cell: 24, anchor: "feet", pivot: [12, 24],
    anims: { shut: row(0, 1), open: row(1, 8), charge: row(2, 8), fire: row(3, 4), close: row(4, 8) },
  },
};

/** Cuts every sheet that's there; kinds without one keep their stand-ins. */
export async function loadFoeSprites(image: (name: string) => Promise<Img | null>): Promise<FoeSprites> {
  const out: FoeSprites = {};
  await Promise.all(
    (Object.keys(SHEETS) as FoeKind[]).map(async (kind) => {
      const sheet = SHEETS[kind]!;
      const img = await image(`minigames/climb/${sheet.file}`);
      if (!img) return;
      const set: Record<string, Anim> = {};
      for (const [name, a] of Object.entries(sheet.anims)) set[name] = cutAnim(img, sheet, a.at, a.fps, a.ground);
      out[kind] = set;
    }),
  );
  const [bolt, web] = await Promise.all([image("minigames/fx/pixel_fx_bolt"), image("minigames/climb/pixel_web")]);
  if (bolt) out.bolt = cutAnim(bolt, { cell: 8, anchor: "middle", pivot: [4, 4] }, row(0, 4).at, 15);
  if (out.lurker) out.spider = { down: out.lurker.down, up: out.lurker.up, web };
  return out;
}

function cutAnim(img: Img, { cell, h = cell, anchor, pivot }: Pick<Sheet, "cell" | "h" | "anchor" | "pivot">, at: [number, number][], fps: number, ground = false): Anim {
  if (pivot) {
    const frames = at.map(([c, r]) => {
      const fr = canvas(cell, h);
      fr.getContext("2d")!.drawImage(img as CanvasImageSource, c * cell, r * h, cell, h, 0, 0, cell, h);
      return fr;
    });
    return { frames, fps, ax: pivot[0], ay: pivot[1] };
  }
  let x0 = cell, y0 = cell, x1 = -1, y1 = -1;
  const lowest = (g: CanvasRenderingContext2D): number => {
    const px = g.getImageData(0, 0, cell, cell).data;
    for (let y = cell - 1; y >= 0; y--) for (let x = 0; x < cell; x++) if (px[(y * cell + x) * 4 + 3] > 0) return y;
    return -1;
  };
  const cut = at.map(([c, r]) => {
    const fr = canvas(cell, cell), g = fr.getContext("2d")!;
    g.drawImage(img as CanvasImageSource, c * cell, r * cell, cell, cell, 0, 0, cell, cell);
    return { fr, g, low: ground ? lowest(g) : -1 };
  });
  const floor = Math.max(...cut.map((k) => k.low));
  const frames = cut.map(({ fr, g, low }) => {
    if (ground && low >= 0 && low < floor) {
      const copy = canvas(cell, cell);
      copy.getContext("2d")!.drawImage(fr, 0, 0);
      g.clearRect(0, 0, cell, cell);
      g.drawImage(copy, 0, floor - low);
    }
    const px = g.getImageData(0, 0, cell, cell).data;
    for (let y = 0; y < cell; y++)
      for (let x = 0; x < cell; x++)
        if (px[(y * cell + x) * 4 + 3] > 0) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    return fr;
  });
  if (x1 < 0) return { frames, ax: cell / 2, ay: cell / 2, fps };
  const midX = Math.round((x0 + x1 + 1) / 2), midY = Math.round((y0 + y1 + 1) / 2);
  return { frames, fps, ax: anchor === "back" ? x0 : midX, ay: anchor === "feet" ? y1 + 1 : midY };
}

/** A tiny pixel painter: shapes are filled pixel by pixel (no smoothing), so they stay crisp at 4x. */
class Pix {
  c: HTMLCanvasElement;
  private g: CanvasRenderingContext2D;
  constructor(w: number, h: number) {
    this.c = canvas(w, h);
    this.g = this.c.getContext("2d")!;
  }
  dot(x: number, y: number, col: string): void {
    this.g.fillStyle = col;
    this.g.fillRect(Math.round(x), Math.round(y), 1, 1);
  }
  /** A filled ellipse with a dark rim, lit from above: `lit` on its upper part, `base` below. */
  blob(cx: number, cy: number, rx: number, ry: number, base: string, lit: string, rim: string, half = false): void {
    for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++)
      for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
        const d = ((x + 0.5 - cx) / rx) ** 2 + ((y + 0.5 - cy) / ry) ** 2;
        if (d > 1 || (half && y + 0.5 > cy)) continue;
        const edge = ((x + 0.5 - cx) / (rx - 1)) ** 2 + ((y + 0.5 - cy) / (ry - 1)) ** 2 > 1;
        this.dot(x, y, edge ? rim : y + 0.5 < cy - ry * 0.25 ? lit : base);
      }
  }
  line(x0: number, y0: number, x1: number, y1: number, col: string): void {
    const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
    for (let k = 0; k <= n; k++) this.dot(x0 + ((x1 - x0) * k) / n, y0 + ((y1 - y0) * k) / n, col);
  }
  /** A filled triangle (wings, petals). */
  tri(ax: number, ay: number, bx: number, by: number, cx: number, cy: number, col: string): void {
    const minX = Math.floor(Math.min(ax, bx, cx)), maxX = Math.ceil(Math.max(ax, bx, cx));
    const minY = Math.floor(Math.min(ay, by, cy)), maxY = Math.ceil(Math.max(ay, by, cy));
    const side = (px: number, py: number, x0: number, y0: number, x1: number, y1: number) => (x1 - x0) * (py - y0) - (y1 - y0) * (px - x0);
    for (let y = minY; y <= maxY; y++)
      for (let x = minX; x <= maxX; x++) {
        const px = x + 0.5, py = y + 0.5;
        const a = side(px, py, ax, ay, bx, by), b = side(px, py, bx, by, cx, cy), c = side(px, py, cx, cy, ax, ay);
        if ((a >= 0 && b >= 0 && c >= 0) || (a <= 0 && b <= 0 && c <= 0)) this.dot(x, y, col);
      }
  }
}

export function foeFrames(): FoeArt {
  // iron beetle: a copper shell, dark head, bright eye, legs scuttling
  const beetle = [0, 1].map((f) => {
    const p = new Pix(24, 13);
    for (let i = 0; i < 4; i++) {
      const x = 5 + i * 4, a = (i + f) % 2 ? 1 : -1;
      p.line(x, 9, x + a, 12, "#3a2418");
    }
    p.blob(11, 10, 10, 8, "#b8642e", "#e8a060", "#3a1c10", true);
    p.line(4, 6, 9, 3, "#ffd8a0");
    p.line(11, 2, 11, 9, "#5a2c14");
    p.blob(20, 8, 3.2, 3, "#2a1a16", "#4a3028", "#140c0a");
    p.dot(21, 7, "#ffe27a");
    p.dot(22, 7, "#fff6c8");
    p.line(22, 5, 23, 3, "#2a1a16");
    return p.c;
  });
  // soot bat: dusky wings with pale bones, round body, ember eyes
  const bat = [0, 1].map((f) => {
    const p = new Pix(28, 15);
    const tip = f ? 13 : 1, mid = f ? 10 : 4;
    for (const s of [-1, 1]) {
      p.tri(14, 6, 14 + s * 13, tip, 14 + s * 7, mid + 3, "#6a5272");
      p.tri(14, 8, 14 + s * 13, tip, 14 + s * 9, mid + 5, "#4e3a58");
      p.line(14 + s * 2, 6, 14 + s * 13, tip, "#a890b0");
    }
    p.blob(14, 8, 4.5, 5, "#3a2c40", "#5a4862", "#160e1a");
    p.dot(11, 3, "#3a2c40"); p.dot(17, 3, "#3a2c40"); p.dot(11, 4, "#3a2c40"); p.dot(17, 4, "#3a2c40");
    p.dot(12, 7, "#ff9a4a"); p.dot(16, 7, "#ff9a4a"); p.dot(12, 6, "#ffd8a0"); p.dot(16, 6, "#ffd8a0");
    p.dot(13, 10, "#e8e0d0"); p.dot(15, 10, "#e8e0d0");
    return p.c;
  });
  // seed spitter: a green pod with a snout, swelling and blushing red before it spits
  const spitter = [0, 1].map((f) => {
    const p = new Pix(16, 16);
    p.tri(1, 2, 6, 8, 1, 13, "#2e5a24");
    const r = f ? 6.5 : 5.5;
    p.blob(7, 8, r, r + 0.8, f ? "#7aa040" : "#4f8a34", f ? "#b8d870" : "#86c060", "#16300e");
    p.blob(13, 8, 2.5, 2.2, f ? "#c04838" : "#3a6a2a", f ? "#ff8070" : "#5a9a40", "#16300e");
    p.dot(14, 8, "#0c1608");
    p.dot(6, 6, "#fff8d0"); p.dot(8, 6, "#fff8d0");
    p.dot(6, 7, "#1a1a10"); p.dot(8, 7, "#1a1a10");
    return p.c;
  });
  // gloom hopper: a purple toad with gold eyes; sitting, crouched, leaping
  const hopper = [0, 1, 2].map((f) => {
    const p = new Pix(18, 15);
    const h = f === 1 ? 4 : 5, base = f === 2 ? 11 : 13;
    if (f === 2) { p.line(4, 11, 1, 14, "#4a2c66"); p.line(13, 11, 16, 14, "#4a2c66"); }
    else { p.blob(4, base, 3, 2, "#4a2c66", "#6a48a0", "#1e1030", true); p.blob(14, base, 3, 2, "#4a2c66", "#6a48a0", "#1e1030", true); }
    p.blob(9, base - h + 1, 7, h, "#6a44a0", "#9a74d0", "#1e1030");
    for (const ex of [6, 12]) { p.blob(ex, base - 2 * h + 2, 2, 2, "#ffd84a", "#fff2a0", "#1e1030"); p.dot(ex, base - 2 * h + 2, "#1e1030"); }
    p.line(6, base - h + 3, 12, base - h + 3, "#2a1640");
    return p.c;
  });
  // lurker: a pale ringed grub with red pincers; curled up while it hides
  const lurker = [0, 1].map((f) => {
    const p = new Pix(14, 14);
    if (!f) {
      p.blob(7, 6, 5, 4.5, "#c8bca4", "#eee4cc", "#3a3026");
      for (const x of [4, 7, 10]) p.line(x, 3, x, 9, "#9a8e78");
      p.dot(6, 9, "#a33a2e"); p.dot(8, 9, "#a33a2e");
    } else {
      p.blob(7, 5, 4, 4.5, "#c8bca4", "#eee4cc", "#3a3026");
      p.blob(7, 9, 4.5, 3.5, "#d8ccb4", "#f4ead2", "#3a3026");
      for (const y of [3, 6]) p.line(4, y, 10, y, "#9a8e78");
      p.line(3, 11, 1, 13, "#c0402e"); p.line(11, 11, 13, 13, "#c0402e");
      p.dot(5, 9, "#ff4a3a"); p.dot(9, 9, "#ff4a3a");
    }
    return p.c;
  });
  // gust bloom: a blue flower on a stalk; quiet, then flared wide and blowing
  const gust = [0, 1].map((f) => {
    const p = new Pix(16, 16);
    p.line(0, 8, 4, 8, "#3a5a2a");
    const spread = f ? 7 : 5;
    p.tri(5, 8, 9, 8 - spread, 12, 6, "#6a7ac8");
    p.tri(5, 8, 9, 8 + spread, 12, 10, "#6a7ac8");
    p.tri(5, 8, 12 + (f ? 3 : 1), 4, 12 + (f ? 3 : 1), 12, "#8a9ae0");
    p.blob(8, 8, 3, 3, "#c8d4ff", "#ffffff", "#3a3a70");
    p.dot(8, 8, "#3a3a70");
    if (f) for (const y of [3, 8, 13]) p.dot(15, y, "#ffffff");
    return p.c;
  });
  const seedP = new Pix(6, 6);
  seedP.blob(3, 3, 2.6, 2.4, "#6a9a3a", "#b8e070", "#16300e");
  return { beetle, bat, spitter, hopper, lurker, gust, seed: [seedP.c] };
}
