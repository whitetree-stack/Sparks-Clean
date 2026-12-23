// Light Bounce (Region 3, the Crystal Conservatory). A sunbeam falls across the frozen garden floor. Turn the glass
// prisms to bounce it onto every frozen flower; each one blooms where the light reaches it and becomes a prism that can
// be turned too. Later gardens have planters in the way, ice that melts in the light, rose and blue glass that tint
// the beam, and flowers that only wake to their own colour. The rules live in lightBounceBoard.ts; the gardens in
// lightBounceLevels.ts.

import { loadClips, type Clips } from "../framework/clips";
import { canvas, clamp, damp, drawCover, easeOut, H, lerp, Particles, rand, shard, softLight, trimmed, twinkle, vignette, W, type Img } from "../framework/draw";
import type { Input } from "../framework/input";
import type { Hud, Level, LevelContext, MinigameDef } from "../framework/types";
import { cloneState, parse, settle, startState, trace, turnable, wakes, type Board, type Colour, type State, type Trace } from "./lightBounceBoard";
import { GARDENS, STORY_GARDENS, type Garden as GardenData } from "./lightBounceLevels";

const BEAM: Record<Colour, string> = { gold: "255,214,120", rose: "255,120,170", blue: "120,185,255" };
const PETALS: Record<"plain" | Colour, [string, string]> = {
  plain: ["#fff4dc", "#f3c56a"],
  gold: ["#fff4dc", "#f3c56a"],
  rose: ["#ffb3cf", "#e0508a"],
  blue: ["#b8d8ff", "#4f86e8"],
};
/** Pixels per second the light travels when it finds a new way. */
const LIGHT_SPEED = 2600;
const BLOOM_S = 0.55;
const MELT_S = 0.75;

interface Art {
  frozen: Img;
  thawed: Img;
  prism: Img | null;
  ice: Img | null;
  /** Frozen and open flower pictures for plain, rose and blue flowers (null: drawn in code). */
  flowers: Record<"plain" | "rose" | "blue", { frozen: Img; open: Img } | null>;
  spark: Record<Colour, Img>;
  glow: Record<Colour, Img>;
  shard: Img;
  shardGlow: Img;
  mote: Img;
  vignette: Img;
  clips: Clips;
  icon: string;
}

/** A beam as drawn: a polyline in pixels with a colour per piece, grown out from its lamp. */
interface Path {
  pts: { x: number; y: number }[];
  colours: Colour[];
  length: number;
  shown: number;
  end: Trace["ends"][number] | null;
}

class Garden implements Level {
  hud: Hud;
  state: Level["state"] = "playing";
  shards = 0;

  private board: Board;
  private s: State;
  private par: number;
  private data: GardenData;
  /** The board after each turn of the stored best solution, from the start: the hint steers toward the next one. */
  private steps: State[];
  private goalState: State;
  private turns = 0;
  private cell: number;
  private ox: number;
  private oy: number;
  private time = 0;
  private cursor: number;
  private cursorAt: { x: number; y: number };
  /** Shown angle of each turnable piece, eased toward its real one. */
  private angle: number[];
  private paths = new Map<number, Path>();
  private blooming = new Map<number, number>();
  private melting = new Map<number, number>();
  private bloomDone: number[];
  private fx = new Particles();
  private floor: HTMLCanvasElement;
  private shardCell = -1;
  private shardT = -1;
  private hintCell = -1;
  private hintT = 0;
  private hintAsked = false;
  private wonT = -1;

  constructor(private c: LevelContext<Art>) {
    const garden = GARDENS[Math.min(c.level, GARDENS.length - 1)];
    this.data = garden;
    this.board = parse(garden.rows);
    this.s = startState(this.board);
    this.par = garden.par;
    this.steps = replay(this.board, garden.solution);
    this.goalState = this.steps[this.steps.length - 1];
    const b = this.board;
    // on a touch screen the stick and buttons sit at the sides, so the garden fits between them
    const touch = typeof matchMedia !== "undefined" && matchMedia("(pointer: coarse)").matches;
    const room = touch ? { w: 980, mid: 860 } : { w: 1560, mid: W / 2 };
    this.cell = Math.floor(Math.min(room.w / b.w, 840 / b.h, 150));
    this.ox = room.mid - (this.cell * b.w) / 2;
    this.oy = 150 + (870 - this.cell * b.h) / 2;
    this.angle = this.s.slash.map((sl) => (sl ? -Math.PI / 4 : Math.PI / 4));
    this.bloomDone = b.cells.map(() => -1);
    this.cursor = this.firstTurnable();
    this.cursorAt = this.centre(this.cursor);
    this.floor = this.paintFloor();
    this.placeShard();
    const total = b.cells.filter((cell) => cell.t === "flower").length;
    this.hud = { hearts: 0, heartsMax: 0, progress: 0, goal: total, icons: [c.art.icon], active: -1, note: "" };
  }

  private centre(i: number): { x: number; y: number } {
    const b = this.board;
    return { x: this.ox + ((i % b.w) + 0.5) * this.cell, y: this.oy + (Math.floor(i / b.w) + 0.5) * this.cell };
  }

  private firstTurnable(): number {
    const lamp = this.board.cells.findIndex((c) => c.t === "lamp");
    return this.nearest(this.centre(lamp)) ?? 0;
  }

