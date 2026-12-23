// Rune Match (Region 1, the Luminous Library), Aunt Kayla's second game. Rune stones hang on the library wall. Swap two
// side by side; three or more of a kind in a line send their light to the Lantern of Knowledge. Later walls have ink
// stains to wipe away and torn pages to bring down, and big matches leave stones that clear far more. The rules live
// in runeMatchBoard.ts; the walls in runeMatchLevels.ts.

import { loadClips, type Clips } from "../framework/clips";
import { canvas, clamp, damp, drawCentred, drawCover, easeBack, easeInOut, easeOut, glowOf, H, lerp, Particles, rand, shard, softLight, trimmed, twinkle, vignette, W, type Img } from "../framework/draw";
import type { Input } from "../framework/input";
import type { Hud, Level, LevelContext, MinigameDef } from "../framework/types";
import { bestMove, Board, BURST, COLUMN, countStep, isStone, PAGE, PRISM, remaining, ROW, type Goals, type Step, type Tile } from "./runeMatchBoard";
import { STORY_WALLS, WALLS } from "./runeMatchLevels";

/** The light each rune gives: flame, wave, leaf, sun, moon, star; then the stones. */
const LIGHT = ["255,120,70", "90,180,255", "130,240,110", "255,205,90", "200,130,255", "245,240,225", "225,232,245", "225,232,245", "255,160,80", "235,220,255"];
/** The puff of light each rune goes up in; the stones all go in gold. */
const PUFFS = ["puff_orange", "puff_blue", "puff_green", "puff_gold", "puff_violet"] as const;
/** Ink is a goal like the runes, but not a tile; this is its number in the panel. */
const INK = 100;
const SWAP_S = 0.17;
const CLEAR_S = 0.3;
const DEAL_S = 0.5;
/** Seconds without a swap before a good one starts to wiggle: sooner in easy mode. */
const HINT_S = { easy: 4, normal: 10 };
const LANTERN = { x: 1700, y: 560, h: 470 };
const PANEL = { x: 56, y: 250, w: 350 };

interface Art {
  back: Img;
  /** The nine stones, by kind; the column arrow is the row arrow stood on end. */
  stones: Img[];
  glows: Img[];
  page: Img;
  lanternDark: Img;
  lanternLit: Img;
  spark: Img[];
  halo: Img;
  shard: Img;
  mote: Img;
  vignette: Img;
  clips: Clips;
  icon: string;
}

type Phase =
  | { is: "idle" }
  | { is: "swap"; a: number; b: number; back: boolean }
  | { is: "clear"; step: Step }
  | { is: "fall" }
  | { is: "deal"; dealt: boolean };

/** A streak of light on its way to the panel or the lantern. */
interface Flier {
  x: number; y: number; tx: number; ty: number; bend: number;
  t: number; img: Img; goal: number;
}

/** Rows fallen after t seconds, and the seconds a fall of that many rows takes. */
const fallen = (t: number) => 3 * t + 20 * t * t;
const fallTime = (rows: number) => (-3 + Math.sqrt(9 + 80 * rows)) / 40;

class RuneWall implements Level {
  hud: Hud;
  state: Level["state"] = "playing";
  shards = 0;

  private board: Board;
  private left: Goals;
  private asked: Goals;
  private total: number;
  private moves: number;
  private allowed: number;
  private phase: Phase = { is: "idle" };
  private t = 0;
  private time = 0;
  private combo = 0;
  private cell: number;
  private ox: number;
  private oy: number;
  private cursor: number;
  private cursorAt: { x: number; y: number };
  private picked = false;
  private repeat = 0;
  private idle = 0;
  private hint: [number, number] | null = null;
  private fx = new Particles();
  private fliers: Flier[] = [];
  private bump: number[] = [];
  private shake = 0;
  private lantern: number;
  private shardCell: number;
  private wall: HTMLCanvasElement;
  private wonT = -1;

  constructor(private c: LevelContext<Art>) {
    const data = WALLS[Math.min(c.level, WALLS.length - 1)];
    const b = (this.board = new Board(data.rows, data.kinds, Math.random));
    const goals = (): Goals => ({
      runes: { ...data.runes },
      ink: b.ink.reduce((sum, n) => sum + n, 0),
      pages: b.tiles.filter((tile) => tile?.kind === PAGE).length,
    });
    this.left = goals();
    this.asked = goals();
    this.total = remaining(this.asked);
    this.allowed = this.moves = Math.ceil(data.moves * (c.easy ? 1.5 : 1));
    this.cell = Math.floor(Math.min(1010 / b.w, 830 / b.h, 126));
    this.ox = 976 - (this.cell * b.w) / 2;
    this.oy = 140 + (880 - this.cell * b.h) / 2;
    this.cursor = this.openCell(Math.floor(b.h / 2) * b.w + Math.floor(b.w / 2));
    this.cursorAt = this.centre(this.cursor);
    this.lantern = c.cleared / c.levels;
    const low = b.tiles.flatMap((tile, i) => (tile && tile.kind !== PAGE && i >= (b.h / 2) * b.w ? [i] : []));
    this.shardCell = low[Math.floor(Math.random() * low.length)] ?? -1;
    this.wall = this.paintWall();
    const icons = this.wants().map((want) => this.iconOf(want.goal));
    this.hud = { hearts: 0, heartsMax: 0, progress: 0, goal: this.total, icons: icons.length === 1 && icons[0] ? icons : [c.art.icon], active: -1, note: "" };
  }

