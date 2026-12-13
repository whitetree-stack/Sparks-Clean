// The Climb (Region 2, Ironwood Valley). The trees are electrified outside, so the boys climb up INSIDE a hollow
// metal trunk. Press L1 and R1 in turn to pull up hand over hand; ◀ ▶ moves across to another column of handholds,
// ▲ leaps past a broken hold and ▼ climbs back down. Some holds have broken off, some crackle with the current
// leaking through the bark, cracked ones give way if you hang on them, loose scrap rattles down from above, and metal
// spiders crawl out of the crevices. A flashes your light
// (Henry's lantern, Tristan's Sparkfire Cutter) and sends them scuttling home. Glowing moss on some holds refills the
// light. Long stretches have a rest ring halfway that stops a fall. Each stretch ends at a ledge where the other
// brother takes over. The climber is a cutout rig seen from behind (rig/boy.ts), hand over hand.

import { SpiderRig, type SpiderArt } from "../rig/spider";
import { spiderDef } from "../rig/spiderDef";
import { BoyRig, scaleForHeight, type BoyArt, type BoyDef } from "../rig/boy";
import { Callouts, drawBadges, drawPickup, Effects, loadPickups, PICKUPS, type PickupArt, type PickupId } from "./pickups";
import { loadBoy } from "../rig/boyDef";
import { ClimbPlayer, LH, loadClimbArt, RH, type ClimbArt } from "../rig/climbFrames";
import { buildTiles, type TileArt } from "./climbTiles";
import { canvas, clamp, damp, easeBack, easeInOut, easeOut, H, lerp, Particles, pick, rand, shard, softLight, trimmed, twinkle, W, type Img } from "../framework/draw";
import type { Input } from "../framework/input";
import type { Hud, Level, LevelContext, MinigameDef, Player } from "../framework/types";

/** px between rows of holds. The cutout rig crouches with his boots one row below his hands (180); the painted
 * climb goes hand over hand, one row per move, so its rows are as far apart as one move lifts him. */
let ROW = 180;
const ROW_PAINTED = 125;
/** Seconds per painted frame, and how far either side of a hold's middle each hand grips it. */
const FRAME_S = 0.055, GRIP_X = 50;
const LANES = [700, 960, 1220];
const HANDS_ON_SCREEN = 560; // where the climber's hands sit on screen, so there is room to see ahead

/**
 * How each stretch plays. `crumble`: share of cracked holds; `debris`: seconds between pieces of loose scrap falling
 * (0: none); `patterns`: set pieces laid over the random rows. Easy mode: no sparks, slower spiders and scrap, more
 * hearts, longer-lasting cracked holds, and the light refills itself.
 */
const STRETCHES: { rows: number; gap: number; double: number; spark: number; crumble: number; spiders: number; creep: number; period: number; debris: number; patterns: Pattern[] }[] = [
  { rows: 18, gap: 0.28, double: 0, spark: 0, crumble: 0, spiders: 1, creep: 0, period: 3, debris: 0, patterns: ["zigzag"] },
  { rows: 22, gap: 0.3, double: 0, spark: 0.1, crumble: 0.1, spiders: 2, creep: 0, period: 3, debris: 0, patterns: ["crumbleRun", "zigzag"] },
  { rows: 26, gap: 0.3, double: 0.08, spark: 0.12, crumble: 0.1, spiders: 2, creep: 2.6, period: 2.8, debris: 0, patterns: ["sparkWave", "zigzag"] },
  { rows: 28, gap: 0.32, double: 0.1, spark: 0.14, crumble: 0.12, spiders: 3, creep: 2.3, period: 2.7, debris: 7, patterns: ["crumbleRun", "sparkWave"] },
  { rows: 32, gap: 0.34, double: 0.14, spark: 0.16, crumble: 0.14, spiders: 4, creep: 2, period: 2.5, debris: 5.5, patterns: ["zigzag", "sparkWave", "crumbleRun"] },
  { rows: 36, gap: 0.36, double: 0.16, spark: 0.18, crumble: 0.16, spiders: 5, creep: 1.7, period: 2.3, debris: 4.5, patterns: ["sparkWave", "crumbleRun", "zigzag", "sparkWave"] },
];

/**
 * Set pieces: a zigzag of broken holds that makes you cross back and forth; a wave of sparks running up one column that
 * you climb just behind; a column of cracked holds to climb quickly.
 */
type Pattern = "zigzag" | "sparkWave" | "crumbleRun";

type Cell = "hold" | "gap" | "spark" | "crumble";
/** How long a cracked hold bears a climber's weight. */
const CRUMBLE_S = 1.1, CRUMBLE_EASY_S = 1.9;
/** A hand's reach out from the column's middle. */
const HAND_X = 40;
const FOOT_X = 22;

