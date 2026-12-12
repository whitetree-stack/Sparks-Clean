// The Climb (Region 2, Ironwood Valley). The trees are electrified outside, so the boys climb up INSIDE a hollow
// metal trunk. Press L1 and R1 in turn to pull up hand over hand; ◀ ▶ moves across to another column of handholds.
// Some holds have broken off, some crackle with the current leaking through the bark, and metal spiders crawl out of
// the crevices. A flashes your light (Henry's lantern, Tristan's Sparkfire Cutter) and sends them scuttling home.
// Glowing moss on some holds refills the light. Each stretch ends at a ledge where the other brother takes over.

import { SpiderRig, type SpiderArt } from "../rig/spider";
import { spiderDef } from "../rig/spiderDef";
import { canvas, clamp, damp, easeInOut, easeOut, H, lerp, Particles, pick, rand, shard, softLight, trimmed, twinkle, W, type Img } from "../framework/draw";
import type { Input } from "../framework/input";
import type { Hud, Level, LevelContext, MinigameDef, Player } from "../framework/types";

const ROW = 150; // px between rows of holds
const LANES = [700, 960, 1220];
const HANDS_ON_SCREEN = 560; // where the climber's hands sit on screen, so there is room to see ahead

/** How each stretch plays. Easy mode: no sparks, slower spiders, more hearts, and the light refills itself. */
const STRETCHES = [
  { rows: 18, gap: 0.3, double: 0, spark: 0, spiders: 1, creep: 0, period: 3 },
  { rows: 22, gap: 0.32, double: 0, spark: 0.12, spiders: 2, creep: 0, period: 3 },
  { rows: 26, gap: 0.34, double: 0.1, spark: 0.15, spiders: 2, creep: 2.6, period: 2.8 },
  { rows: 28, gap: 0.36, double: 0.14, spark: 0.18, spiders: 3, creep: 2.3, period: 2.7 },
  { rows: 32, gap: 0.38, double: 0.18, spark: 0.2, spiders: 4, creep: 2, period: 2.5 },
  { rows: 36, gap: 0.4, double: 0.22, spark: 0.22, spiders: 5, creep: 1.7, period: 2.3 },
];

type Cell = "hold" | "gap" | "spark";

interface Art {
  climber: Record<Player, Img>;
  wall: HTMLCanvasElement;
  shade: HTMLCanvasElement;
  knots: HTMLCanvasElement[];
  broken: HTMLCanvasElement;
  scorch: HTMLCanvasElement;
  crevice: HTMLCanvasElement;
  ledge: HTMLCanvasElement;
  spider: SpiderArt | null;
  spiderStill: Img | null;
  light: HTMLCanvasElement;
  warm: HTMLCanvasElement;
  cool: HTMLCanvasElement;
  arcGlow: HTMLCanvasElement;
  moss: HTMLCanvasElement;
  emberWarm: HTMLCanvasElement;
  emberCool: HTMLCanvasElement;
  rust: HTMLCanvasElement;
  shard: HTMLCanvasElement;
  shardGlow: HTMLCanvasElement;
  red: HTMLCanvasElement;
}

// --- the inside of the trunk, painted once --------------------------------------------------------------------------

/** Twisted metal strands running up the inner wall. Every curve repeats over the picture's height, so it tiles. */
function paintWall(): HTMLCanvasElement {
  const c = canvas(W, H);
  const g = c.getContext("2d")!;
  g.fillStyle = "#17130f";
  g.fillRect(0, 0, W, H);
  const strand = (x0: number, width: number, light: number, hue: number, k: number, amp: number, phase: number) => {
    const path = (dx: number) => {
      g.beginPath();
      for (let y = -20; y <= H + 20; y += 12) {
        const x = x0 + dx + amp * Math.sin((y / H) * Math.PI * 2 * k + phase) + amp * 0.3 * Math.sin((y / H) * Math.PI * 2 * (k + 2) + phase * 2);
        if (y === -20) g.moveTo(x, y);
        else g.lineTo(x, y);
      }
    };
    g.lineCap = "round";
    g.lineWidth = width + 6;
    g.strokeStyle = "rgba(0,0,0,0.55)";
    path(width * 0.18);
    g.stroke();
    g.lineWidth = width;
    g.strokeStyle = `hsl(${hue},${rand(12, 22)}%,${light}%)`;
    path(0);
    g.stroke();
    g.lineWidth = Math.max(1.5, width * 0.22);
    g.strokeStyle = `hsla(${hue + 8},30%,${light + 22}%,0.35)`;
    path(-width * 0.25);
    g.stroke();
  };
  for (let i = 0; i < 170; i++) {
    strand(rand(-40, W + 40), rand(10, 34), rand(12, 27), rand(22, 34), pick([1, 1, 2, 3]), rand(8, 50), rand(0, 6.28));
  }
  // Rust and green-gold patina in patches (drawn twice where they cross the edge, to keep the tiling).
  for (let i = 0; i < 26; i++) {
    const x = rand(0, W), y = rand(0, H), r = rand(60, 220);
    const colour = Math.random() < 0.6 ? "120,62,26" : "70,96,64";
    for (const oy of [-H, 0, H]) {
      const grad = g.createRadialGradient(x, y + oy, 0, x, y + oy, r);
      grad.addColorStop(0, `rgba(${colour},${rand(0.12, 0.25)})`);
      grad.addColorStop(1, `rgba(${colour},0)`);
      g.fillStyle = grad;
      g.fillRect(x - r, y + oy - r, r * 2, r * 2);
    }
  }
  for (let i = 0; i < 9000; i++) {
    g.fillStyle = `rgba(${Math.random() < 0.5 ? "0,0,0" : "255,220,170"},${rand(0.03, 0.1)})`;
    g.fillRect(rand(0, W), rand(0, H), rand(1, 3), rand(1, 5));
  }
  return c;
}

/** The trunk is round: its sides fall away into shadow. Drawn over the wall, fixed to the screen. */
function paintShade(): HTMLCanvasElement {
  const c = canvas(W, H);
  const g = c.getContext("2d")!;
  const grad = g.createLinearGradient(0, 0, W, 0);
  grad.addColorStop(0, "rgba(3,2,1,0.97)");
  grad.addColorStop(0.17, "rgba(3,2,1,0.75)");
  grad.addColorStop(0.32, "rgba(3,2,1,0.12)");
  grad.addColorStop(0.5, "rgba(3,2,1,0)");
  grad.addColorStop(0.68, "rgba(3,2,1,0.12)");
  grad.addColorStop(0.83, "rgba(3,2,1,0.75)");
  grad.addColorStop(1, "rgba(3,2,1,0.97)");
  g.fillStyle = grad;
  g.fillRect(0, 0, W, H);
  return c;
}

