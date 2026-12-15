// The tunnel of light ("# tunnel: 3"): the boys fall down a spiralling tunnel of lantern light, rings of runes rushing
// past, faster and brighter over the given seconds. It holds at full rush until the next line, which bursts it into
// white and fades it away over whatever comes next.
//
// Drawn in code on its own canvas over the stage (under the words), at half size like the effects, from strokes and
// lines only: no pictures, no filters, so it stays smooth on a handheld. With less motion asked for it is a still,
// slowly breathing glow.

import { motion, view } from "./view.svelte";

const W = 960, H = 540;
const CX = W / 2, CY = H / 2;
const RINGS = 26;
const STREAKS = 150;
/** The white burst at the end, then the fade. */
const FLASH_IN = 0.16, FADE_OUT = 1.1;

/** Rune marks, as polylines in a 1 x 1 box (x right, y down); NaN starts a new stroke. */
const RUNES: number[][] = [
  [0.5, 0, 0.5, 1, NaN, NaN, 0.5, 0.25, 0.9, 0, NaN, NaN, 0.5, 0.55, 0.9, 0.3],
  [0.2, 1, 0.2, 0, 0.8, 0.35, 0.2, 0.6],
  [0.5, 0, 0.1, 0.5, 0.5, 1, 0.9, 0.5, 0.5, 0],
  [0.15, 0, 0.15, 1, NaN, NaN, 0.85, 0, 0.85, 1, NaN, NaN, 0.15, 0.3, 0.85, 0.7],
  [0.5, 0, 0.5, 1, NaN, NaN, 0.15, 0.4, 0.5, 0.15, 0.85, 0.4],
  [0.2, 0, 0.8, 0.5, 0.2, 1],
];

interface Ring {
  z: number;
  spin: number;
  runes: number[];
}

interface Streak {
  z: number;
  angle: number;
  speed: number;
}

const smooth = (x: number) => {
  const k = Math.min(1, Math.max(0, x));
  return k * k * (3 - 2 * k);
};

class Tunnel {
  private canvas: HTMLCanvasElement | null = null;
  private g: CanvasRenderingContext2D | null = null;
  private rings: Ring[] = [];
  private streaks: Streak[] = [];
  private frame = 0;
  private last = 0;
  private age = 0;
  private travel = 0;
  private ramp = 3;
  /** Seconds since the end began, or -1 while it runs. */
  private ending = -1;

  attach(canvas: HTMLCanvasElement): void {
    canvas.width = W;
    canvas.height = H;
    this.canvas = canvas;
    this.g = canvas.getContext("2d");
  }

  detach(): void {
    this.stop(true);
    this.canvas = this.g = null;
  }

  /** Start falling; full speed after `seconds`. */
  start(seconds: number): void {
    if (!this.canvas) return;
    this.ramp = Math.max(0.5, seconds);
    this.age = this.travel = 0;
    this.ending = -1;
    this.rings = Array.from({ length: RINGS }, (_, i) => this.ring((i + 1) / RINGS));
    this.streaks = Array.from({ length: STREAKS }, () => this.streak(Math.random()));
    this.canvas.style.opacity = "1";
    this.canvas.style.display = "block";
    this.wake();
  }

  /** Burst into white and fade away; `now` takes it straight off (a load, the story cleared). */
  stop(now = false): void {
    if (!this.canvas) return;
    if (now || this.ending < 0 && this.rings.length === 0) return this.off();
    if (this.ending < 0) this.ending = 0;
  }

  get running(): boolean {
    return this.rings.length > 0;
  }

  private off(): void {
    cancelAnimationFrame(this.frame);
    this.frame = 0;
    this.rings = [];
    this.streaks = [];
    this.ending = -1;
    if (this.canvas) this.canvas.style.display = "none";
  }

  private ring(z: number): Ring {
    const runes = Array.from({ length: 6 }, () => Math.floor(Math.random() * RUNES.length));
    return { z, spin: Math.random() * Math.PI * 2, runes };
  }

  private streak(z: number): Streak {
    return { z, angle: Math.random() * Math.PI * 2, speed: 0.7 + Math.random() * 0.6 };
  }

  private wake(): void {
    if (this.frame) return;
    this.last = performance.now();
    this.frame = requestAnimationFrame(this.tick);
  }

  private tick = (now: number): void => {
    this.frame = 0;
    const g = this.g;
    if (!g || !this.rings.length) return;
    const dt = Math.min(0.1, (now - this.last) / 1000);
    this.last = now;
    // Behind the menu it holds still.
    if (!view.paused) this.step(dt);
    if (this.ending >= FLASH_IN + FADE_OUT) return this.off();
    this.draw(g);
    this.frame = requestAnimationFrame(this.tick);
  };

  /** Where the tunnel's middle is at depth z: it bends gently, so the fall seems to twist. */
  private centre(z: number): [number, number] {
    const t = this.age;
    const bend = (1 - z) * 0.9;
    return [CX + Math.sin(t * 0.6 + z * 2.6) * 70 * bend, CY + Math.cos(t * 0.45 + z * 2.1) * 40 * bend];
  }

