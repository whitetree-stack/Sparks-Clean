// Gear Fit (Region 4, the Clocktower). Bedimurk jammed acorns into the clock's works. On Dad's peg wall, hang brass
// gears so the drive wheel's turn carries across to the clock hands, turning them the right way. Gears come in three
// sizes and only mesh at the right spacing; big ones clash with close neighbours, acorn-stuck gears stop any train that
// touches them, and two big gears corner to corner are the only way to turn a train around. The rules live in
// gearFitBoard.ts and the walls in gearFitLevels.ts.

import { loadClips, type Clips } from "../framework/clips";
import { canvas, clamp, damp, drawCentred, drawCover, easeOut, lerp, Particles, rand, shard, softLight, trimmed, twinkle, vignette, W, H, type Img } from "../framework/draw";
import type { Input } from "../framework/input";
import type { Hud, Level, LevelContext, MinigameDef } from "../framework/types";
import { COLS, fits, fixedGears, motion, PEGS, RADIUS, relation, ROWS, SIZE_NAME, solved, type Board, type Gear, type Motion, type Size } from "./gearFitBoard";
import { BOARDS, STORY_BOARDS } from "./gearFitLevels";

/** Peg ends (the brass knobs a gear hangs on) on Ryan's peg wall, measured from the picture at 1920×1080. */
const PEG_X = [312, 530, 750, 969, 1195, 1417, 1639];
const PEG_Y = [195, 375, 563, 751];
/** Outer (tooth-tip) radius of each picture in its own pixels: small, medium, large, and the drive wheel. */
const ART_OUTER = [78, 155, 243, 242];
/** How far the teeth reach past the pitch circle, so meshing teeth overlap. */
const TEETH = 13;
/** Speed of the teeth along their pitch circles, px/s: every gear in a train shares it. */
const SURFACE = 70;
const WIN_SPIN_S = 1.6;
/** The tray's height on the wall; higher on a touch screen, clear of the pause button. */
const TRAY_Y_PAD = 1010;
const TRAY_Y_TOUCH = 880;
const HANDS_PIVOT = { x: 383, y: 705, reach: 477 };

interface Art {
  wall: Img;
  backdrop: Img;
  gears: Img[];
  shadows: Img[];
  stuckGears: Img[];
  /** The drive gear: the same gears, warmed to copper-red so it reads as the one that turns everything. */
  driveGears: Img[];
  hands: Img | null;
  lanternStopped: Img;
  lanternLit: Img;
  spark: Img;
  red: Img;
  ember: Img;
  warm: Img;
  shard: Img;
  shardGlow: Img;
  vignette: Img;
  clips: Clips;
  icon: string;
}

interface Shown {
  /** Shown turn of each peg's gear. */
  angle: number;
  /** Spin last frame, to chime when a gear joins the train. */
  spin: number;
  /** Pop-in scale when hung. */
  pop: number;
}

class Wall implements Level {
  hud: Hud;
  state: Level["state"] = "playing";
  shards = 0;

  private b: Board;
  private placed: [number, Size][] = [];
  private gears: Gear[] = [];
  private m: Motion = { spin: [], jammed: false, jam: [] };
  private shown = new Map<number, Shown>();
  private tray: number[];
  private held: Size;
  private cursor: number;
  private cursorAt: { x: number; y: number };
  private time = 0;
  private speed = 1;
  private solvedAt = -1;
  private wonAnnounced = false;
  private wasJammed = false;
  private jamT = 0;
  private hintT = 0;
  private hintPeg = -1;
  private shardPeg = -1;
  private shardT = -1;
  private fx = new Particles();
  private view: number;
  private touch = typeof matchMedia !== "undefined" && matchMedia("(pointer: coarse)").matches;
  private padSeen = false;

  constructor(private c: LevelContext<Art>) {
    this.b = BOARDS[Math.min(c.level, BOARDS.length - 1)];
    this.tray = (this.b.tray ?? [99, 99, 99]).slice();
    this.held = this.tray[1] > 0 ? 1 : this.tray[0] > 0 ? 0 : 2;
    // on a touch screen the stick and buttons sit at the sides, so the wall shrinks to fit between them
    this.view = this.touch ? 0.74 : 1;
    this.cursor = this.startPeg();
    this.cursorAt = this.at(this.cursor);
    this.rebuild();
    this.placeShard();
    this.hud = { hearts: 0, heartsMax: 0, progress: 0, goal: this.b.hands.length, icons: [c.art.icon], active: -1, note: "" };
  }

  private at(peg: number): { x: number; y: number } {
    return { x: PEG_X[peg % COLS], y: PEG_Y[Math.floor(peg / COLS)] };
  }

  /** Start beside the drive wheel. */
  private startPeg(): number {
    const d = this.b.drive[0];
    const right = d % COLS < COLS - 1 ? d + 1 : d - 1;
    return right;
  }

  private gearAt(peg: number): Gear | undefined {
    return this.gears.find((g) => g.peg === peg);
  }

  private rebuild(): void {
    this.gears = [...fixedGears(this.b), ...this.placed.map(([peg, size]): Gear => ({ peg, size, kind: "placed" }))];
    this.m = motion(this.gears);
    for (const g of this.gears) if (!this.shown.has(g.peg)) this.shown.set(g.peg, { angle: rand(0, Math.PI * 2), spin: 0, pop: g.kind === "placed" ? 0 : 1 });
    for (const peg of [...this.shown.keys()]) if (!this.gearAt(peg)) this.shown.delete(peg);
  }