  private centre(i: number): { x: number; y: number } {
    return { x: this.ox + ((i % this.board.w) + 0.5) * this.cell, y: this.oy + (Math.floor(i / this.board.w) + 0.5) * this.cell };
  }

  private openCell(from: number): number {
    const b = this.board, at = { x: from % b.w, y: Math.floor(from / b.w) };
    let best = from, score = Infinity;
    b.tiles.forEach((tile, i) => {
      const d = Math.hypot((i % b.w) - at.x, Math.floor(i / b.w) - at.y);
      if (tile && d < score) [best, score] = [i, d];
    });
    return best;
  }

  /** What the level asks for, one entry per line of the panel. `goal`: a rune's kind, or INK or PAGE. */
  private wants(): { goal: number; left: number; of: number }[] {
    const out = Object.keys(this.asked.runes).map(Number).map((k) => ({ goal: k, left: this.left.runes[k] ?? 0, of: this.asked.runes[k] ?? 0 }));
    if (this.asked.ink) out.push({ goal: INK, left: this.left.ink, of: this.asked.ink });
    if (this.asked.pages) out.push({ goal: PAGE, left: this.left.pages, of: this.asked.pages });
    return out;
  }

  private iconOf(goal: number): string {
    const img = goal === PAGE ? this.c.art.page : this.c.art.stones[goal];
    if (!img) return "";
    const c = canvas(64, 64);
    drawCentred(c.getContext("2d")!, img, 32, 32, 60);
    return c.toDataURL();
  }

  // --- play ----------------------------------------------------------------------------------------------------------

  update(dt: number, input: Input): void {
    this.time += dt;
    this.t += dt;
    if (this.state === "playing") this.steer(dt, input);
    this.cursorAt.x = damp(this.cursorAt.x, this.centre(this.cursor).x, 26, dt);
    this.cursorAt.y = damp(this.cursorAt.y, this.centre(this.cursor).y, 26, dt);
    this.advance();
    this.fly(dt);
    this.fx.update(dt);
    this.shake = Math.max(0, this.shake - dt * 3);
    this.bump = this.bump.map((n) => Math.max(0, (n ?? 0) - dt * 4));
    if (this.wonT >= 0) this.wonT += dt;
    const done = this.total - remaining(this.left);
    this.lantern = damp(this.lantern, (this.c.cleared + done / this.total) / this.c.levels, 3, dt);
    this.hud.progress = done;
  }

  private steer(dt: number, input: Input): void {
    const ready = this.phase.is === "idle";
    this.repeat -= dt;
    for (const [button, dx, dy] of [["left", -1, 0], ["right", 1, 0], ["up", 0, -1], ["down", 0, 1]] as const) {
      const fresh = input.pressed(button);
      // Held down, the cursor keeps going; a swap always needs its own press.
      if (!fresh && !(input.held(button) && this.repeat <= 0 && !this.picked)) continue;
      this.repeat = fresh ? 0.32 : 0.1;
      if (this.picked) {
        const to = this.board.beside(this.cursor, dx, dy);
        if (ready && to >= 0 && this.board.tiles[to]) this.trade(this.cursor, to);
      } else this.step(dx, dy);
      break;
    }
    if (input.pressed("a") && ready) {
      if (!this.picked) {
        this.picked = true;
        this.c.sfx.pop(0.2);
      } else if (isStone(this.board.tiles[this.cursor]?.kind ?? -1)) this.tap();
      else this.picked = false;
    }
    if (input.pressed("b")) {
      if (this.picked) this.picked = false;
      else if (this.c.easy) this.idle = HINT_S.easy;
    }
    if (ready) this.idle += dt;
    if (ready && !this.hint && this.idle >= (this.c.easy ? HINT_S.easy : HINT_S.normal)) this.hint = bestMove(this.board, this.left);
  }

  /** Move the cursor to the next stone that way, over any bare wall. */
  private step(dx: number, dy: number): void {
    let to = this.board.beside(this.cursor, dx, dy);
    while (to >= 0 && this.board.wall[to]) to = this.board.beside(to, dx, dy);
    if (to < 0) return;
    this.cursor = to;
    this.c.sfx.chime(7, { gain: 0.05, length: 0.12 });
  }

  private go(phase: Phase): void {
    this.phase = phase;
    this.t = 0;
  }

  private trade(a: number, b: number): void {
    this.picked = false;
    const works = this.board.works(a, b);
    this.board.swap(a, b);
    this.go({ is: "swap", a, b, back: !works });
    if (works) {
      this.spend();
      this.cursor = b;
      this.c.sfx.whoosh({ gain: 0.1, length: 0.22, from: 900, to: 2200 });
    } else this.c.sfx.chime(1, { gain: 0.14, length: 0.3 });
  }

  /** Set off the stone under the cursor where it stands: that uses a swap too. */
  private tap(): void {
    const step = this.board.tap(this.cursor);
    this.picked = false;
    if (!step) return;
    this.spend();
    this.show(step);
  }

  private spend(): void {
    this.moves--;
    this.combo = 0;
    this.idle = 0;
    this.hint = null;
  }