/** A knot of metal grown out of the wall: something to hold on to. */
function paintKnot(seed: number): HTMLCanvasElement {
  const c = canvas(170, 120);
  const g = c.getContext("2d")!;
  g.save();
  g.filter = "blur(7px)";
  g.fillStyle = "rgba(0,0,0,0.75)";
  g.beginPath();
  g.ellipse(88, 74, 64, 26, 0, 0, Math.PI * 2);
  g.fill();
  g.restore();
  const lumps = 3 + (seed % 2);
  for (let i = 0; i < lumps; i++) {
    const x = 85 + (i - (lumps - 1) / 2) * 26 + rand(-6, 6), y = 56 + rand(-6, 6), rx = rand(26, 38), ry = rand(18, 26);
    const grad = g.createRadialGradient(x - rx * 0.3, y - ry * 0.5, 2, x, y, rx * 1.1);
    grad.addColorStop(0, "#e2c08a");
    grad.addColorStop(0.18, "#9a7a52");
    grad.addColorStop(0.55, "#4a3b2c");
    grad.addColorStop(0.9, "#1e1812");
    grad.addColorStop(1, "#0d0a07");
    g.fillStyle = grad;
    g.beginPath();
    g.ellipse(x, y, rx, ry, rand(-0.3, 0.3), 0, Math.PI * 2);
    g.fill();
  }
  // worn bright where hands have held it
  g.globalCompositeOperation = "lighter";
  g.strokeStyle = "rgba(255,225,170,0.5)";
  g.lineWidth = 2.5;
  g.beginPath();
  g.ellipse(85, 50, 50, 16, 0, Math.PI * 1.1, Math.PI * 1.9);
  g.stroke();
  return c;
}

/** Where a hold has snapped off: a jagged stump with a bright broken edge, so the gap reads at a glance. */
function paintBroken(): HTMLCanvasElement {
  const c = canvas(170, 120);
  const g = c.getContext("2d")!;
  const grad = g.createRadialGradient(85, 66, 2, 85, 66, 46);
  grad.addColorStop(0, "#050302");
  grad.addColorStop(0.55, "#1a120b");
  grad.addColorStop(1, "rgba(26,18,11,0)");
  g.fillStyle = grad;
  g.beginPath();
  g.ellipse(85, 66, 46, 26, 0, 0, Math.PI * 2);
  g.fill();
  // the stump: a low ring of torn metal
  const pts = [[50, 70], [56, 56], [64, 64], [72, 50], [80, 60], [88, 46], [96, 58], [104, 50], [112, 62], [120, 70]];
  g.fillStyle = "#3a2f25";
  g.beginPath();
  pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.lineTo(118, 78);
  g.quadraticCurveTo(85, 90, 52, 78);
  g.closePath();
  g.fill();
  g.strokeStyle = "rgba(230,190,140,0.75)";
  g.lineWidth = 2.5;
  g.beginPath();
  pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.stroke();
  return c;
}

/** The darkness's holes: bright across most of the circle, then a soft edge. */
function holeLight(): HTMLCanvasElement {
  const c = canvas(256, 256);
  const g = c.getContext("2d")!;
  const grad = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  grad.addColorStop(0, "rgba(255,255,255,1)");
  grad.addColorStop(0.4, "rgba(255,255,255,0.92)");
  grad.addColorStop(0.72, "rgba(255,255,255,0.45)");
  grad.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = grad;
  g.fillRect(0, 0, 256, 256);
  return c;
}

/** A hold that the current has reached: scorched, with a crack where the light leaks through. */
function paintScorch(): HTMLCanvasElement {
  const c = canvas(200, 140);
  const g = c.getContext("2d")!;
  const grad = g.createRadialGradient(100, 70, 4, 100, 70, 90);
  grad.addColorStop(0, "rgba(8,10,16,0.95)");
  grad.addColorStop(0.6, "rgba(20,18,22,0.6)");
  grad.addColorStop(1, "rgba(20,18,22,0)");
  g.fillStyle = grad;
  g.fillRect(0, 0, 200, 140);
  g.strokeStyle = "rgba(150,200,255,0.55)";
  g.lineWidth = 3;
  g.beginPath();
  let x = 30, y = 74;
  g.moveTo(x, y);
  while (x < 170) {
    x += rand(10, 22);
    y = 70 + rand(-14, 14);
    g.lineTo(x, y);
  }
  g.stroke();
  return c;
}

/** A dark split in the wall where a spider hides. */
function paintCrevice(): HTMLCanvasElement {
  const c = canvas(150, 220);
  const g = c.getContext("2d")!;
  g.fillStyle = "rgba(0,0,0,0.6)";
  g.beginPath();
  g.ellipse(75, 112, 56, 96, 0, 0, Math.PI * 2);
  g.fill();
  const grad = g.createRadialGradient(75, 110, 4, 75, 110, 70);
  grad.addColorStop(0, "#000");
  grad.addColorStop(1, "rgba(0,0,0,0)");
  g.fillStyle = grad;
  g.beginPath();
  g.moveTo(75, 14);
  g.bezierCurveTo(118, 70, 112, 160, 75, 206);
  g.bezierCurveTo(36, 160, 32, 70, 75, 14);
  g.fill();
  g.strokeStyle = "rgba(190,140,90,0.28)";
  g.lineWidth = 3;
  g.beginPath();
  g.moveTo(75, 14);
  g.bezierCurveTo(118, 70, 112, 160, 75, 206);
  g.stroke();
  return c;
}

/** The ledge at the top of a stretch: a great root grown across the hollow. */
function paintLedge(): HTMLCanvasElement {
  const c = canvas(1100, 200);
  const g = c.getContext("2d")!;
  g.save();
  g.filter = "blur(14px)";
  g.fillStyle = "rgba(0,0,0,0.8)";
  g.fillRect(40, 110, 1020, 60);
  g.restore();
  for (let i = 0; i < 9; i++) {
    const y = 70 + i * 9 + rand(-4, 4);
    const grad = g.createLinearGradient(0, y - 20, 0, y + 20);
    grad.addColorStop(0, "#9c7448");
    grad.addColorStop(0.5, "#4a321c");
    grad.addColorStop(1, "#1d130b");
    g.strokeStyle = grad;
    g.lineCap = "round";
    g.lineWidth = rand(18, 30);
    g.beginPath();
    g.moveTo(20, y + rand(-10, 10));
    g.bezierCurveTo(300, y + rand(-20, 20), 800, y + rand(-20, 20), 1080, y + rand(-10, 10));
    g.stroke();
  }
  g.globalCompositeOperation = "lighter";
  g.strokeStyle = "rgba(255,220,160,0.4)";
  g.lineWidth = 4;
  g.beginPath();
  g.moveTo(40, 62);
  g.bezierCurveTo(300, 52, 800, 56, 1060, 64);
  g.stroke();
  return c;
}