  /** The shard hangs on a peg off the best way, where one extra gear would still turn. */
  private placeShard(): void {
    const sol = this.b.solution, used = new Set(sol.map(([p]) => p));
    const fixed = new Set(fixedGears(this.b).map((g) => g.peg));
    const spots: number[] = [];
    for (let p = 0; p < PEGS; p++) {
      if (used.has(p) || fixed.has(p) || this.b.acorns.includes(p)) continue;
      for (const z of [0, 1, 2] as Size[]) {
        const gs: Gear[] = [...fixedGears(this.b), ...sol.map(([peg, size]): Gear => ({ peg, size, kind: "placed" }))];
        if (!fits(this.b, gs, p, z)) continue;
        const withIt: Gear[] = [...gs, { peg: p, size: z, kind: "placed" }];
        const m = motion(withIt);
        if (!m.jammed && m.spin[withIt.length - 1] !== 0 && solved(this.b, withIt, m)) { spots.push(p); break; }
      }
    }
    if (spots.length) this.shardPeg = spots[Math.floor(Math.random() * spots.length)];
  }

  // --- play ----------------------------------------------------------------------------------------------------------

  update(dt: number, input: Input): void {
    this.time += dt;
    this.padSeen = input.padSeen;
    const playing = this.state === "playing" && this.solvedAt < 0;
    if (playing) {
      const r = Math.floor(this.cursor / COLS), col = this.cursor % COLS;
      if (input.pressed("left") && col > 0) this.move(this.cursor - 1);
      if (input.pressed("right") && col < COLS - 1) this.move(this.cursor + 1);
      if (input.pressed("up") && r > 0) this.move(this.cursor - COLS);
      if (input.pressed("down") && r < ROWS - 1) this.move(this.cursor + COLS);
      if (input.pressed("x") || input.pressed("r1")) this.cycle(1);
      if (input.pressed("l1")) this.cycle(-1);
      if (input.pressed("a")) this.act();
      if (input.pressed("y") && this.placed.length) this.clear();
      if (this.c.easy && input.pressed("b")) this.hint();
    }
    const target = this.at(this.cursor);
    this.cursorAt.x = damp(this.cursorAt.x, target.x, 20, dt);
    this.cursorAt.y = damp(this.cursorAt.y, target.y, 20, dt);
    this.hintT = Math.max(0, this.hintT - dt);
    this.jamT = Math.max(0, this.jamT - dt);

    // turn the gears: every gear in a train shares one speed along its teeth
    this.speed = damp(this.speed, this.solvedAt >= 0 ? 2.6 : 1, 3, dt);
    this.gears.forEach((g, i) => {
      const s = this.shown.get(g.peg)!;
      const spin = this.m.spin[i];
      s.angle += (spin * SURFACE * this.speed * dt) / RADIUS[g.size];
      s.pop = Math.min(1, s.pop + dt * 5);
      if (spin !== 0 && s.spin === 0 && g.kind !== "drive") {
        this.c.sfx.chime([9, 5, 2][g.size], { gain: 0.1, length: 0.5 });
        const p = this.at(g.peg);
        this.fx.burst(p.x, p.y, this.c.art.spark, { count: 6, speed: 160, size: 26, life: 0.4, gravity: 0 });
        this.fx.clip(this.c.art.clips.ring_gold, p.x, p.y, RADIUS[g.size] * 2.8, { alpha: 0.45 });
      }
      s.spin = spin;
    });
    if (this.m.jammed && !this.wasJammed) {
      this.c.sfx.thud(0.4);
      this.jamT = 0.6;
    }
    this.wasJammed = this.m.jammed;

    // the shard is picked up when a turning gear hangs on its peg
    if (this.shardPeg >= 0 && !this.shards) {
      const i = this.gears.findIndex((g) => g.peg === this.shardPeg);
      if (i >= 0 && this.m.spin[i] !== 0) {
        this.shards = 1;
        this.shardT = 0;
        const p = this.at(this.shardPeg);
        this.fx.burst(p.x, p.y, this.c.art.shard, { count: 8, speed: 260, size: 40, life: 0.9, gravity: 60 });
        this.c.sfx.chime(12, { gain: 0.2, length: 1.6 });
      }
    }
    if (this.shardT >= 0) this.shardT += dt;

    // hands turning the right way
    let right = 0, k = 0;
    this.gears.forEach((g, i) => {
      if (g.kind !== "hands") return;
      const want = this.b.hands[k++][2], spin = this.m.spin[i];
      if (spin !== 0 && (want === "any" || (want === "cw") === spin > 0)) right++;
    });
    this.hud.progress = right;
    this.hud.note = `Gears ${this.placed.length} · best ${this.b.par}`;
    if (this.solvedAt < 0 && right === this.b.hands.length && !this.m.jammed) {
      this.solvedAt = this.time;
      this.c.sfx.whoosh({ gain: 0.15, length: 0.8, from: 500, to: 2200 });
      this.gears.forEach((g) => {
        if (g.kind !== "hands") return;
        const p = this.at(g.peg);
        this.fx.burst(p.x, p.y, this.c.art.spark, { count: 22, speed: 360, size: 40, life: 0.9, gravity: -30 });
        this.fx.clip(this.c.art.clips.clock, p.x, p.y, RADIUS[g.size] * 4.2);
      });
    }
    if (this.solvedAt >= 0 && !this.wonAnnounced && this.time - this.solvedAt > WIN_SPIN_S) {
      this.wonAnnounced = true;
      this.state = "won";
      this.c.sfx.fanfare();
      [[520, 300, 0], [960, 220, 0.3], [1400, 300, 0.6]].forEach(([x, y, delay]) => this.fx.clip(this.c.art.clips.firework_gold, x, y, 440, { delay }));
    }
    this.fx.update(dt);
  }