  /** Swap, clear, fall, and clear again until the wall is still. */
  private advance(): void {
    const b = this.board, p = this.phase;
    if (p.is === "swap" && this.t >= SWAP_S * (p.back ? 2 : 1)) {
      if (p.back) {
        b.swap(p.a, p.b);
        return this.go({ is: "idle" });
      }
      const step = b.setOff(p.b, p.a) ?? b.match([p.b, p.a]);
      if (step) this.show(step);
      else this.settled();
    } else if (p.is === "clear" && this.t >= CLEAR_S + (p.step.blasts.length ? 0.12 : 0)) this.drop();
    else if (p.is === "fall") {
      const tallest = Math.max(0, ...b.tiles.map((tile) => tile?.drop ?? 0));
      if (this.t < fallTime(tallest) + 0.08) return;
      for (const tile of b.tiles) if (tile) tile.drop = 0;
      const pages = b.takePages();
      for (const { cell } of pages) {
        this.left.pages--;
        const at = this.centre(cell);
        this.launch(at.x, at.y, PAGE, this.c.art.page);
        this.fx.burst(at.x, at.y, this.c.art.spark[3], { count: 20, speed: 360, size: 40 });
        this.fx.clip(this.c.art.clips.sparkle_gold, at.x, at.y, this.cell * 2.6);
        this.c.sfx.chime(9, { gain: 0.3, length: 1.4 });
      }
      if (pages.length) return this.drop();
      const step = b.match();
      if (step) this.show(step);
      else this.settled();
    } else if (p.is === "deal") {
      if (!p.dealt && this.t >= DEAL_S / 2) {
        b.deal();
        p.dealt = true;
      }
      if (this.t >= DEAL_S) this.go({ is: "idle" });
    }
  }

  private drop(): void {
    this.board.fall();
    this.go({ is: "fall" });
  }

  /** Nothing left moving: is the level over, or is there still a swap to make? */
  private settled(): void {
    this.go({ is: "idle" });
    if (remaining(this.left) <= 0) {
      this.state = "won";
      this.wonT = 0;
      this.picked = false;
      this.c.sfx.sample("beacon_activate", 0.5);
      [[0, -120, 0.1], [-150, -260, 0.45], [120, -300, 0.75]].forEach(([dx, dy, delay]) => this.fx.clip(this.c.art.clips.firework_gold, LANTERN.x + dx, LANTERN.y + dy, 420, { delay }));
      for (let i = 0; i < 26; i++) this.fx.add({ x: LANTERN.x + rand(-90, 90), y: LANTERN.y + rand(-150, 120), vx: rand(-160, 160), vy: rand(-320, -60), img: this.c.art.spark[3], size: rand(30, 70), life: rand(0.8, 1.6), gravity: 60 });
    } else if (this.moves <= 0) this.state = "lost";
    else if (!this.board.moves().length) {
      this.go({ is: "deal", dealt: false });
      this.c.sfx.whoosh({ gain: 0.2, length: DEAL_S, from: 600, to: 2400 });
    }
  }

  /** Take a step's results into the score and set its lights and sounds going. */
  private show(step: Step): void {
    const before = { ...this.left.runes }, a = this.c.art;
    countStep(this.left, step);
    this.combo++;
    this.go({ is: "clear", step });
    this.c.sfx.chime(Math.min(10, 1 + this.combo * 2), { gain: 0.3, length: 0.8 });
    this.c.sfx.chime(Math.min(12, 3 + this.combo * 2), { gain: 0.2, length: 0.8, delay: 0.07 });
    if (step.made.length) this.c.sfx.chime(10, { gain: 0.25, length: 1.2, delay: 0.14 });
    if (step.blasts.length) {
      this.c.sfx.whoosh({ gain: 0.3, length: 0.5, from: 500, to: 2800 });
      this.c.sfx.thud(0.3);
      this.shake = Math.min(1, 0.4 + step.blasts.length * 0.15);
    }
    for (const blast of step.blasts) {
      const at = this.centre(blast.cell);
      if (blast.kind === BURST) this.fx.clip(a.clips.ring_gold, at.x, at.y, this.cell * (blast.cells.length > 9 ? 7 : 4.6));
      else if (blast.kind === PRISM) this.fx.clip(a.clips.sparkle_violet, at.x, at.y, this.cell * 3.4);
    }
    for (const { cell, tile } of step.cleared) {
      const at = this.centre(cell), kind = Math.max(0, tile.kind);
      this.fx.burst(at.x, at.y, a.spark[kind], { count: step.cleared.length > 14 ? 4 : 8, speed: 260, size: 30, life: 0.5, gravity: 120 });
      // a big blast has light enough of its own
      if (step.cleared.length <= 12) this.fx.clip(a.clips[PUFFS[kind] ?? "puff_gold"], at.x, at.y - this.cell * 0.25, this.cell * 1.7, { alpha: 0.8 });
      if ((before[tile.kind] ?? 0) > 0) {
        before[tile.kind]!--;
        this.launch(at.x, at.y, tile.kind, a.spark[kind]);
      }
      if (cell === this.shardCell) {
        this.shardCell = -1;
        this.shards = 1;
        this.fx.burst(at.x, at.y, a.shard, { count: 8, speed: 260, size: 40, life: 0.9, gravity: 60 });
        this.c.sfx.chime(12, { gain: 0.2, length: 1.6 });
      }
    }
    for (const cell of step.inked) {
      const at = this.centre(cell);
      this.launch(at.x, at.y, INK, a.spark[5]);
    }
  }

