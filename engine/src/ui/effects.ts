// The stage's moving light: a little life in each place (dust in the library's sunbeams, fireflies in the valley,
// glints among the crystals) and the story's magic moments ("# flash:", "# burst:", "# sparkles:", "# smoke:",
// "# shake:").
//
// All of it is drawn on one canvas over the characters, at half the stage's size, from a few soft dots drawn once
// and stamped many times, so it stays light on a handheld. The canvas only redraws while something is moving, at
// 30 frames a second when only the place's own life is showing. A system that asks for less motion gets no drifting
// life and no shaking; the flashes and bursts stay, short as they are.

import type { StageEffect } from "../engine/director";
import { motion, view } from "./view.svelte";

/** The canvas is drawn at half the stage (1920 x 1080). */
const W = 960, H = 540;
/** The stage itself, in its own px: the shake moves the whole scene. */
const STAGE_W = 1920, STAGE_H = 1080;

/** What the script's colour words look like (director.ts: EFFECT_COLOURS); anything else is taken as a CSS colour. */
const FX_COLOURS: Record<string, string> = {
  white: "#ffffff",
  gold: "#ffd27a",
  blue: "#8fc8ff",
  green: "#a6f0a0",
  red: "#ff9a8a",
  purple: "#d4a8ff",
  silver: "#e6ecf5",
  pink: "#ffb3d1",
};

/** The kinds of life a place can have (config.ts: roomLife), each with a colour of its own unless one is given. */
export const LIFE_KINDS = ["dust", "fireflies", "glints", "motes", "pages", "snow", "embers"] as const;
export type LifeKind = (typeof LIFE_KINDS)[number];
const LIFE_COLOUR: Record<LifeKind, string> = {
  dust: "#fff1d6",
  fireflies: "#e8f59a",
  glints: "#ffffff",
  motes: "#ffd27a",
  pages: "#f3e6c8",
  snow: "#ffffff",
  embers: "#ffad5c",
};

interface Dot {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  /** Age and lifetime in seconds (life particles live forever: lifetime Infinity). */
  age: number;
  life: number;
  /** A phase for twinkling and wandering. */
  phase: number;
  spin: number;
  tint: HTMLCanvasElement;
  /** How the dot is drawn. */
  look: "glow" | "puff" | "star" | "page" | "flake";
  /** Brightest it gets, 0 to 1. */
  peak: number;
  /** Pulled down per second (sparks fall). */
  fall: number;
  grow: number;
}

interface Wash {
  colour: string;
  age: number;
  life: number;
  peak: number;
}

interface Ring {
  x: number;
  y: number;
  age: number;
  life: number;
  radius: number;
  tint: HTMLCanvasElement;
}

const rand = (a: number, b: number) => a + Math.random() * (b - a);
const colourOf = (word: string) => FX_COLOURS[word.toLowerCase()] ?? (word || "#ffffff");

class StageFx {
  private ctx: CanvasRenderingContext2D | null = null;
  private scene: HTMLElement | null = null;
  private life: Dot[] = [];
  private lifeKind = "";
  private bursts: Dot[] = [];
  private washes: Wash[] = [];
  private rings: Ring[] = [];
  private frame = 0;
  private last = 0;
  private odd = false;
  private glows = new Map<string, HTMLCanvasElement>();
  private puffs = new Map<string, HTMLCanvasElement>();

  /** The canvas to draw on, and the element that shakes (the picture, the characters and this canvas together). */
  attach(canvas: HTMLCanvasElement, scene: HTMLElement): void {
    this.scene = scene;
    canvas.width = W;
    canvas.height = H;
    this.ctx = canvas.getContext("2d");
    this.wake();
  }

  detach(): void {
    cancelAnimationFrame(this.frame);
    this.frame = 0;
    this.ctx = this.scene = null;
  }

  /** The place's own life, e.g. "fireflies" or "dust #ffe0a0"; "" for none. */
  setLife(spec: string): void {
    if (spec === this.lifeKind) return;
    this.lifeKind = spec;
    const [kind, colour] = spec.split(/\s+/) as [LifeKind | "", string | undefined];
    this.life = kind && LIFE_KINDS.includes(kind) && motion(1) ? this.makeLife(kind, colour ? colourOf(colour) : LIFE_COLOUR[kind]) : [];
    this.wake();
  }