  private move(to: number): void {
    this.cursor = to;
    this.c.sfx.chime(7, { gain: 0.05, length: 0.12 });
  }

  private cycle(dir: number): void {
    for (let k = 1; k <= 3; k++) {
      const z = (((this.held + dir * k) % 3) + 3) % 3 as Size;
      if (this.tray[z] > 0) {
        if (z !== this.held) this.c.sfx.pop(0.15);
        this.held = z;
        return;
      }
    }
  }

  /** A: hang the held gear on an empty peg, or take a hung one back. */
  private act(): void {
    const peg = this.cursor;
    const here = this.gearAt(peg);
    if (here) {
      if (here.kind !== "placed") { this.c.sfx.oops(); return; }
      this.placed = this.placed.filter(([p]) => p !== peg);
      if (this.tray[here.size] < 99) this.tray[here.size]++;
      this.c.sfx.pop(0.25);
      this.rebuild();
      if (this.tray[this.held] <= 0) this.held = here.size;
      return;
    }
    if (this.tray[this.held] <= 0) this.cycle(1);
    if (this.tray[this.held] <= 0 || !fits(this.b, this.gears, peg, this.held)) {
      this.c.sfx.oops();
      return;
    }
    this.placed.push([peg, this.held]);
    if (this.tray[this.held] < 99) this.tray[this.held]--;
    if (peg === this.hintPeg) this.hintT = 0;
    this.c.sfx.thud(0.22);
    this.rebuild();
    if (this.tray[this.held] <= 0) this.cycle(1);
  }

  private clear(): void {
    for (const [, z] of this.placed) if (this.tray[z] < 99) this.tray[z]++;
    this.placed = [];
    this.rebuild();
    this.c.sfx.whoosh({ gain: 0.18, length: 0.5, from: 2000, to: 500 });
  }

  /**
   * Easy mode: first point at a hung gear that's in the way of the stored best answer (or jamming the train); else at
   * the next gear of that answer, with that size in hand.
   */
  private hint(): void {
    const sol = this.b.solution;
    const inSol = (peg: number, z: Size) => sol.some(([p, s]) => p === peg && s === z);
    const blocker = this.placed.find(([p, z]) => {
      if (inSol(p, z)) return false;
      if (sol.some(([sp, sz]) => sp === p || relation(p, z, sp, sz) === "clash")) return true;
      const i = this.gears.findIndex((g) => g.peg === p);
      return this.m.jammed && this.m.jam[i];
    });
    let peg: number | undefined;
    if (blocker) peg = blocker[0];
    else {
      const missing = sol.filter(([p, z]) => !this.placed.some(([pp, zz]) => pp === p && zz === z));
      const train = this.gears.filter((_, i) => this.m.spin[i] !== 0);
      const next = missing.find(([p, z]) => train.some((g) => relation(g.peg, g.size, p, z) === "mesh")) ?? missing[0];
      if (next) {
        peg = next[0];
        if (this.tray[next[1]] > 0) this.held = next[1];
      }
    }
    if (peg === undefined) return;
    this.cursor = peg;
    this.hintPeg = peg;
    this.hintT = 2.5;
    this.c.sfx.chime(9, { gain: 0.12, length: 0.6 });
  }

  rest(dt: number): void {
    this.fx.update(dt);
  }

  stars(): number {
    const n = this.placed.length, par = this.b.par;
    return n <= par ? 3 : n <= par + 2 ? 2 : 1;
  }

  // --- drawing -------------------------------------------------------------------------------------------------------

  draw(g: CanvasRenderingContext2D): void {
    const a = this.c.art;
    drawCover(g, a.backdrop);
    g.save();
    if (this.view !== 1) {
      g.translate(W / 2, H / 2 - 20);
      g.scale(this.view, this.view);
      g.translate(-W / 2, -H / 2);
      g.shadowColor = "rgba(0,0,0,0.6)";
      g.shadowBlur = 50;
    }
    drawCover(g, a.wall);
    g.restore();
    g.save();
    if (this.view !== 1) {
      g.translate(W / 2, H / 2 - 20);
      g.scale(this.view, this.view);
      g.translate(-W / 2, -H / 2);
    }

    for (const peg of this.b.acorns) this.drawAcorn(g, this.at(peg).x, this.at(peg).y + 4, 1, 0.15);
    this.drawShard(g);
    // shadows, then the gears from large to small so small ones sit on top where they overlap
    const order = this.gears.map((_, i) => i).sort((i, j) => this.gears[j].size - this.gears[i].size);
    for (const i of order) this.drawGear(g, i, true);
    for (const i of order) this.drawGear(g, i, false);
    this.drawArrows(g);
    if (this.solvedAt < 0 && this.state === "playing") {
      this.drawSpots(g);
      this.drawCursor(g);
    }
    this.fx.draw(g, false);
    this.fx.draw(g, true);
    g.restore();
    this.drawTray(g);
    this.drawLantern(g);
    g.drawImage(a.vignette, 0, 0);
  }