  /** Where a goal's line sits on the panel. */
  private goalAt(goal: number): { x: number; y: number } {
    const n = this.wants().findIndex((want) => want.goal === goal);
    return { x: PANEL.x + 84, y: PANEL.y + 118 + n * 96 };
  }

  private launch(x: number, y: number, goal: number, img: Img): void {
    if (this.fliers.length > 60) return;
    const to = this.goalAt(goal);
    this.fliers.push({ x, y, tx: to.x, ty: to.y, bend: rand(-160, 160), t: -rand(0, 0.12), img, goal });
  }

  private fly(dt: number): void {
    for (const f of this.fliers) f.t += dt / 0.65;
    for (const f of this.fliers) if (f.t >= 1) {
      const line = this.wants().findIndex((want) => want.goal === f.goal);
      this.bump[line] = 1;
    }
    this.fliers = this.fliers.filter((f) => f.t < 1);
  }

  rest(dt: number): void {
    this.fx.update(dt);
  }

  stars(): number {
    const spare = this.moves / this.allowed;
    return spare >= 0.35 ? 3 : spare >= 0.12 ? 2 : 1;
  }

  // --- drawing -------------------------------------------------------------------------------------------------------

  draw(g: CanvasRenderingContext2D): void {
    const a = this.c.art;
    drawCover(g, a.back);
    this.drawLantern(g);
    this.drawPanel(g);
    g.save();
    if (this.shake > 0) g.translate(Math.sin(this.time * 70) * this.shake * 6, Math.cos(this.time * 57) * this.shake * 5);
    g.drawImage(this.wall, this.ox - 40, this.oy - 40);
    this.drawInk(g);
    this.drawCursor(g, false);
    this.drawTiles(g);
    this.drawBlasts(g);
    this.drawCursor(g, true);
    g.restore();
    this.drawFliers(g);
    this.fx.draw(g, false);
    this.fx.draw(g, true);
    g.drawImage(a.vignette, 0, 0);
  }

  /** The carved slab the runes hang on, with a socket for each; made once. */
  private paintWall(): HTMLCanvasElement {
    const b = this.board, s = this.cell, pad = 40;
    const c = canvas(b.w * s + pad * 2, b.h * s + pad * 2);
    const g = c.getContext("2d")!;
    const open = (x: number, y: number) => x >= 0 && y >= 0 && x < b.w && y < b.h && !b.wall[y * b.w + x];
    // The slab follows the wall's shape: every open cell grown outward, in gold and then in stone.
    for (const [grow, colour, blur] of [[18, "#241a10", 26], [15, "#c39a48", 0], [11, "#6d5122", 0], [8, "#2c241d", 0]] as const) {
      g.fillStyle = colour;
      g.shadowColor = "rgba(0,0,0,0.75)";
      g.shadowBlur = blur;
      g.beginPath();
      for (let y = 0; y < b.h; y++) for (let x = 0; x < b.w; x++) if (open(x, y)) g.roundRect(pad + x * s - grow, pad + y * s - grow, s + grow * 2, s + grow * 2, 16);
      g.fill();
    }
    g.shadowBlur = 0;
    for (let y = 0; y < b.h; y++)
      for (let x = 0; x < b.w; x++) {
        if (!open(x, y)) continue;
        const px = pad + x * s, py = pad + y * s, tone = (x + y) % 2 ? 50 : 58;
        g.fillStyle = `rgb(${tone + 8},${tone},${tone - 8})`;
        g.beginPath();
        g.roundRect(px + 3, py + 3, s - 6, s - 6, 14);
        g.fill();
        // cut into the stone: dark along the top, a little light along the bottom
        g.lineWidth = 3;
        g.strokeStyle = "rgba(0,0,0,0.45)";
        g.beginPath();
        g.moveTo(px + 14, py + 5);
        g.lineTo(px + s - 14, py + 5);
        g.stroke();
        g.strokeStyle = "rgba(255,226,170,0.16)";
        g.beginPath();
        g.moveTo(px + 14, py + s - 5);
        g.lineTo(px + s - 14, py + s - 5);
        g.stroke();
      }
    return c;
  }

  private drawInk(g: CanvasRenderingContext2D): void {
    this.board.ink.forEach((coats, i) => {
      if (!coats) return;
      const p = this.centre(i);
      blot(g, p.x, p.y, this.cell, coats, i);
    });
  }