function standIn(w: number, h: number, colour: string, label: string): HTMLCanvasElement {
  const c = canvas(w, h);
  const g = c.getContext("2d")!;
  g.fillStyle = colour;
  g.beginPath();
  g.roundRect(4, 4, w - 8, h - 8, 30);
  g.fill();
  g.fillStyle = "rgba(255,255,255,0.85)";
  g.font = `bold ${Math.round(w / 6)}px Georgia`;
  g.textAlign = "center";
  g.fillText(label, w / 2, h / 2);
  return c;
}

// --- one stretch -----------------------------------------------------------------------------------------------------

type SpiderState = "lurk" | "out" | "flee" | "gone";

interface Spider {
  rig: SpiderRig | null;
  state: SpiderState;
  lane: number;
  row: number;
  crevice: { x: number; y: number };
  /** Seconds until it creeps down a row (creeping stretches only). */
  creepIn: number;
  /** How long it has been right above the climber. */
  close: number;
  striking: boolean;
  bit: boolean;
  blink: number;
  /** A still spider picture stands in when the rig parts are missing: its bob and dash are done here. */
  lunge: number;
}

type Mode = "hang" | "climb" | "shift" | "slide" | "wobble" | "blocked" | "top";

const rowY = (row: number) => -row * ROW;

class Stretch implements Level {
  state: Level["state"] = "playing";
  shards = 0;
  hud: Hud;

  private cfg: (typeof STRETCHES)[number];
  private cells: Cell[][] = [];
  private phase: number[][] = [];
  private knot: number[][] = [];
  private moss = new Set<string>();
  private shardCell: { lane: number; row: number } | null = null;
  private spiders: Spider[] = [];
  private top: number;

  // the climber
  private lane = 1;
  private row = 0;
  private best = 0;
  private mode: Mode = "hang";
  private modeT = 0;
  private from = { x: LANES[1], y: 0 };
  private to = { x: LANES[1], y: 0 };
  private x = LANES[1];
  private y = 0;
  private hand: "l1" | "r1" | null = null;
  private queued: "l1" | "r1" | "left" | "right" | null = null;
  private swing = 0;
  private swingV = 0;
  private tilt = 0;
  private stretchK = 0;
  private hurt = 0;
  private safe = 0;

  private hearts: number;
  private mistakes = 0;
  private charges: number;
  private refill = 0;
  private flash = 0;
  private flashMax = 0;
  private camY = 0;
  private time = 0;
  private shake = 0;
  private fx = new Particles();
  private arcs = new Map<string, { pts: [number, number][]; t: number }>();
  private dark = canvas(W / 2, H / 2);

  constructor(private c: LevelContext<Art>) {
    this.cfg = STRETCHES[Math.min(c.level, STRETCHES.length - 1)];
    this.top = this.cfg.rows;
    this.hearts = c.easy ? 5 : 3;
    this.charges = c.easy ? 3 : 2;
    this.build();
    this.y = rowY(0);
    this.from = this.to = { x: this.x, y: this.y };
    this.camY = this.y - HANDS_ON_SCREEN;
    this.hud = { hearts: this.hearts, heartsMax: this.hearts, progress: 0, goal: this.top, icons: [], active: -1, note: "" };
    this.updateHud();
  }

  private get light(): "lantern" | "cutter" {
    return this.c.player === "henry" ? "lantern" : "cutter";
  }

  // --- the layout ----------------------------------------------------------------------------------------------------

  private build(): void {
    const cfg = this.cfg;
    const sparks = this.c.easy ? 0 : cfg.spark;
    let reach = new Set([0, 1, 2]);
    for (let r = 0; r < this.top; r++) {
      let row: Cell[] = ["hold", "hold", "hold"];
      if (r >= 3) {
        for (let tries = 0; tries < 30; tries++) {
          row = ["hold", "hold", "hold"];
          if (Math.random() < cfg.gap) row[Math.floor(rand(0, 3))] = "gap";
          if (Math.random() < cfg.double) row[Math.floor(rand(0, 3))] = "gap";
          for (let l = 0; l < 3; l++) if (row[l] === "hold" && Math.random() < sparks) row[l] = "spark";
          // never a row the climber can't get through, and never only sparks to climb on
          const next = this.reachable(reach, row);
          if (next.size && [...next].some((l) => row[l] === "hold")) break;
          row = ["hold", "hold", "hold"];
        }
      }
      reach = r === 0 ? new Set([0, 1, 2]) : this.reachable(reach, row);
      this.cells.push(row);
      this.phase.push(row.map(() => rand(0, cfg.period)));
      this.knot.push(row.map(() => Math.floor(rand(0, 3))));
    }
    // Spiders guard rows spread up the stretch, on a hold in a column the climber can reach.
    const holdsAt = (r: number) => [0, 1, 2].filter((l) => this.cells[r][l] === "hold");
    for (let i = 0; i < cfg.spiders; i++) {
      const r = Math.round(lerp(6, this.top - 3, cfg.spiders === 1 ? 0.5 : i / (cfg.spiders - 1)));
      const lanes = holdsAt(r);
      if (!lanes.length) continue;
      const lane = pick(lanes);
      const cx = lane === 0 ? 470 : lane === 2 ? 1450 : pick([830, 1090]);
      this.spiders.push({
        rig: null, state: "lurk", lane, row: r, crevice: { x: cx, y: rowY(r + 0.5) }, creepIn: cfg.creep, close: 0,
        striking: false, bit: false, blink: rand(0, 4), lunge: 0,
      });
    }
    // Glowing moss refills the light; one light shard sits out on a side branch.
    const used = new Set(this.spiders.map((s) => `${s.lane},${s.row}`));
    const mossCount = 2 + (this.top > 26 ? 1 : 0);
    for (let tries = 0; this.moss.size < mossCount && tries < 200; tries++) {
      const r = Math.floor(rand(4, this.top - 1)), l = Math.floor(rand(0, 3));
      if (this.cells[r][l] === "hold" && !used.has(`${l},${r}`)) this.moss.add(`${l},${r}`);
    }
    for (let tries = 0; tries < 200; tries++) {
      const r = Math.floor(rand(this.top * 0.35, this.top * 0.75)), l = pick([0, 2]);
      if (this.cells[r][l] === "hold" && !used.has(`${l},${r}`) && !this.moss.has(`${l},${r}`)) {
        this.shardCell = { lane: l, row: r };
        break;
      }
    }
  }