  private gearSize(z: Size): number {
    return (RADIUS[z] + TEETH) * 2;
  }

  private drawGear(g: CanvasRenderingContext2D, i: number, shadow: boolean): void {
    const a = this.c.art, gear = this.gears[i], s = this.shown.get(gear.peg)!;
    const p = this.at(gear.peg);
    let rot = s.angle;
    const jam = this.m.jammed && this.m.jam[i];
    if (jam) rot += Math.sin(this.time * 55 + i) * 0.035 * (0.4 + this.jamT);
    const pop = easeOut(s.pop);
    const size = this.gearSize(gear.size) * lerp(0.6, 1, pop);
    const img = gear.kind === "stuck" ? a.stuckGears[gear.size] : gear.kind === "drive" ? a.driveGears[gear.size] : a.gears[gear.size];
    const k = size / 2 / ART_OUTER[gear.size];
    if (shadow) {
      g.save();
      g.globalAlpha = 0.45 * pop;
      g.translate(p.x + 10, p.y + 16);
      g.rotate(rot);
      g.drawImage(a.shadows[gear.size], (-img.width * k) / 2, (-img.height * k) / 2, img.width * k, img.height * k);
      g.restore();
      return;
    }
    // a warm glow behind gears that turn
    if (this.m.spin[i] !== 0) {
      g.save();
      g.globalCompositeOperation = "lighter";
      g.globalAlpha = this.solvedAt >= 0 ? 0.35 : 0.14;
      g.drawImage(a.warm, p.x - size * 0.7, p.y - size * 0.7, size * 1.4, size * 1.4);
      g.restore();
    }
    if (jam && this.jamT > 0) {
      g.save();
      g.globalCompositeOperation = "lighter";
      g.globalAlpha = this.jamT;
      g.drawImage(a.red, p.x - size * 0.7, p.y - size * 0.7, size * 1.4, size * 1.4);
      g.restore();
    }
    g.save();
    g.translate(p.x, p.y);
    g.rotate(rot);
    g.drawImage(img, (-img.width * k) / 2, (-img.height * k) / 2, img.width * k, img.height * k);
    g.restore();

    if (gear.kind === "drive") this.drawDrive(g, p, rot, RADIUS[gear.size]);
    else if (gear.kind === "hands") this.drawHands(g, p, rot, RADIUS[gear.size]);
    else if (gear.kind === "stuck") this.drawAcorn(g, p.x + RADIUS[gear.size] * 0.55, p.y - RADIUS[gear.size] * 0.35, 0.8, -0.5);
    // the peg's brass cap holds every gear on
    g.save();
    const cap = g.createRadialGradient(p.x - 5, p.y - 6, 2, p.x, p.y, 16);
    cap.addColorStop(0, "#fff1c4");
    cap.addColorStop(0.45, "#d4a64e");
    cap.addColorStop(1, "#6b4a1c");
    g.fillStyle = cap;
    g.beginPath();
    g.arc(p.x, p.y, 14, 0, Math.PI * 2);
    g.fill();
    g.restore();
  }

  /** The drive gear's hub: a glowing ember that pulses with each turn, so it's clearly where the turning comes from. */
  private drawDrive(g: CanvasRenderingContext2D, p: { x: number; y: number }, rot: number, r: number): void {
    const pulse = 0.5 + 0.5 * Math.sin(this.time * 4);
    g.save();
    g.globalCompositeOperation = "lighter";
    g.globalAlpha = 0.35 + 0.3 * pulse;
    g.drawImage(this.c.art.ember, p.x - r * 0.9, p.y - r * 0.9, r * 1.8, r * 1.8);
    g.restore();
    g.save();
    const hub = r * 0.3;
    const grad = g.createRadialGradient(p.x - hub * 0.3, p.y - hub * 0.3, 2, p.x, p.y, hub);
    grad.addColorStop(0, "#fff0c8");
    grad.addColorStop(0.35, "#ffb060");
    grad.addColorStop(1, "#a8321a");
    g.fillStyle = grad;
    g.strokeStyle = "#5a2a10";
    g.lineWidth = 4;
    g.beginPath();
    g.arc(p.x, p.y, hub, 0, Math.PI * 2);
    g.fill();
    g.stroke();
    // spokes on the hub turn with the gear
    g.translate(p.x, p.y);
    g.rotate(rot);
    g.strokeStyle = "rgba(90,40,16,0.7)";
    g.lineWidth = 5;
    for (let k = 0; k < 3; k++) {
      g.rotate((Math.PI * 2) / 3);
      g.beginPath();
      g.moveTo(0, hub * 0.35);
      g.lineTo(0, hub * 0.85);
      g.stroke();
    }
    g.restore();
  }