interface Art {
  boys: Record<Player, { art: BoyArt; def: BoyDef }>;
  /** Painted climb poses per boy; a boy without them climbs as the cutout rig. */
  frames: Record<Player, ClimbArt | null>;
  pickups: PickupArt;
  cracked: HTMLCanvasElement[];
  scrap: HTMLCanvasElement;
  ring: HTMLCanvasElement;
  wall: HTMLCanvasElement;
  shade: HTMLCanvasElement;
  knots: HTMLCanvasElement[];
  broken: HTMLCanvasElement;
  scorch: HTMLCanvasElement;
  crevice: HTMLCanvasElement;
  ledge: HTMLCanvasElement;
  spider: SpiderArt | null;
  spiderStill: Img | null;
  /** The interior from Ryan's pixel tile sheets, when they are there (else the painted one above). */
  tiles: TileArt | null;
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

/** A hold with cracks through it: it will give way under a climber who stays. */
function paintCracked(seed: number): HTMLCanvasElement {
  const c = paintKnot(seed);
  const g = c.getContext("2d")!;
  g.lineCap = "round";
  for (const [w, colour] of [[5, "rgba(0,0,0,0.85)"], [1.6, "rgba(240,190,130,0.7)"]] as const) {
    g.strokeStyle = colour;
    g.lineWidth = w;
    g.beginPath();
    g.moveTo(58, 34);
    g.lineTo(74, 52);
    g.lineTo(68, 64);
    g.lineTo(86, 80);
    g.moveTo(74, 52);
    g.lineTo(96, 46);
    g.lineTo(112, 58);
    g.moveTo(104, 40);
    g.lineTo(110, 72);
    g.stroke();
  }
  return c;
}

/** A jagged piece of loose scrap, falling from somewhere far above. */
function paintScrap(): HTMLCanvasElement {
  const c = canvas(120, 120);
  const g = c.getContext("2d")!;
  const grad = g.createLinearGradient(20, 20, 100, 100);
  grad.addColorStop(0, "#a9865a");
  grad.addColorStop(0.4, "#5a4630");
  grad.addColorStop(1, "#1c140c");
  g.fillStyle = grad;
  g.beginPath();
  const pts = [[60, 8], [82, 26], [110, 34], [96, 62], [104, 96], [70, 86], [44, 110], [30, 80], [8, 64], [26, 40], [22, 14]];
  pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.closePath();
  g.fill();
  g.strokeStyle = "rgba(255,220,170,0.55)";
  g.lineWidth = 2.5;
  g.stroke();
  g.fillStyle = "#2a1d12";
  for (const [x, y] of [[48, 40], [74, 58], [52, 74]]) {
    g.beginPath();
    g.arc(x, y, 5, 0, Math.PI * 2);
    g.fill();
  }
  return c;
}

/** The rest ring halfway up a long stretch: a band of riveted metal round the hollow with a little lamp. */
function paintRing(): HTMLCanvasElement {
  const c = canvas(1000, 120);
  const g = c.getContext("2d")!;
  g.save();
  g.filter = "blur(10px)";
  g.fillStyle = "rgba(0,0,0,0.7)";
  g.fillRect(30, 60, 940, 40);
  g.restore();
  const grad = g.createLinearGradient(0, 30, 0, 80);
  grad.addColorStop(0, "#b48a52");
  grad.addColorStop(0.35, "#6a4c2c");
  grad.addColorStop(1, "#21170d");
  g.fillStyle = grad;
  g.beginPath();
  g.moveTo(10, 44);
  g.quadraticCurveTo(500, 30, 990, 44);
  g.lineTo(990, 78);
  g.quadraticCurveTo(500, 64, 10, 78);
  g.closePath();
  g.fill();
  g.fillStyle = "#e0b878";
  for (let x = 40; x < 980; x += 60) {
    g.beginPath();
    g.arc(x, 52 - Math.sin((x / 1000) * Math.PI) * 10, 4, 0, Math.PI * 2);
    g.fill();
  }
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

type Mode = "hang" | "climb" | "shift" | "slide" | "wobble" | "blocked" | "leap" | "top";

/** A damped spring (a harmonic oscillator): the climber's sway, sag and dangling legs are made of these. */
class Spring {
  x = 0;
  v = 0;
  constructor(public k: number, public damping: number) {}
  kick(v: number): void {
    this.v += v;
  }
  /** Small fixed steps, so a slow frame can't make it blow up. Returns the acceleration of the last step. */
  step(dt: number, force = 0): number {
    let acc = 0;
    for (let left = dt; left > 1e-6; left -= 1 / 120) {
      const h = Math.min(left, 1 / 120);
      acc = force - this.k * this.x - this.damping * this.v;
      this.v += acc * h;
      this.x += this.v * h;
    }
    return acc;
  }
}

/** Leap timing: crouch and pull, then fly up two holds. */
const LEAP_WIND = 0.2, LEAP_FLY = 0.3;

const rowY = (row: number) => -row * ROW;
/** Seconds until the next piece of scrap (easy mode: less often). */
const cfgDebris = (every: number, easy: boolean) => (every ? every * rand(0.75, 1.25) * (easy ? 1.5 : 1) : Infinity);

class Stretch implements Level {
  state: Level["state"] = "playing";
  shards = 0;
  hud: Hud;

  private cfg: (typeof STRETCHES)[number];
  private cells: Cell[][] = [];
  private phase: number[][] = [];
  private knot: number[][] = [];
  private moss = new Set<string>();
  /** Power-ups and nerfs sitting on holds, taken by climbing onto them. */
  private pickups = new Map<string, PickupId>();
  private effects = new Effects();
  private callouts = new Callouts();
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
  private queued: "l1" | "r1" | "left" | "right" | "down" | "up" | null = null;
  // Procedural motion: the body swings on a pendulum from the hands, sags on a spring when it catches a hold, and
  // the legs are a second, lagging pendulum when they dangle (no foothold below, falling, or after a leap).
  private pend = new Spring(38, 5);
  private legSwing = new Spring(26, 2.6);
  private sag = new Spring(140, 10);
  /** A lean into each reach, on a spring so the torso turns smoothly instead of snapping. */
  private tilt = new Spring(70, 15);
  /** Where the hips really are: a critically damped follower of the solved pose, so nothing in the solve can jerk
   * the torso (limits switching on and off, modes changing). */
  private hip: { x: number; y: number; vx: number; vy: number } | null = null;
  private dangle = 0;
  /** 1 with the boots braced on the wall (crouched), 0 hanging free; eased between. */
  private brace = 1;
  /** Where the hands catch at the end of a leap. */
  private leapTo = 0;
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
  /** Cracked holds being hung on: seconds of weight left before each gives way. */
  private crumbling = new Map<string, number>();
  /** Loose scrap: a warning trickle of dust in a column, then the piece itself. */
  private scrap: { lane: number; y: number; vy: number; warn: number; rot: number; spin: number; done: boolean }[] = [];
  private scrapIn: number;
  /** The rest ring's row on long stretches (a fall stops there once reached), or -1. */
  private restRow = -1;
  private restReached = false;
  private rig: BoyRig;
  /** The painted climber, when this boy's sheets are in (otherwise the cutout rig draws him). */
  private player: ClimbPlayer | null = null;
  /** Showing a single pose (fall, leap, climb down): settle back into the resting pose once hanging again. */
  private posed = false;
  /** How long the move under way lasts, when the painted frames set it. */
  private modeDur = 0;
  /** Where each hand is (left, right), tweening from one hold to the next. */
  private hands = [0, 1].map(() => ({ x: 0, y: 0, fx: 0, fy: 0, tx: 0, ty: 0, t: 1, dur: 0.2, side: 0 }));
  /** Boots, tweened like the hands: both stand on one hold two rows below the hands. */
  private feet = [0, 1].map(() => ({ x: 0, y: 0, fx: 0, fy: 0, tx: 0, ty: 0, t: 1, dur: 0.2, free: false }));
  private footHold = "";

  constructor(private c: LevelContext<Art>) {
    this.cfg = STRETCHES[Math.min(c.level, STRETCHES.length - 1)];
    this.top = this.cfg.rows;
    this.hearts = c.easy ? 5 : 3;
    this.charges = c.easy ? 3 : 2;
    const painted = c.art.frames[c.player];
    ROW = painted ? ROW_PAINTED : 180;
    this.build();
    this.y = rowY(0);
    this.from = this.to = { x: this.x, y: this.y };
    this.camY = this.y - HANDS_ON_SCREEN;
    this.scrapIn = cfgDebris(this.cfg.debris, c.easy) + 3;
    const boy = c.art.boys[c.player];
    this.rig = new BoyRig(boy.art, boy.def, { scale: scaleForHeight(boy.def, c.player === "henry" ? 262 : 272), pelvis: { x: this.x, y: this.y + 200 } });
    if (painted) {
      this.player = new ClimbPlayer(painted, painted.perRow * ROW);
      this.player.rest(this.grip(1, 0, LH), this.grip(1, 0, RH));
    }
    this.placeHands(0.01);
    this.placeFeet(0.01, 0);
    for (const h of [...this.hands, ...this.feet]) [h.x, h.y] = [h.tx, h.ty];
    this.poseClimber(1);
    this.poseFrames(1);
    this.hud = { hearts: this.hearts, heartsMax: this.hearts, progress: 0, goal: this.top, icons: [], active: -1, note: "" };
    this.updateHud();
  }

  private get light(): "lantern" | "cutter" {
    return this.c.player === "henry" ? "lantern" : "cutter";
  }

  // --- the layout ----------------------------------------------------------------------------------------------------

  private build(): void {
    const cfg = this.cfg;
    const easy = this.c.easy;
    const sparks = easy ? 0 : cfg.spark;
    // Set pieces go at even spacing up the stretch; the random rows fill in around them.
    const pieces = new Map<number, Cell[]>();
    const wave = new Map<number, number>(); // spark-wave rows: their place in the wave
    cfg.patterns.forEach((kind, i) => {
      const start = Math.round(lerp(5, this.top - 9, cfg.patterns.length === 1 ? 0.5 : i / (cfg.patterns.length - 1)));
      const flip = Math.random() < 0.5;
      const L = (row: Cell[]) => (flip ? [...row].reverse() : row) as Cell[];
      const H: Cell = "hold", G: Cell = "gap";
      if (kind === "zigzag") [[H, H, H], [H, G, G], [H, H, H], [G, G, H], [H, H, H], [H, G, G], [H, H, H]].forEach((row, k) => pieces.set(start + k, L(row)));
      else if (kind === "sparkWave") {
        const lane = Math.floor(rand(0, 3));
        pieces.set(start, [H, H, H]);
        for (let k = 1; k <= 4; k++) {
          const row: Cell[] = [G, G, G];
          row[lane] = easy ? H : "spark";
          pieces.set(start + k, row);
          wave.set(start + k, k);
        }
        pieces.set(start + 5, [H, H, H]);
      } else {
        // a column of cracked holds straight up, beside a safe way round that takes crossing over
        const lane = pick([0, 2]), safe = 2 - lane;
        pieces.set(start, [H, H, H]);
        for (let k = 1; k <= 4; k++) {
          const row: Cell[] = [G, G, G];
          row[lane] = "crumble";
          row[safe] = H;
          pieces.set(start + k, row);
        }
        pieces.set(start + 5, [H, H, H]);
      }
    });
    if (this.top >= 26) {
      this.restRow = Math.round(this.top / 2);
      while (pieces.has(this.restRow)) this.restRow++;
      pieces.set(this.restRow, ["hold", "hold", "hold"]);
    }

    // `reach` is where the climber can get to; `solid` is the same if every cracked hold has already given way.
    let reach = new Set([0, 1, 2]), solid = new Set([0, 1, 2]);
    for (let r = 0; r < this.top; r++) {
      let row: Cell[] = ["hold", "hold", "hold"];
      const piece = pieces.get(r);
      if (piece) row = [...piece];
      else if (r >= 3) {
        for (let tries = 0; tries < 30; tries++) {
          row = ["hold", "hold", "hold"];
          if (Math.random() < cfg.gap) row[Math.floor(rand(0, 3))] = "gap";
          if (Math.random() < cfg.double) row[Math.floor(rand(0, 3))] = "gap";
          for (let l = 0; l < 3; l++) if (row[l] === "hold" && Math.random() < sparks) row[l] = "spark";
          for (let l = 0; l < 3; l++) if (row[l] === "hold" && Math.random() < cfg.crumble) row[l] = "crumble";
          // never a row the climber can't get through (even once its cracked holds are gone), never only sparks
          const next = this.reachable(solid, row.map((c) => (c === "crumble" ? "gap" : c)));
          if (next.size && [...next].some((l) => row[l] === "hold")) break;
          row = ["hold", "hold", "hold"];
        }
      }
      reach = r === 0 ? new Set([0, 1, 2]) : this.reachable(reach, row);
      solid = r === 0 ? new Set([0, 1, 2]) : this.reachable(solid, row.map((c) => (c === "crumble" ? "gap" : c)));
      if (!solid.size) {
        // a set piece that doesn't join up with the rows below it: open it up
        row = row.map((c) => (c === "gap" ? "hold" : c));
        solid = this.reachable(new Set([0, 1, 2]), row);
      }
      this.cells.push(row);
      // a spark wave runs up its column: each row goes live a little after the one below
      const w = wave.get(r);
      this.phase.push(row.map(() => (w ? cfg.period - w * 0.45 : rand(0, cfg.period))));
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
    if (this.restRow >= 0) this.moss.add(`1,${this.restRow}`);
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
    // Pickups: a Warding Rune or Featherleaf to reach for, and from the second stretch on, Sticky Sap and Gloom on
    // holds in rows with another way past, so they can be climbed around.
    const level = this.c.level;
    const wanted: PickupId[] = [pick(["ward", "featherleaf"] as PickupId[])];
    if (level >= 2) wanted.push(pick(["ward", "featherleaf"] as PickupId[]));
    if (level >= 1) wanted.push(pick(["sap", "gloom"] as PickupId[]));
    if (level >= 3) wanted.push(pick(["sap", "gloom"] as PickupId[]));
    const free = (l: number, r: number) => {
      const k = `${l},${r}`;
      return this.cells[r][l] === "hold" && !used.has(k) && !this.moss.has(k) && !this.pickups.has(k) && r !== this.restRow &&
        !(this.shardCell && this.shardCell.lane === l && this.shardCell.row === r);
    };
    for (const id of wanted) {
      for (let tries = 0; tries < 200; tries++) {
        const r = Math.floor(rand(3, this.top - 1)), l = Math.floor(rand(0, 3));
        const ways = [0, 1, 2].filter((x) => this.cells[r][x] !== "gap").length;
        if (free(l, r) && (PICKUPS[id].good || ways >= 2)) {
          this.pickups.set(`${l},${r}`, id);
          break;
        }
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
      else if (input.pressed("down")) this.queued = "down";
      else if (input.pressed("up")) this.queued = "up";
      if (input.pressed("a")) this.flashLight();
      if (this.c.easy && this.charges < 3) {
        this.refill += dt;
        if (this.refill > 7) [this.refill, this.charges] = [0, this.charges + 1];
      }
    }
    if (playing) this.effects.tick(dt);
    this.callouts.update(dt);
    this.stepClimber(dt, playing);
    this.stepCrumbles(dt);
    this.stepScrap(dt);
    this.stepSpiders(dt);
    this.stepSparks(dt);
    this.poseClimber(dt);
    this.poseFrames(dt);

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
    // The body hangs from the hands and swings like a pendulum: stiff while the boots are braced on the wall,
    // loose and slow while the legs dangle. The legs swing a beat behind the body.
    const free = this.legsFree();
    this.pend.k = free ? 13 : 38;
    this.pend.damping = free ? 1.1 : 5;
    const swingAcc = this.pend.step(dt);
    this.legSwing.step(dt, -swingAcc * 0.5);
    this.sag.step(dt);
    this.tilt.step(dt);
    this.dangle = Math.max(0, this.dangle - dt);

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
          else if (q === "down") this.descend();
          else if (q === "up") this.leap();
          else this.reach(q);
        }
        if (playing && this.spark(this.lane, this.row) === 2 && this.safe <= 0) this.hit("spark");
        break;
      case "climb":
        // the body pulls up first (arms bend), and the free hand reaches while it rises
        if (tween(this.modeDur || this.reachTime() * 1.3, easeInOut)) {
          this.sag.kick(90); // the catch: weight drops onto the arms
          this.arrive();
        }
        break;
      case "leap": {
        // crouch and pull (a quarter of the way), then fly: the body overshoots the hold a little and drops onto it
        const wind = this.handTime(LEAP_WIND), fly = this.handTime(LEAP_FLY);
        const t = this.modeT;
        const k = t < wind ? easeInOut(t / wind) * 0.22 : 0.22 + 0.78 * easeBack(Math.min(1, (t - wind) / fly));
        this.x = lerp(this.from.x, this.to.x, Math.min(1, k));
        this.y = lerp(this.from.y, this.to.y, k);
        if (t >= wind + fly) {
          this.y = this.to.y;
          this.sag.kick(260);
          this.push(rand(-1, 1) < 0 ? -4 : 4);
          this.legSwing.kick(rand(-2, 2));
          this.dangle = 0.7;
          this.c.sfx.thud(0.3);
          this.arrive();
        }
        break;
      }
      case "shift":
        if (tween(this.modeDur || this.handTime(0.28), easeInOut)) this.arrive();
        break;
      case "slide":
        if (tween(0.55, easeInOut)) {
          this.mode = "hang";
          this.modeT = 0;
          this.push(rand(-3, 3));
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
          this.placeHands(0.18);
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
  /** How long hand moves take: Featherleaf makes them quick, Sticky Sap slow. */
  private handTime(base: number): number {
    return base * (this.effects.has("featherleaf") ? 0.6 : 1) * (this.effects.has("sap") ? 2.2 : 1);
  }

  /** How long one hand takes to reach the next hold. */
  private reachTime(): number {
    return this.handTime(this.c.easy ? 0.25 : 0.22);
  }

  private reach(hand: "l1" | "r1"): void {
    const sfx = this.c.sfx;
    const before = this.hand;
    if (this.hand === hand) {
      // Same hand twice: it just re-grips. The body sways to show it.
      this.push((hand === "l1" ? -1 : 1) * 2.2);
      sfx.pop(0.08);
      return;
    }
    this.hand = hand;
    const next = this.row + 1;
    if (next >= this.top) {
      this.go("top", this.x, rowY(this.top) - 280); // up and over: standing on the ledge
      this.moveHand(0, LANES[this.lane] - HAND_X * 1.6, rowY(this.top) + 10, 0.35);
      this.moveHand(1, LANES[this.lane] + HAND_X * 1.6, rowY(this.top) + 10, 0.3);
      this.best = this.top;
      sfx.chime(10, { gain: 0.3 });
      return;
    }
    const spider = this.spiderAt(this.lane, next);
    if (spider) {
      this.strike(spider);
      this.mode = "blocked";
      this.modeT = 0;
      this.push((hand === "l1" ? -1 : 1) * 3);
      return;
    }
    const kind = this.cell(this.lane, next);
    const side = hand === "l1" ? 0 : 1;
    const reachS = this.reachTime();
    if (kind === "gap") {
      this.moveHand(side, LANES[this.lane] + (side ? HAND_X : -HAND_X), rowY(next) - 4, reachS);
      // Nothing there: the hand closes on air.
      this.mistakes++;
      sfx.oops();
      this.push((hand === "l1" ? -1 : 1) * 6);
      this.fx.burst(this.x, rowY(next), this.c.art.rust, { count: 10, speed: 160, size: 16, life: 0.8, gravity: 700 });
      if (this.c.easy || this.useWard()) {
        this.to = { x: LANES[this.lane], y: this.y };
        [this.mode, this.modeT] = ["wobble", 0];
      } else this.slide(2);
      return;
    }
    this.go("climb", LANES[this.lane], rowY(next));
    if (this.player) {
      // hand over hand: the other hand holds on while this one reaches past it to the next hold
      const reach = hand === "l1" ? LH : RH, hold = reach === LH ? RH : LH;
      const from = before === null ? 5 : 0, step = this.handTime(FRAME_S), s = this.player.art.cycle;
      this.player.play(s, reach === RH, from, { [hold]: this.grip(this.lane, this.row, hold) }, { [reach]: this.grip(this.lane, next, reach) }, step);
      this.modeDur = ClimbPlayer.length(s, from, step);
    }
    this.row = next;
    // The pull starts first and the hand lets go a moment later; the other hand joins it on the hold, then the
    // boots step up one after the other.
    this.moveHand(side, LANES[this.lane] + (side ? HAND_X : -HAND_X), rowY(next) - 4, reachS, reachS * 0.25);
    this.moveHand(1 - side, LANES[this.lane] + (side ? -HAND_X : HAND_X), rowY(next) - 4, reachS, reachS * 0.25 + 0.1);
    this.placeFeet(0.16, 0.25, 1 - side, reachS * 0.55);
    this.best = Math.max(this.best, this.row);
    this.tilt.kick(hand === "l1" ? -0.9 : 0.9);
    this.push((hand === "l1" ? 1 : -1) * 1.4);
    sfx.chime(Math.min(4 + Math.floor(this.row / 3), 12), { gain: 0.1, length: 0.35 });
    sfx.thud(0.18);
    for (let i = 0; i < 4; i++) this.fx.add({ x: this.x + rand(-40, 40), y: rowY(next) + 10, vx: rand(-40, 40), vy: rand(20, 80), img: this.c.art.rust, size: rand(6, 12), life: rand(0.6, 1.1), gravity: 600, additive: false });
  }

  /** Can ▲ leap from here: a broken hold right above, a good one above that, no spider on it? */
  private canLeap(): boolean {
    const over = this.row + 1, to = this.row + 2;
    return this.mode === "hang" && this.dangle <= 0 && to < this.top && this.cell(this.lane, over) === "gap" &&
      this.cell(this.lane, to) !== "gap" && !this.spiderAt(this.lane, to);
  }

  /** ▲: crouch, pull and spring past a broken hold to the one above it, catching it with both hands. */
  private leap(): void {
    if (!this.canLeap()) {
      this.c.sfx.pop(0.06);
      return;
    }
    const to = this.row + 2, x = LANES[this.lane];
    this.row = to;
    this.hand = null;
    this.go("leap", x, rowY(to));
    // the hands let go at the top of the pull and fly up overhead (poseClimber); the boots push off and trail
    this.leapTo = rowY(to) - 4;
    this.sag.kick(-60);
    this.best = Math.max(this.best, this.row);
    this.c.sfx.whoosh({ gain: 0.12, length: 0.4, from: 300, to: 1100 });
  }

  /** ▼: back down one hold, out of a dead end. */
  private descend(): void {
    const below = this.row - 1;
    if (below < 0 || this.cell(this.lane, below) === "gap" || this.spiderAt(this.lane, below)) {
      this.c.sfx.pop(0.06);
      return;
    }
    this.row = below;
    this.hand = null;
    this.go("shift", LANES[this.lane], rowY(below));
    this.placeHands(this.handTime(0.22));
    this.placeFeet(0.2, 0.1);
  }

  /** ◀ ▶: move across to the hold beside, if there is one. */
  private shift(dir: number): void {
    const lane = this.lane + dir;
    const spider = lane >= 0 && lane <= 2 ? this.spiderAt(lane, this.row) : undefined;
    if (spider) {
      // Reaching across at a spider makes it strike; after the bite it backs off up its column, so the way opens.
      this.strike(spider);
      this.push(dir * 2);
      return;
    }
    if (lane < 0 || lane > 2 || this.cell(lane, this.row) === "gap") {
      this.push(dir * 2);
      this.c.sfx.pop(0.06);
      return;
    }
    const was = this.lane;
    this.lane = lane;
    this.go("shift", LANES[lane], this.y);
    if (this.player) {
      // a leap across: the hand on the far side holds on while he swings, then both hands catch the next hold
      const push = dir < 0 ? RH : LH, high = this.hand === "l1" ? LH : this.hand === "r1" ? RH : null;
      const from = high === push ? 0 : 3, row = high !== null && high !== push ? this.row - 1 : this.row;
      const step = this.handTime(FRAME_S), s = this.player.art.jump;
      this.player.play(s, dir > 0, from, { [push]: this.grip(was, row, push) }, { [LH]: this.grip(lane, this.row, LH), [RH]: this.grip(lane, this.row, RH) }, step);
      this.modeDur = ClimbPlayer.length(s, from, step);
      this.hand = null;
    }
    // the leading hand crosses first, the other follows
    const lead = dir > 0 ? 1 : 0;
    this.moveHand(lead, LANES[lane] + (lead ? HAND_X : -HAND_X), this.hands[lead].ty, this.handTime(0.22));
    this.moveHand(1 - lead, LANES[lane] + (lead ? -HAND_X : HAND_X), this.hands[1 - lead].ty, this.handTime(0.3));
    this.tilt.kick(dir * 1.7);
    this.push(-dir * 3);
    this.placeFeet(this.handTime(0.24), 0.1, lead, 0.04);
    this.c.sfx.whoosh({ gain: 0.05, length: 0.2, from: 500, to: 900 });
  }

  private go(mode: Mode, x: number, y: number): void {
    this.mode = mode;
    this.modeT = 0;
    this.modeDur = 0;
    this.from = { x: this.x, y: this.y };
    this.to = { x, y };
  }

  /** Settled on a new hold: pick up what is there. */
  private arrive(): void {
    this.mode = "hang";
    this.modeT = 0;
    const key = `${this.lane},${this.row}`;
    const a = this.c.art;
    if (this.cell(this.lane, this.row) === "crumble" && !this.crumbling.has(key) && !this.effects.has("featherleaf")) {
      this.crumbling.set(key, this.c.easy ? CRUMBLE_EASY_S : CRUMBLE_S);
      this.c.sfx.crackle(0.12);
    }
    if (this.row === this.restRow && !this.restReached) {
      this.restReached = true;
      this.c.sfx.chime(8, { gain: 0.3, length: 1.2 });
      this.fx.burst(W / 2, this.y + 70, a.emberWarm, { count: 24, speed: 420, size: 30, life: 0.9, gravity: 200 });
    }
    const got = this.pickups.get(key);
    if (got) {
      this.pickups.delete(key);
      this.take(got);
    }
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
    // the rest ring catches a fall once it has been reached
    const floor = this.restReached ? this.restRow : 0;
    const to = Math.max(Math.min(floor, this.row), this.row - rows);
    this.row = to;
    this.hand = null;
    this.go("slide", LANES[this.lane], rowY(to));
    this.shake = 0.6;
    this.placeHands(0.5);
    this.placeFeet(0.5, 0);
  }

  /** Both hands on the current hold. */
  private placeHands(dur: number): void {
    const x = LANES[this.lane];
    this.moveHand(1, x + HAND_X, rowY(this.row) - 4, dur);
    this.moveHand(0, x - HAND_X, rowY(this.row) - 4, dur);
  }

  /** Both boots on the hold right below the hands (a crouch); `stagger` steps one foot after the other. */
  private placeFeet(dur: number, stagger: number, lead = 0, wait = 0): void {
    const x = LANES[this.lane], y = rowY(this.row - 1) - 8;
    this.footHold = `${this.lane},${this.row}`;
    this.moveFoot(lead, x + (lead ? FOOT_X : -FOOT_X), y, dur, wait + stagger * 0.4);
    this.moveFoot(1 - lead, x + (lead ? -FOOT_X : FOOT_X), y, dur, wait + stagger);
  }

  /** A tween that waits `delay` seconds before it starts. */
  private moveHand(i: number, x: number, y: number, dur: number, delay = 0): void {
    const h = this.hands[i];
    [h.fx, h.fy, h.tx, h.ty, h.t, h.dur] = [h.x, h.y, x, y, -delay / dur, dur];
  }

  private moveFoot(i: number, x: number, y: number, dur: number, delay = 0): void {
    const f = this.feet[i];
    [f.fx, f.fy, f.tx, f.ty, f.t, f.dur] = [f.x, f.y, x, y, -delay / dur, dur];
  }

  /** A cracked hold under the climber's weight gives way when its time runs out, and drops him two holds. */
  private stepCrumbles(dt: number): void {
    for (const [key, left] of this.crumbling) {
      const [lane, row] = key.split(",").map(Number);
      const on = lane === this.lane && row === this.row && (this.mode === "hang" || this.mode === "blocked");
      if (!on) continue;
      const now = left - dt;
      if (Math.random() < dt * 20) this.fx.add({ x: LANES[lane] + rand(-50, 50), y: rowY(row) + 20, vx: rand(-40, 40), vy: rand(20, 120), img: this.c.art.rust, size: rand(6, 12), life: 0.8, gravity: 800, additive: false });
      if (now > 0) {
        this.crumbling.set(key, now);
        continue;
      }
      this.crumbling.delete(key);
      this.cells[row][lane] = "gap";
      this.c.sfx.thud(0.5);
      this.fx.burst(LANES[lane], rowY(row), this.c.art.rust, { count: 18, speed: 260, size: 18, life: 1, gravity: 900 });
      if (this.state === "playing") {
        this.mistakes++;
        this.c.sfx.oops();
        this.slide(this.c.easy ? 1 : 2);
      }
    }
  }

  /** Loose scrap rattles down a column now and then: dust trickles first, then the piece falls. Move aside! */
  private stepScrap(dt: number): void {
    if (this.cfg.debris && this.state === "playing" && this.mode !== "top") {
      this.scrapIn -= dt;
      if (this.scrapIn <= 0) {
        this.scrapIn = cfgDebris(this.cfg.debris, this.c.easy);
        const lane = Math.random() < 0.6 ? this.lane : Math.floor(rand(0, 3));
        this.scrap.push({ lane, y: this.camY - 140, vy: 0, warn: this.c.easy ? 1.8 : 1.3, rot: rand(0, 6), spin: rand(-6, 6), done: false });
        this.c.sfx.whoosh({ gain: 0.08, length: 1, from: 180, to: 140 });
      }
    }
    const a = this.c.art;
    for (const p of this.scrap) {
      if (p.warn > 0) {
        p.warn -= dt;
        p.y = this.camY - 140;
        if (Math.random() < dt * 40) this.fx.add({ x: LANES[p.lane] + rand(-40, 40), y: this.camY + rand(-20, 60), vx: rand(-10, 10), vy: rand(300, 600), img: a.rust, size: rand(5, 10), life: 1.2, gravity: 400, additive: false });
        if (p.warn <= 0) this.c.sfx.whoosh({ gain: 0.18, length: 0.5, from: 1200, to: 300 });
        continue;
      }
      p.vy = Math.min(1900, p.vy + 3600 * dt);
      p.y += p.vy * dt;
      p.rot += p.spin * dt;
      const body = { top: this.y - 60, bottom: this.y + ROW + 20 };
      if (!p.done && p.lane === this.lane && p.y > body.top && p.y < body.bottom && this.mode !== "top") {
        p.done = true;
        this.c.sfx.thud(0.5);
        this.fx.burst(LANES[p.lane], p.y, a.rust, { count: 14, speed: 300, size: 16, life: 0.7, gravity: 900 });
        this.hit("scrap");
      }
    }
    this.scrap = this.scrap.filter((p) => p.y < this.camY + H + 200);
  }

  /** Nothing under the boots: no hold two rows down, falling, or in the air and just caught after a leap. */
  private legsFree(): boolean {
    if (this.mode === "top") return false;
    if (this.mode === "slide" || this.dangle > 0) return true;
    if (this.mode === "leap") return this.modeT > this.handTime(LEAP_WIND) * 0.7;
    return this.row >= 1 && this.cell(this.lane, this.row - 1) === "gap";
  }

  /** Critically damped follow toward `goal`: no jumps, no overshoot, settles in about a sixth of a second. */
  private smoothHips(goal: { x: number; y: number }, dt: number): { x: number; y: number } {
    const h = this.hip;
    if (!h || Math.hypot(goal.x - h.x, goal.y - h.y) > 500) {
      this.hip = { ...goal, vx: 0, vy: 0 };
      return { ...goal };
    }
    const w = 24;
    for (let left = dt; left > 1e-6; left -= 1 / 120) {
      const k = Math.min(left, 1 / 120);
      h.vx += (w * w * (goal.x - h.x) - 2 * w * h.vx) * k;
      h.vy += (w * w * (goal.y - h.y) - 2 * w * h.vy) * k;
      h.x += h.vx * k;
      h.y += h.vy * k;
    }
    return { x: h.x, y: h.y };
  }

  /** A shove to the body's swing (sideways speed, in the old swing units). */
  private push(v: number): void {
    this.pend.kick(v * (this.legsFree() ? 0.24 : 0.11)); // with nothing under the boots, a shove swings him much further
  }

  /**
   * Procedural climbing pose, after Uproom Games' procedural climbing dev log: hands and feet are effectors that
   * tween from their last hold to the next (eased at both ends, with a mid-path arc and per-limb delays); the root
   * has its own tween (this.x/y) so the body pulls up before the hand lets go; a pendulum hung from the hands swings
   * the body; springs add the sag of a catch; with nothing under the boots the legs dangle on a second pendulum.
   */
  private poseClimber(dt: number): void {
    const rig = this.rig, pose = rig.pose, a = this.c.art;
    for (const [i, h] of this.hands.entries()) {
      const was = h.t;
      h.t = Math.min(1, h.t + dt / h.dur);
      const k = easeInOut(Math.max(0, h.t)), arc = Math.sin(k * Math.PI);
      // out from the body a little, then down onto the hold from above
      h.x = lerp(h.fx, h.tx, k) + arc * (i ? 16 : -16);
      h.y = lerp(h.fy, h.ty, k) - arc * 22;
      if (was < 1 && h.t >= 1 && h.fy - h.ty > 40) this.sag.kick(45); // a hand catches: the arm takes weight
    }
    for (const f of this.feet) {
      const was = f.t;
      f.t = Math.min(1, f.t + dt / f.dur);
      const k = easeInOut(Math.max(0, f.t));
      f.x = lerp(f.fx, f.tx, k);
      f.y = lerp(f.fy, f.ty, k) - Math.sin(k * Math.PI) * 26; // the knee lifts the boot clear of the hold
      if (was < 1 && f.t >= 1 && !f.free && Math.hypot(f.tx - f.fx, f.ty - f.fy) > 30) {
        this.sag.kick(30); // a boot plants: a small push through the body
        for (let n = 0; n < 3; n++) this.fx.add({ x: f.x + rand(-16, 16), y: f.y + 6, vx: rand(-50, 50), vy: rand(10, 60), img: a.rust, size: rand(5, 9), life: rand(0.4, 0.8), gravity: 700, additive: false });
      }
    }
    const [L, R] = this.hands;
    const reach = rig.arm.upper + rig.arm.fore;
    const torso = rig.torsoHeight * 0.55;
    const leg = rig.leg, legLen = leg.thigh + leg.shin;
    pose.toolHand = -1;
    pose.look = 0;
    // a hand is open from the moment it lets go until it closes on the next hold
    pose.grips = [L.t <= 0 || L.t >= 1, R.t <= 0 || R.t >= 1];
    if (this.mode === "top") {
      // up and over the ledge: the body rises to stand on it, the hands push down beside him
      const mid = { x: (L.x + R.x) / 2, y: (L.y + R.y) / 2 };
      const k = easeInOut(Math.min(1, this.modeT / 0.8));
      const stand = rowY(this.top) + 40 - legLen * 0.95;
      pose.hands = [{ x: L.x, y: L.y }, { x: R.x, y: R.y }];
      pose.lean = 0;
      pose.pelvis = this.smoothHips({ x: this.x, y: lerp(mid.y + reach * 0.3 + torso, stand, k) }, dt);
      pose.feet = [{ x: this.x - 30, y: lerp(pose.pelvis.y + legLen * 0.8, rowY(this.top) + 40, k) }, { x: this.x + 30, y: lerp(pose.pelvis.y + legLen * 0.8, rowY(this.top) + 40, k) }];
      return;
    }

    // ROOT: hanging below the hold with arms nearly straight. Hands at different heights lift him a quarter of the
    // difference. The pendulum swings him about the hands (rising a little at the ends of the swing); the spine
    // follows the swing most of the way, and the sag spring dips him when he catches.
    // Braced, he crouches with his hips low over his boots; hanging free, he drops to nearly straight arms.
    const shoulderDrop = pose.pelvis.y - (rig.shoulders[0].y + rig.shoulders[1].y) / 2;
    const hipDrop = (rig.hipJoints[0].y + rig.hipJoints[1].y) / 2 - pose.pelvis.y;
    const drop = reach * 0.93 + shoulderDrop;
    const crouch = ROW - 8 + 4 - legLen * 0.6 - hipDrop;
    this.brace = damp(this.brace, this.legsFree() ? 0 : 1, 9, dt);
    const theta = clamp(this.pend.x, -0.6, 0.6);
    const rootY = this.y - 4 + lerp(drop, crouch, this.brace) - Math.abs(L.y - R.y) * 0.25 + this.sag.x;
    const arm = Math.max(60, drop);
    pose.lean = this.tilt.x - theta * 0.7;
    pose.pelvis = { x: this.x + Math.sin(theta) * arm, y: rootY - (1 - Math.cos(theta)) * arm };

    if (this.mode === "leap") {
      // In the air the arms stretch overhead and close on the hold as he reaches it.
      const wind = this.handTime(LEAP_WIND), fly = this.handTime(LEAP_FLY);
      const u = clamp((this.modeT - wind) / fly, 0, 1);
      if (u > 0) {
        const sh = rig.shoulders;
        for (const [i, h] of this.hands.entries()) {
          const up = { x: sh[i].x + (i ? 24 : -24), y: sh[i].y - reach * 0.97 };
          const hold = { x: this.to.x + (i ? HAND_X : -HAND_X), y: this.leapTo };
          const k = easeInOut(u) ** 2;
          [h.x, h.y] = [lerp(up.x, hold.x, k), lerp(up.y, hold.y, k)];
          [h.fx, h.fy, h.tx, h.ty, h.t] = [h.x, h.y, h.x, h.y, 1];
        }
        pose.grips = [u >= 1, u >= 1];
      }
    }
    pose.hands = [{ x: L.x, y: L.y }, { x: R.x, y: R.y }];

    // Planted boots: the hips can rise only until the legs are straight; then the arms have to pull.
    if (!this.legsFree()) {
      const hips = rig.hipJoints;
      let over = 0;
      for (const i of [0, 1]) {
        const f = this.feet[i];
        const dx = f.x - hips[i].x, dy = f.y - hips[i].y, max = legLen * 0.97;
        if (dx * dx + dy * dy > max * max) over = Math.max(over, dy - Math.sqrt(Math.max(0, max * max - dx * dx)));
      }
      if (over > 0) pose.pelvis = { x: pose.pelvis.x, y: pose.pelvis.y + over };
    }
    // A pull-up stops at lock-off: no hand drops below his chest, so the body waits for the hands to come up.
    {
      const sh = rig.shoulders;
      const low = Math.max(...[0, 1].map((i) => pose.hands[i].y - sh[i].y - 4));
      if (low > 0) pose.pelvis = { x: pose.pelvis.x, y: pose.pelvis.y + low };
    }
    // Arms can't stretch: if a hand is out of reach the body is pulled toward it.
    for (let pass = 0; pass < 2; pass++) {
      const sh = rig.shoulders;
      for (const i of [0, 1]) {
        const dx = pose.hands[i].x - sh[i].x, dy = pose.hands[i].y - sh[i].y, d = Math.hypot(dx, dy), max = reach * 0.985;
        if (d > max) pose.pelvis = { x: pose.pelvis.x + (dx * (d - max)) / d, y: pose.pelvis.y + (dy * (d - max)) / d };
      }
    }

    // The solve above can change its mind from one frame to the next; the hips follow it smoothly.
    pose.pelvis = this.smoothHips(pose.pelvis, dt);

    // LEGS: braced on the hold below, or dangling below the hips, trailing the swing.
    const free = this.legsFree();
    if (free && !this.feet[0].free) this.legSwing.kick(-this.pend.v * 0.8 + rand(-0.6, 0.6));
    const hips = rig.hipJoints;
    const angle = this.legSwing.x - theta * 0.25;
    for (const [i, f] of this.feet.entries()) {
      const hip = hips[i];
      if (free) {
        const bend = this.mode === "leap" ? 0.99 : 0.93; // straight and trailing in the air, a little bent hanging
        const a2 = angle + (i ? 0.05 : -0.05);
        const goal = { x: hip.x + Math.sin(a2) * legLen * bend, y: hip.y + Math.cos(a2) * legLen * bend };
        f.x = damp(f.x, goal.x, 16, dt);
        f.y = damp(f.y, goal.y, 16, dt);
        [f.fx, f.fy, f.tx, f.ty, f.t] = [f.x, f.y, f.x, f.y, 1];
        this.footHold = "";
      } else {
        // a boot left behind while the body pulls up slides up the wall with it until it steps
        const dx = f.x - hip.x, dy = f.y - hip.y, d = Math.hypot(dx, dy), max = legLen * 0.99;
        if (d > max) [f.x, f.y] = [hip.x + (dx * max) / d, hip.y + (dy * max) / d];
      }
      f.free = free;
    }
    if (!free && (this.mode === "hang" || this.mode === "blocked") && this.footHold !== `${this.lane},${this.row}`) this.placeFeet(0.18, 0.2);
    pose.feet = [{ x: this.feet[0].x, y: this.feet[0].y }, { x: this.feet[1].x, y: this.feet[1].y }];
  }

  /** Where a hand grips the hold at `lane`, `row`. */
  private grip(lane: number, row: number, hand: number): { x: number; y: number } {
    return { x: LANES[lane] + (hand === LH ? -GRIP_X : GRIP_X), y: rowY(row) - 4 };
  }

  /**
   * The painted climber. Climbs and leaps across play as sequences (started in reach and shift); falls, leaps up and
   * climbing down hold a single pose on the hands, then settle back into the resting pose.
   */
  private poseFrames(dt: number): void {
    const pl = this.player;
    if (!pl) return;
    const [L, R] = this.hands;
    const hands = { x: (L.x + R.x) / 2, y: (L.y + R.y) / 2 };
    const art = pl.art;
    pl.shake = this.mode === "wobble" ? 8 * Math.max(0, 1 - this.modeT / 0.45) : 0;
    const hang = () => {
      pl.pose(art.hang, false, hands);
      this.posed = true;
    };
    switch (this.mode) {
      case "top": {
        // up and over: the hands push down on the ledge while he rises until his boots stand on it
        const f = art.mantle.plain[0], k = easeInOut(Math.min(1, this.modeT / 0.8));
        const stand = rowY(this.top) + 40 - (f.pts[2][1] - (f.pts[0][1] + f.pts[1][1]) / 2) * pl.scale;
        pl.pose(art.mantle, false, { x: this.x, y: lerp(hands.y, stand, k) });
        break;
      }
      case "slide":
        hang();
        break;
      case "leap":
        if (this.modeT >= this.handTime(LEAP_WIND)) hang();
        break;
      case "shift":
        if (!this.modeDur) hang(); // climbing down
        break;
      default:
        if (this.posed) {
          this.posed = false;
          pl.rest(this.grip(this.lane, this.row, LH), this.grip(this.lane, this.row, RH));
        }
    }
    pl.update(dt);
  }

  /** Takes a pickup off the hold the climber just reached. */
  private take(id: PickupId): void {
    const info = PICKUPS[id], sfx = this.c.sfx;
    this.effects.add(id, id === "ward" ? Infinity : id === "featherleaf" ? 9 : id === "sap" ? 5 : 6);
    this.callouts.add(info.name, this.x, this.y - 60, info.good);
    if (info.good) sfx.chime(9, { gain: 0.3, length: 0.9 });
    else { sfx.oops(); sfx.pop(0.2); }
    this.fx.burst(this.x, this.y, this.c.art.pickups.halo[id], { count: 14, speed: 300, size: 40, life: 0.7, gravity: info.good ? -80 : 200 });
  }

  /** A Warding Rune takes the next hurt instead of the climber. True if one was there to use. */
  private useWard(): boolean {
    if (!this.effects.has("ward")) return false;
    this.effects.end("ward");
    this.callouts.add("Warded!", this.x, this.y - 60, true);
    this.c.sfx.chime(11, { gain: 0.3, length: 0.8 });
    this.fx.burst(this.x, this.y + 80, this.c.art.pickups.halo.ward, { count: 20, speed: 420, size: 50, life: 0.6, gravity: 0 });
    return true;
  }

  private hit(what: "spark" | "spider" | "scrap"): void {
    if (this.safe > 0 || this.state !== "playing") return;
    if (this.useWard()) {
      this.safe = 1.2;
      return;
    }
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
      // A spider that lunged stays where the lunge left it unless sent home: walk back to its hold, else face the climber.
      if (s.rig && !s.rig.busy && !s.rig.moving && !s.striking) {
        const p = s.rig.pos, home = { x: LANES[s.lane], y: rowY(s.row) };
        if (Math.hypot(p.x - home.x, p.y - home.y) > 30) s.rig.moveTo(home.x, home.y, { style: "stalk" });
        else s.rig.face(this.x, this.y + 100);
      }
      if (!s.rig && s.striking) {
        s.lunge += dt;
        if (s.lunge > 0.9) s.bit = true;
      }
      if (s.bit) {
        s.bit = false;
        s.striking = false;
        const reached = (s.lane === this.lane && s.row - this.row <= 1) || (s.row === this.row && Math.abs(s.lane - this.lane) === 1);
        if (reached) this.hit("spider");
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
    const wall = a.tiles?.wall ?? a.wall, wh = wall.height;
    const wallY = (((-cam * 0.92) % wh) + wh) % wh;
    g.drawImage(wall, 0, wallY - wh);
    g.drawImage(wall, 0, wallY);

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
        if (kind === "gap") this.drawHold(g, a.tiles?.broken ?? a.broken, x, y);
        else if (kind === "spark") {
          g.drawImage(a.scorch, x - 100, y - 70);
          this.drawHold(g, a.tiles?.holds[this.knot[r][l]] ?? a.knots[this.knot[r][l]], x, y);
          g.fillStyle = "rgba(20,30,50,0.45)";
          g.beginPath();
          g.ellipse(x, y - 2, 62, 26, 0, 0, Math.PI * 2);
          g.fill();
        } else if (kind === "crumble") {
          // shakes harder the less time it has left
          const left = this.crumbling.get(`${l},${r}`);
          const k = left === undefined ? 0 : 1 - left / (this.c.easy ? CRUMBLE_EASY_S : CRUMBLE_S);
          const j = k * 6;
          this.drawHold(g, a.tiles?.cracked[this.knot[r][l]] ?? a.cracked[this.knot[r][l]], x + rand(-j, j), y + rand(-j, j) * 0.5);
        } else this.drawHold(g, a.tiles?.holds[this.knot[r][l]] ?? a.knots[this.knot[r][l]], x, y);
      }
    }
    // the rest ring halfway up
    if (this.restRow >= 0 && rowY(this.restRow) > cam - 200 && rowY(this.restRow) < cam + H + 200) g.drawImage(a.tiles?.ring ?? a.ring, W / 2 - 500, rowY(this.restRow) + 40);
    // falling scrap
    for (const p of this.scrap) {
      if (p.warn > 0) continue;
      g.save();
      g.translate(LANES[p.lane], p.y);
      g.rotate(p.rot);
      g.drawImage(a.scrap, -60, -60);
      g.restore();
    }
    // the side branch with the shard
    if (this.shardCell && !this.shards) {
      const sx = this.shardX(), sy = rowY(this.shardCell.row);
      const dir = this.shardCell.lane === 0 ? -1 : 1;
      if (a.tiles) {
        // a bracket out on its own beside the column, holding the shard up
        this.drawHold(g, a.tiles.holds[2], sx, sy - 10);
      } else {
      g.strokeStyle = "#5b3f26";
      g.lineCap = "round";
      g.lineWidth = 22;
      g.beginPath();
      g.moveTo(LANES[this.shardCell.lane] + dir * 40, sy + 5);
      g.quadraticCurveTo(sx - dir * 40, sy + 15, sx + dir * 30, sy - 10);
      g.stroke();
      }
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
    if (last >= this.top) {
      const ledge = a.tiles?.ledge ?? a.ledge;
      g.drawImage(ledge, Math.round(W / 2 - ledge.width / 2), rowY(this.top) - 60);
    }
    this.fx.draw(g, false);
    g.restore();

    g.drawImage(a.shade, 0, 0);
    this.drawDarkness(g, cam);
    if (this.state === "playing" && this.canLeap()) this.drawLeapHint(g, cam);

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
    // scrap about to fall: a glint at the top of its column
    for (const p of this.scrap) {
      if (p.warn <= 0) continue;
      g.globalAlpha = 0.5 + 0.5 * Math.sin(this.time * 18);
      g.drawImage(a.warm, LANES[p.lane] - 70, cam + 10, 140, 140);
    }
    g.globalAlpha = 1;
    this.drawFlash(g);
    this.fx.draw(g, true);
    g.globalCompositeOperation = "source-over";
    for (const [key, id] of this.pickups) {
      const [l, r] = key.split(",").map(Number);
      if (r < first - 1 || r > last) continue;
      drawPickup(g, a.pickups, id, LANES[l], rowY(r) - 66, 84, this.time + r);
    }
    if (this.effects.has("ward")) {
      g.globalCompositeOperation = "lighter";
      g.globalAlpha = 0.35 + 0.15 * Math.sin(this.time * 4);
      g.drawImage(a.pickups.halo.ward, this.x - 190, this.y - 40, 380, 380);
      g.globalAlpha = 1;
      g.globalCompositeOperation = "source-over";
    }
    this.callouts.draw(g);
    g.restore();
    drawBadges(g, a.pickups, this.effects, 34, 160); // under the hearts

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

  /** A hold centred on its column; painted holds are 170 px wide with their grip line 60 px down, tile holds have their own. */
  private drawHold(g: CanvasRenderingContext2D, img: HTMLCanvasElement, x: number, y: number): void {
    const top = this.c.art.tiles ? this.c.art.tiles.holdTop : 60;
    const smooth = g.imageSmoothingEnabled;
    if (this.c.art.tiles) g.imageSmoothingEnabled = false;
    g.drawImage(img, Math.round(x - img.width / 2), Math.round(y - top));
    g.imageSmoothingEnabled = smooth;
  }

  /** Over a broken hold with a good one above it: gold chevrons rising through the gap say ▲ leaps. */
  private drawLeapHint(g: CanvasRenderingContext2D, cam: number): void {
    const x = LANES[this.lane], y = rowY(this.row + 1) - cam;
    g.save();
    g.lineCap = "round";
    g.lineJoin = "round";
    g.lineWidth = 9;
    for (let i = 0; i < 3; i++) {
      const k = (this.time * 1.4 + i / 3) % 1;
      g.globalAlpha = Math.sin(k * Math.PI) * 0.9;
      g.strokeStyle = "#f3d58a";
      g.shadowColor = "rgba(255,200,90,0.9)";
      g.shadowBlur = 14;
      const cy = y + 50 - k * 110;
      g.beginPath();
      g.moveTo(x - 30, cy + 16);
      g.lineTo(x, cy - 10);
      g.lineTo(x + 30, cy + 16);
      g.stroke();
    }
    g.restore();
  }

  /** The climber, from behind, on the rig; blinks while he can't be hurt again. */
  private drawClimber(g: CanvasRenderingContext2D): void {
    if (this.safe > 0 && Math.floor(this.safe * 10) % 2 === 0) g.globalAlpha = 0.55;
    if (this.player) this.player.draw(g);
    else this.rig.draw(g);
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
    const lightR = (this.c.easy ? 760 : 700) * (this.effects.has("gloom") ? 0.5 : 1);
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
        if (this.pickups.has(`${l},${r}`)) hole(LANES[l], rowY(r) - 60, 220, 0.55);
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
      "Climb up inside the hollow tree. Cross over when a hold is broken.",
      "Cracked holds give way if you hang on them. Keep moving!",
      "A wave of lightning runs up one column. Climb just behind it. The spiders creep now, too.",
      "Loose scrap falls from above! When dust trickles down your column, move across.",
      "Nearly at the canopy. Reach the rest ring halfway and a fall stops there.",
      "The last stretch to the top of the tree!",
    ][i] ?? "Climb to the ledge.",
  hint: (i) =>
    i >= 3
      ? "Dust trickling down and a glint above mean scrap is coming down that column: move across with ◀ ▶."
      : i === 1
        ? "A cracked hold shakes more and more while you hang on it. Climb on before it breaks."
        : i === 2
          ? "Gold arrows over a broken hold mean you can leap: press ▲ to spring up past it to the next hold."
          : "Press L1, then R1, then L1, one hand after the other. Move across before a broken hold, or leap past it with ▲. Flash your light (A) when a spider gets close.",
  controls: () => [
    ["L1 R1", "climb, one hand then the other"],
    ["◀ ▶", "move across"],
    ["▲", "leap past a broken hold"],
    ["▼", "climb down a hold"],
    ["A", "flash your light"],
  ],
  doneText: "You made it to the top of the tree!",

  async load(image) {
    const parts = ["head", "fang_l", "fang_r", "abdomen", "abdomen_glow", "upper", "lower", "curled"] as const;
    const [tristan, henry, tristanFrames, henryFrames, still, tilesBack, tilesMain, ...spiderParts] = await Promise.all([
      loadBoy(image, "tristan"),
      loadBoy(image, "henry"),
      loadClimbArt(image, "tristan"),
      loadClimbArt(image, "henry"),
      image("minigames/shared/spider_front"),
      image("minigames/climb/tiles_back"),
      image("minigames/climb/tiles_main"),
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
      boys: { tristan, henry },
      frames: { tristan: tristanFrames, henry: henryFrames },
      pickups: await loadPickups(image),
      cracked: [paintCracked(0), paintCracked(1), paintCracked(2)],
      scrap: paintScrap(),
      ring: paintRing(),
      wall: paintWall(),
      shade: paintShade(),
      knots: [paintKnot(0), paintKnot(1), paintKnot(2)],
      broken: paintBroken(),
      scorch: paintScorch(),
      crevice: paintCrevice(),
      ledge: paintLedge(),
      spider: have ? { head, fangL, fangR, abdomen, abdomenGlow, upper, lower, curled } : null,
      spiderStill: still ? trimmed(still) : null,
      tiles: tilesBack && tilesMain ? buildTiles(tilesBack, tilesMain) : null,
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
