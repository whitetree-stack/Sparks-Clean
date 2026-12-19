// Talking twins: a head sheet drawn again with every mouth open (<sheet>_talk.png) never comes back exactly the same,
// as a generator redraws the whole picture. So only the mouth is taken from it: each twin head is lined up on its
// head (a shift and a slight scale), the place where they differ most in the lower face is found, and that patch,
// grown a little and feathered, is laid over the original head. The result is the original head with an open mouth,
// pixel for pixel the same everywhere else, so swapping the two while a character talks moves nothing but the mouth.
// The twin may come on a plain background (image generators sometimes refuse a see-through one): only the pixels
// inside the head's own outline are compared, and the head's outline is kept, so the closed-mouth head is the mask.

/** How far a twin may have drifted from its head, in pixels at full size, and how much it may have grown or shrunk. */
export const TWIN = { reach: 24, scales: [0.96, 0.97, 0.98, 0.99, 1, 1.01, 1.02, 1.03, 1.04] };

/** Light times opacity, 0 to 255: what the eye compares, so see-through pixels count as nothing. */
function shade(pixels) {
  const n = pixels.length / 4, out = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const p = i * 4;
    out[i] = ((0.3 * pixels[p] + 0.59 * pixels[p + 1] + 0.11 * pixels[p + 2]) * pixels[p + 3]) / 255;
  }
  return out;
}

/** A picture's value at (x, y), between pixels; 0 outside it. */
function sample(values, w, h, x, y) {
  const x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0;
  const at = (xx, yy) => (xx < 0 || yy < 0 || xx >= w || yy >= h ? 0 : values[yy * w + xx]);
  return (at(x0, y0) * (1 - fx) + at(x0 + 1, y0) * fx) * (1 - fy) + (at(x0, y0 + 1) * (1 - fx) + at(x0 + 1, y0 + 1) * fx) * fy;
}

/** Half size, averaged. */
function halve(values, w, h) {
  const hw = w >> 1, hh = h >> 1, out = new Float32Array(hw * hh);
  for (let y = 0; y < hh; y++) for (let x = 0; x < hw; x++) {
    const i = 2 * y * w + 2 * x;
    out[y * hw + x] = (values[i] + values[i + 1] + values[i + w] + values[i + w + 1]) / 4;
  }
  return { values: out, w: hw, h: hh };
}

/**
 * How badly the twin, put at (ox, oy) and scaled by k, misses the head: the mean difference over the head's solid
 * pixels only, so a twin drawn on a background (a generator that won't make see-through pictures) lines up just as well.
 */
function miss(head, solid, hw, hh, twin, tw, th, k, ox, oy, box) {
  let sum = 0, n = 0;
  for (let y = box.y0; y < box.y1; y++) for (let x = box.x0; x < box.x1; x++) {
    if (solid[y * hw + x] < 0.99) continue;
    sum += Math.abs(head[y * hw + x] - sample(twin, tw, th, x * k + ox, y * k + oy));
    n++;
  }
  return sum / Math.max(1, n);
}

/** Where a twin sits on its head: its scale and offset (twin pixel = head pixel * k + o). */
export function lineUp(head, twin) {
  const h0 = { values: shade(head.pixels), w: head.width, h: head.height };
  const t0 = { values: shade(twin.pixels), w: twin.width, h: twin.height };
  const s0 = new Float32Array(h0.w * h0.h);
  for (let i = 0; i < s0.length; i++) s0[i] = head.pixels[i * 4 + 3] >= 200 ? 1 : 0;
  const h2 = halve(halve(h0.values, h0.w, h0.h).values, h0.w >> 1, h0.h >> 1);
  const s2 = halve(halve(s0, h0.w, h0.h).values, h0.w >> 1, h0.h >> 1).values;
  const t2 = halve(halve(t0.values, t0.w, t0.h).values, t0.w >> 1, t0.h >> 1);
  // The twin is cut with a margin around the head's box, so its middle is a reach in.
  const cx = (twin.width - head.width) / 2, cy = (twin.height - head.height) / 2;
  const whole = (w, h) => ({ x0: 0, y0: 0, x1: w, y1: h });
  let best = { k: 1, ox: cx, oy: cy, miss: Infinity };
  const reach = Math.ceil(TWIN.reach / 4) + 2;
  for (const k of TWIN.scales) {
    // Scaling about the head's middle, then shifting.
    const bx = (cx + (head.width * (1 - k)) / 2) / 4, by = (cy + (head.height * (1 - k)) / 2) / 4;
    for (let dy = -reach; dy <= reach; dy++) for (let dx = -reach; dx <= reach; dx++) {
      const m = miss(h2.values, s2, h2.w, h2.h, t2.values, t2.w, t2.h, k, bx + dx, by + dy, whole(h2.w, h2.h));
      if (m < best.miss) best = { k, ox: (bx + dx) * 4, oy: (by + dy) * 4, miss: m };
    }
  }
  // Then to the pixel, at full size.
  const fine = best;
  for (const k of [fine.k - 0.005, fine.k, fine.k + 0.005]) {
    for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) {
      const ox = fine.ox + dx + (head.width * (fine.k - k)) / 2, oy = fine.oy + dy + (head.height * (fine.k - k)) / 2;
      const m = miss(h0.values, s0, h0.w, h0.h, t0.values, t0.w, t0.h, k, ox, oy, whole(h0.w, h0.h));
      if (m < best.miss || best === fine) best = { k, ox, oy, miss: m };
    }
  }
  return best;
}