  private drawTiles(g: CanvasRenderingContext2D): void {
    const b = this.board, s = this.cell, p = this.phase;
    const hint = this.hint && p.is === "idle" && this.state === "playing" ? this.hint : null;
    if (p.is === "clear") {
      const t = clamp(this.t / CLEAR_S, 0, 1);
      for (const { cell, tile } of p.step.cleared) {
        const at = this.centre(cell);
        this.drawTile(g, tile, at.x, at.y, { size: t < 0.3 ? 1 + t * 0.6 : 1.18 * (1 - (t - 0.3) / 0.7), glow: 1 });
      }
    }
    b.tiles.forEach((tile, i) => {
      if (!tile) return;
      const at = this.centre(i);
      let { x, y } = at, size = 1, squash = 0, alpha = 1, glow = 0, rot = 0;
      if (p.is === "swap" && (i === p.a || i === p.b)) {
        const from = this.centre(i === p.a ? p.b : p.a), u = this.t / SWAP_S;
        // A swap that does nothing goes there and comes back.
        const k = easeInOut(clamp(p.back ? (u < 1 ? u : 2 - u) : u, 0, 1)), there = p.back ? k * 0.55 : k;
        x = lerp(from.x, at.x, there);
        y = lerp(from.y, at.y, there);
      } else if (p.is === "fall" && tile.drop > 0) {
        const up = Math.max(0, tile.drop - fallen(this.t));
        y -= up * s;
        // New runes come out of the wall above their part of the column.
        alpha = clamp(1 - (up - this.rowsBelowTop(i)), 0, 1);
        const landed = (this.t - fallTime(tile.drop)) / 0.14;
        if (landed > 0 && landed < 1) squash = Math.sin(landed * Math.PI) * 0.09;
      } else if (p.is === "clear" && p.step.made.some((m) => m.tile === tile)) {
        size = easeBack(clamp(this.t / CLEAR_S, 0, 1));
        glow = 1;
      } else if (p.is === "deal") size = Math.abs(Math.cos((clamp(this.t / DEAL_S, 0, 1)) * Math.PI));
      if (hint?.includes(i)) {
        const beat = (this.time * 1.4) % 1;
        rot = beat < 0.5 ? Math.sin(beat * Math.PI * 8) * 0.12 : 0;
        glow = 0.6;
      }
      if (this.picked && i === this.cursor) [size, glow] = [1.12, 0.8];
      if (alpha > 0) this.drawTile(g, tile, x, y, { size, squash, alpha, glow, rot });
      if (i === this.shardCell && (p.is === "idle" || p.is === "swap")) drawCentred(g, this.c.art.shard, at.x + s * 0.32, at.y + s * 0.3, s * 0.34, { alpha: 0.65 + 0.35 * Math.sin(this.time * 4) });
    });
  }

  private rowsBelowTop(i: number): number {
    let n = 0;
    for (let j = this.board.beside(i, 0, -1); j >= 0 && !this.board.wall[j]; j = this.board.beside(j, 0, -1)) n++;
    return n;
  }

  private drawTile(g: CanvasRenderingContext2D, tile: Tile, x: number, y: number, { size = 1, squash = 0, alpha = 1, glow = 0, rot = 0 }): void {
    if (tile.kind < 0 || size <= 0) return;
    const a = this.c.art, s = this.cell;
    if (isStone(tile.kind)) glow = Math.max(glow, 0.45 + 0.25 * Math.sin(this.time * 4 + tile.id));
    if (glow > 0 && tile.kind !== PAGE) {
      g.save();
      g.globalCompositeOperation = "lighter";
      drawCentred(g, a.glows[tile.kind], x, y, s * 1.35 * size, { alpha: glow * alpha * 0.8 });
      g.restore();
    }
    const img = tile.kind === PAGE ? a.page : a.stones[tile.kind];
    const turn = tile.kind === COLUMN ? Math.PI / 2 : 0;
    // The row and column stones turn their picture, so the squash goes on whichever side is up.
    const [sx, sy] = turn ? [size * (1 - squash), size * (1 + squash)] : [size * (1 + squash), size * (1 - squash)];
    drawCentred(g, img, x, y + squash * s * 0.4, s * 0.88, { rot: rot + turn, sx, sy, alpha });
  }

  private drawBlasts(g: CanvasRenderingContext2D): void {
    if (this.phase.is !== "clear") return;
    const { blasts } = this.phase.step, b = this.board, s = this.cell;
    const t = clamp(this.t / (CLEAR_S + 0.12), 0, 1), fade = 1 - t;
    g.save();
    g.globalCompositeOperation = "lighter";
    for (const blast of blasts) {
      const at = this.centre(blast.cell), colour = LIGHT[blast.kind];
      if (blast.kind === ROW || blast.kind === COLUMN) {
        const across = blast.kind === ROW, reach = easeOut(Math.min(1, t * 2)) * (across ? b.w : b.h) * s;
        for (const [thick, k] of [[0.7, 0.25], [0.3, 0.5], [0.08, 1]] as const) {
          g.fillStyle = `rgba(${colour},${k * fade})`;
          const half = (s * thick) / 2;
          if (across) {
            const x0 = Math.max(this.ox, at.x - reach), x1 = Math.min(this.ox + b.w * s, at.x + reach);
            g.fillRect(x0, at.y - half, x1 - x0, half * 2);
          } else {
            const y0 = Math.max(this.oy, at.y - reach), y1 = Math.min(this.oy + b.h * s, at.y + reach);
            g.fillRect(at.x - half, y0, half * 2, y1 - y0);
          }
        }
      } else if (blast.kind === BURST) {
        const wide = blast.cells.length > 9 ? 3 : 1.9, r = s * wide * easeOut(t);
        drawCentred(g, this.c.art.halo, at.x, at.y, r * 2.4, { alpha: fade });
        g.strokeStyle = `rgba(${colour},${fade})`;
        g.lineWidth = 14 * fade + 2;
        g.beginPath();
        g.arc(at.x, at.y, r, 0, Math.PI * 2);
        g.stroke();
      } else {
        g.lineCap = "round";
        for (const cell of blast.cells) {
          const to = this.centre(cell);
          g.strokeStyle = `hsla(${(cell * 47) % 360},100%,78%,${fade * 0.8})`;
          g.lineWidth = 5;
          g.beginPath();
          g.moveTo(at.x, at.y);
          g.lineTo(lerp(at.x, to.x, easeOut(Math.min(1, t * 2.5))), lerp(at.y, to.y, easeOut(Math.min(1, t * 2.5))));
          g.stroke();
        }
      }
    }
    g.restore();
  }