  /** Columns reachable on a new row, from the columns reachable on the row below. */
  private reachable(below: Set<number>, row: Cell[]): Set<number> {
    const out = new Set([...below].filter((l) => row[l] !== "gap"));
    for (let pass = 0; pass < 2; pass++) for (const l of [...out]) for (const n of [l - 1, l + 1]) if (n >= 0 && n < 3 && row[n] !== "gap") out.add(n);
    return out;
  }

  private cell(lane: number, row: number): Cell {
    if (row >= this.top) return "hold";
    return this.cells[row]?.[lane] ?? "hold";
  }

  /** A sparking hold: 0 quiet, 1 warning crackle, 2 live. */
  private spark(lane: number, row: number): number {
    if (this.cell(lane, row) !== "spark") return 0;
    const p = this.cfg.period;
    const u = (this.time + this.phase[row][lane]) % p;
    return u > p - 0.75 ? 2 : u > p - 1.4 ? 1 : 0;
  }

  private spiderAt(lane: number, row: number): Spider | undefined {
    return this.spiders.find((s) => s.state === "out" && s.lane === lane && s.row === row);
  }

  // --- update --------------------------------------------------------------------------------------------------------

  update(dt: number, input: Input): void {
    this.time += dt;
    this.modeT += dt;
    this.safe = Math.max(0, this.safe - dt);
    this.hurt = Math.max(0, this.hurt - dt * 1.6);
    this.shake = Math.max(0, this.shake - dt * 3);
    this.flash = Math.max(0, this.flash - dt);
    const playing = this.state === "playing";

    if (playing) {
      if (input.pressed("l1")) this.queued = "l1";
      else if (input.pressed("r1")) this.queued = "r1";
      else if (input.pressed("left")) this.queued = "left";
      else if (input.pressed("right")) this.queued = "right";
      if (input.pressed("a")) this.flashLight();
      if (this.c.easy && this.charges < 3) {
        this.refill += dt;
        if (this.refill > 7) [this.refill, this.charges] = [0, this.charges + 1];
      }
    }
    this.stepClimber(dt, playing);
    this.stepSpiders(dt);
    this.stepSparks(dt);

    // The camera keeps the hands at the same height, easing so a slide reads as a fall.
    const goal = this.y - HANDS_ON_SCREEN;
    this.camY = damp(this.camY, goal, this.mode === "slide" ? 5 : 9, dt);
    this.fx.update(dt);
    this.updateHud();
  }

  private updateHud(): void {
    this.hud.hearts = this.hearts;
    this.hud.progress = this.best;
    const dots = "●".repeat(this.charges) + "○".repeat(Math.max(0, 3 - this.charges));
    this.hud.note = `${this.light === "lantern" ? "Lantern" : "Cutter"} ${dots}`;
  }

  private stepClimber(dt: number, playing: boolean): void {
    // The body hangs from the hands and swings like a pendulum.
    this.swingV += (-this.swing * 38 - this.swingV * 4.2) * dt;
    this.swing += this.swingV * dt;
    this.tilt = damp(this.tilt, 0, 6, dt);
    this.stretchK = damp(this.stretchK, 0, 7, dt);

    const tween = (dur: number, ease = easeOut) => {
      const k = ease(Math.min(1, this.modeT / dur));
      this.x = lerp(this.from.x, this.to.x, k);
      this.y = lerp(this.from.y, this.to.y, k);
      return this.modeT >= dur;
    };

    switch (this.mode) {
      case "hang":
        if (playing && this.queued) {
          const q = this.queued;
          this.queued = null;
          if (q === "left" || q === "right") this.shift(q === "left" ? -1 : 1);
          else this.reach(q);
        }
        if (playing && this.spark(this.lane, this.row) === 2 && this.safe <= 0) this.hit("spark");
        break;
      case "climb":
        if (tween(this.c.easy ? 0.2 : 0.17)) this.arrive();
        break;
      case "shift":
        if (tween(0.2, easeInOut)) this.arrive();
        break;
      case "slide":
        if (tween(0.55, easeInOut)) {
          this.mode = "hang";
          this.modeT = 0;
          this.swingV += rand(-3, 3);
          this.c.sfx.thud(0.4);
          if (this.hearts <= 0) this.state = "lost";
        } else if (Math.random() < dt * 30) {
          this.fx.add({ x: this.x + rand(-60, 60), y: this.y + rand(-10, 30), vx: rand(-90, 90), vy: rand(-200, -60), img: this.c.art.emberWarm, size: rand(14, 26), life: rand(0.3, 0.6), gravity: 900 });
        }
        break;
      case "wobble":
        this.x = this.to.x + Math.sin(this.modeT * 40) * 8 * (1 - this.modeT / 0.45);
        if (this.modeT > 0.45) {
          this.x = this.to.x;
          this.mode = "hang";
          this.modeT = 0;
        }
        break;
      case "blocked":
        if (this.modeT > 2.2) [this.mode, this.modeT] = ["hang", 0]; // the spider gave up
        break;
      case "top":
        if (tween(0.8, easeInOut) && this.state === "playing") {
          this.state = "won";
          this.fx.burst(this.x, rowY(this.top) - 40, this.c.art.emberWarm, { count: 30, speed: 520, size: 34, life: 1, gravity: 300 });
        }
        break;
    }
  }

  /** L1 or R1: pull up to the next hold, if this is the other hand from last time. */
  private reach(hand: "l1" | "r1"): void {
    const sfx = this.c.sfx;
    if (this.hand === hand) {
      // Same hand twice: it just re-grips. The body sways to show it.
      this.swingV += (hand === "l1" ? -1 : 1) * 2.2;
      sfx.pop(0.08);
      return;
    }
    this.hand = hand;
    const next = this.row + 1;
    if (next >= this.top) {
      this.go("top", this.x, rowY(this.top) - 280); // up and over: standing on the ledge
      this.best = this.top;
      sfx.chime(10, { gain: 0.3 });
      return;
    }
    const spider = this.spiderAt(this.lane, next);
    if (spider) {
      this.strike(spider);
      this.mode = "blocked";
      this.modeT = 0;
      this.swingV += (hand === "l1" ? -1 : 1) * 3;
      return;
    }
    const kind = this.cell(this.lane, next);
    if (kind === "gap") {
      // Nothing there: the hand closes on air.
      this.mistakes++;
      sfx.oops();
      this.swingV += (hand === "l1" ? -1 : 1) * 6;
      this.fx.burst(this.x, rowY(next), this.c.art.rust, { count: 10, speed: 160, size: 16, life: 0.8, gravity: 700 });
      if (this.c.easy) {
        this.to = { x: LANES[this.lane], y: this.y };
        [this.mode, this.modeT] = ["wobble", 0];
      } else this.slide(2);
      return;
    }
    this.go("climb", LANES[this.lane], rowY(next));
    this.row = next;
    this.best = Math.max(this.best, this.row);
    this.tilt = hand === "l1" ? -0.07 : 0.07;
    this.stretchK = 1;
    this.swingV += (hand === "l1" ? 1 : -1) * 1.4;
    sfx.chime(Math.min(4 + Math.floor(this.row / 3), 12), { gain: 0.1, length: 0.35 });
    sfx.thud(0.18);
    for (let i = 0; i < 4; i++) this.fx.add({ x: this.x + rand(-40, 40), y: rowY(next) + 10, vx: rand(-40, 40), vy: rand(20, 80), img: this.c.art.rust, size: rand(6, 12), life: rand(0.6, 1.1), gravity: 600, additive: false });
  }