  /** A small clock dial on the hands' gear, with the hands turning on it. */
  private drawHands(g: CanvasRenderingContext2D, p: { x: number; y: number }, rot: number, r: number): void {
    const dial = r * 0.8;
    g.save();
    g.fillStyle = "#f3e6c4";
    g.strokeStyle = "#8a6a2c";
    g.lineWidth = 5;
    g.beginPath();
    g.arc(p.x, p.y, dial, 0, Math.PI * 2);
    g.fill();
    g.stroke();
    g.strokeStyle = "#5a4320";
    for (let h = 0; h < 12; h++) {
      const t = (h / 12) * Math.PI * 2, r0 = dial * (h % 3 === 0 ? 0.72 : 0.82);
      g.lineWidth = h % 3 === 0 ? 4 : 2;
      g.beginPath();
      g.moveTo(p.x + Math.cos(t) * r0, p.y + Math.sin(t) * r0);
      g.lineTo(p.x + Math.cos(t) * dial * 0.92, p.y + Math.sin(t) * dial * 0.92);
      g.stroke();
    }
    g.restore();
    const img = this.c.art.hands;
    if (img) {
      const k = (dial * 0.95) / HANDS_PIVOT.reach;
      g.save();
      g.translate(p.x, p.y);
      g.rotate(rot * 0.5);
      g.drawImage(img, -HANDS_PIVOT.x * k, -HANDS_PIVOT.y * k, img.width * k, img.height * k);
      g.restore();
    } else {
      g.save();
      g.translate(p.x, p.y);
      g.rotate(rot * 0.5);
      g.strokeStyle = "#3a2a10";
      g.lineCap = "round";
      g.lineWidth = 8;
      g.beginPath();
      g.moveTo(0, 0);
      g.lineTo(0, -dial * 0.8);
      g.moveTo(0, 0);
      g.lineTo(dial * 0.5, 0);
      g.stroke();
      g.restore();
    }
  }

  /** Which way each clock must turn: a curved arrow round it, gold when right, red when wrong. */
  private drawArrows(g: CanvasRenderingContext2D): void {
    let k = 0;
    this.gears.forEach((gear, i) => {
      if (gear.kind !== "hands") return;
      const want = this.b.hands[k++][2];
      const spin = this.m.spin[i];
      const p = this.at(gear.peg), r = RADIUS[gear.size] + TEETH + 22;
      const ok = spin !== 0 && (want === "any" || (want === "cw") === spin > 0);
      const wrong = spin !== 0 && !ok;
      if (want === "any" && !ok) return;
      const colour = ok ? "255,222,140" : wrong ? "235,80,60" : "245,230,200";
      const alpha = ok ? 0.95 : wrong ? 0.6 + 0.4 * Math.sin(this.time * 8) : 0.75;
      const cw = want !== "ccw";
      const drift = ok ? this.time * 1.4 * (cw ? 1 : -1) : 0;
      g.save();
      g.strokeStyle = `rgba(${colour},${alpha})`;
      g.fillStyle = `rgba(${colour},${alpha})`;
      g.lineWidth = 9;
      g.lineCap = "round";
      g.shadowColor = "rgba(0,0,0,0.6)";
      g.shadowBlur = 8;
      for (const base of [-Math.PI * 0.75, Math.PI * 0.25]) {
        const a0 = base + drift, a1 = a0 + (cw ? 1 : -1) * Math.PI * 0.42;
        g.beginPath();
        g.arc(p.x, p.y, r, Math.min(a0, a1), Math.max(a0, a1));
        g.stroke();
        // arrow head at a1, pointing along the turn
        const hx = p.x + Math.cos(a1) * r, hy = p.y + Math.sin(a1) * r;
        const tx = -Math.sin(a1) * (cw ? 1 : -1), ty = Math.cos(a1) * (cw ? 1 : -1);
        const nx = Math.cos(a1), ny = Math.sin(a1);
        g.beginPath();
        g.moveTo(hx + tx * 22, hy + ty * 22);
        g.lineTo(hx + nx * 16 - tx * 6, hy + ny * 16 - ty * 6);
        g.lineTo(hx - nx * 16 - tx * 6, hy - ny * 16 - ty * 6);
        g.closePath();
        g.fill();
      }
      g.restore();
    });
  }

  /** Which way the held gear would turn on this peg (+1 clockwise, -1 the other way), or 0 if it wouldn't. */
  private wouldTurn(peg: number, z: Size): number {
    if (this.gearAt(peg) || !fits(this.b, this.gears, peg, z)) return 0;
    const i = this.gears.findIndex((g, j) => this.m.spin[j] !== 0 && relation(g.peg, g.size, peg, z) === "mesh");
    return i < 0 ? 0 : -this.m.spin[i];
  }

  private fitsSomewhere(z: Size): boolean {
    for (let peg = 0; peg < PEGS; peg++) if (this.wouldTurn(peg, z)) return true;
    return false;
  }

  /** A ghost gear's turn, at the train's speed for its size. */
  private ghostAngle(z: Size, spin: number): number {
    return (spin * SURFACE * this.time) / RADIUS[z];
  }