/** A box blur, `r` each way, twice over (close to a soft gaussian). */
function blur(values, w, h, r) {
  let src = values;
  for (let pass = 0; pass < 2; pass++) {
    const across = new Float32Array(src.length), out = new Float32Array(src.length);
    for (let y = 0; y < h; y++) {
      let sum = 0;
      for (let x = -r; x <= r; x++) sum += src[y * w + Math.min(w - 1, Math.max(0, x))];
      for (let x = 0; x < w; x++) {
        across[y * w + x] = sum / (2 * r + 1);
        sum += src[y * w + Math.min(w - 1, x + r + 1)] - src[y * w + Math.max(0, x - r)];
      }
    }
    for (let x = 0; x < w; x++) {
      let sum = 0;
      for (let y = -r; y <= r; y++) sum += across[Math.min(h - 1, Math.max(0, y)) * w + x];
      for (let y = 0; y < h; y++) {
        out[y * w + x] = sum / (2 * r + 1);
        sum += across[Math.min(h - 1, y + r + 1) * w + x] - across[Math.max(0, y - r) * w + x];
      }
    }
    src = out;
  }
  return src;
}

/** The box around a picture's solid pixels. */
function solidBox(pixels, w, h) {
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (pixels[(y * w + x) * 4 + 3] < 128) continue;
    x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y);
  }
  return x1 < 0 ? null : { x0, y0, x1: x1 + 1, y1: y1 + 1 };
}

/**
 * The head with the twin's mouth: { pixels, notes }. Same size as `head`. `notes` says when the twin looks wrong (no
 * mouth change found, or a change far bigger than a mouth).
 */
export function mouthOnly(head, twin) {
  const w = head.width, h = head.height, notes = [];
  const box = solidBox(head.pixels, w, h);
  if (!box) return { pixels: head.pixels, notes: ["empty head"] };
  const { k, ox, oy } = lineUp(head, twin);
  // The twin, redrawn onto the head's pixels.
  const moved = new Uint8Array(w * h * 4);
  const planes = [0, 1, 2, 3].map((c) => {
    const p = new Float32Array(twin.width * twin.height);
    for (let i = 0; i < p.length; i++) p[i] = twin.pixels[i * 4 + c];
    return p;
  });
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const sx = x * k + ox, sy = y * k + oy;
    for (let c = 0; c < 4; c++) moved[(y * w + x) * 4 + c] = Math.round(sample(planes[c], twin.width, twin.height, sx, sy));
  }
  // Where they differ, in the lower face only (the eyes and hair can drift; the mouth is what changed).
  const a = shade(head.pixels), b = shade(moved), diff = new Float32Array(w * h);
  const top = box.y0 + Math.round(0.4 * (box.y1 - box.y0));
  for (let y = top; y < box.y1; y++) for (let x = box.x0; x < box.x1; x++) {
    const i = y * w + x;
    if (head.pixels[i * 4 + 3] < 200) continue; // the edge of the head is where a drift shows, not the mouth
    diff[i] = Math.abs(a[i] - b[i]);
  }
  const headW = box.x1 - box.x0;
  const soft = blur(diff, w, h, Math.max(1, Math.round(headW * 0.012)));
  let most = 0;
  for (const v of soft) most = Math.max(most, v);
  if (most < 12) return { pixels: head.pixels, notes: ["no open mouth found in the twin"] };
  // The biggest patch of change.
  const limit = Math.max(10, most * 0.35), seen = new Int32Array(w * h).fill(-1);
  let bestSum = 0, bestId = -1, id = 0;
  const stack = [];
  for (let i = 0; i < w * h; i++) {
    if (soft[i] < limit || seen[i] >= 0) continue;
    let sum = 0;
    stack.push(i); seen[i] = id;
    while (stack.length) {
      const j = stack.pop(), x = j % w, y = (j - x) / w;
      sum += soft[j];
      for (const n of [x > 0 ? j - 1 : -1, x < w - 1 ? j + 1 : -1, y > 0 ? j - w : -1, y < h - 1 ? j + w : -1]) {
        if (n >= 0 && seen[n] < 0 && soft[n] >= limit) { seen[n] = id; stack.push(n); }
      }
    }
    if (sum > bestSum) { bestSum = sum; bestId = id; }
    id++;
  }
  let patch = new Float32Array(w * h), px0 = w, px1 = 0;
  for (let i = 0; i < w * h; i++) if (seen[i] === bestId) { patch[i] = 1; px0 = Math.min(px0, i % w); px1 = Math.max(px1, i % w); }
  if (px1 - px0 > headW * 0.6) notes.push("the twin changed far more than the mouth; check it");
  // Grown and feathered so the seam can't be seen.
  const grow = Math.max(2, Math.round(headW * 0.035));
  patch = blur(patch, w, h, grow);
  for (let i = 0; i < patch.length; i++) patch[i] = Math.min(1, patch[i] * 3);
  patch = blur(patch, w, h, Math.max(1, grow >> 1));
  const out = new Uint8Array(head.pixels);
  for (let i = 0; i < w * h; i++) {
    // Fading out at the head's edge, where a twin on a background has that background mixed in.
    // And wherever the twin itself is see-through (its jaw drawn a little higher than the head's).
    const m = patch[i] * Math.min(1, Math.max(0, (head.pixels[i * 4 + 3] - 200) / 55)) * (moved[i * 4 + 3] / 255);
    if (m <= 0.002) continue;
    // Colour from the twin, but the outline always the head's: a twin may come on an opaque background.
    for (let c = 0; c < 3; c++) out[i * 4 + c] = Math.round(head.pixels[i * 4 + c] * (1 - m) + moved[i * 4 + c] * m);
  }
  return { pixels: out, notes, fit: { k, ox, oy } };
}