  /** ◀ ▶: move across to the hold beside, if there is one. */
  private shift(dir: number): void {
    const lane = this.lane + dir;
    if (lane < 0 || lane > 2 || this.cell(lane, this.row) === "gap" || this.spiderAt(lane, this.row)) {
      this.swingV += dir * 2;
      this.c.sfx.pop(0.06);
      return;
    }
    this.lane = lane;
    this.go("shift", LANES[lane], this.y);
    this.tilt = dir * 0.14;
    this.swingV -= dir * 3;
    this.c.sfx.whoosh({ gain: 0.05, length: 0.2, from: 500, to: 900 });
  }

  private go(mode: Mode, x: number, y: number): void {
    this.mode = mode;
    this.modeT = 0;
    this.from = { x: this.x, y: this.y };
    this.to = { x, y };
  }

  /** Settled on a new hold: pick up what is there. */
  private arrive(): void {
    this.mode = "hang";
    this.modeT = 0;
    const key = `${this.lane},${this.row}`;
    const a = this.c.art;
    if (this.moss.has(key)) {
      this.moss.delete(key);
      this.charges = Math.min(3, this.charges + 1);
      this.c.sfx.chime(7, { gain: 0.25 });
      this.fx.burst(this.x, this.y, this.light === "lantern" ? a.emberWarm : a.emberCool, { count: 14, speed: 260, size: 26, life: 0.7, gravity: -60 });
    }
    if (this.shardCell && this.shardCell.lane === this.lane && this.shardCell.row === this.row && !this.shards) {
      this.shards = 1;
      this.c.sfx.fanfare();
      this.fx.burst(this.shardX(), this.y - 70, a.shard, { count: 8, speed: 260, size: 40, life: 0.9, gravity: 100 });
    }
    if (this.spark(this.lane, this.row) === 2 && this.safe <= 0) this.hit("spark");
  }

  private shardX(): number {
    return this.shardCell ? LANES[this.shardCell.lane] + (this.shardCell.lane === 0 ? -170 : 170) : 0;
  }

  private slide(rows: number): void {
    const to = Math.max(0, this.row - rows);
    this.row = to;
    this.hand = null;
    this.go("slide", LANES[this.lane], rowY(to));
    this.shake = 0.6;
  }

  private hit(what: "spark" | "spider"): void {
    if (this.safe > 0 || this.state !== "playing") return;
    this.hearts--;
    this.mistakes++;
    this.hurt = 1;
    this.safe = 1.6;
    this.c.sfx.oops();
    if (what === "spark") {
      this.c.sfx.crackle(0.35);
      this.fx.burst(this.x, this.y, this.c.art.emberCool, { count: 22, speed: 500, size: 26, life: 0.5, gravity: 300 });
    }
    // Easy mode: a jolt, no slide. Otherwise down two holds.
    if (this.c.easy && this.hearts > 0) {
      this.to = { x: LANES[this.lane], y: this.y };
      [this.mode, this.modeT] = ["wobble", 0];
    } else this.slide(2);
  }

  // --- the light -----------------------------------------------------------------------------------------------------

  private flashLight(): void {
    const sfx = this.c.sfx;
    if (this.charges <= 0) {
      sfx.pop(0.08);
      this.flash = 0.15;
      this.flashMax = 0.15;
      return;
    }
    this.charges--;
    this.flash = this.flashMax = 0.7;
    if (this.light === "lantern") sfx.chime(9, { gain: 0.3, length: 1.2 });
    else sfx.whoosh({ gain: 0.25, length: 0.5, from: 600, to: 2600 });
    const a = this.c.art;
    const img = this.light === "lantern" ? a.emberWarm : a.emberCool;
    if (this.light === "lantern") this.fx.burst(this.x, this.y + 80, img, { count: 26, speed: 700, size: 30, life: 0.7, gravity: 0 });
    else for (let i = 0; i < 26; i++) this.fx.add({ x: this.x + rand(-20, 20), y: this.y - 20, vx: rand(-160, 160), vy: rand(-1500, -900), img, size: rand(18, 34), life: rand(0.4, 0.7), drag: 0.3 });
    for (const s of this.spiders) if (s.state === "out" && this.lit(s)) this.scare(s);
  }

  /** Is the spider caught in the flash? The lantern lights all around; the Cutter's beam reaches further up. */
  private lit(s: Spider): boolean {
    const p = this.spiderPos(s);
    const dx = p.x - this.x, dy = p.y - (this.y + 60);
    if (this.light === "lantern") return Math.hypot(dx, dy) < (this.c.easy ? 640 : 560);
    return dy < 80 && dy > -700 && Math.abs(dx) < 230 + 0.35 * -dy;
  }

  private scare(s: Spider): void {
    s.state = "flee";
    s.striking = false;
    if (this.mode === "blocked") [this.mode, this.modeT] = ["hang", 0];
    s.rig?.flinch(this.x, this.y + 60);
    this.c.sfx.crackle(0.12);
  }

  private strike(s: Spider): void {
    if (s.striking) return;
    s.striking = true;
    s.bit = false;
    s.lunge = 0;
    if (s.rig) s.rig.lunge(this.x, this.y + 40);
    this.c.sfx.whoosh({ gain: 0.12, length: 0.5, from: 1400, to: 300 });
  }

  // --- spiders -------------------------------------------------------------------------------------------------------

  private spiderPos(s: Spider): { x: number; y: number } {
    if (s.rig) return s.rig.pos;
    return { x: LANES[s.lane], y: rowY(s.row) };
  }

