// A talking mouth made in code, for a character whose open-mouth twin sheet can't be generated (the image maker
// refused the women's talking sheets). From a closed-mouth head: the lips are found by colour, the line between them
// is traced, and the lower lip is drawn down a little (the skin below it gives way, so the chin and the head's
// outline stay put). The gap gets a dark mouth with a hint of upper teeth. Only the mouth area changes.

/** How wide the opening is against the lips' width, and how far below the lower lip the skin still moves. */
export const MADE = { open: 0.15, give: 2.2, teeth: 0.3 };

function hsv(r, g, b) {
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn || 1e-6;
  let h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  h *= 60;
  if (h > 180) h -= 360;
  if (h < -180) h += 360;
  return { h, s: mx ? (mx - mn) / mx : 0, v: mx / 255 };
}

/** The lips: the widest solid patch of lip colour. Null when none is found. */
export function findLips(head) {
  const { width: w, height: h, pixels: px } = head;
  const lip = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) {
    if (px[i * 4 + 3] < 200) continue;
    const { h: hue, s, v } = hsv(px[i * 4], px[i * 4 + 1], px[i * 4 + 2]);
    if (hue > -25 && hue < 14 && s > 0.3 && v > 0.25) lip[i] = 1;
  }
  const seen = new Int32Array(w * h).fill(-1);
  let best = null;
  for (let i = 0; i < w * h; i++) {
    if (!lip[i] || seen[i] >= 0) continue;
    const stack = [i];
    seen[i] = i;
    let n = 0, x0 = w, x1 = 0, y0 = h, y1 = 0;
    while (stack.length) {
      const j = stack.pop(), x = j % w, y = (j - x) / w;
      n++; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
      for (const k of [x > 0 ? j - 1 : -1, x < w - 1 ? j + 1 : -1, y > 0 ? j - w : -1, y < h - 1 ? j + w : -1]) {
        if (k >= 0 && lip[k] && seen[k] < 0) { seen[k] = i; stack.push(k); }
      }
    }
    const bw = x1 - x0 + 1, bh = y1 - y0 + 1;
    // Lips are wide, and fill much of their box (eyelids and blush come as thin streaks or speckle).
    if (bw < bh * 1.3 || n < bw * bh * 0.35 || n < 60) continue;
    if (!best || n > best.n) best = { n, x0, x1, y0, y1, id: i };
  }
  if (!best) return null;
  return { ...best, mask: (x, y) => seen[y * w + x] === best.id };
}

/** The line between the lips: for each column, the darkest point inside the lips; smoothed. */
function crease(head, lips) {
  const { width: w, pixels: px } = head, line = [];
  for (let x = lips.x0; x <= lips.x1; x++) {
    let top = -1, bottom = -1;
    for (let y = lips.y0; y <= lips.y1; y++) if (lips.mask(x, y)) { if (top < 0) top = y; bottom = y; }
    if (top < 0 || bottom - top < 2) { line.push(null); continue; }
    let darkest = Infinity, at = top, inner = -1;
    // Not the very edge of the lips: the crease is inside them. A mouth already open (teeth, or the dark inside)
    // opens further from the top of its lower lip.
    for (let y = top + 1; y < bottom; y++) {
      const i = (y * w + x) * 4, lum = 0.3 * px[i] + 0.59 * px[i + 1] + 0.11 * px[i + 2];
      if (lum < darkest) { darkest = lum; at = y; }
      if (!lips.mask(x, y)) {
        const { s, v } = hsv(px[i], px[i + 1], px[i + 2]);
        if ((v > 0.72 && s < 0.28) || v < 0.3) inner = y;
      }
    }
    line.push({ y: inner >= 0 ? inner + 1 : at, top, bottom, lum: darkest, open: inner >= 0 });
  }
  // Fill holes and smooth over five columns.
  const ys = line.map((p) => p?.y ?? null);
  for (let i = 0; i < ys.length; i++) if (ys[i] === null) {
    let l = i - 1, r = i + 1;
    while (l >= 0 && ys[l] === null) l--;
    while (r < ys.length && ys[r] === null) r++;
    ys[i] = l >= 0 && r < ys.length ? (ys[l] + ys[r]) / 2 : l >= 0 ? ys[l] : r < ys.length ? ys[r] : (lips.y0 + lips.y1) / 2;
  }
  const smooth = ys.map((_, i) => {
    const near = ys.slice(Math.max(0, i - 3), i + 4).sort((a, b) => a - b);
    return near[near.length >> 1];
  });
  return { ys: smooth, cols: line };
}