  /**
   * Every peg where the gear in hand would mesh with the turning train gets a faint ghost of it, turning in step. Swap
   * sizes and the spots move: that's how the sizes are learnt, by sight rather than by reading.
   */
  private drawSpots(g: CanvasRenderingContext2D): void {
    if (this.tray[this.held] <= 0) return;
    const a = this.c.art, z = this.held, size = this.gearSize(z), k = size / 2 / ART_OUTER[z], img = a.gears[z];
    const pulse = 0.5 + 0.5 * Math.sin(this.time * 3);
    for (let peg = 0; peg < PEGS; peg++) {
      if (peg === this.cursor) continue;
      const turn = this.wouldTurn(peg, z);
      if (!turn) continue;
      const p = this.at(peg);
      g.save();
      g.globalCompositeOperation = "lighter";
      g.globalAlpha = 0.18 + 0.14 * pulse;
      g.drawImage(a.warm, p.x - size * 0.6, p.y - size * 0.6, size * 1.2, size * 1.2);
      g.restore();
      g.save();
      g.globalAlpha = 0.34 + 0.1 * pulse;
      g.translate(p.x, p.y);
      g.rotate(this.ghostAngle(z, turn));
      g.drawImage(img, (-img.width * k) / 2, (-img.height * k) / 2, img.width * k, img.height * k);
      g.restore();
    }
  }

  private drawCursor(g: CanvasRenderingContext2D): void {
    const peg = this.cursor, p = this.cursorAt, here = this.gearAt(peg);
    const pulse = 0.5 + 0.5 * Math.sin(this.time * 5);
    let ring = "255,226,150";
    if (!here && this.tray[this.held] > 0) {
      // the held gear, ghosted on the peg: gold if it would turn, pale if it would sit still, red if it can't go here
      const ok = fits(this.b, this.gears, peg, this.held);
      const turn = this.wouldTurn(peg, this.held);
      ring = !ok ? "235,80,60" : turn ? "255,214,110" : "235,225,205";
      const a = this.c.art, size = this.gearSize(this.held), k = size / 2 / ART_OUTER[this.held];
      const img = a.gears[this.held];
      if (!ok) {
        // the gears it would bump into flash red, so it's plain why it won't go
        g.save();
        g.globalCompositeOperation = "lighter";
        g.globalAlpha = 0.55 + 0.35 * pulse;
        for (const other of this.gears) {
          if (relation(other.peg, other.size, peg, this.held) !== "clash") continue;
          const q = this.at(other.peg), sz = this.gearSize(other.size) * 1.15;
          g.drawImage(a.red, q.x - sz / 2, q.y - sz / 2, sz, sz);
        }
        if (this.b.acorns.includes(peg)) g.drawImage(a.red, p.x - 90, p.y - 90, 180, 180);
        g.restore();
      }
      g.save();
      g.globalAlpha = ok ? 0.6 : 0.3;
      g.translate(p.x, p.y);
      // a gear that would mesh turns along with the train, teeth in step; one that wouldn't just idles
      g.rotate(turn ? this.ghostAngle(this.held, turn) : this.time * 0.3);
      g.drawImage(img, (-img.width * k) / 2, (-img.height * k) / 2, img.width * k, img.height * k);
      g.restore();
      if (!ok) {
        g.save();
        g.strokeStyle = "rgba(235,80,60,0.9)";
        g.lineWidth = 10;
        g.lineCap = "round";
        g.beginPath();
        g.moveTo(p.x - 26, p.y - 26);
        g.lineTo(p.x + 26, p.y + 26);
        g.moveTo(p.x + 26, p.y - 26);
        g.lineTo(p.x - 26, p.y + 26);
        g.stroke();
        g.restore();
      }
    } else if (here && here.kind !== "placed") ring = "200,190,170";
    const r = here ? RADIUS[here.size] + TEETH + 8 : 46;
    g.save();
    g.strokeStyle = `rgba(${ring},${0.55 + 0.45 * pulse})`;
    g.lineWidth = 7;
    g.setLineDash([22, 14]);
    g.lineDashOffset = -this.time * 40;
    g.beginPath();
    g.arc(p.x, p.y, r, 0, Math.PI * 2);
    g.stroke();
    g.restore();
    if (this.hintT > 0 && this.hintPeg >= 0) {
      const h = this.at(this.hintPeg);
      g.save();
      g.globalCompositeOperation = "lighter";
      g.globalAlpha = Math.min(1, this.hintT) * (0.6 + 0.4 * Math.sin(this.time * 9));
      g.drawImage(this.c.art.warm, h.x - 150, h.y - 150, 300, 300);
      g.restore();
    }
  }

  private drawShard(g: CanvasRenderingContext2D): void {
    if (this.shardPeg < 0) return;
    const p = this.at(this.shardPeg), a = this.c.art;
    if (this.shards) {
      if (this.shardT < 0 || this.shardT > 1) return;
      const t = this.shardT;
      g.save();
      g.globalAlpha = 1 - t;
      g.drawImage(a.shard, p.x - 40, p.y - 40 - t * 140, 80, 80);
      g.restore();
      return;
    }
    if (this.gearAt(this.shardPeg)) return;
    const bob = Math.sin(this.time * 2.4) * 6;
    g.save();
    g.globalCompositeOperation = "lighter";
    g.globalAlpha = 0.5 + 0.2 * Math.sin(this.time * 3);
    g.drawImage(a.shardGlow, p.x - 70, p.y - 70 + bob, 140, 140);
    g.restore();
    g.drawImage(a.shard, p.x - 34, p.y - 48 + bob, 68, 68);
  }