  private nearest(from: { x: number; y: number }, dir?: { x: number; y: number }): number | undefined {
    let best: number | undefined, score = Infinity;
    this.board.cells.forEach((_, i) => {
      if (!turnable(this.board, this.s, i) || i === this.cursor && dir) return;
      const p = this.centre(i), dx = p.x - from.x, dy = p.y - from.y;
      let sc = Math.hypot(dx, dy);
      if (dir) {
        const along = dx * dir.x + dy * dir.y, side = Math.abs(dx * dir.y - dy * dir.x);
        if (along <= 1) return;
        sc = along + side * 2.2;
      }
      if (sc < score) { score = sc; best = i; }
    });
    return best;
  }

  /** The light shard waits on a stretch of floor the beam only crosses once the garden is nearly solved. */
  private placeShard(): void {
    const b = this.board;
    const end = this.goalState;
    const litCells = (st: State) => {
      const set = new Set<number>();
      for (const sg of trace(b, st).segments) {
        const n = Math.round(Math.abs(sg.x1 - sg.x0) + Math.abs(sg.y1 - sg.y0));
        for (let k = 0; k <= n; k++) {
          const x = Math.round(sg.x0 + Math.sign(sg.x1 - sg.x0) * k), y = Math.round(sg.y0 + Math.sign(sg.y1 - sg.y0) * k);
          if (x >= 0 && y >= 0 && x < b.w && y < b.h) set.add(y * b.w + x);
        }
      }
      return set;
    };
    const before = litCells(this.s), after = litCells(end);
    const choices = [...after].filter((i) => !before.has(i) && b.cells[i].t === "floor");
    if (choices.length) this.shardCell = choices[Math.floor(Math.random() * choices.length)];
  }

  // --- play ----------------------------------------------------------------------------------------------------------

  update(dt: number, input: Input): void {
    this.time += dt;
    const b = this.board, easy = this.c.easy;
    if (this.state === "playing") {
      for (const [btn, d] of [["left", { x: -1, y: 0 }], ["right", { x: 1, y: 0 }], ["up", { x: 0, y: -1 }], ["down", { x: 0, y: 1 }]] as const) {
        if (!input.pressed(btn)) continue;
        const next = this.nearest(this.centre(this.cursor), d);
        if (next !== undefined) { this.cursor = next; this.c.sfx.chime(7, { gain: 0.06, length: 0.15 }); }
      }
      if (input.pressed("a") && turnable(b, this.s, this.cursor)) this.turn(this.cursor);
      if (input.pressed("y")) this.startOver();
      if (easy && input.pressed("b")) this.hintAsked = true;
      // the hint waits for the light to settle, so it never counts on a bloom that a quick turn would cut off
      if (this.hintAsked && !this.busy()) { this.hintAsked = false; this.hint(); }
    }
    this.cursorAt.x = damp(this.cursorAt.x, this.centre(this.cursor).x, 22, dt);
    this.cursorAt.y = damp(this.cursorAt.y, this.centre(this.cursor).y, 22, dt);
    this.hintT = Math.max(0, this.hintT - dt);

    // turnable pieces swing smoothly to where they point
    this.s.slash.forEach((_, i) => {
      if (!turnable(b, this.s, i)) return;
      const target = this.targetAngle(i);
      this.angle[i] = damp(this.angle[i], target, 16, dt);
    });

    this.stepLight(dt);
    this.fx.update(dt);
    if (this.shardT >= 0) this.shardT += dt;

    const bloomed = this.s.bloomed.filter(Boolean).length;
    this.hud.progress = bloomed;
    this.hud.note = `Turns ${this.turns} · best ${this.par}`;
    if (this.state === "playing" && bloomed === this.hud.goal && this.blooming.size === 0) {
      this.state = "won";
      this.wonT = 0;
      this.c.sfx.fanfare();
      // every flower lets off a firework, one after another
      let n = 0;
      b.cells.forEach((cell, i) => {
        if (cell.t !== "flower") return;
        const p = this.centre(i);
        this.fx.clip(this.c.art.clips.firework_gold, p.x, p.y, 340, { delay: 0.12 * n++ });
      });
    }
    if (this.wonT >= 0) this.wonT += dt;
  }

  /** Each turn swings the prism a quarter turn clockwise; "/" and "\" alternate. */
  private targetAngle(i: number): number {
    const a = this.angle[i];
    const want = this.s.slash[i] ? -Math.PI / 4 : Math.PI / 4;
    // nearest equivalent of want (mod π) at or ahead of the current angle, so it always turns the same way
    let t = want;
    while (t < a - 0.01) t += Math.PI;
    while (t - Math.PI >= a - 0.01) t -= Math.PI;
    return t;
  }

  private turn(i: number): void {
    if (i === this.hintCell) this.hintT = 0;
    this.s.slash[i] = !this.s.slash[i];
    this.turns++;
    this.angle[i] = this.angle[i] % (Math.PI * 2);
    const p = this.centre(i);
    this.c.sfx.chime(4, { gain: 0.16, length: 0.4 });
    this.c.sfx.whoosh({ gain: 0.08, length: 0.25, from: 1200, to: 2600 });
    this.fx.burst(p.x, p.y, this.c.art.spark.gold, { count: 8, speed: 180, size: 26, life: 0.4, gravity: 0 });
  }

  /** The light is still travelling, a flower blooming or ice melting, or more of either still to come. */
  busy(): boolean {
    if (this.blooming.size || this.melting.size) return true;
    for (const p of this.paths.values()) if (p.shown < p.length - 0.5) return true;
    // a bloom that just finished may send light on to more flowers or ice before the paths catch up
    const ahead = settle(this.board, cloneState(this.s));
    return ahead.bloomed.some((on, i) => on !== this.s.bloomed[i]) || ahead.melted.some((on, i) => on !== this.s.melted[i]);
  }