function sample(px, w, h, x, y, c) {
  const x0 = Math.max(0, Math.min(w - 1, Math.floor(x))), y0 = Math.max(0, Math.min(h - 1, Math.floor(y)));
  const x1 = Math.min(w - 1, x0 + 1), y1 = Math.min(h - 1, y0 + 1), fx = x - Math.floor(x), fy = y - Math.floor(y);
  const at = (xx, yy) => px[(yy * w + xx) * 4 + c];
  return (at(x0, y0) * (1 - fx) + at(x1, y0) * fx) * (1 - fy) + (at(x0, y1) * (1 - fx) + at(x1, y1) * fx) * fy;
}

/** The head with its mouth a little open: { pixels, notes }. Same size as `head`. */
export function madeMouth(head, { open = MADE.open } = {}) {
  const { width: w, height: h, pixels: px } = head;
  const lips = findLips(head);
  if (!lips) return { pixels: px, notes: ["no lips found"] };
  const { ys, cols } = crease(head, lips);
  const lipW = lips.x1 - lips.x0 + 1, gap = Math.max(3, lipW * open);
  const cx = (lips.x0 + lips.x1) / 2, half = lipW / 2;
  // The mouth's inside: the crease colour, much darker.
  let r = 0, g = 0, b = 0, n = 0;
  for (let x = lips.x0; x <= lips.x1; x++) {
    const p = cols[x - lips.x0];
    if (!p) continue;
    const i = (Math.round(ys[x - lips.x0]) * w + x) * 4;
    r += px[i]; g += px[i + 1]; b += px[i + 2]; n++;
  }
  const mix = (a, b2, t) => a.map((v, i) => v * (1 - t) + b2[i] * t);
  const inside = mix([(r / n) * 0.45, (g / n) * 0.3, (b / n) * 0.28], [80, 30, 26], 0.75);
  const tongue = [128, 58, 62], teeth = [204, 190, 182];
  // A mouth drawn open already (laughing, cheering...) is left as it is: it reads as talking.
  if (cols.filter((p) => p?.open).length > cols.length * 0.3) return { pixels: px, notes: ["already open"], lips, same: true };
  const out = new Uint8Array(px), touched = [];
  for (let x = Math.max(0, lips.x0 - 2); x <= Math.min(w - 1, lips.x1 + 2); x++) {
    const k = Math.min(lipW - 1, Math.max(0, x - lips.x0));
    // Rounder in the middle, shut at the corners.
    const t = Math.min(1, Math.abs(x - cx) / half), shape = Math.sqrt(Math.max(0, 1 - t * t * t));
    const open_ = gap * shape, line = ys[k];
    const p = cols[k], lowerLip = p ? Math.max(2, p.bottom - line) : gap;
    const reach = lowerLip + MADE.give * gap;
    for (let y = Math.floor(line); y < Math.min(h, line + reach + gap + 2); y++) {
      if (px[(y * w + x) * 4 + 3] < 200) continue;
      const below = y - line;
      // How far this pixel's source lies above it: the full opening down through the lower lip, then less and less.
      const fall = below < open_ + lowerLip ? 1 : Math.max(0, 1 - (below - open_ - lowerLip) / (MADE.give * gap));
      const shift = open_ * fall, from = y - shift;
      const o = (y * w + x) * 4;
      if (from >= line) {
        for (let c = 0; c < 3; c++) out[o + c] = Math.round(sample(px, w, h, x, from, c));
      } else {
        // In the opening: teeth along the top in the middle, dark below; softened at the lip edges.
        const depth = (y - line) / Math.max(1, open_);
        const tooth = depth < MADE.teeth && t < 0.6;
        const col = tooth ? teeth.map((v) => v * (0.78 + 0.22 * (1 - t))) : mix(inside, tongue, Math.max(0, depth - 0.55) * 1.2);
        const edge = Math.min(1, line - from, y - line + 0.5);
        for (let c = 0; c < 3; c++) out[o + c] = Math.round(col[c] * edge + sample(px, w, h, x, from, c) * (1 - edge));
        touched.push(y * w + x);
      }
    }
  }
  // Soften the opening's edges: a small blur over it and the pixel around it.
  const soft = new Uint8Array(out), near = new Set();
  for (const i of touched) for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) near.add(i + dy * w + dx);
  for (const i of near) {
    const x = i % w, y = (i - x) / w;
    if (x < 1 || y < 1 || x >= w - 1 || y >= h - 1) continue;
    for (let c = 0; c < 3; c++) {
      let sum = 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) sum += out[((y + dy) * w + x + dx) * 4 + c] * (dx || dy ? 1 : 4);
      soft[i * 4 + c] = Math.round(sum / 12);
    }
  }
  return { pixels: soft, notes: [], lips };
}
