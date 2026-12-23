// Drawing helpers shared by the minigames: loading pictures, measuring where their see-through edges are, soft glows
// made once ahead of time (a live canvas blur every frame is too slow on a handheld), particles and easing.

import { drawClip, type Clip, type Playing } from "./clips.ts";

export const W = 1920;
export const H = 1080;

export type Img = HTMLImageElement | HTMLCanvasElement;

export const clamp = (x: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, x));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const rand = (a: number, b: number) => a + Math.random() * (b - a);
/** Frame-rate independent approach of `cur` to `target`. */
export const damp = (cur: number, target: number, rate: number, dt: number) => target + (cur - target) * Math.exp(-rate * dt);
export const easeOut = (t: number) => 1 - (1 - t) ** 3;
export const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
/** Overshoots a little and settles: things popping into place. */
export const easeBack = (t: number) => 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2;
export const pick = <T>(list: readonly T[]): T => list[Math.floor(Math.random() * list.length)];

/** Load a picture; resolves to null if it is missing, so a game can draw a stand-in. */
export function loadImage(url: string | null): Promise<HTMLImageElement | null> {
  if (!url) return Promise.resolve(null);
  return new Promise((resolve) => {
    const img = new Image();
    img.decoding = "async";
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = url;
  });
}

/** The box around a picture's visible pixels, as fractions of its size. Sheets leave margins around each figure. */
export function opaqueBox(img: Img, threshold = 24): { x: number; y: number; w: number; h: number } {
  const s = Math.min(1, 256 / Math.max(img.width, img.height));
  const w = Math.max(1, Math.round(img.width * s)), h = Math.max(1, Math.round(img.height * s));
  const c = canvas(w, h);
  const g = c.getContext("2d", { willReadFrequently: true })!;
  g.drawImage(img, 0, 0, w, h);
  const data = g.getImageData(0, 0, w, h).data;
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++)
      if (data[(y * w + x) * 4 + 3] > threshold) {
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
      }
  if (x1 < 0) return { x: 0, y: 0, w: 1, h: 1 };
  return { x: x0 / w, y: y0 / h, w: (x1 - x0 + 1) / w, h: (y1 - y0 + 1) / h };
}

/** A picture cropped to its visible pixels, so it can be placed by its real edges. */
export function trimmed(img: Img, pad = 0.02): HTMLCanvasElement {
  const b = opaqueBox(img);
  const x = Math.max(0, (b.x - pad) * img.width), y = Math.max(0, (b.y - pad) * img.height);
  const w = Math.min(img.width - x, (b.w + pad * 2) * img.width), h = Math.min(img.height - y, (b.h + pad * 2) * img.height);
  const c = canvas(Math.round(w), Math.round(h));
  c.getContext("2d")!.drawImage(img, x, y, w, h, 0, 0, c.width, c.height);
  return c;
}

export function canvas(w: number, h: number): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return c;
}

/**
 * A soft halo of a picture's own shape and colour, blurred once, to draw with "lighter" so it glows. `size` is the
 * longest side it is made at; draw it bigger or smaller as needed.
 */
export function glowOf(img: Img, { blur = 18, size = 256, boost = 1.6, tint = "" } = {}): HTMLCanvasElement {
  const s = size / Math.max(img.width, img.height);
  const w = Math.round(img.width * s), h = Math.round(img.height * s);
  const pad = blur * 3;
  const c = canvas(w + pad * 2, h + pad * 2);
  const g = c.getContext("2d")!;
  g.filter = `blur(${blur}px) brightness(${boost})`;
  g.drawImage(img, pad, pad, w, h);
  if (tint) {
    g.filter = "none";
    g.globalCompositeOperation = "source-atop";
    g.fillStyle = tint;
    g.fillRect(0, 0, c.width, c.height);
  }
  return c;
}