  private stepSpiders(dt: number): void {
    const a = this.c.art;
    const creep = this.cfg.creep * (this.c.easy ? 1.6 : 1);
    for (const s of this.spiders) {
      s.blink += dt;
      if (s.state === "lurk") {
        if (this.state === "playing" && this.row >= s.row - 3) {
          s.state = "out";
          if (a.spider) {
            s.rig = new SpiderRig(a.spider, spiderDef, { x: s.crevice.x, y: s.crevice.y, heading: Math.PI / 2, scale: 0.4 });
            s.rig.onEvent = (e) => {
              if (e === "impact" && s.striking) s.bit = true;
            };
            s.rig.moveTo(LANES[s.lane], rowY(s.row), { style: "skitter" });
          }
          this.c.sfx.crackle(0.08);
        }
        continue;
      }
      s.rig?.update(dt);
      if (s.state === "flee") {
        if (s.rig && !s.rig.busy) s.rig.moveTo(s.crevice.x, s.crevice.y, { style: "skitter" });
        const p = this.spiderPos(s);
        if (!s.rig || Math.hypot(p.x - s.crevice.x, p.y - s.crevice.y) < 30) s.state = "gone";
        continue;
      }
      if (s.state !== "out") continue;
      // Face the climber.
      if (s.rig && !s.rig.busy && !s.rig.moving) s.rig.face(this.x, this.y + 100);
      if (!s.rig && s.striking) {
        s.lunge += dt;
        if (s.lunge > 0.9) s.bit = true;
      }
      if (s.bit) {
        s.bit = false;
        s.striking = false;
        const sameLane = s.lane === this.lane && s.row - this.row <= 1;
        if (sameLane) this.hit("spider");
        if (this.mode === "blocked") [this.mode, this.modeT] = ["hang", 0];
        // Back off up the column after a bite.
        s.row = Math.min(this.top - 1, s.row + 1);
        s.rig?.moveTo(LANES[s.lane], rowY(s.row), { style: "stalk" });
        s.close = 0;
        continue;
      }
      if (s.striking || this.state !== "playing") continue;
      const above = s.lane === this.lane && s.row === this.row + 1;
      s.close = above && this.mode === "hang" ? s.close + dt : 0;
      if (s.close > (this.c.easy ? 2.2 : 1.3)) this.strike(s);
      // Creeping spiders come down the column towards the climber.
      if (creep > 0 && s.row > this.row + 1 && !(s.rig?.moving)) {
        s.creepIn -= dt;
        if (s.creepIn <= 0) {
          s.creepIn = creep * rand(0.8, 1.2);
          const below = s.row - 1;
          if (this.cell(s.lane, below) !== "gap" && !this.spiderAt(s.lane, below)) {
            s.row = below;
            s.rig?.moveTo(LANES[s.lane], rowY(below), { style: "stalk", speed: 110 });
          }
        }
      }
    }
  }

  private stepSparks(dt: number): void {
    // Re-draw the arcs of live sparks now and then, so the lightning flickers.
    const top = Math.floor(-this.camY / ROW) + 2, bottom = Math.max(0, Math.floor(-(this.camY + H) / ROW) - 1);
    for (let r = bottom; r <= Math.min(top, this.top - 1); r++) {
      for (let l = 0; l < 3; l++) {
        const s = this.spark(l, r);
        const key = `${l},${r}`;
        if (!s) {
          this.arcs.delete(key);
          continue;
        }
        const arc = this.arcs.get(key);
        if (!arc || arc.t <= 0) this.arcs.set(key, { pts: this.bolt(LANES[l], rowY(r), s === 2 ? 110 : 60), t: s === 2 ? 0.05 : 0.12 });
        else arc.t -= dt;
        if (s === 2 && Math.random() < dt * 12) {
          this.fx.add({ x: LANES[l] + rand(-50, 50), y: rowY(r) + rand(-20, 20), vx: rand(-200, 200), vy: rand(-250, 50), img: this.c.art.emberCool, size: rand(10, 20), life: rand(0.2, 0.45), gravity: 800 });
        }
      }
    }
    if (this.arcs.size && Math.random() < dt * 3) this.c.sfx.crackle(0.05);
  }

  private bolt(x: number, y: number, reach: number): [number, number][] {
    const pts: [number, number][] = [];
    const n = 7;
    const a = rand(0, Math.PI * 2);
    for (let i = 0; i <= n; i++) {
      const k = i / n;
      pts.push([x + Math.cos(a) * reach * (k - 0.5) * 2 + rand(-14, 14), y + Math.sin(a) * reach * 0.5 * (k - 0.5) * 2 + rand(-14, 14)]);
    }
    return pts;
  }

  stars(): number {
    const slack = this.c.easy ? 2 : 1;
    return this.mistakes === 0 ? 3 : this.mistakes <= slack ? 2 : 1;
  }

  // --- drawing -------------------------------------------------------------------------------------------------------