  /** Under the runes a warm square; over them the four corners, so the rune itself stays clear. */
  private drawCursor(g: CanvasRenderingContext2D, over: boolean): void {
    if (this.state !== "playing") return;
    const { x, y } = this.cursorAt, s = this.cell, pulse = 0.5 + 0.5 * Math.sin(this.time * 5);
    g.save();
    if (!over) {
      g.fillStyle = `rgba(255,222,140,${this.picked ? 0.4 : 0.2})`;
      g.beginPath();
      g.roundRect(x - s / 2 + 3, y - s / 2 + 3, s - 6, s - 6, 14);
      g.fill();
    } else {
      const r = s * (0.48 + pulse * 0.025), arm = s * 0.2;
      for (const [width, colour] of [[11, "rgba(40,20,0,0.65)"], [6, this.picked ? "#ffffff" : "#ffe08a"]] as const) {
        g.strokeStyle = colour;
        g.lineWidth = width;
        g.lineCap = "round";
        for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
          g.beginPath();
          g.moveTo(x + sx * r, y + sy * (r - arm));
          g.lineTo(x + sx * r, y + sy * r);
          g.lineTo(x + sx * (r - arm), y + sy * r);
          g.stroke();
        }
      }
      if (this.picked) {
        // little arrows: which ways this one can go
        g.fillStyle = "#ffffff";
        g.strokeStyle = "rgba(40,20,0,0.8)";
        g.lineWidth = 6;
        for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
          const to = this.board.beside(this.cursor, dx, dy);
          if (to < 0 || !this.board.tiles[to]) continue;
          g.save();
          g.translate(x + dx * s * (0.62 + pulse * 0.05), y + dy * s * (0.62 + pulse * 0.05));
          g.rotate(Math.atan2(dy, dx));
          g.beginPath();
          g.moveTo(18, 0);
          g.lineTo(-8, -17);
          g.lineTo(-8, 17);
          g.closePath();
          g.stroke();
          g.fill();
          g.restore();
        }
      }
    }
    g.restore();
  }

  private drawPanel(g: CanvasRenderingContext2D): void {
    const wants = this.wants(), h = 74 + wants.length * 96 + 150, { x, y, w } = PANEL, a = this.c.art;
    g.save();
    g.shadowColor = "rgba(0,0,0,0.6)";
    g.shadowBlur = 24;
    g.fillStyle = "#efe0b9";
    g.beginPath();
    g.roundRect(x, y, w, h, 14);
    g.fill();
    g.shadowBlur = 0;
    g.strokeStyle = "#8a6428";
    g.lineWidth = 4;
    g.stroke();
    g.strokeStyle = "rgba(138,100,40,0.45)";
    g.lineWidth = 2;
    g.beginPath();
    g.roundRect(x + 9, y + 9, w - 18, h - 18, 9);
    g.stroke();
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillStyle = "#6b1f16";
    g.font = "700 30px Cinzel Variable, serif";
    g.fillText("Still to do", x + w / 2, y + 44);
    wants.forEach((want, n) => {
      const at = this.goalAt(want.goal), up = 1 + 0.25 * (this.bump[n] ?? 0);
      if (want.goal === INK) blot(g, at.x, at.y, 74 * up, 1, 3);
      else drawCentred(g, want.goal === PAGE ? a.page : a.stones[want.goal], at.x, at.y, 82 * up);
      if (want.left > 0) {
        g.fillStyle = "#3a2612";
        g.font = "700 54px Alegreya Variable, serif";
        g.fillText(String(want.left), x + w * 0.66, at.y + 4);
      } else {
        g.strokeStyle = "#3f7d33";
        g.lineWidth = 11;
        g.lineCap = g.lineJoin = "round";
        g.beginPath();
        g.moveTo(x + w * 0.58, at.y + 2);
        g.lineTo(x + w * 0.64, at.y + 20);
        g.lineTo(x + w * 0.76, at.y - 20);
        g.stroke();
      }
    });
    const low = this.moves <= 3 && this.state === "playing", base = y + h - 84;
    g.strokeStyle = "rgba(138,100,40,0.5)";
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(x + 40, base - 52);
    g.lineTo(x + w - 40, base - 52);
    g.stroke();
    g.fillStyle = low ? "#b3261a" : "#3a2612";
    g.font = `700 ${Math.round(76 + (low ? 6 * Math.sin(this.time * 6) : 0))}px Alegreya Variable, serif`;
    g.fillText(String(this.moves), x + w / 2, base);
    g.font = "600 28px Alegreya Variable, serif";
    g.fillText(this.moves === 1 ? "swap left" : "swaps left", x + w / 2, base + 50);
    g.restore();
  }

  private drawLantern(g: CanvasRenderingContext2D): void {
    const a = this.c.art, lit = clamp(this.lantern, 0, 1), flare = this.wonT >= 0 ? Math.max(0, 1 - this.wonT) : 0;
    g.save();
    g.globalCompositeOperation = "lighter";
    drawCentred(g, a.halo, LANTERN.x, LANTERN.y + 40, 620 + flare * 420, { alpha: clamp(0.1 + lit * 0.5 + flare * 0.5 + 0.04 * Math.sin(this.time * 2.4), 0, 1) });
    g.restore();
    drawCentred(g, a.lanternDark, LANTERN.x, LANTERN.y, LANTERN.h);
    drawCentred(g, a.lanternLit, LANTERN.x, LANTERN.y, LANTERN.h, { alpha: clamp(lit + flare * 0.6, 0, 1) });
    if (Math.random() < 0.02 + lit * 0.08) this.fx.add({ x: LANTERN.x + rand(-80, 80), y: LANTERN.y + rand(-40, 140), vy: rand(-60, -20), vx: rand(-12, 12), img: a.mote, size: rand(12, 26), life: rand(1, 2.2), drag: 0.8 });
  }

  private drawFliers(g: CanvasRenderingContext2D): void {
    g.save();
    for (const f of this.fliers) {
      if (f.t < 0) continue;
      const u = easeInOut(f.t), page = f.goal === PAGE;
      const x = lerp(f.x, f.tx, u), y = lerp(f.y, f.ty, u) + Math.sin(u * Math.PI) * f.bend;
      g.globalCompositeOperation = page ? "source-over" : "lighter";
      drawCentred(g, f.img, x, y, page ? this.cell * 0.88 : lerp(64, 44, u), { rot: page ? 0 : f.t * 5 });
      if (!page && Math.random() < 0.5) this.fx.add({ x, y, img: f.img, size: 20, life: 0.35, drag: 0.4 });
    }
    g.restore();
  }
}