/** A round soft light, white in the middle, for lanterns, sparks and flashes. Draw with "lighter". */
export function softLight(colour: string, size = 128): HTMLCanvasElement {
  const c = canvas(size, size);
  const g = c.getContext("2d")!;
  const r = size / 2;
  const grad = g.createRadialGradient(r, r, 0, r, r, r);
  grad.addColorStop(0, colour);
  grad.addColorStop(0.35, colour.replace(/[\d.]+\)$/, (a) => `${Number(a.slice(0, -1)) * 0.45})`));
  grad.addColorStop(1, "rgba(0,0,0,0)");
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  return c;
}

/** Draw a picture centred on (x, y), `h` tall, turned and stretched. */
export function drawCentred(ctx: CanvasRenderingContext2D, img: Img, x: number, y: number, h: number, { rot = 0, sx = 1, sy = 1, alpha = 1, flip = false } = {}): void {
  const w = (h * img.width) / img.height;
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.translate(x, y);
  if (rot) ctx.rotate(rot);
  ctx.scale(sx * (flip ? -1 : 1), sy);
  ctx.drawImage(img, -w / 2, -h / 2, w, h);
  ctx.restore();
}

/** Fill the whole stage with a picture, cropping what hangs over (like CSS cover). */
export function drawCover(ctx: CanvasRenderingContext2D, img: Img, offsetY = 0): void {
  const s = Math.max(W / img.width, H / img.height);
  const w = img.width * s, h = img.height * s;
  ctx.drawImage(img, (W - w) / 2, (H - h) / 2 + offsetY, w, h);
}

/** A dark edge around the stage, drawn last, to hold the eye in the middle. Made once. */
export function vignette(strength = 0.55): HTMLCanvasElement {
  const c = canvas(W, H);
  const g = c.getContext("2d")!;
  const grad = g.createRadialGradient(W / 2, H * 0.48, H * 0.35, W / 2, H / 2, H * 1.05);
  grad.addColorStop(0, "rgba(0,0,0,0)");
  grad.addColorStop(1, `rgba(10,5,0,${strength})`);
  g.fillStyle = grad;
  g.fillRect(0, 0, W, H);
  return c;
}

// --- particles -------------------------------------------------------------------------------------------------

export interface Particle {
  x: number; y: number; vx: number; vy: number;
  life: number; age: number; size: number;
  img: Img; spin: number; rot: number;
  /** Pull down (positive) or up (negative), px/s². */
  gravity: number;
  /** Slows each second to this fraction of its speed. */
  drag: number;
  additive: boolean;
  /** Grow (> 1) or shrink (< 1) over its life. */
  grow: number;
}

export class Particles {
  list: Particle[] = [];
  playing: Playing[] = [];

  add(p: Partial<Particle> & { x: number; y: number; img: Img }): void {
    if (this.list.length > 600) return; // a handheld has limits
    this.list.push({ vx: 0, vy: 0, life: 1, age: 0, size: 24, spin: 0, rot: 0, gravity: 0, drag: 0.5, additive: true, grow: 0.3, ...p });
  }