  private startOver(): void {
    const fresh = startState(this.board);
    this.s = fresh;
    this.blooming.clear();
    this.melting.clear();
    this.bloomDone = this.bloomDone.map(() => -1);
    this.paths.clear();
    this.angle = fresh.slash.map((sl) => (sl ? -Math.PI / 4 : Math.PI / 4));
    this.cursor = this.firstTurnable();
    this.c.sfx.whoosh({ gain: 0.2, length: 0.6, from: 2400, to: 500 });
  }

  /**
   * Easy mode: show the next prism to turn, by following the stored best solution (nothing is searched on the
   * handheld). Find how far along it the garden already is (the furthest step whose blooms and melts have all happened),
   * then point at a piece that doesn't yet face the way the next step needs: the solution's own piece first.
   */
  private hint(): void {
    const b = this.board, sol = this.data.solution, s = this.s;
    let k = 0;
    this.steps.forEach((st, n) => {
      if (st.bloomed.every((on, i) => !on || s.bloomed[i]) && st.melted.every((on, i) => !on || s.melted[i])) k = n;
    });
    const target = this.steps[Math.min(k + 1, this.steps.length - 1)];
    const off = (i: number) => turnable(b, s, i) && s.slash[i] !== target.slash[i];
    const order = [sol[k], ...sol, ...b.cells.map((_, i) => i)].filter((i) => i !== undefined);
    const next = order.find(off);
    if (next === undefined) return;
    this.cursor = next;
    this.hintCell = next;
    this.hintT = 2.5;
    this.c.sfx.chime(9, { gain: 0.12, length: 0.6 });
  }

  /** Trace the beams, grow them out from where they changed, and let the light bloom flowers and melt ice it reaches. */
  private stepLight(dt: number): void {
    const b = this.board;
    const t = trace(b, this.s);
    const next = new Map<number, Path>();
    for (const sg of t.segments) {
      let p = next.get(sg.lamp);
      if (!p) {
        p = { pts: [this.px(sg.x0, sg.y0)], colours: [], length: 0, shown: 0, end: null };
        next.set(sg.lamp, p);
      }
      const q = this.px(sg.x1, sg.y1), last = p.pts[p.pts.length - 1];
      p.length += Math.hypot(q.x - last.x, q.y - last.y);
      p.pts.push(q);
      p.colours.push(sg.colour);
    }
    for (const e of t.ends) { const p = next.get(e.lamp); if (p) p.end = e; }
    for (const [lamp, p] of next) {
      const old = this.paths.get(lamp);
      p.shown = old ? Math.min(old.shown, sharedLength(old, p)) : 0;
      p.shown = Math.min(p.length, p.shown + LIGHT_SPEED * dt);
      // the light has arrived at the end of its path
      const e = p.end;
      if (p.shown >= p.length - 0.5 && e && e.kind === "flower" && !this.s.bloomed[e.cell] && wakes(b.cells[e.cell], e.colour) && !this.blooming.has(e.cell)) {
        this.blooming.set(e.cell, 0);
        this.c.sfx.chime(5 + (this.s.bloomed.filter(Boolean).length % 5), { gain: 0.3, length: 1.4 });
      }
      if (p.shown >= p.length - 0.5 && e && e.kind === "ice" && !this.s.melted[e.cell] && !this.melting.has(e.cell)) {
        this.melting.set(e.cell, 0);
        this.c.sfx.whoosh({ gain: 0.12, length: MELT_S, from: 3000, to: 900 });
      }
      // the shard is collected when the light crosses it
      if (this.shardCell >= 0 && !this.shards && this.crosses(p, this.shardCell)) {
        this.shards = 1;
        this.shardT = 0;
        const sp = this.centre(this.shardCell);
        this.fx.burst(sp.x, sp.y, this.c.art.shard, { count: 8, speed: 260, size: 40, life: 0.9, gravity: 60 });
        this.c.sfx.chime(12, { gain: 0.2, length: 1.6 });
      }
    }
    this.paths = next;

    for (const [i, time] of this.blooming) {
      const now = time + dt;
      if (now >= BLOOM_S) {
        this.blooming.delete(i);
        this.s.bloomed[i] = true;
        this.bloomDone[i] = this.time;
        const p = this.centre(i);
        const cell = b.cells[i];
        const colour: Colour = cell.t === "flower" && cell.colour ? cell.colour : "gold";
        this.fx.burst(p.x, p.y, this.c.art.spark[colour], { count: 18, speed: 320, size: 40, life: 0.9, gravity: -40 });
        const light = colour === "rose" ? "violet" : colour, clips = this.c.art.clips;
        this.fx.clip(clips[`ring_${light}`], p.x, p.y, this.cell * 2.4);
        this.fx.clip(clips[`sparkle_${light}`], p.x, p.y, this.cell * 2, { delay: 0.12 });
        for (let k = 0; k < 6; k++) this.fx.add({ x: p.x + rand(-30, 30), y: p.y + rand(-30, 30), vx: rand(-40, 40), vy: rand(-90, -40), img: this.c.art.mote, size: rand(30, 60), life: rand(1, 1.8), drag: 0.6 });
      } else this.blooming.set(i, now);
    }
    for (const [i, time] of this.melting) {
      const now = time + dt;
      if (now >= MELT_S) {
        this.melting.delete(i);
        this.s.melted[i] = true;
        const p = this.centre(i);
        this.fx.burst(p.x, p.y, this.c.art.spark.blue, { count: 14, speed: 220, size: 30, life: 0.7, gravity: 260 });
        this.fx.clip(this.c.art.clips.shatter_small, p.x, p.y, this.cell * 2.6);
      } else this.melting.set(i, now);
    }
  }

