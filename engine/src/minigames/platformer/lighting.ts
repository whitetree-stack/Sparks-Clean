// Light and shadow for a platformer map: the world is drawn as if fully lit, then multiplied by a small light picture
// (half art size, smoothed up, so it stays soft over the crisp pixels), and a second small picture of glows is added on
// top. Rock blocks light. However many lights there are, that is two layers over the screen, which keeps it cheap.
//
//   const lights = new Lighting(grid, view, ambient, lamps);         // lamps that never move are worked out once
//   lights.begin(cam);                                               // each frame, with the view's top
//   lights.lantern(...);  lights.pool(...);  lights.glow(...);       // what lights the rock, and what shines itself
//   lights.shade(g);  lights.shine(g);                               // the dark over what's drawn so far, then the glows
//
// Plain 2D canvas on purpose: it is what the Flip 2's old WebView is known to run well (Hold the Light does the same).

import { canvas, clamp } from "../framework/draw";
import { Cell, TILE, cellAt, type Grid } from "./physics";

export type Rgb = readonly [number, number, number];

/** Light picture pixels per art pixel. */
const K = 0.5;
/** Light reaches this far into rock before its shadow starts, so faces near a light catch it. */
const INSET = 6;

/** A rock face that casts a shadow: its two ends (art px), and which way it faces. */
export interface Face {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  nx: number;
  ny: number;
}

/** Every rock face next to open air, joined into long runs and set `INSET` into the rock. */
export function faces(grid: Grid): Face[] {
  const rock = (x: number, y: number) => cellAt(grid, x, y) === Cell.Rock;
  const out: Face[] = [];
  // `u` runs along the face, `v` across it; swap them for the upright faces
  const scan = (nu: number, nv: number, flip: boolean) => {
    const at = (u: number, v: number) => (flip ? rock(v, u) : rock(u, v));
    for (const n of [-1, 1])
      for (let v = 0; v < nv; v++)
        for (let u = 0; u < nu; u++) {
          const open = (k: number) => at(k, v) && !at(k, v + n);
          if (!open(u)) continue;
          let end = u;
          while (end + 1 < nu && open(end + 1)) end++;
          // pulled in at an outside corner, run on into the rock at an inside one
          const a = u * TILE + (at(u - 1, v) ? -INSET : INSET), b = (end + 1) * TILE + (at(end + 1, v) ? INSET : -INSET);
          const w = n < 0 ? v * TILE + INSET : (v + 1) * TILE - INSET;
          if (b > a) out.push(flip ? { x0: w, y0: a, x1: w, y1: b, nx: n, ny: 0 } : { x0: a, y0: w, x1: b, y1: w, nx: 0, ny: n });
          u = end;
        }
  };
  scan(grid.w, grid.h, false);
  scan(grid.h, grid.w, true);
  return out;
}

export interface Lamp {
  x: number;
  y: number;
  r: number;
  colour: Rgb;
  power: number;
  /** How strongly it glows on top of the dark (0: only lights what's round it). */
  bloom?: number;
}

const css = (c: Rgb, a: number) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;

/** A round light that falls off smoothly to nothing, as a picture. */
function falloff(colour: Rgb, size = 128): HTMLCanvasElement {
  const c = canvas(size, size), g = c.getContext("2d")!, r = size / 2;
  const grad = g.createRadialGradient(r, r, 0, r, r, r);
  for (let i = 0; i <= 8; i++) grad.addColorStop(i / 8, css(colour, (1 - (i / 8) ** 2) ** 2));
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  return c;
}

const discs = new Map<string, HTMLCanvasElement>();
export function disc(colour: Rgb): HTMLCanvasElement {
  const key = colour.join();
  return discs.get(key) ?? discs.set(key, falloff(colour)).get(key)!;
}