/** An ink stain that fills its socket, a different splash for each cell; a thick one is darker, with a second rim. */
function blot(g: CanvasRenderingContext2D, x: number, y: number, s: number, coats: number, seed: number): void {
  g.save();
  g.translate(x, y);
  g.fillStyle = coats > 1 ? "#0a0620" : "#2c1c78";
  g.strokeStyle = coats > 1 ? "#8f7bff" : "#6a55d8";
  g.lineWidth = s * 0.03;
  g.lineJoin = "round";
  g.beginPath();
  for (let k = 0; k < 40; k++) {
    // a rounded square with a wobbling edge
    const a = (k / 40) * Math.PI * 2, c = Math.cos(a), n = Math.sin(a);
    const square = 0.46 / Math.pow(Math.pow(Math.abs(c), 5) + Math.pow(Math.abs(n), 5), 0.2);
    const r = s * (square - 0.022 + 0.022 * Math.sin(a * 7 + seed * 1.3) + 0.014 * Math.sin(a * 12 + seed * 2.1));
    g.lineTo(c * r, n * r);
  }
  g.closePath();
  g.fill();
  g.stroke();
  g.fillStyle = g.strokeStyle;
  for (let k = 0; k < 4; k++) {
    // drops in the corners, where the rune leaves room
    const cx = (k % 2 ? 1 : -1) * s * 0.35, cy = (k < 2 ? -1 : 1) * s * 0.35;
    g.beginPath();
    g.arc(cx, cy, s * (0.025 + ((seed + k) % 3) * 0.012), 0, Math.PI * 2);
    g.fill();
  }
  if (coats > 1) {
    g.beginPath();
    g.roundRect(-s * 0.39, -s * 0.39, s * 0.78, s * 0.78, s * 0.2);
    g.stroke();
  }
  g.restore();
}

/** A torn page of old writing, drawn in code. */
function drawPage(size = 220): HTMLCanvasElement {
  const c = canvas(size, size), g = c.getContext("2d")!;
  g.translate(size / 2, size / 2);
  g.rotate(-0.08);
  g.shadowColor = "rgba(0,0,0,0.5)";
  g.shadowBlur = size * 0.05;
  g.shadowOffsetY = size * 0.02;
  const w = size * 0.33, h = size * 0.42;
  const paper = g.createLinearGradient(-w, -h, w, h);
  paper.addColorStop(0, "#fff6da");
  paper.addColorStop(1, "#dcbf84");
  g.fillStyle = paper;
  g.beginPath();
  g.moveTo(-w, -h);
  g.lineTo(w * 0.7, -h);
  g.lineTo(w, -h * 0.72);
  g.lineTo(w, h * 0.8);
  // the torn edge
  for (let k = 0; k <= 9; k++) g.lineTo(w - (k / 9) * w * 2, h * (k % 2 ? 0.98 : 0.84));
  g.closePath();
  g.fill();
  g.shadowColor = "transparent";
  g.strokeStyle = "#9a7434";
  g.lineWidth = size * 0.012;
  g.stroke();
  g.fillStyle = "#c9a663";
  g.beginPath();
  g.moveTo(w * 0.7, -h);
  g.lineTo(w * 0.7, -h * 0.72);
  g.lineTo(w, -h * 0.72);
  g.fill();
  g.strokeStyle = "rgba(90,55,20,0.75)";
  g.lineWidth = size * 0.018;
  for (let k = 0; k < 5; k++) {
    const y = -h * 0.5 + k * h * 0.27;
    g.beginPath();
    g.moveTo(-w * 0.7, y);
    for (let i = 1; i <= 8; i++) g.lineTo(-w * 0.7 + (i / 8) * w * (k === 4 ? 0.8 : 1.35), y + (i % 2 ? -1 : 1) * size * 0.012);
    g.stroke();
  }
  return c;
}