  private crosses(p: Path, cell: number): boolean {
    const c = this.centre(cell), r = this.cell * 0.3;
    let walked = 0;
    for (let k = 1; k < p.pts.length; k++) {
      const a = p.pts[k - 1], q = p.pts[k], len = Math.hypot(q.x - a.x, q.y - a.y);
      // closest point on this piece, if the light has got that far
      const t = len ? clamp(((c.x - a.x) * (q.x - a.x) + (c.y - a.y) * (q.y - a.y)) / (len * len), 0, 1) : 0;
      const x = a.x + (q.x - a.x) * t, y = a.y + (q.y - a.y) * t;
      if (Math.hypot(c.x - x, c.y - y) < r && walked + len * t <= p.shown) return true;
      walked += len;
    }
    return false;
  }

  private px(x: number, y: number): { x: number; y: number } {
    return { x: this.ox + (x + 0.5) * this.cell, y: this.oy + (y + 0.5) * this.cell };
  }

  rest(dt: number): void {
    this.fx.update(dt);
  }

  stars(): number {
    return this.turns <= this.par ? 3 : this.turns <= this.par + 3 ? 2 : 1;
  }

  // --- drawing -------------------------------------------------------------------------------------------------------

  draw(g: CanvasRenderingContext2D): void {
    const a = this.c.art, b = this.board;
    const flowers = this.hud.goal || 1;
    const thaw = clamp((this.c.cleared + this.s.bloomed.filter(Boolean).length / flowers) / this.c.levels, 0, 1);
    drawCover(g, a.frozen);
    g.save();
    g.globalAlpha = thaw;
    drawCover(g, a.thawed);
    g.restore();
    g.fillStyle = "rgba(12,16,24,0.45)";
    g.fillRect(0, 0, W, H);

    // the garden floor, with a soft shadow
    g.save();
    g.shadowColor = "rgba(0,0,0,0.6)";
    g.shadowBlur = 40;
    g.shadowOffsetY = 12;
    g.drawImage(this.floor, this.ox - 20, this.oy - 20);
    g.restore();

    // floor-level things first: glass, the shard, then the beams, then the standing pieces
    for (let i = 0; i < b.cells.length; i++) if (b.cells[i].t === "glass") this.drawGlass(g, i);
    this.drawShardOnFloor(g);
    this.drawBeams(g);
    for (let i = 0; i < b.cells.length; i++) {
      const cell = b.cells[i];
      if (cell.t === "wall") this.drawPlanter(g, i);
      else if (cell.t === "lamp") this.drawLamp(g, i, cell.dir);
      else if (cell.t === "ice") this.drawIce(g, i);
      else if (cell.t === "prism") this.drawPrism(g, i);
      else if (cell.t === "flower") this.drawFlower(g, i);
    }
    this.drawCursor(g);
    this.fx.draw(g, false);
    this.fx.draw(g, true);
    g.drawImage(a.vignette, 0, 0);
  }

  /** Stone flags in a gold-inlaid frame, frosted at the edges, made once per garden. */
  private paintFloor(): HTMLCanvasElement {
    const b = this.board, s = this.cell;
    const c = canvas(b.w * s + 40, b.h * s + 40);
    const g = c.getContext("2d")!;
    g.fillStyle = "#3b3226";
    g.beginPath();
    g.roundRect(0, 0, c.width, c.height, 22);
    g.fill();
    g.strokeStyle = "#c9a24a";
    g.lineWidth = 5;
    g.beginPath();
    g.roundRect(6, 6, c.width - 12, c.height - 12, 18);
    g.stroke();
    for (let y = 0; y < b.h; y++)
      for (let x = 0; x < b.w; x++) {
        const tone = 92 + ((x * 7 + y * 13) % 5) * 6 + rand(-4, 4);
        g.fillStyle = `rgb(${tone + 8},${tone + 4},${tone - 6})`;
        g.fillRect(20 + x * s + 3, 20 + y * s + 3, s - 6, s - 6);
        // a little wear on each flag
        for (let k = 0; k < 14; k++) {
          g.fillStyle = `rgba(${Math.random() < 0.5 ? "255,250,235" : "40,30,20"},${rand(0.03, 0.08)})`;
          g.beginPath();
          g.arc(20 + x * s + rand(8, s - 8), 20 + y * s + rand(8, s - 8), rand(4, 18), 0, Math.PI * 2);
          g.fill();
        }
      }
    // gold rosettes where four flags meet
    g.fillStyle = "rgba(214,176,90,0.55)";
    for (let y = 1; y < b.h; y++) for (let x = 1; x < b.w; x++) {
      g.beginPath();
      g.arc(20 + x * s, 20 + y * s, 5, 0, Math.PI * 2);
      g.fill();
    }
    return c;
  }