  /** A ring of sparks flying out from a point. */
  burst(x: number, y: number, img: Img, { count = 18, speed = 380, size = 28, life = 0.7, gravity = 200 } = {}): void {
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + rand(-0.2, 0.2);
      const v = speed * rand(0.4, 1);
      this.add({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, img, size: size * rand(0.6, 1.2), life: life * rand(0.7, 1.2), gravity, drag: 0.15, rot: rand(0, 6), spin: rand(-6, 6) });
    }
  }

  /** Play an effect clip once, centred on a point and `size` tall. A clip whose picture is missing is skipped. */
  clip(clip: Clip | undefined, x: number, y: number, size: number, { rot = 0, delay = 0, fps = clip?.fps ?? 20, alpha = 0.9, additive = true, flip = false } = {}): void {
    if (!clip || this.playing.length >= 40) return;
    this.playing.push({ clip, x, y, size, rot, t: -delay, fps, alpha, additive, flip });
  }

  update(dt: number): void {
    for (const p of this.playing) p.t += dt;
    this.playing = this.playing.filter((p) => p.t * p.fps < p.clip.frames);
    for (const p of this.list) {
      p.age += dt;
      p.vy += p.gravity * dt;
      const k = p.drag ** dt;
      p.vx *= k;
      p.vy *= k;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.spin * dt;
    }
    this.list = this.list.filter((p) => p.age < p.life);
  }

  draw(ctx: CanvasRenderingContext2D, additive: boolean): void {
    ctx.save();
    ctx.globalCompositeOperation = additive ? "lighter" : "source-over";
    for (const p of this.playing) if (p.additive === additive) drawClip(ctx, p);
    for (const p of this.list) {
      if (p.additive !== additive) continue;
      const t = p.age / p.life;
      const fade = t < 0.15 ? t / 0.15 : 1 - (t - 0.15) / 0.85;
      const s = p.size * lerp(1, p.grow, t);
      ctx.globalAlpha = Math.max(0, fade);
      ctx.setTransform(1, 0, 0, 1, p.x, p.y);
      if (p.rot) ctx.rotate(p.rot);
      ctx.drawImage(p.img, -s / 2, -s / 2, s, s);
    }
    ctx.restore();
  }
}

/** A four-pointed twinkle, the usual magical spark. Made once and drawn with "lighter". */
export function twinkle(colour = "255,226,150", size = 64): HTMLCanvasElement {
  const c = canvas(size, size);
  const g = c.getContext("2d")!;
  const r = size / 2;
  const glow = g.createRadialGradient(r, r, 0, r, r, r);
  glow.addColorStop(0, `rgba(${colour},0.9)`);
  glow.addColorStop(0.25, `rgba(${colour},0.25)`);
  glow.addColorStop(1, `rgba(${colour},0)`);
  g.fillStyle = glow;
  g.fillRect(0, 0, size, size);
  g.fillStyle = "rgba(255,255,240,0.95)";
  g.beginPath();
  g.moveTo(r, 0);
  g.quadraticCurveTo(r, r, size, r);
  g.quadraticCurveTo(r, r, r, size);
  g.quadraticCurveTo(r, r, 0, r);
  g.quadraticCurveTo(r, r, r, 0);
  g.fill();
  return c;
}

/**
 * A light shard, the hidden collectible of every game: a small faceted crystal, pale gold-white. Drawn in code so it
 * matches in every region.
 */
export function shard(size = 96): HTMLCanvasElement {
  const c = canvas(size, size);
  const g = c.getContext("2d")!;
  const r = size / 2;
  const halo = g.createRadialGradient(r, r, 0, r, r, r);
  halo.addColorStop(0, "rgba(255,240,190,0.55)");
  halo.addColorStop(1, "rgba(255,220,140,0)");
  g.fillStyle = halo;
  g.fillRect(0, 0, size, size);
  const pts = [[0, -0.42], [0.17, -0.08], [0.11, 0.3], [0, 0.4], [-0.12, 0.28], [-0.17, -0.1]].map(([x, y]) => [r + x * size, r + y * size]);
  const facets: [number, string][] = [[0, "#fffbe8"], [1, "#ffe7a6"], [2, "#f6c766"], [3, "#ffd98a"], [4, "#fff3cf"], [5, "#ffffff"]];
  for (const [i, colour] of facets) {
    const a = pts[i], b = pts[(i + 1) % pts.length];
    g.fillStyle = colour;
    g.beginPath();
    g.moveTo(r, r);
    g.lineTo(a[0], a[1]);
    g.lineTo(b[0], b[1]);
    g.closePath();
    g.fill();
  }
  g.strokeStyle = "rgba(150,100,30,0.5)";
  g.lineWidth = size / 80;
  g.beginPath();
  pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.closePath();
  g.stroke();
  return c;
}