/**
 * A whole-body still with the mouth of its talking twin (the same still drawn again with the mouth open, as cut from
 * the twin sheet): { pixels, notes }, the still's size. Only the head is compared: the top `head` part of the still's
 * height (the crown to just under the chin). The twin is first brought to the still's size and place by its figure's
 * height and the middle of its head, then `mouthOnly` lines the heads up exactly.
 */
export function mouthOntoStill(still, twin, head = 0.18) {
  const box = (img) => {
    const { width: w, height: h, pixels } = img;
    let y0 = -1, y1 = -1;
    for (let y = 0; y < h && y0 < 0; y++) for (let x = 0; x < w; x++) if (pixels[(y * w + x) * 4 + 3] > 128) { y0 = y; break; }
    for (let y = h - 1; y >= 0 && y1 < 0; y--) for (let x = 0; x < w; x++) if (pixels[(y * w + x) * 4 + 3] > 128) { y1 = y; break; }
    if (y0 < 0) return null;
    // The middle of the head: the solid columns of the top tenth of the figure.
    let sum = 0, n = 0, x0 = w, x1 = -1;
    const crown = y0 + Math.max(1, Math.round((y1 - y0) * 0.1));
    for (let y = y0; y <= crown; y++) for (let x = 0; x < w; x++) if (pixels[(y * w + x) * 4 + 3] > 128) { sum += x; n++; }
    const headBottom = y0 + Math.round((y1 - y0) * head);
    for (let y = y0; y <= headBottom; y++) for (let x = 0; x < w; x++) if (pixels[(y * w + x) * 4 + 3] > 128) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); }
    return { y0, y1, mid: sum / n, x0, x1, headBottom };
  };
  const a = box(still), b = box(twin);
  if (!a || !b) return { pixels: still.pixels, notes: ["empty picture"] };
  // The still's head, cut out.
  const hx = a.x0, hy = a.y0, hw = a.x1 - a.x0 + 1, hh = a.headBottom - a.y0 + 1;
  const crop = { width: hw, height: hh, pixels: new Uint8Array(hw * hh * 4) };
  for (let y = 0; y < hh; y++) crop.pixels.set(still.pixels.subarray(((hy + y) * still.width + hx) * 4, ((hy + y) * still.width + hx + hw) * 4), y * hw * 4);
  // The twin, scaled by the figures' heights about the head's middle and crown, onto a canvas TWIN.reach bigger each way.
  const k = (b.y1 - b.y0) / (a.y1 - a.y0), r = TWIN.reach;
  const w = hw + 2 * r, h = hh + 2 * r, pixels = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const fx = b.mid + (hx - r + x - a.mid) * k, fy = b.y0 + (hy - r + y - a.y0) * k;
    const ix = Math.floor(fx), iy = Math.floor(fy), ax = fx - ix, ay = fy - iy;
    if (ix < 0 || iy < 0 || ix + 1 >= twin.width || iy + 1 >= twin.height) continue;
    const o = (y * w + x) * 4;
    for (let c = 0; c < 4; c++) {
      const at = (xx, yy) => twin.pixels[(yy * twin.width + xx) * 4 + c];
      pixels[o + c] = Math.round((at(ix, iy) * (1 - ax) + at(ix + 1, iy) * ax) * (1 - ay) + (at(ix, iy + 1) * (1 - ax) + at(ix + 1, iy + 1) * ax) * ay);
    }
  }
  const { pixels: mouth, notes } = mouthOnly(crop, { width: w, height: h, pixels });
  const out = new Uint8Array(still.pixels);
  for (let y = 0; y < hh; y++) out.set(mouth.subarray(y * hw * 4, (y + 1) * hw * 4), ((hy + y) * still.width + hx) * 4);
  return { pixels: out, notes };
}