export class Lighting {
  private faces: Face[];
  /** The whole map's still light and still glow. */
  private still: HTMLCanvasElement;
  private bloom: HTMLCanvasElement;
  /** This frame's light, and its glows (`air` draws in art px, with the view's corner at 0,0, adding). */
  private now: HTMLCanvasElement;
  private g: CanvasRenderingContext2D;
  private glows: HTMLCanvasElement;
  readonly air: CanvasRenderingContext2D;
  /** The screen's edges, darker. */
  private edge: HTMLCanvasElement;
  private one: { c: HTMLCanvasElement; g: CanvasRenderingContext2D };
  private mask: { c: HTMLCanvasElement; g: CanvasRenderingContext2D };
  private cam = 0;

  /** `ambient(k)`: the light with no lamp near, from the bottom of the map (0) to the top (1). */
  constructor(grid: Grid, private view: { w: number; h: number }, ambient: (k: number) => Rgb, lamps: Lamp[]) {
    this.faces = faces(grid);
    const work = () => { const c = canvas(256, 256); return { c, g: c.getContext("2d")! }; };
    this.one = work();
    this.mask = work();
    const w = grid.w * TILE * K, h = grid.h * TILE * K;
    this.still = canvas(w, h);
    this.bloom = canvas(w, h);
    const s = this.still.getContext("2d")!, b = this.bloom.getContext("2d")!;
    const grad = s.createLinearGradient(0, h, 0, 0);
    for (let i = 0; i <= 8; i++) grad.addColorStop(i / 8, css(ambient(i / 8), 1));
    s.fillStyle = grad;
    s.fillRect(0, 0, w, h);
    b.fillStyle = "#000";
    b.fillRect(0, 0, w, h);
    s.globalCompositeOperation = b.globalCompositeOperation = "lighter";
    for (const l of lamps) {
      this.cast(l.x, l.y, l.r, l.colour, 1);
      for (const [g, a] of [[s, l.power], [b, l.bloom ?? 0]] as const) {
        g.globalAlpha = clamp(a, 0, 1);
        if (a > 0) this.stamp(g, l.x, l.y, l.r, 0);
      }
    }
    this.now = canvas(view.w * K, view.h * K);
    this.g = this.now.getContext("2d", { alpha: false })!;
    this.glows = canvas(view.w * K, view.h * K);
    this.air = this.glows.getContext("2d", { alpha: false })!;
    this.edge = canvas(view.w * K, view.h * K);
    const e = this.edge.getContext("2d")!, vw = view.w * K, vh = view.h * K;
    const rim = e.createRadialGradient(vw / 2, vh * 0.48, vh * 0.4, vw / 2, vh / 2, vh * 1.05);
    rim.addColorStop(0, "rgba(8,6,14,0)");
    rim.addColorStop(1, "rgba(8,6,14,0.5)");
    e.fillStyle = rim;
    e.fillRect(0, 0, vw, vh);
  }