  private step(dt: number): void {
    this.age += dt;
    if (this.ending >= 0) this.ending += dt;
    const still = motion(1) === 0;
    const speed = still ? 0 : 0.12 + 0.55 * smooth(this.age / this.ramp);
    this.travel += speed * dt;
    for (const r of this.rings) {
      r.z -= speed * dt;
      r.spin += dt * (0.25 + speed * 0.6);
      if (r.z <= 0.04) Object.assign(r, this.ring(r.z + 1));
    }
    for (const s of this.streaks) {
      s.z -= speed * s.speed * dt * 1.4;
      if (s.z <= 0.03) Object.assign(s, this.streak(s.z + 1));
    }
  }

  private draw(g: CanvasRenderingContext2D): void {
    const rush = smooth(this.age / this.ramp);
    const breathe = 0.5 + 0.5 * Math.sin(this.age * 1.3);

    // The deep: dark blue at the edges, warm gold far down the middle.
    g.globalCompositeOperation = "source-over";
    g.globalAlpha = 1;
    const [fx, fy] = this.centre(1);
    const deep = g.createRadialGradient(fx, fy, 0, CX, CY, W * 0.62);
    deep.addColorStop(0, `rgba(255, 236, 190, ${0.85 + 0.15 * rush})`);
    deep.addColorStop(0.12, "#d9a441");
    deep.addColorStop(0.38, "#5a3a6e");
    deep.addColorStop(1, "#0b0f24");
    g.fillStyle = deep;
    g.fillRect(0, 0, W, H);

    g.globalCompositeOperation = "lighter";
    // Streaks of light rushing past.
    g.lineCap = "round";
    for (const s of this.streaks) {
      const a = this.project(s.z, s.angle, 1);
      const b = this.project(Math.min(1, s.z + 0.05 + 0.1 * rush), s.angle, 1);
      const near = 1 - s.z;
      g.globalAlpha = 0.15 + 0.55 * near * near;
      g.strokeStyle = near > 0.7 ? "#fff4d8" : "#ffcf6e";
      g.lineWidth = 0.6 + 2.4 * near * near;
      g.beginPath();
      g.moveTo(a[0], a[1]);
      g.lineTo(b[0], b[1]);
      g.stroke();
    }

    // Rings of runes, far ones first.
    const sorted = [...this.rings].sort((p, q) => q.z - p.z);
    for (const r of sorted) {
      const near = 1 - r.z;
      const [x, y] = this.centre(r.z);
      const radius = 46 / r.z;
      if (radius > W * 1.6) continue;
      const fade = Math.min(1, near * 1.6) * Math.min(1, (r.z - 0.04) * 8);
      // A wide faint glow under a thin bright line.
      g.globalAlpha = 0.16 * fade;
      g.strokeStyle = "#ffb84d";
      g.lineWidth = 2 + 10 * near;
      g.beginPath();
      g.ellipse(x, y, radius, radius * 0.86, r.spin * 0.2, 0, Math.PI * 2);
      g.stroke();
      g.globalAlpha = (0.45 + 0.3 * breathe) * fade;
      g.strokeStyle = near > 0.75 ? "#ffffff" : "#ffe2a0";
      g.lineWidth = 0.8 + 2.2 * near;
      g.stroke();
      // Six runes around it, turning with the ring.
      const size = radius * 0.13;
      g.lineWidth = 0.6 + 1.8 * near;
      g.globalAlpha = (0.5 + 0.4 * breathe) * fade;
      r.runes.forEach((rune, i) => {
        const at = r.spin + (i / r.runes.length) * Math.PI * 2;
        const rx = x + Math.cos(at) * radius * 1.12, ry = y + Math.sin(at) * radius * 1.12 * 0.86;
        this.rune(g, RUNES[rune], rx - size / 2, ry - size / 2, size);
      });
    }

    // The light grows as the fall speeds up; the end bursts white and fades out.
    g.globalCompositeOperation = "source-over";
    g.globalAlpha = 0.12 * rush;
    g.fillStyle = "#fff6e0";
    g.fillRect(0, 0, W, H);
    if (this.ending >= 0) {
      const white = this.ending < FLASH_IN ? this.ending / FLASH_IN : 1;
      g.globalAlpha = white;
      g.fillStyle = "#ffffff";
      g.fillRect(0, 0, W, H);
      if (this.canvas) this.canvas.style.opacity = String(1 - smooth((this.ending - FLASH_IN) / FADE_OUT));
    }
    g.globalAlpha = 1;
  }

  /** A point on the tunnel wall at depth z and angle, `wall` 1 = on the wall. */
  private project(z: number, angle: number, wall: number): [number, number] {
    const [x, y] = this.centre(z);
    const radius = (52 / z) * wall;
    return [x + Math.cos(angle + this.travel * 0.8) * radius, y + Math.sin(angle + this.travel * 0.8) * radius * 0.86];
  }

  private rune(g: CanvasRenderingContext2D, path: number[], x: number, y: number, size: number): void {
    g.beginPath();
    let pen = false;
    for (let i = 0; i < path.length; i += 2) {
      if (Number.isNaN(path[i])) {
        pen = false;
        continue;
      }
      const px = x + path[i] * size, py = y + path[i + 1] * size;
      if (pen) g.lineTo(px, py);
      else g.moveTo(px, py);
      pen = true;
    }
    g.stroke();
  }
}

export const stageTunnel = new Tunnel();

/** Svelte action: the tunnel's canvas. */
export function tunnel(canvas: HTMLCanvasElement) {
  stageTunnel.attach(canvas);
  canvas.style.display = "none";
  return { destroy: () => stageTunnel.detach() };
}