  /** An acorn, drawn in code: a brown nut under a scaly cap. */
  private drawAcorn(g: CanvasRenderingContext2D, x: number, y: number, s: number, rot: number): void {
    g.save();
    g.translate(x, y);
    g.rotate(rot);
    g.scale(s, s);
    g.shadowColor = "rgba(0,0,0,0.5)";
    g.shadowBlur = 10;
    g.shadowOffsetY = 6;
    const nut = g.createRadialGradient(-10, 0, 4, 0, 8, 38);
    nut.addColorStop(0, "#d9a05a");
    nut.addColorStop(0.6, "#9a5a22");
    nut.addColorStop(1, "#5a3010");
    g.fillStyle = nut;
    g.beginPath();
    g.ellipse(0, 10, 27, 33, 0, 0, Math.PI * 2);
    g.fill();
    g.shadowColor = "transparent";
    g.fillStyle = "#6b4a2a";
    g.beginPath();
    g.ellipse(0, -14, 33, 18, 0, Math.PI, Math.PI * 2);
    g.ellipse(0, -14, 33, 8, 0, 0, Math.PI);
    g.fill();
    g.strokeStyle = "rgba(40,24,10,0.6)";
    g.lineWidth = 2;
    for (let k = -2; k <= 2; k++) {
      g.beginPath();
      g.moveTo(k * 11 - 6, -26 + Math.abs(k) * 3);
      g.lineTo(k * 11 + 6, -10);
      g.stroke();
    }
    g.fillStyle = "#4a321a";
    g.fillRect(-3, -40, 6, 12);
    g.restore();
  }

  /** The tray of gears along the bottom: the one in hand is raised and lit. */
  private drawTray(g: CanvasRenderingContext2D): void {
    const a = this.c.art;
    const TRAY_Y = this.touch ? TRAY_Y_TOUCH : TRAY_Y_PAD;
    const sizes = ([0, 1, 2] as Size[]).filter((z) => (this.b.tray ?? [99, 99, 99])[z] > 0);
    const gap = 250, x0 = W / 2 - ((sizes.length - 1) * gap) / 2;
    g.save();
    g.fillStyle = "rgba(28,18,8,0.78)";
    g.strokeStyle = "rgba(212,170,90,0.85)";
    g.lineWidth = 3;
    g.beginPath();
    g.roundRect(x0 - 130, TRAY_Y - 62, (sizes.length - 1) * gap + 260 + (sizes.length > 1 ? 150 : 0), 124, 22);
    g.fill();
    g.stroke();
    g.restore();
    sizes.forEach((z, n) => {
      const x = x0 + n * gap, on = z === this.held, left = this.tray[z];
      const r = [30, 40, 50][z], k = r / ART_OUTER[z], img = a.gears[z];
      // a size that would fit somewhere right now glows in the tray, so it's plain which one to try
      if (left > 0 && this.solvedAt < 0 && this.fitsSomewhere(z)) {
        const gx = x - 50, glow = g.createRadialGradient(gx, TRAY_Y, r * 0.5, gx, TRAY_Y, r + 52);
        glow.addColorStop(0, "rgba(255,200,90,0.95)");
        glow.addColorStop(0.55, "rgba(255,170,60,0.45)");
        glow.addColorStop(1, "rgba(255,150,40,0)");
        g.save();
        g.globalCompositeOperation = "lighter";
        g.globalAlpha = 0.8 + 0.2 * Math.sin(this.time * 3);
        g.fillStyle = glow;
        g.beginPath();
        g.arc(gx, TRAY_Y, r + 52, 0, Math.PI * 2);
        g.fill();
        g.restore();
      }
      g.save();
      g.globalAlpha = left > 0 ? 1 : 0.35;
      g.translate(x - 50, TRAY_Y - (on ? 6 : 0));
      if (on) g.rotate(this.time * 0.8);
      g.drawImage(img, (-img.width * k) / 2, (-img.height * k) / 2, img.width * k, img.height * k);
      g.restore();
      g.save();
      g.font = "600 40px Cinzel Variable, serif";
      g.textAlign = "left";
      g.textBaseline = "middle";
      g.fillStyle = on ? "#ffe3a0" : "#e8d8b8";
      g.fillText(left >= 99 ? "∞" : `×${left}`, x + 10, TRAY_Y);
      g.font = "500 20px Alegreya Variable, serif";
      g.fillStyle = "rgba(232,216,184,0.75)";
      g.fillText(SIZE_NAME[z], x + 10, TRAY_Y + 34);
      g.restore();
      if (on) {
        g.save();
        g.strokeStyle = "rgba(255,214,110,0.9)";
        g.lineWidth = 4;
        g.beginPath();
        g.roundRect(x - 112, TRAY_Y - 52, 224, 104, 16);
        g.stroke();
        g.restore();
      }
    });
    // the swap button, so it's never a mystery
    if (sizes.length > 1) {
      const label = this.padSeen || this.touch ? "X" : "U";
      g.save();
      g.font = "600 26px Cinzel Variable, serif";
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.fillStyle = "rgba(232,216,184,0.85)";
      g.fillText(`${label}: swap`, x0 + (sizes.length - 1) * gap + 190, TRAY_Y);
      g.restore();
    }
  }