  draw(g: CanvasRenderingContext2D, dt: number): void {
    if (dt === 0 && this.time === 0) this.camY = this.y - HANDS_ON_SCREEN;
    const a = this.c.art;
    const cam = Math.round(this.camY);
    const shake = this.shake * 12;
    g.save();
    g.translate(rand(-shake, shake), rand(-shake, shake));

    // The wall scrolls a touch slower than the holds, so the hollow has depth.
    const wallY = (((-cam * 0.92) % H) + H) % H;
    g.drawImage(a.wall, 0, wallY - H);
    g.drawImage(a.wall, 0, wallY);

    g.save();
    g.translate(0, -cam);
    const first = Math.max(0, Math.floor(-(cam + H) / ROW) - 1), last = Math.min(this.top, Math.ceil(-cam / ROW) + 1);
    // the ground far below, and the ledge at the top
    if (cam + H > 0) {
      const grad = g.createLinearGradient(0, 120, 0, 600);
      grad.addColorStop(0, "rgba(10,7,4,0)");
      grad.addColorStop(1, "rgba(10,7,4,1)");
      g.fillStyle = grad;
      g.fillRect(0, 120, W, 1200);
    }
    // crevices
    for (const s of this.spiders) {
      if (s.crevice.y < cam - 200 || s.crevice.y > cam + H + 200) continue;
      g.drawImage(a.crevice, s.crevice.x - 75, s.crevice.y - 110);
    }
    // holds
    for (let r = first; r < last && r < this.top; r++) {
      for (let l = 0; l < 3; l++) {
        const x = LANES[l], y = rowY(r);
        const kind = this.cells[r][l];
        if (kind === "gap") g.drawImage(a.broken, x - 85, y - 60);
        else if (kind === "spark") {
          g.drawImage(a.scorch, x - 100, y - 70);
          g.drawImage(a.knots[this.knot[r][l]], x - 85, y - 60);
          g.fillStyle = "rgba(20,30,50,0.45)";
          g.beginPath();
          g.ellipse(x, y - 2, 62, 26, 0, 0, Math.PI * 2);
          g.fill();
        } else g.drawImage(a.knots[this.knot[r][l]], x - 85, y - 60);
      }
    }
    // the side branch with the shard
    if (this.shardCell && !this.shards) {
      const sx = this.shardX(), sy = rowY(this.shardCell.row);
      const dir = this.shardCell.lane === 0 ? -1 : 1;
      g.strokeStyle = "#5b3f26";
      g.lineCap = "round";
      g.lineWidth = 22;
      g.beginPath();
      g.moveTo(LANES[this.shardCell.lane] + dir * 40, sy + 5);
      g.quadraticCurveTo(sx - dir * 40, sy + 15, sx + dir * 30, sy - 10);
      g.stroke();
    }
    // spiders under the climber's light
    for (const s of this.spiders) {
      if (s.state === "out" || s.state === "flee") {
        if (s.rig) {
          s.rig.drawShadows(g);
          s.rig.draw(g);
        } else if (a.spiderStill) this.drawStillSpider(g, s, a.spiderStill);
      }
    }
    this.drawClimber(g);
    // the ledge goes in front, so the climber pulls up over it
    if (last >= this.top) g.drawImage(a.ledge, W / 2 - 550, rowY(this.top) - 60);
    this.fx.draw(g, false);
    g.restore();

    g.drawImage(a.shade, 0, 0);
    this.drawDarkness(g, cam);

    // Things that glow, over the dark.
    g.save();
    g.translate(0, -cam);
    g.globalCompositeOperation = "lighter";
    for (let r = first; r < last && r < this.top; r++) {
      for (let l = 0; l < 3; l++) {
        const key = `${l},${r}`;
        if (this.moss.has(key)) {
          const pulse = 0.7 + 0.3 * Math.sin(this.time * 3 + r);
          g.globalAlpha = pulse;
          g.drawImage(a.moss, LANES[l] - 80, rowY(r) - 50, 160, 100);
        }
        const s = this.spark(l, r);
        const arc = this.arcs.get(key);
        if (s && arc) {
          g.globalAlpha = s === 2 ? 1 : 0.45 + 0.4 * Math.random();
          if (s === 2) g.drawImage(a.arcGlow, LANES[l] - 160, rowY(r) - 110, 320, 220);
          g.strokeStyle = s === 2 ? "rgba(200,230,255,0.95)" : "rgba(150,200,255,0.6)";
          g.lineWidth = s === 2 ? 4 : 2;
          g.beginPath();
          arc.pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
          g.stroke();
        }
      }
    }
    g.globalAlpha = 1;
    if (this.shardCell && !this.shards) {
      const sx = this.shardX(), sy = rowY(this.shardCell.row) - 70 + Math.sin(this.time * 2) * 8;
      g.drawImage(a.shardGlow, sx - 90, sy - 90, 180, 180);
      g.globalCompositeOperation = "source-over";
      g.drawImage(a.shard, sx - 40, sy - 40, 80, 80);
      g.globalCompositeOperation = "lighter";
    }
    // eyes in the crevices before the spiders come out
    for (const s of this.spiders) {
      if (s.state === "lurk" || s.state === "gone") {
        const open = s.state === "lurk" ? (s.blink % 4 < 3.85 ? 1 : 0) : 0;
        if (!open) continue;
        for (const [dx, dy, r] of [[-9, -6, 6], [9, -6, 6], [-17, 4, 4], [17, 4, 4]]) {
          g.globalAlpha = 0.85;
          g.drawImage(a.red, s.crevice.x + dx - r * 3, s.crevice.y + dy - r * 3, r * 6, r * 6);
        }
      } else s.rig?.drawGlow(g);
    }
    g.globalAlpha = 1;
    this.drawFlash(g);
    this.fx.draw(g, true);
    g.restore();

    if (this.hurt > 0) {
      g.globalAlpha = this.hurt * 0.35;
      g.fillStyle = "#7a1010";
      g.fillRect(0, 0, W, H);
      g.globalAlpha = 1;
    }
    g.restore();
  }

  private drawStillSpider(g: CanvasRenderingContext2D, s: Spider, img: Img): void {
    const x = LANES[s.lane], y = rowY(s.row) + (s.striking ? Math.sin(Math.min(1, s.lunge / 0.9) * Math.PI) * 60 : Math.sin(this.time * 3) * 4);
    const h = 170;
    const w = (h * img.width) / img.height;
    g.save();
    g.translate(x, y);
    g.rotate(Math.PI);
    g.drawImage(img, -w / 2, -h / 2, w, h);
    g.restore();
  }

  /** The climber hangs from the hands: the picture is drawn in bands that swing more the lower they are. */
  private drawClimber(g: CanvasRenderingContext2D): void {
    const img = this.c.art.climber[this.c.player];
    const h = this.c.player === "henry" ? 300 : 320;
    const w = (h * img.width) / img.height;
    const reachUp = this.mode === "climb" ? 1 - easeOut(Math.min(1, this.modeT / 0.17)) : 0;
    const stretch = 1 + this.stretchK * 0.06 + reachUp * 0.04;
    const top = this.y - 34;
    if (this.safe > 0 && Math.floor(this.safe * 10) % 2 === 0) g.globalAlpha = 0.55;
    g.save();
    g.translate(this.x, top);
    g.rotate(this.tilt);
    const bands = 14;
    const bh = img.height / bands;
    for (let i = 0; i < bands; i++) {
      const t0 = i / bands;
      const sway = this.swing * 46 * t0 ** 1.4;
      const sy = t0 * h * stretch;
      g.drawImage(img, 0, i * bh, img.width, bh + 1, -w / 2 + sway, sy, w, (h / bands) * stretch + 1);
    }
    g.restore();
    g.globalAlpha = 1;
  }