  /** One light with its shadows, into the work picture. `soft` > 1 blurs the shadow's edge by casting from more spots. */
  private cast(x: number, y: number, r: number, colour: Rgb, soft: number): void {
    const { c, g } = this.one, m = this.mask, size = Math.min(c.width, Math.ceil(r * 2 * K)), far = r * 4;
    g.globalCompositeOperation = "source-over";
    g.clearRect(0, 0, c.width, c.height);
    g.drawImage(disc(colour), 0, 0, size, size);
    const near = this.faces.filter((f) => Math.max(f.x0, f.x1) > x - r && Math.min(f.x0, f.x1) < x + r && Math.max(f.y0, f.y1) > y - r && Math.min(f.y0, f.y1) < y + r);
    if (!near.length) return;
    m.g.setTransform(1, 0, 0, 1, 0, 0);
    m.g.clearRect(0, 0, m.c.width, m.c.height);
    m.g.globalCompositeOperation = "lighter";
    m.g.fillStyle = `rgba(0,0,0,${1 / soft})`;
    const k = size / (r * 2);
    m.g.setTransform(k, 0, 0, k, (r - x) * k, (r - y) * k);
    for (let i = 0; i < soft; i++) {
      const a = (i / soft) * Math.PI * 2, d = soft > 1 ? 4 : 0, lx = x + Math.cos(a) * d, ly = y + Math.sin(a) * d;
      const out = (px: number, py: number) => { const n = far / (Math.hypot(px - lx, py - ly) || 1); m.g.lineTo(lx + (px - lx) * n, ly + (py - ly) * n); };
      m.g.beginPath();
      for (const f of near) {
        if ((lx - f.x0) * f.nx + (ly - f.y0) * f.ny <= 0) continue; // only faces turned to the light
        // all wound the same way, so overlapping shadows never cancel out
        const turn = (f.x0 - lx) * (f.y1 - ly) - (f.y0 - ly) * (f.x1 - lx) < 0;
        const [ax, ay, bx, by] = turn ? [f.x1, f.y1, f.x0, f.y0] : [f.x0, f.y0, f.x1, f.y1];
        m.g.moveTo(ax, ay);
        out(ax, ay);
        // halfway round by angle, or a wide shadow would be cut short
        const da = Math.hypot(ax - lx, ay - ly) || 1, db = Math.hypot(bx - lx, by - ly) || 1;
        out(lx + (ax - lx) / da + (bx - lx) / db, ly + (ay - ly) / da + (by - ly) / db);
        out(bx, by);
        m.g.lineTo(bx, by);
        m.g.closePath();
      }
      m.g.fill();
    }
    g.globalCompositeOperation = "destination-out";
    g.drawImage(m.c, 0, 0);
  }

  private stamp(g: CanvasRenderingContext2D, x: number, y: number, r: number, cam: number): void {
    const size = Math.min(this.one.c.width, Math.ceil(r * 2 * K));
    g.drawImage(this.one.c, 0, 0, size, size, (x - r) * K, (y - r - cam) * K, r * 2 * K, r * 2 * K);
  }

  /** Start a frame, with the view's top at `cam` (art px); `bloom` is how bright the still lamps glow. */
  begin(cam: number, bloom = 1): void {
    const { g, air } = this, { width: w, height: h } = this.now;
    this.cam = cam;
    g.globalCompositeOperation = "source-over";
    g.globalAlpha = 1;
    g.drawImage(this.still, 0, cam * K, w, h, 0, 0, w, h);
    g.globalCompositeOperation = "lighter";
    air.setTransform(1, 0, 0, 1, 0, 0);
    air.globalCompositeOperation = "source-over";
    air.globalAlpha = 1;
    air.fillStyle = "#000";
    air.fillRect(0, 0, w, h);
    air.globalAlpha = bloom;
    air.drawImage(this.bloom, 0, cam * K, w, h, 0, 0, w, h);
    air.globalCompositeOperation = "lighter";
    air.setTransform(K, 0, 0, K, 0, 0);
  }

  /** The light the hero carries: rock throws soft shadows from it, and `haze` of it hangs in the dusty air. */
  lantern(x: number, y: number, r: number, colour: Rgb, power: number, haze: number): void {
    this.cast(x, y, r, colour, 3);
    this.g.globalAlpha = power;
    this.stamp(this.g, x, y, r, this.cam);
    const size = Math.min(this.one.c.width, Math.ceil(r * 2 * K));
    this.air.globalAlpha = haze;
    this.air.drawImage(this.one.c, 0, 0, size, size, x - r, y - r - this.cam, r * 2, r * 2);
  }

  /** A small light with no shadows, so whatever is there can be seen in the dark. */
  pool(x: number, y: number, r: number, colour: Rgb, power: number): void {
    if (y + r < this.cam || y - r > this.cam + this.view.h) return;
    this.g.globalAlpha = clamp(power, 0, 1);
    this.g.drawImage(disc(colour), (x - r) * K, (y - r - this.cam) * K, r * 2 * K, r * 2 * K);
  }