  private drawLantern(g: CanvasRenderingContext2D): void {
    const a = this.c.art;
    const done = this.solvedAt >= 0 ? clamp((this.time - this.solvedAt) / WIN_SPIN_S, 0, 1) : 0;
    const light = clamp((this.c.cleared + done) / this.c.levels, 0, 1);
    const x = 1832, y = 948, h = 220;
    if (light > 0.02) {
      g.save();
      g.globalCompositeOperation = "lighter";
      g.globalAlpha = light * 0.8;
      g.drawImage(a.warm, x - 160, y - 160, 320, 320);
      g.restore();
    }
    drawCentred(g, a.lanternStopped, x, y, h, { alpha: 1 - light });
    drawCentred(g, a.lanternLit, x, y, h, { alpha: light });
  }
}

/** The same picture through a CSS filter, made once at load (never per frame). */
function tint(img: Img, filter: string): HTMLCanvasElement {
  const c = canvas(img.width, img.height);
  const g = c.getContext("2d")!;
  g.filter = filter;
  g.drawImage(img, 0, 0);
  return c;
}

function standIn(w: number, h: number, colour: string): HTMLCanvasElement {
  const c = canvas(w, h);
  const g = c.getContext("2d")!;
  g.fillStyle = colour;
  g.fillRect(0, 0, w, h);
  return c;
}

/** A plain brass gear drawn in code, for when a picture is missing. */
function codeGear(z: Size): HTMLCanvasElement {
  const c = canvas(518, 518), g = c.getContext("2d")!, r = ART_OUTER[z], teeth = [8, 14, 20][z];
  g.translate(259, 259);
  g.fillStyle = "#c9993f";
  g.beginPath();
  for (let k = 0; k < teeth * 2; k++) {
    const t = (k / (teeth * 2)) * Math.PI * 2, rr = k % 2 ? r * 0.84 : r;
    g.lineTo(Math.cos(t) * rr, Math.sin(t) * rr);
  }
  g.closePath();
  g.fill();
  g.fillStyle = "#7a5a22";
  g.beginPath();
  g.arc(0, 0, r * 0.3, 0, Math.PI * 2);
  g.fill();
  return c;
}

export const gearFit: MinigameDef<Art> = {
  id: "gear_fit",
  title: "Gear Fit",
  place: "The Clocktower · Dad",
  levels: BOARDS.length,
  storyLevels: STORY_BOARDS,
  touchPad: "stickFaces",
  levelName: (i) => `Wall ${i + 1}`,
  goal: (i) => (BOARDS[i] ? `${BOARDS[i].name}. ${BOARDS[i].goal}` : "Hang gears so the drive wheel turns the clock hands."),
  hint: (i) =>
    i >= 5
      ? "Every gear turns the next one the other way. Two big gears corner to corner turn a train around."
      : "Medium gears mesh side by side. A small gear meshes with a medium one above or below it, or a big one beside it.",
  controls: (i) => [
    ["✚", "choose a peg"],
    ["A", "hang a gear, or take it back"],
    ...((BOARDS[i] && (BOARDS[i].tray ?? [1, 1, 1]).filter((n) => n > 0).length > 1 ? [["X", "swap gear size"]] : []) as [string, string][]),
    ["Y", "clear the wall"],
    ...((i < 4 ? [["B", "a hint, in easy mode"]] : []) as [string, string][]),
  ],
  doneText: "Every clock in the tower is ticking again!",
  music: ["clocktower", "game_gear_fit_2"],

  async load(image) {
    const [wall, backdrop, small, medium, large, hands, stopped, lit] = await Promise.all([
      image("minigames/gear_fit/pegboard"),
      image("minigames/clocktower/interior"),
      image("minigames/gear_fit/gear_small"),
      image("minigames/gear_fit/gear_medium"),
      image("minigames/gear_fit/gear_large"),
      image("minigames/gear_fit/clock_hands"),
      image("minigames/shared/lantern_time_stopped"),
      image("minigames/shared/lantern_time_lit"),
    ]);
    const gears = [small, medium, large].map((img, z) => img ?? codeGear(z as Size));
    const icon = canvas(64, 64);
    icon.getContext("2d")!.drawImage(gears[1], 0, 0, 64, 64);
    return {
      wall: wall ?? standIn(1920, 1080, "#6a4526"),
      backdrop: backdrop ?? standIn(1920, 1080, "#3a2a18"),
      gears,
      shadows: gears.map((img) => tint(img, "brightness(0) blur(6px)")),
      stuckGears: gears.map((img) => tint(img, "brightness(0.6) sepia(0.5) saturate(0.7)")),
      driveGears: gears.map((img) => tint(img, "sepia(0.7) hue-rotate(-28deg) saturate(2.4) brightness(0.92)")),
      hands,
      lanternStopped: stopped ? trimmed(stopped) : standIn(120, 240, "#8a7a5a"),
      lanternLit: lit ? trimmed(lit) : standIn(120, 240, "#f0d08a"),
      spark: twinkle("255,214,130"),
      red: softLight("rgba(235,70,50,0.9)", 128),
      ember: softLight("rgba(255,120,60,0.9)", 128),
      warm: softLight("rgba(255,200,120,0.85)", 128),
      shard: shard(),
      shardGlow: softLight("rgba(255,240,190,0.9)", 128),
      vignette: vignette(0.35),
      clips: await loadClips(image, ["ring_gold", "clock", "firework_gold"]),
      icon: icon.toDataURL(),
    };
  },

  level: (context) => new Wall(context),
};