  private drawBeams(g: CanvasRenderingContext2D): void {
    g.save();
    g.globalCompositeOperation = "lighter";
    g.lineCap = "round";
    g.lineJoin = "round";
    for (const p of this.paths.values()) {
      let left = p.shown;
      for (let k = 1; k < p.pts.length && left > 0; k++) {
        const a = p.pts[k - 1], q = p.pts[k];
        const len = Math.hypot(q.x - a.x, q.y - a.y);
        const t = Math.min(1, left / (len || 1));
        left -= len;
        const x1 = a.x + (q.x - a.x) * t, y1 = a.y + (q.y - a.y) * t;
        const col = BEAM[p.colours[k - 1]];
        const shimmer = 0.85 + 0.15 * Math.sin(this.time * 9 + k);
        for (const [w, alpha] of [[this.cell * 0.42, 0.12], [this.cell * 0.18, 0.3], [6, 0.95]] as const) {
          g.strokeStyle = `rgba(${col},${alpha * shimmer})`;
          g.lineWidth = w;
          g.beginPath();
          g.moveTo(a.x, a.y);
          g.lineTo(x1, y1);
          g.stroke();
        }
        // motes drifting along the beam
        if (Math.random() < len / 900) {
          const u = Math.random() * t;
          this.fx.add({ x: a.x + (q.x - a.x) * u, y: a.y + (q.y - a.y) * u, vx: rand(-15, 15), vy: rand(-15, 15), img: this.c.art.spark[p.colours[k - 1]], size: rand(10, 22), life: rand(0.4, 0.9), drag: 0.5 });
        }
      }
      // a glow where the light lands
      if (p.shown >= p.length - 0.5 && p.end && p.end.kind !== "stop") {
        const e = this.centre(p.end.cell);
        const s = this.cell * (1.3 + 0.1 * Math.sin(this.time * 6));
        g.drawImage(this.c.art.glow[p.end.colour], e.x - s / 2, e.y - s / 2, s, s);
      }
    }
    g.restore();
  }