  /** Dark everywhere except around the climber's light, sparks, moss and the light from the top. */
  private drawDarkness(g: CanvasRenderingContext2D, cam: number): void {
    const a = this.c.art;
    const d = this.dark.getContext("2d")!;
    d.globalCompositeOperation = "source-over";
    d.clearRect(0, 0, W / 2, H / 2);
    d.fillStyle = "rgba(3,3,6,0.88)";
    d.fillRect(0, 0, W / 2, H / 2);
    d.globalCompositeOperation = "destination-out";
    const hole = (x: number, y: number, r: number, alpha = 1, sy = 1) => {
      d.globalAlpha = clamp(alpha, 0, 1);
      d.drawImage(a.light, (x - r) / 2, (y - cam - r * sy) / 2, r, r * sy);
    };
    const lightR = this.c.easy ? 760 : 700;
    hole(this.x, this.y + 80, lightR + Math.sin(this.time * 5) * 10);
    const f = this.flashMax ? this.flash / this.flashMax : 0;
    if (f > 0) {
      if (this.light === "lantern") hole(this.x, this.y + 60, lightR + 900 * easeOut(1 - f), f * 1.2);
      else hole(this.x, this.y - 450, 520, f * 1.3, 2.4);
    }
    for (let r = Math.max(0, Math.floor(-(cam + H) / ROW) - 1); r < Math.min(this.top, Math.ceil(-cam / ROW) + 1); r++) {
      for (let l = 0; l < 3; l++) {
        const s = this.spark(l, r);
        if (s === 2) hole(LANES[l], rowY(r), 420, 0.85);
        else if (s === 1) hole(LANES[l], rowY(r), 200, 0.4);
        if (this.moss.has(`${l},${r}`)) hole(LANES[l], rowY(r), 240, 0.6);
      }
    }
    if (this.shardCell && !this.shards) hole(this.shardX(), rowY(this.shardCell.row) - 70, 260, 0.6);
    // daylight from the opening above the ledge
    const ly = rowY(this.top) - 200;
    if (ly > cam - 1400) hole(W / 2, ly, 1500, 1, 0.8);
    d.globalAlpha = 1;
    g.drawImage(this.dark, 0, 0, W, H);

    // a tint of the climber's own light
    g.save();
    g.globalCompositeOperation = "lighter";
    g.globalAlpha = 0.28;
    const tint = this.light === "lantern" ? a.warm : a.cool;
    g.drawImage(tint, this.x - 420, this.y + 80 - cam - 420, 840, 840);
    if (ly > cam - 1400) {
      g.globalAlpha = 0.35;
      g.drawImage(a.warm, W / 2 - 900, ly - cam - 500, 1800, 900);
    }
    g.restore();
  }

  private drawFlash(g: CanvasRenderingContext2D): void {
    if (this.flash <= 0) return;
    const a = this.c.art;
    const f = this.flash / this.flashMax;
    if (this.light === "lantern") {
      const r = 200 + 900 * easeOut(1 - f);
      g.globalAlpha = f * 0.8;
      g.drawImage(a.warm, this.x - r, this.y + 60 - r, r * 2, r * 2);
      g.strokeStyle = `rgba(255,220,150,${f * 0.6})`;
      g.lineWidth = 10 * f;
      g.beginPath();
      g.arc(this.x, this.y + 60, r * 0.6, 0, Math.PI * 2);
      g.stroke();
    } else {
      // the Cutter's beam: a cone of blue-white light up the column
      g.globalAlpha = f * 0.85;
      const grad = g.createLinearGradient(0, this.y, 0, this.y - 1100);
      grad.addColorStop(0, "rgba(210,235,255,0.9)");
      grad.addColorStop(1, "rgba(120,180,255,0)");
      g.fillStyle = grad;
      g.beginPath();
      g.moveTo(this.x - 30, this.y - 10);
      g.lineTo(this.x + 30, this.y - 10);
      g.lineTo(this.x + 230 + 380, this.y - 1100);
      g.lineTo(this.x - 230 - 380, this.y - 1100);
      g.closePath();
      g.fill();
      g.drawImage(a.cool, this.x - 160, this.y - 170, 320, 320);
    }
    g.globalAlpha = 1;
  }
}

// --- the game ------------------------------------------------------------------------------------------------------

export const climb: MinigameDef<Art> = {
  id: "climb",
  title: "The Climb",
  place: "Ironwood Valley · Uncle Ryan",
  levels: STRETCHES.length,
  levelName: (i) => `Stretch ${i + 1}`,
  goal: (i) =>
    [
      "Climb up inside the hollow tree. Watch for broken holds.",
      "Some holds crackle with lightning. Wait for them to go quiet.",
      "The spiders are creeping down now. Flash your light at them!",
      "Higher and higher. Glowing moss fills up your light.",
      "Nearly at the canopy. Lots of spiders up here.",
      "The last stretch to the top of the tree!",
    ][i] ?? "Climb to the ledge.",
  hint: () => "Press L1, then R1, then L1, one hand after the other. Move across before a broken hold, and flash your light (A) when a spider gets close.",
  controls: () => [
    ["L1 R1", "climb, one hand then the other"],
    ["◀ ▶", "move across"],
    ["A", "flash your light"],
  ],
  doneText: "You made it to the top of the tree!",

  async load(image) {
    const parts = ["head", "fang_l", "fang_r", "abdomen", "abdomen_glow", "upper", "lower", "curled"] as const;
    const [tristan, henry, still, ...spiderParts] = await Promise.all([
      image("minigames/climb/tristan_climb"),
      image("minigames/climb/henry_climb"),
      image("minigames/shared/spider_front"),
      ...parts.map((p) => image(`creatures/spider/${p}`)),
    ]);
    const have = spiderParts.every(Boolean);
    const [head, fangL, fangR, abdomen, abdomenGlow, upper, lower, curled] = spiderParts as Img[];
    const moss = canvas(160, 100);
    {
      const g = moss.getContext("2d")!;
      for (let i = 0; i < 40; i++) {
        const x = rand(30, 130), y = rand(30, 75), r = rand(4, 10);
        const grad = g.createRadialGradient(x, y, 0, x, y, r * 2);
        grad.addColorStop(0, "rgba(190,255,190,0.9)");
        grad.addColorStop(1, "rgba(80,200,140,0)");
        g.fillStyle = grad;
        g.fillRect(x - r * 2, y - r * 2, r * 4, r * 4);
      }
    }
    const rust = canvas(16, 16);
    {
      const g = rust.getContext("2d")!;
      g.fillStyle = "#6b4426";
      g.beginPath();
      g.moveTo(2, 4);
      g.lineTo(14, 2);
      g.lineTo(11, 14);
      g.closePath();
      g.fill();
    }
    return {
      climber: {
        tristan: tristan ? trimmed(tristan) : standIn(220, 340, "#7a1a1a", "Tristan"),
        henry: henry ? trimmed(henry) : standIn(220, 340, "#1f4f8a", "Henry"),
      },
      wall: paintWall(),
      shade: paintShade(),
      knots: [paintKnot(0), paintKnot(1), paintKnot(2)],
      broken: paintBroken(),
      scorch: paintScorch(),
      crevice: paintCrevice(),
      ledge: paintLedge(),
      spider: have ? { head, fangL, fangR, abdomen, abdomenGlow, upper, lower, curled } : null,
      spiderStill: still ? trimmed(still) : null,
      light: holeLight(),
      warm: softLight("rgba(255,190,100,0.8)", 256),
      cool: softLight("rgba(150,200,255,0.8)", 256),
      arcGlow: softLight("rgba(140,190,255,0.7)", 128),
      moss,
      emberWarm: twinkle("255,210,140"),
      emberCool: twinkle("170,215,255"),
      rust,
      shard: shard(),
      shardGlow: softLight("rgba(255,240,190,0.9)", 128),
      red: softLight("rgba(255,50,30,1)", 32),
    };
  },

  level: (context) => new Stretch(context),
};