  /** Something that shines by itself: a flame, an eye. */
  glow(x: number, y: number, r: number, colour: Rgb, alpha: number): void {
    if (y + r < this.cam || y - r > this.cam + this.view.h) return;
    this.air.globalAlpha = clamp(alpha, 0, 1);
    this.air.drawImage(disc(colour), x - r, y - r - this.cam, r * 2, r * 2);
  }

  /** Lay the dark over the picture (art px, the view's corner at 0,0). */
  shade(g: CanvasRenderingContext2D): void {
    this.g.globalCompositeOperation = "source-over";
    this.g.globalAlpha = 1;
    this.g.drawImage(this.edge, 0, 0);
    this.over(g, "multiply", this.now);
  }

  /** Add the glows over it. */
  shine(g: CanvasRenderingContext2D): void {
    this.over(g, "lighter", this.glows);
  }

  private over(g: CanvasRenderingContext2D, how: GlobalCompositeOperation, img: HTMLCanvasElement): void {
    g.save();
    g.imageSmoothingEnabled = true;
    g.globalCompositeOperation = how;
    g.drawImage(img, 0, 0, this.view.w, this.view.h);
    g.restore();
  }
}

/** Dust hanging in the trunk: it drifts, stirs as the hero rushes by, and shows where light falls on it. */
export class Dust {
  private near: { x: number; y: number; vx: number; vy: number; t: number; depth: number }[];
  private big: { x: number; y: number; t: number; r: number }[];
  private t = 0;

  constructor(private view: { w: number; h: number }, count = 70) {
    const any = (n: number) => Math.random() * n;
    this.near = Array.from({ length: count }, () => ({ x: any(view.w), y: any(view.h), vx: 0, vy: 0, t: any(9), depth: 0.7 + any(0.45) }));
    this.big = Array.from({ length: 7 }, () => ({ x: any(view.w), y: any(view.h), t: any(9), r: 9 + any(14) }));
  }

  /** `light(x, y)`: how lit the air is there, 0 to 1 (art px on screen). */
  draw(g: CanvasRenderingContext2D, dt: number, cam: number, hero: { x: number; y: number; vx: number; vy: number }, colour: Rgb, light: (x: number, y: number) => number): void {
    const { w, h } = this.view, wrap = (v: number, n: number) => ((v % n) + n) % n;
    this.t += dt;
    g.save();
    g.globalCompositeOperation = "lighter";
    g.fillStyle = css(colour, 1);
    for (const m of this.near) {
      m.x += (Math.sin(this.t * 0.5 + m.t) * 4 + m.vx) * dt;
      m.y += (Math.cos(this.t * 0.37 + m.t * 2) * 3 - 2.5 + m.vy) * dt;
      const x = wrap(m.x, w), y = wrap(m.y - cam * m.depth, h);
      const dx = x - hero.x, dy = y - hero.y, near = Math.max(0, 1 - Math.hypot(dx, dy) / 34);
      const drag = Math.exp(-2 * dt);
      m.vx = m.vx * drag + hero.vx * near * 3 * dt;
      m.vy = m.vy * drag + hero.vy * near * 3 * dt;
      const a = light(x, y) * (0.65 + 0.35 * Math.sin(this.t * 1.7 + m.t * 5));
      if (a < 0.03) continue;
      g.globalAlpha = Math.min(1, a);
      const size = m.depth > 1.02 ? 1.5 : 1;
      g.fillRect(x, y, size, size);
    }
    // a few big soft ones right by the eye, moving faster than the rock
    g.imageSmoothingEnabled = true;
    const soft = disc(colour);
    for (const b of this.big) {
      const x = wrap(b.x + Math.sin(this.t * 0.2 + b.t) * 20, w + 60) - 30, y = wrap(b.y - cam * 1.5 - this.t * 3, h + 60) - 30;
      g.globalAlpha = 0.05 + 0.09 * light(x, y);
      g.drawImage(soft, x - b.r, y - b.r, b.r * 2, b.r * 2);
    }
    g.restore();
  }
}