  play(effect: StageEffect): void {
    const x = effect.x * W, y = effect.y * H, s = Math.max(0.1, Math.min(1, effect.strength));
    const colour = colourOf(effect.colour);
    switch (effect.kind) {
      case "shake":
        this.shake(s);
        return;
      case "flash":
        this.washes.push({ colour, age: 0, life: 0.45 + 0.5 * s, peak: 0.55 + 0.4 * s });
        break;
      case "burst": {
        const tint = this.glow(colour);
        // A bright heart that swells and fades, a wide soft ring, and sparks flying out and drifting down.
        this.rings.push({ x, y, age: 0, life: 0.6, radius: 60 + 60 * s, tint });
        this.rings.push({ x, y, age: 0, life: 1.4, radius: 180 + 200 * s, tint });
        for (let i = 0, n = Math.round(24 + 26 * s); i < n; i++) {
          const a = rand(0, Math.PI * 2), v = rand(90, 320) * (0.6 + 0.6 * s);
          this.bursts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 40, size: rand(6, 13), age: 0, life: rand(0.9, 1.6), phase: rand(0, 6), spin: 0, tint, look: "glow", peak: 1, fall: 90, grow: 0 });
        }
        break;
      }
      case "sparkles": {
        const tint = this.glow(colour);
        for (let i = 0, n = Math.round(40 + 50 * s); i < n; i++) {
          this.bursts.push({ x: rand(40, W - 40), y: rand(-60, H * 0.45), vx: rand(-8, 8), vy: rand(25, 70), size: rand(4, 9), age: -rand(0, 1.2), life: rand(1.4, 2.4), phase: rand(0, 6), spin: rand(4, 9), tint, look: "star", peak: 1, fall: 0, grow: 0 });
        }
        break;
      }
      case "smoke": {
        const tint = this.puff(colour);
        for (let i = 0, n = Math.round(10 + 10 * s); i < n; i++) {
          const a = rand(0, Math.PI * 2), v = rand(20, 80);
          this.bursts.push({ x: x + rand(-20, 20), y: y + rand(-20, 20), vx: Math.cos(a) * v, vy: Math.sin(a) * v - 25, size: rand(30, 55), age: -rand(0, 0.25), life: rand(1.2, 2), phase: 0, spin: 0, tint, look: "puff", peak: rand(0.45, 0.7), fall: -10, grow: rand(40, 80) });
        }
        break;
      }
    }
    this.wake();
  }

  /** Clear the one-off effects (a load or a jump back). The place's life stays. */
  clear(): void {
    this.bursts = [];
    this.washes = [];
    this.rings = [];
  }

  private shake(s: number): void {
    if (!this.scene || !motion(1)) return;
    const px = 6 + 18 * s;
    const frames: Keyframe[] = [];
    for (let i = 0; i <= 10; i++) {
      // Starts and ends at rest. The scene grows just enough to cover each step, so no black shows at the edges.
      const reach = i === 0 ? 0 : px * (1 - i / 10);
      const grow = 1 + (2 * reach) / STAGE_W;
      frames.push({ transform: `translate(${rand(-reach, reach)}px, ${(rand(-reach, reach) * STAGE_H) / STAGE_W}px) scale(${grow})` });
    }
    this.scene.animate(frames, { duration: 380 + 260 * s, easing: "linear" });
  }

  private makeLife(kind: LifeKind, colour: string): Dot[] {
    const dots: Dot[] = [];
    const add = (n: number, make: () => Partial<Dot>) => {
      for (let i = 0; i < n; i++) {
        dots.push({ x: rand(0, W), y: rand(0, H), vx: 0, vy: 0, size: 3, age: rand(0, 20), life: Infinity, phase: rand(0, 6.3), spin: 0, tint: this.glow(colour), look: "glow", peak: 0.5, fall: 0, grow: 0, ...make() });
      }
    };
    switch (kind) {
      case "dust":
        add(26, () => ({ vx: rand(-5, 5), vy: rand(-3, 4), size: rand(2, 4.5), peak: rand(0.2, 0.5) }));
        break;
      case "fireflies":
        add(16, () => ({ y: rand(H * 0.25, H), vx: rand(-10, 10), vy: rand(-6, 6), size: rand(5, 9), peak: rand(0.55, 0.95) }));
        break;
      case "glints":
        add(12, () => ({ look: "star", size: rand(6, 12), peak: rand(0.6, 1), spin: rand(0.5, 1.4) }));
        break;
      case "motes":
        add(22, () => ({ vx: rand(-4, 4), vy: rand(-14, -5), size: rand(3, 6), peak: rand(0.35, 0.7) }));
        break;
      case "pages":
        add(18, () => ({ vx: rand(-5, 5), vy: rand(-3, 4), size: rand(2, 4.5), peak: rand(0.2, 0.45), tint: this.glow(LIFE_COLOUR.dust) }));
        add(5, () => ({ look: "page", vx: rand(-12, 12), vy: rand(-6, 6), size: rand(7, 11), peak: rand(0.35, 0.6), spin: rand(-0.6, 0.6) }));
        break;
      case "snow":
        add(44, () => ({ look: "flake", vx: rand(-10, 4), vy: rand(18, 42), size: rand(1.5, 3.5), peak: rand(0.5, 0.9) }));
        break;
      case "embers":
        add(14, () => ({ y: rand(H * 0.4, H), vx: rand(-6, 6), vy: rand(-26, -10), size: rand(3, 5), peak: rand(0.5, 0.9) }));
        break;
    }
    return dots;
  }

  private wake(): void {
    if (this.frame || !this.ctx) return;
    this.last = performance.now();
    this.frame = requestAnimationFrame(this.tick);
  }

  private tick = (now: number): void => {
    this.frame = 0;
    const ctx = this.ctx;
    if (!ctx) return;
    const busy = this.bursts.length + this.washes.length + this.rings.length > 0;
    const showing = view.screen === "game" && !view.minigame && !view.paused;
    if (!showing) {
      // Nothing moves behind the menu or a minigame; look again in a moment.
      ctx.clearRect(0, 0, W, H);
      this.last = now;
      if (this.life.length || busy) setTimeout(() => this.wake(), 250);
      return;
    }
    // Only the place's life: every other frame is enough.
    this.odd = !this.odd;
    if (!busy && this.odd) {
      this.frame = requestAnimationFrame(this.tick);
      return;
    }
    const dt = Math.min(0.1, (now - this.last) / 1000);
    this.last = now;
    this.draw(ctx, dt, now / 1000);
    if (this.life.length || this.bursts.length || this.washes.length || this.rings.length) this.frame = requestAnimationFrame(this.tick);
  };

  private draw(g: CanvasRenderingContext2D, dt: number, t: number): void {
    g.clearRect(0, 0, W, H);
    g.globalCompositeOperation = "lighter";
    for (const d of this.life) {
      d.age += dt;
      if (d.look === "glow" || d.look === "page") {
        // A slow wander, wrapping round the edges.
        d.x += (d.vx + Math.sin(t * 0.6 + d.phase) * 6) * dt;
        d.y += (d.vy + Math.cos(t * 0.5 + d.phase) * 4) * dt;
      } else if (d.look === "flake") {
        d.x += (d.vx + Math.sin(t + d.phase) * 8) * dt;
        d.y += d.vy * dt;
      }
      if (d.x < -20) d.x += W + 40;
      if (d.x > W + 20) d.x -= W + 40;
      if (d.y < -20) d.y += H + 40;
      if (d.y > H + 20) d.y -= H + 40;
      const twinkle = d.look === "star" ? Math.max(0, Math.sin(t * d.spin + d.phase)) ** 6 : 0.55 + 0.45 * Math.sin(t * 1.3 + d.phase);
      if (d.look === "star" && twinkle < 0.02) {
        // A glint that has faded shows up somewhere else next time.
        if (Math.sin(t * d.spin + d.phase) < -0.99) { d.x = rand(0, W); d.y = rand(0, H * 0.85); }
        continue;
      }
      this.stamp(g, d, d.peak * twinkle, d.look === "page" ? t * d.spin + d.phase : 0);
    }
    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i];
      r.age += dt;
      const k = r.age / r.life;
      if (k >= 1) { this.rings.splice(i, 1); continue; }
      const size = r.radius * (0.25 + 0.75 * (1 - (1 - k) ** 3));
      g.globalAlpha = (1 - k) ** 1.5;
      g.drawImage(r.tint, r.x - size, r.y - size, size * 2, size * 2);
    }
    for (let i = this.bursts.length - 1; i >= 0; i--) {
      const d = this.bursts[i];
      d.age += dt;
      if (d.age < 0) continue;
      const k = d.age / d.life;
      if (k >= 1) { this.bursts.splice(i, 1); continue; }
      d.vx *= 1 - 1.4 * dt;
      d.vy = d.vy * (1 - 1.4 * dt) + d.fall * dt;
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      d.size += d.grow * dt;
      const fade = d.look === "puff" ? Math.min(1, k * 6) * (1 - k) : (1 - k) ** 1.4;
      const twinkle = d.look === "star" ? 0.5 + 0.5 * Math.sin(d.age * d.spin * 3 + d.phase) : 1;
      if (d.look === "puff") g.globalCompositeOperation = "source-over";
      this.stamp(g, d, d.peak * fade * twinkle, 0);
      if (d.look === "puff") g.globalCompositeOperation = "lighter";
    }
    g.globalCompositeOperation = "source-over";
    for (let i = this.washes.length - 1; i >= 0; i--) {
      const w = this.washes[i];
      w.age += dt;
      const k = w.age / w.life;
      if (k >= 1) { this.washes.splice(i, 1); continue; }
      g.globalAlpha = w.peak * (1 - k) ** 2;
      g.fillStyle = w.colour;
      g.fillRect(0, 0, W, H);
    }
    g.globalAlpha = 1;
  }

  private stamp(g: CanvasRenderingContext2D, d: Dot, alpha: number, angle: number): void {
    if (alpha <= 0.01) return;
    g.globalAlpha = Math.min(1, alpha);
    const s = d.size;
    switch (d.look) {
      case "glow":
      case "puff":
        g.drawImage(d.tint, d.x - s * 2, d.y - s * 2, s * 4, s * 4);
        return;
      case "flake":
        g.drawImage(d.tint, d.x - s * 1.5, d.y - s * 1.5, s * 3, s * 3);
        return;
      case "star":
        // A soft glow with a thin cross of light through it.
        g.drawImage(d.tint, d.x - s, d.y - s, s * 2, s * 2);
        g.drawImage(d.tint, d.x - s * 2.6, d.y - s * 0.18, s * 5.2, s * 0.36);
        g.drawImage(d.tint, d.x - s * 0.18, d.y - s * 2.6, s * 0.36, s * 5.2);
        return;
      case "page":
        g.save();
        g.translate(d.x, d.y);
        g.rotate(angle);
        g.scale(1, Math.abs(Math.cos(angle * 1.7)) * 0.8 + 0.2); // turning over as it drifts
        g.globalCompositeOperation = "source-over";
        g.fillStyle = "#f3e6c8";
        g.fillRect(-s / 2, -s * 0.65, s, s * 1.3);
        g.restore();
        g.globalCompositeOperation = "lighter";
        return;
    }
  }

  /** A soft round glow in a colour, white at the heart: drawn once, stamped many times. */
  private glow(colour: string): HTMLCanvasElement {
    let c = this.glows.get(colour);
    if (c) return c;
    c = document.createElement("canvas");
    c.width = c.height = 64;
    const g = c.getContext("2d")!;
    const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    r.addColorStop(0, "rgba(255,255,255,1)");
    r.addColorStop(0.18, colour);
    r.addColorStop(0.45, withAlpha(colour, 0.35));
    r.addColorStop(1, withAlpha(colour, 0));
    g.fillStyle = r;
    g.fillRect(0, 0, 64, 64);
    this.glows.set(colour, c);
    return c;
  }

  /** A soft puff of smoke in a colour. */
  private puff(colour: string): HTMLCanvasElement {
    let c = this.puffs.get(colour);
    if (c) return c;
    c = document.createElement("canvas");
    c.width = c.height = 64;
    const g = c.getContext("2d")!;
    const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    r.addColorStop(0, withAlpha(colour, 0.9));
    r.addColorStop(0.55, withAlpha(colour, 0.45));
    r.addColorStop(1, withAlpha(colour, 0));
    g.fillStyle = r;
    g.fillRect(0, 0, 64, 64);
    this.puffs.set(colour, c);
    return c;
  }
}

/** "#rrggbb" (or "#rgb") with an alpha, as rgba(). Other colours are given back as they are. */
function withAlpha(colour: string, alpha: number): string {
  let hex = colour.replace("#", "");
  if (hex.length === 3) hex = [...hex].map((ch) => ch + ch).join("");
  if (!/^[0-9a-f]{6}$/i.test(hex)) return colour;
  const n = parseInt(hex, 16);
  return `rgba(${n >> 16}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
}

export const stageFx = new StageFx();

/** Svelte action for the effects canvas: `use:effects={sceneElement}`. */
export function effects(canvas: HTMLCanvasElement, scene: HTMLElement) {
  stageFx.attach(canvas, scene);
  return { destroy: () => stageFx.detach() };
}