/** A stand-in stone where the sheet is missing. */
function drawStone(kind: number, size = 200): HTMLCanvasElement {
  const c = canvas(size, size), g = c.getContext("2d")!;
  const fill = g.createRadialGradient(size * 0.4, size * 0.35, 4, size / 2, size / 2, size * 0.48);
  fill.addColorStop(0, "#fff");
  fill.addColorStop(0.35, `rgb(${LIGHT[kind]})`);
  fill.addColorStop(1, "#1c1420");
  g.fillStyle = fill;
  g.beginPath();
  g.arc(size / 2, size / 2, size * 0.46, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = "#fff8e0";
  g.font = `700 ${size * 0.5}px serif`;
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillText("♦≈♣☀☾★↔↕✹✦"[kind], size / 2, size / 2);
  return c;
}

/** One cell of the 3 x 3 sheet, cropped to its stone and made at the size it is drawn, so nothing is scaled each frame. */
function cut(sheet: Img, n: number): HTMLCanvasElement {
  const s = sheet.width / 3, cell = canvas(s, s);
  cell.getContext("2d")!.drawImage(sheet, (n % 3) * s, Math.floor(n / 3) * s, s, s, 0, 0, s, s);
  const stone = trimmed(cell, 0), side = 180, out = canvas(side, side);
  const g = out.getContext("2d")!, k = side / Math.max(stone.width, stone.height);
  g.imageSmoothingQuality = "high";
  g.drawImage(stone, (side - stone.width * k) / 2, (side - stone.height * k) / 2, stone.width * k, stone.height * k);
  return out;
}

export const runeMatch: MinigameDef<Art> = {
  id: "rune_match",
  title: "Rune Match",
  place: "The Luminous Library · Aunt Kayla",
  levels: WALLS.length,
  storyLevels: STORY_WALLS,
  touchPad: "stickFaces",
  levelName: (i) => `Wall ${i + 1}`,
  goal: (i) => (WALLS[i] ? `${WALLS[i].name}. ${WALLS[i].goal}` : "Line up three runes of a kind."),
  hint: (i) =>
    WALLS[i]?.rows.some((row) => row.includes("P"))
      ? "Look under the page. Every rune you clear below it brings it down a step."
      : WALLS[i]?.rows.some((row) => /i/i.test(row))
        ? "Look for matches on top of the ink first. Matches low on the wall shake everything above them."
        : "Look for four in a line. The stone it leaves can clear a whole row or column.",
  controls: () => [
    ["✚", "choose a rune"],
    ["A", "pick it up"],
    ["A ✚", "then swap it that way"],
    ["B", "put it down, or a hint in easy mode"],
  ],
  doneText: "Every rune is back in its place, and the Lantern of Knowledge is shining!",
  music: ["game_book_catch_3", "game_book_catch_2", "game_book_catch"],
  sounds: ["beacon_activate"],

  async load(image) {
    const [back, sheet, dark, lit] = await Promise.all([
      image("minigames/rune_match/bg"),
      image("minigames/rune_match/runes"),
      image("minigames/shared/lantern_knowledge_dark"),
      image("minigames/shared/lantern_knowledge_lit"),
    ]);
    const plain = (colour: string, w = W, h = H) => {
      const c = canvas(w, h), g = c.getContext("2d")!;
      g.fillStyle = colour;
      g.fillRect(0, 0, w, h);
      return c;
    };
    // On the sheet: the six runes, then the row arrow, the burst and the prism. The column arrow is the row one turned.
    const order = [0, 1, 2, 3, 4, 5, 6, 6, 7, 8];
    const cuts = sheet ? Array.from({ length: 9 }, (_, n) => cut(sheet, n)) : [];
    const stones = order.map((n, kind) => cuts[n] ?? drawStone(kind));
    const icon = canvas(64, 64);
    drawCentred(icon.getContext("2d")!, stones[PRISM], 32, 32, 60);
    return {
      back: back ?? plain("#3a322b"),
      stones,
      glows: stones.map((stone) => glowOf(stone, { blur: 14, size: 150, boost: 1.4 })),
      page: drawPage(),
      lanternDark: dark ? trimmed(dark) : plain("#4a3a22", 200, 380),
      lanternLit: lit ? trimmed(lit) : plain("#e0a640", 200, 380),
      spark: LIGHT.map((colour) => twinkle(colour)),
      halo: softLight("rgba(255,205,120,0.85)", 256),
      shard: shard(),
      mote: softLight("rgba(255,214,150,0.8)", 64),
      vignette: vignette(0.35),
      clips: await loadClips(image, ["puff_orange", "puff_blue", "puff_green", "puff_gold", "puff_violet", "ring_gold", "sparkle_gold", "sparkle_violet", "firework_gold"]),
      icon: icon.toDataURL(),
    };
  },

  level: (context) => new RuneWall(context),
};