  private drawLamp(g: CanvasRenderingContext2D, i: number, dir: number): void {
    const p = this.centre(i), r = this.cell * 0.3;
    g.save();
    g.translate(p.x, p.y);
    g.globalCompositeOperation = "lighter";
    const s = this.cell * (1.5 + 0.08 * Math.sin(this.time * 3));
    g.drawImage(this.c.art.glow.gold, -s / 2, -s / 2, s, s);
    g.globalCompositeOperation = "source-over";
    // a brass sun-mirror on a stand, its face turned the way it shines
    g.rotate((dir * Math.PI) / 2);
    g.fillStyle = "#7a5a24";
    g.beginPath();
    g.arc(0, 0, r * 1.12, 0, Math.PI * 2);
    g.fill();
    const face = g.createRadialGradient(r * 0.2, 0, 2, 0, 0, r);
    face.addColorStop(0, "#fffbe8");
    face.addColorStop(0.5, "#ffd76a");
    face.addColorStop(1, "#d08a22");
    g.fillStyle = face;
    g.beginPath();
    g.arc(0, 0, r * 0.9, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = "#ffe9a8";
    for (let k = 0; k < 8; k++) {
      g.save();
      g.rotate((k * Math.PI) / 4 + this.time * 0.6);
      g.beginPath();
      g.moveTo(r * 0.95, -r * 0.1);
      g.lineTo(r * 1.35, 0);
      g.lineTo(r * 0.95, r * 0.1);
      g.fill();
      g.restore();
    }
    g.restore();
  }

  private drawPrism(g: CanvasRenderingContext2D, i: number): void {
    const p = this.centre(i);
    this.drawMirror(g, p.x, p.y, this.angle[i], 1);
  }

  /** A standing pane of crystal glass, seen from above, along its mirror line. */
  private drawMirror(g: CanvasRenderingContext2D, x: number, y: number, angle: number, scale: number): void {
    const s = this.cell * scale, art = this.c.art.prism;
    g.save();
    g.translate(x, y);
    // the brass turntable it stands on
    g.fillStyle = "rgba(0,0,0,0.25)";
    g.beginPath();
    g.ellipse(4, 6, s * 0.36, s * 0.36, 0, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = "#b8913e";
    g.lineWidth = 4;
    g.beginPath();
    g.arc(0, 0, s * 0.33, 0, Math.PI * 2);
    g.stroke();
    g.rotate(angle);
    if (art) {
      const h = s * 0.95, w = (h * art.width) / art.height;
      g.rotate(Math.PI / 2);
      g.drawImage(art, -w / 2, -h / 2, w, h);
    } else {
      const len = s * 0.46, thick = s * 0.12;
      const grad = g.createLinearGradient(0, -thick, 0, thick);
      grad.addColorStop(0, "rgba(235,250,255,0.95)");
      grad.addColorStop(0.5, "rgba(150,205,240,0.85)");
      grad.addColorStop(1, "rgba(90,140,200,0.9)");
      g.fillStyle = grad;
      g.beginPath();
      g.moveTo(-len, 0);
      g.lineTo(-len + thick, -thick);
      g.lineTo(len - thick, -thick);
      g.lineTo(len, 0);
      g.lineTo(len - thick, thick);
      g.lineTo(-len + thick, thick);
      g.closePath();
      g.fill();
      g.strokeStyle = "rgba(255,255,255,0.9)";
      g.lineWidth = 2;
      g.stroke();
      g.strokeStyle = "rgba(255,255,255,0.7)";
      g.beginPath();
      g.moveTo(-len + thick, -thick * 0.35);
      g.lineTo(len - thick, -thick * 0.35);
      g.stroke();
    }
    g.restore();
  }

  private drawFlower(g: CanvasRenderingContext2D, i: number): void {
    const cell = this.board.cells[i];
    if (cell.t !== "flower") return;
    const p = this.centre(i), s = this.cell;
    const kind = cell.colour ?? "plain";
    const blooming = this.blooming.get(i);
    const open = this.s.bloomed[i] ? 1 : blooming !== undefined ? easeOut(blooming / BLOOM_S) : 0;
    // once bloomed it is a prism too: its glass pane shows under the petals
    if (this.s.bloomed[i]) this.drawMirror(g, p.x, p.y, this.angle[i], 0.95);
    const art = this.c.art.flowers[kind === "gold" ? "plain" : kind];
    const sway = Math.sin(this.time * 1.6 + i) * 0.05;
    if (art) {
      const size = s * lerp(0.82, 0.9, open);
      if (open < 1) drawImg(g, art.frozen, p.x, p.y, size, sway, 1 - open);
      if (open > 0) drawImg(g, art.open, p.x, p.y, size * lerp(0.6, 1, open), sway, open);
    } else this.paintFlower(g, p.x, p.y, s, kind, open, sway);
    // a coloured flower wears a ring of its colour even while frozen, so the player knows which light it wants
    if (cell.colour && open < 1) {
      g.save();
      g.strokeStyle = `rgba(${BEAM[cell.colour]},${0.55 + 0.25 * Math.sin(this.time * 4)})`;
      g.lineWidth = 4;
      g.setLineDash([10, 8]);
      g.beginPath();
      g.arc(p.x, p.y, s * 0.42, 0, Math.PI * 2);
      g.stroke();
      g.restore();
    }
  }

  /** A flower drawn in code: a frosted bud that opens into a ring of petals. */
  private paintFlower(g: CanvasRenderingContext2D, x: number, y: number, s: number, kind: "plain" | Colour, open: number, sway: number): void {
    const [light, deep] = PETALS[kind];
    g.save();
    g.translate(x, y);
    g.rotate(sway);
    // leaves
    g.fillStyle = open > 0 ? "#4f8a3c" : "#7f9aa6";
    for (let k = 0; k < 4; k++) {
      g.save();
      g.rotate((k * Math.PI) / 2 + Math.PI / 4);
      g.beginPath();
      g.ellipse(s * 0.24, 0, s * 0.16, s * 0.06, 0, 0, Math.PI * 2);
      g.fill();
      g.restore();
    }
    const petals = 6, r = s * lerp(0.2, 0.3, open);
    for (let k = 0; k < petals; k++) {
      g.save();
      g.rotate((k * Math.PI * 2) / petals + open * 0.4);
      const grad = g.createLinearGradient(0, 0, r, 0);
      grad.addColorStop(0, open > 0 ? deep : "#cfe3ee");
      grad.addColorStop(1, open > 0 ? light : "#f4fbff");
      g.fillStyle = grad;
      g.beginPath();
      g.ellipse(r * 0.55, 0, r * 0.6, r * lerp(0.28, 0.34, open), 0, 0, Math.PI * 2);
      g.fill();
      g.restore();
    }
    g.fillStyle = open > 0 ? "#ffd65a" : "#e6f3fa";
    g.beginPath();
    g.arc(0, 0, s * lerp(0.07, 0.08, open), 0, Math.PI * 2);
    g.fill();
    // frost
    if (open < 1) {
      g.fillStyle = `rgba(240,250,255,${0.55 * (1 - open)})`;
      for (let k = 0; k < 10; k++) {
        const a = k * 2.4, d = s * 0.05 * (k % 4);
        g.fillRect(Math.cos(a) * d - 2, Math.sin(a) * d - 2, 4, 4);
      }
    }
    g.restore();
  }

  private drawIce(g: CanvasRenderingContext2D, i: number): void {
    if (this.s.melted[i]) return;
    const p = this.centre(i), s = this.cell;
    const melt = (this.melting.get(i) ?? 0) / MELT_S;
    const size = s * 0.86 * (1 - melt * 0.5);
    g.save();
    g.globalAlpha = 1 - melt * 0.8;
    const art = this.c.art.ice;
    if (art) drawImg(g, art, p.x, p.y, size, 0, 1);
    else {
      const grad = g.createLinearGradient(p.x - size / 2, p.y - size / 2, p.x + size / 2, p.y + size / 2);
      grad.addColorStop(0, "rgba(235,250,255,0.95)");
      grad.addColorStop(1, "rgba(120,175,220,0.85)");
      g.fillStyle = grad;
      g.beginPath();
      g.roundRect(p.x - size / 2, p.y - size / 2, size, size, 12);
      g.fill();
      g.strokeStyle = "rgba(255,255,255,0.85)";
      g.lineWidth = 3;
      g.stroke();
      g.beginPath();
      g.moveTo(p.x - size * 0.3, p.y - size * 0.1);
      g.lineTo(p.x - size * 0.05, p.y - size * 0.32);
      g.moveTo(p.x + size * 0.05, p.y + size * 0.2);
      g.lineTo(p.x + size * 0.3, p.y - size * 0.02);
      g.stroke();
    }
    g.restore();
    if (melt > 0 && Math.random() < 0.5) this.fx.add({ x: p.x + rand(-size / 2, size / 2), y: p.y + size / 2, vy: rand(30, 80), img: this.c.art.spark.blue, size: rand(8, 16), life: 0.6, gravity: 300, drag: 0.9 });
  }

  private drawGlass(g: CanvasRenderingContext2D, i: number): void {
    const cell = this.board.cells[i];
    if (cell.t !== "glass") return;
    const p = this.centre(i), s = this.cell * 0.84;
    const col = BEAM[cell.colour];
    g.save();
    g.fillStyle = `rgba(${col},0.45)`;
    g.strokeStyle = "#3a2c1a";
    g.lineWidth = 6;
    g.beginPath();
    g.roundRect(p.x - s / 2, p.y - s / 2, s, s, 8);
    g.fill();
    g.stroke();
    // leaded panes
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(p.x - s / 2, p.y);
    g.lineTo(p.x + s / 2, p.y);
    g.moveTo(p.x, p.y - s / 2);
    g.lineTo(p.x, p.y + s / 2);
    g.stroke();
    g.fillStyle = "rgba(255,255,255,0.35)";
    g.fillRect(p.x - s / 2 + 8, p.y - s / 2 + 8, s * 0.2, s * 0.08);
    g.restore();
  }

  private drawPlanter(g: CanvasRenderingContext2D, i: number): void {
    const p = this.centre(i), s = this.cell * 0.9;
    g.save();
    g.fillStyle = "rgba(0,0,0,0.3)";
    g.fillRect(p.x - s / 2 + 6, p.y - s / 2 + 10, s, s);
    g.fillStyle = "#7d6a52";
    g.beginPath();
    g.roundRect(p.x - s / 2, p.y - s / 2, s, s, 10);
    g.fill();
    g.strokeStyle = "#c9a24a";
    g.lineWidth = 3;
    g.stroke();
    g.fillStyle = "#3d2f22";
    g.fillRect(p.x - s * 0.38, p.y - s * 0.38, s * 0.76, s * 0.76);
    // a shrub, frosted until the garden thaws
    const thaw = clamp(this.c.cleared / this.c.levels + this.s.bloomed.filter(Boolean).length / (this.hud.goal || 1) / this.c.levels, 0, 1);
    for (let k = 0; k < 7; k++) {
      const a = k * 0.9 + i, d = s * 0.16 * ((k % 3) + 0.4);
      g.fillStyle = k % 2 ? lerpColour("#8aa3ad", "#3f7a3a", thaw) : lerpColour("#c4d6dd", "#5c9a46", thaw);
      g.beginPath();
      g.arc(p.x + Math.cos(a) * d, p.y + Math.sin(a) * d, s * 0.17, 0, Math.PI * 2);
      g.fill();
    }
    g.restore();
  }

  private drawCursor(g: CanvasRenderingContext2D): void {
    if (this.state !== "playing") return;
    const { x, y } = this.cursorAt, s = this.cell;
    const pulse = 0.5 + 0.5 * Math.sin(this.time * 5);
    const hinted = this.hintT > 0 && this.hintCell === this.cursor;
    g.save();
    g.strokeStyle = hinted ? `rgba(130,240,150,${0.7 + 0.3 * pulse})` : `rgba(255,226,140,${0.75 + 0.25 * pulse})`;
    g.lineWidth = 6;
    g.shadowColor = hinted ? "rgba(130,240,150,1)" : "rgba(255,210,110,1)";
    g.shadowBlur = 16;
    const r = s * (0.47 + pulse * 0.03), c = s * 0.16;
    // four corner brackets
    for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      g.beginPath();
      g.moveTo(x + sx * r, y + sy * (r - c));
      g.lineTo(x + sx * r, y + sy * r);
      g.lineTo(x + sx * (r - c), y + sy * r);
      g.stroke();
    }
    g.restore();
  }

  private drawShardOnFloor(g: CanvasRenderingContext2D): void {
    if (this.shardCell < 0) return;
    const a = this.c.art, p = this.centre(this.shardCell);
    if (this.shards) {
      if (this.shardT < 0 || this.shardT > 1.2) return;
      const t = this.shardT / 1.2, size = 70 * (1 - t);
      g.drawImage(a.shard, p.x - size / 2, p.y - size / 2 - t * 200, size, size);
      return;
    }
    const bob = Math.sin(this.time * 2) * 4, size = this.cell * 0.42;
    g.save();
    g.globalCompositeOperation = "lighter";
    g.globalAlpha = 0.6;
    g.drawImage(a.shardGlow, p.x - size, p.y - size + bob, size * 2, size * 2);
    g.restore();
    g.drawImage(a.shard, p.x - size / 2, p.y - size / 2 + bob, size, size);
  }
}

/** Play a stored solution from the start: the board after each turn (the first is the board before any). */
function replay(b: Board, moves: number[]): State[] {
  const s = settle(b, startState(b));
  const out = [cloneState(s)];
  for (const i of moves) {
    s.slash[i] = !s.slash[i];
    settle(b, s);
    out.push(cloneState(s));
  }
  return out;
}

/** How far two beams run along the same way from their lamp, so a new beam only regrows past where it changed. */
function sharedLength(a: Path, b: Path): number {
  let len = 0;
  for (let k = 1; k < Math.min(a.pts.length, b.pts.length); k++) {
    const p = a.pts[k - 1], q = a.pts[k], r = b.pts[k];
    if (Math.abs(a.pts[k - 1].x - b.pts[k - 1].x) > 0.5 || Math.abs(a.pts[k - 1].y - b.pts[k - 1].y) > 0.5) break;
    if (a.colours[k - 1] !== b.colours[k - 1]) break;
    const dirSame = Math.sign(q.x - p.x) === Math.sign(r.x - p.x) && Math.sign(q.y - p.y) === Math.sign(r.y - p.y);
    if (!dirSame) break;
    const la = Math.hypot(q.x - p.x, q.y - p.y), lb = Math.hypot(r.x - p.x, r.y - p.y);
    len += Math.min(la, lb);
    if (Math.abs(la - lb) > 0.5) break;
  }
  return len;
}

function drawImg(g: CanvasRenderingContext2D, img: Img, x: number, y: number, size: number, rot: number, alpha: number): void {
  const k = size / Math.max(img.width, img.height);
  g.save();
  g.globalAlpha *= alpha;
  g.translate(x, y);
  g.rotate(rot);
  g.drawImage(img, (-img.width * k) / 2, (-img.height * k) / 2, img.width * k, img.height * k);
  g.restore();
}

function lerpColour(a: string, b: string, t: number): string {
  const pa = [1, 3, 5].map((i) => parseInt(a.slice(i, i + 2), 16)), pb = [1, 3, 5].map((i) => parseInt(b.slice(i, i + 2), 16));
  return `rgb(${pa.map((v, i) => Math.round(lerp(v, pb[i], t))).join(",")})`;
}

function standIn(w: number, h: number, colour: string): HTMLCanvasElement {
  const c = canvas(w, h);
  const g = c.getContext("2d")!;
  g.fillStyle = colour;
  g.fillRect(0, 0, w, h);
  return c;
}

/** The same picture through a CSS filter, made once at load (never per frame). */
function tint(img: Img, filter: string): HTMLCanvasElement {
  const c = canvas(img.width, img.height);
  const g = c.getContext("2d")!;
  g.filter = filter;
  g.drawImage(img, 0, 0);
  return c;
}

export const lightBounce: MinigameDef<Art> = {
  id: "light_bounce",
  title: "Light Bounce",
  place: "The Crystal Conservatory · Mom",
  levels: GARDENS.length,
  storyLevels: STORY_GARDENS,
  touchPad: "stickFaces",
  levelName: (i) => `Garden ${i + 1}`,
  goal: (i) => (GARDENS[i] ? `${GARDENS[i].name}. ${GARDENS[i].goal}` : "Bounce the sunbeam onto every frozen flower."),
  hint: (i) =>
    i >= 5
      ? "A dashed ring shows which colour a flower wants. Send the beam through glass of that colour first."
      : "Follow the beam from the sun-mirror. Where does it need to turn to reach the next flower?",
  controls: (i) => [
    ["✚", "pick a prism"],
    ["A", "turn it"],
    ["Y", "start the garden over"],
    ...((i < 3 ? [["B", "a hint, in easy mode"]] : []) as [string, string][]),
  ],
  doneText: "Every flower in the conservatory is blooming!",
  music: ["conservatory", "game_light_bounce_2", "game_light_bounce_3"],

  async load(image) {
    const [frozen, thawed, prism, ice, aFrozen, aOpen, bFrozen, bOpen] = await Promise.all([
      image("minigames/conservatory/frozen"),
      image("minigames/conservatory/thawed"),
      image("minigames/light_bounce/prism"),
      image("minigames/light_bounce/ice_block"),
      image("minigames/light_bounce/flower_a_frozen"),
      image("minigames/light_bounce/flower_a_open"),
      image("minigames/light_bounce/flower_b_frozen"),
      image("minigames/light_bounce/flower_b_open"),
    ]);
    const pair = (f: Img | null, o: Img | null) => (f && o ? { frozen: trimmed(f), open: trimmed(o) } : null);
    // Ryan's sheet: flower A is the rose, flower B the blue star; plain flowers are the star warmed to gold
    const rose = pair(aFrozen, aOpen), blue = pair(bFrozen, bOpen);
    const plain = blue ? { frozen: tint(blue.frozen, "sepia(0.35)"), open: tint(blue.open, "hue-rotate(185deg) saturate(1.2) brightness(1.08)") } : null;
    const icon = canvas(64, 64);
    const ig = icon.getContext("2d")!;
    ig.fillStyle = "#f3c56a";
    for (let k = 0; k < 6; k++) {
      ig.beginPath();
      ig.ellipse(32 + Math.cos((k * Math.PI) / 3) * 14, 32 + Math.sin((k * Math.PI) / 3) * 14, 12, 7, (k * Math.PI) / 3, 0, Math.PI * 2);
      ig.fill();
    }
    ig.fillStyle = "#fff4dc";
    ig.beginPath();
    ig.arc(32, 32, 8, 0, Math.PI * 2);
    ig.fill();
    return {
      frozen: frozen ?? standIn(1920, 1080, "#6f8396"),
      thawed: thawed ?? standIn(1920, 1080, "#b99a62"),
      prism: prism ? trimmed(prism) : null,
      ice: ice ? trimmed(ice) : null,
      flowers: {
        plain,
        rose,
        blue,
      },
      spark: { gold: twinkle(BEAM.gold), rose: twinkle(BEAM.rose), blue: twinkle(BEAM.blue) },
      glow: { gold: softLight(`rgba(${BEAM.gold},0.8)`, 128), rose: softLight(`rgba(${BEAM.rose},0.8)`, 128), blue: softLight(`rgba(${BEAM.blue},0.8)`, 128) },
      shard: shard(),
      shardGlow: softLight("rgba(255,240,190,0.9)", 128),
      mote: softLight("rgba(255,214,150,0.8)", 64),
      vignette: vignette(0.4),
      clips: await loadClips(image, ["ring_gold", "ring_violet", "ring_blue", "sparkle_gold", "sparkle_violet", "sparkle_blue", "shatter_small", "firework_gold"]),
      icon: icon.toDataURL(),
    };
  },

  level: (context) => new Garden(context),
};
