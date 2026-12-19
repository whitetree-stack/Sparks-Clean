// Finds the underside of the jaw in a long-haired head picture, so the hair under it can go behind the body while the
// chin stays in front. Skin reads as pink (green barely above blue), golden hair as yellow (green well above blue);
// each column is searched from below for the first solid run of skin.

import type { Img, Vec } from "./spider";

const found = new WeakMap<Img, Vec[] | null>();

/**
 * The jaw line of `img` between `left` and `right` (picture pixels), searched between `top` and `bottom`; null when the
 * picture can't be read (the caller then keeps its guessed outline).
 */
export function jawLine(img: Img, left: number, right: number, top: number, bottom: number): Vec[] | null {
  if (found.has(img)) return found.get(img)!;
  let line: Vec[] | null = null;
  try {
    line = measure(img, Math.round(left), Math.round(right), Math.max(0, Math.round(top)), Math.min(img.height, Math.round(bottom)));
  } catch {
    line = null;
  }
  found.set(img, line);
  return line;
}

function measure(img: Img, left: number, right: number, top: number, bottom: number): Vec[] | null {
  const w = right - left + 1, h = bottom - top;
  if (w < 8 || h < 8) return null;
  const c = document.createElement("canvas");
  [c.width, c.height] = [w, h];
  const g = c.getContext("2d", { willReadFrequently: true } as CanvasRenderingContext2DSettings)!;
  g.drawImage(img, left, top, w, h, 0, 0, w, h);
  const px = g.getImageData(0, 0, w, h).data;

  // Skin mask, then a box average over it (summed-area table) so freckles and stray hairs don't count.
  const r = Math.max(1, Math.round(w / 55)), step = Math.max(2, Math.round(w / 28)), run = step;
  const sum = new Float32Array((w + 1) * (h + 1));
  for (let y = 0; y < h; y++) {
    let row = 0;
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4, R = px[i], G = px[i + 1], B = px[i + 2], A = px[i + 3];
      row += A > 128 && R > 120 && (G - B) / (R + 1) < 0.2 ? 1 : 0;
      sum[(y + 1) * (w + 1) + x + 1] = sum[y * (w + 1) + x + 1] + row;
    }
  }
  const skin = (x: number, y: number) => {
    const x0 = Math.max(0, x - r), x1 = Math.min(w, x + r + 1), y0 = Math.max(0, y - r), y1 = Math.min(h, y + r + 1);
    const n = sum[y1 * (w + 1) + x1] - sum[y0 * (w + 1) + x1] - sum[y1 * (w + 1) + x0] + sum[y0 * (w + 1) + x0];
    return n > 0.5 * (x1 - x0) * (y1 - y0);
  };

  // Each column, from below: the first spot with `run` rows of skin above it.
  const cols: { x: number; y: number | null }[] = [];
  for (let x = 0; x < w; x += step) {
    let y = h - 1, at: number | null = null, streak = 0;
    for (; y >= 0; y--) {
      streak = skin(x, y) ? streak + 1 : 0;
      if (streak >= run) { at = y + run; break; }
    }
    cols.push({ x, y: at });
  }
  const known = cols.filter((p) => p.y !== null) as Vec[];
  if (known.length < 3) return null;

  // Tidy: the shadowed skin under the ear reads as hair, so from the chin back toward the ear the line may only rise
  // gently; in front of the chin it only rises.
  const chin = known.reduce((a, b) => (b.y > a.y ? b : a));
  const i0 = cols.findIndex((p) => p.x === chin.x);
  const ys = cols.map((p) => p.y);
  ys[i0] = chin.y;
  for (let i = i0 - 1; i >= 0; i--) {
    const lo = Math.max(chin.y - 0.5 * (chin.x - cols[i].x), ys[i + 1]! - 0.6 * step);
    ys[i] = ys[i] === null ? lo : Math.max(ys[i]!, lo);
  }
  for (let i = i0 + 1; i < cols.length; i++) ys[i] = ys[i] === null ? ys[i - 1] : Math.min(ys[i]!, ys[i - 1]!);
  return cols.map((p, i) => ({ x: p.x + left, y: ys[i]! + top }));
}
