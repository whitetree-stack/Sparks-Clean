// Cutting a creature parts sheet (one generated picture: a reference pose, body parts, leg segments, a key pose)
// into the separate part pictures a minigame rig moves. Plain functions on RGBA pixels, shared by
// tools/creatures.mjs and tools/creature-test.mjs.
//
// Generated "see-through" sheets are not clean: the background carries a faint grey haze (alpha up to ~40) and edge
// pixels are tinted by it. So alpha is ramped (haze becomes clear, the body stays solid) and half-clear edge pixels are
// darkened toward the body instead of keeping the grey.

/** Alpha below LOW becomes clear, above HIGH fully solid, linear between. */
export const LOW = 48, HIGH = 235;
/** Edge pixels below this alpha are darkened toward the body colour. */
const EDGE = 225;

/** Cleans alpha and edge colour in place. */
export function cleanSheet(rgba) {
  for (let i = 0; i < rgba.length; i += 4) {
    const a = rgba[i + 3];
    const k = Math.min(1, Math.max(0, (a - LOW) / (EDGE - LOW)));
    const dim = 0.35 + 0.65 * k;
    rgba[i] = Math.round(rgba[i] * dim); rgba[i + 1] = Math.round(rgba[i + 1] * dim); rgba[i + 2] = Math.round(rgba[i + 2] * dim);
    rgba[i + 3] = Math.floor(Math.min(1, Math.max(0, (a - LOW) / (HIGH - LOW))) * 255);
  }
  return rgba;
}

/**
 * The box around the picture in each cell of a rows x cols grid, padded by `pad` and kept inside the cell. Only
 * blobs at least 2% the size of the cell's biggest count, so specks and a claw poking in from the next cell are
 * left out. Null for an empty cell.
 */
export function findBoxes(rgba, width, height, rows, cols, pad = 6) {
  const boxes = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x0 = Math.round((width * c) / cols), x1 = Math.round((width * (c + 1)) / cols);
      const y0 = Math.round((height * r) / rows), y1 = Math.round((height * (r + 1)) / rows);
      const w = x1 - x0, h = y1 - y0;
      const label = new Int32Array(w * h).fill(-1);
      const blobs = [];
      for (let start = 0; start < w * h; start++) {
        if (label[start] !== -1) continue;
        const sx = start % w, sy = (start / w) | 0;
        if (rgba[((y0 + sy) * width + x0 + sx) * 4 + 3] <= 64) { label[start] = -2; continue; }
        const blob = { n: 0, left: sx, right: sx, top: sy, bottom: sy };
        const stack = [start]; label[start] = blobs.length;
        while (stack.length) {
          const i = stack.pop(), x = i % w, y = (i / w) | 0;
          blob.n++; blob.left = Math.min(blob.left, x); blob.right = Math.max(blob.right, x); blob.top = Math.min(blob.top, y); blob.bottom = Math.max(blob.bottom, y);
          for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
            const nx = x + dx, ny = y + dy;
            if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
            const j = ny * w + nx;
            if (label[j] !== -1) continue;
            if (rgba[((y0 + ny) * width + x0 + nx) * 4 + 3] <= 64) { label[j] = -2; continue; }
            label[j] = blobs.length; stack.push(j);
          }
        }
        blobs.push(blob);
      }
      const biggest = Math.max(0, ...blobs.map((b) => b.n));
      // A blob cut by the cell's border (other than the part itself) spills in from the next cell: boots, a tail.
      const spill = (b) => b.n < biggest && (b.left === 0 || b.top === 0 || b.right === w - 1 || b.bottom === h - 1);
      const keep = blobs.filter((b) => b.n >= biggest * 0.02 && b.n > 0 && !spill(b));
      if (!keep.length) { boxes.push(null); continue; }
      const left = Math.min(...keep.map((b) => b.left)), right = Math.max(...keep.map((b) => b.right));
      const top = Math.min(...keep.map((b) => b.top)), bottom = Math.max(...keep.map((b) => b.bottom));
      const bx0 = Math.max(x0, x0 + left - pad), by0 = Math.max(y0, y0 + top - pad);
      const bx1 = Math.min(x1, x0 + right + pad + 1), by1 = Math.min(y1, y0 + bottom + pad + 1);
      boxes.push([bx0, by0, bx1 - bx0, by1 - by0]);
    }
  }
  return boxes;
}

/** Copies a box out of the sheet. Pixels that are almost clear become fully clear. */
export function crop(rgba, width, [bx, by, bw, bh]) {
  const pixels = new Uint8Array(bw * bh * 4);
  for (let y = 0; y < bh; y++) {
    pixels.set(rgba.subarray(((by + y) * width + bx) * 4, ((by + y) * width + bx + bw) * 4), y * bw * 4);
  }
  for (let i = 3; i < pixels.length; i += 4) if (pixels[i] <= 8) pixels[i - 3] = pixels[i - 2] = pixels[i - 1] = pixels[i] = 0;
  return { width: bw, height: bh, pixels };
}

/**
 * Clears stray pixels from a cropped part in place: every blob (alpha above 8, touching sideways or corner to corner)
 * under `share` of the biggest one's size, and every blob but the biggest that the crop's edge cuts. Generated sheets
 * leave specks and smudges in the "clear" background; this keeps only the part. Returns how many pixels it cleared.
 */
export function despeckle(part, share = 0.02) {
  const { width: w, height: h, pixels } = part;
  const label = new Int32Array(w * h).fill(-1);
  const blobs = [];
  for (let start = 0; start < w * h; start++) {
    if (label[start] !== -1) continue;
    if (pixels[start * 4 + 3] <= 8) { label[start] = -2; continue; }
    const blob = { n: 0, edge: false, members: [] };
    const stack = [start]; label[start] = blobs.length;
    while (stack.length) {
      const i = stack.pop(), x = i % w, y = (i / w) | 0;
      blob.n++; blob.members.push(i);
      if (x === 0 || y === 0 || x === w - 1 || y === h - 1) blob.edge = true;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
        const j = ny * w + nx;
        if (label[j] !== -1) continue;
        if (pixels[j * 4 + 3] <= 8) { label[j] = -2; continue; }
        label[j] = blobs.length; stack.push(j);
      }
    }
    blobs.push(blob);
  }
  const biggest = Math.max(0, ...blobs.map((b) => b.n));
  let cleared = 0;
  for (const b of blobs) {
    if (b.n === biggest || (b.n >= biggest * share && !b.edge)) continue;
    for (const i of b.members) pixels.fill(0, i * 4, i * 4 + 4);
    cleared += b.n;
  }
  return cleared;
}

/** Is (x, y) inside the polygon? Even-odd rule. */
function inside(poly, x, y) {
  let hit = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) hit = !hit;
  }
  return hit;
}

/**
 * Lifts the pixels inside `shape` out of a part into a new picture the size of the shape's box (so its offset in the
 * part is the box's top-left). Rows from `keep` down stay in the part too, so a piece that turns a little still has
 * the same picture under its root instead of a gap.
 */
export function cutShape(part, shape, keep = Infinity) {
  const xs = shape.map((p) => p[0]), ys = shape.map((p) => p[1]);
  const bx = Math.max(0, Math.floor(Math.min(...xs))), by = Math.max(0, Math.floor(Math.min(...ys)));
  const bw = Math.min(part.width, Math.ceil(Math.max(...xs))) - bx, bh = Math.min(part.height, Math.ceil(Math.max(...ys))) - by;
  const piece = new Uint8Array(bw * bh * 4);
  for (let y = 0; y < bh; y++) {
    for (let x = 0; x < bw; x++) {
      if (!inside(shape, bx + x + 0.5, by + y + 0.5)) continue;
      const from = ((by + y) * part.width + bx + x) * 4;
      piece.set(part.pixels.subarray(from, from + 4), (y * bw + x) * 4);
      if (by + y < keep) part.pixels.fill(0, from, from + 4);
    }
  }
  return { piece: { width: bw, height: bh, pixels: piece }, at: [bx, by] };
}

/** How strongly a pixel belongs to a glowing marking of each colour, 0..1. */
const GLOWS = {
  green: { color: [150, 255, 70], pick: (r, g, b) => ramp((g - b - 35) / 70) * ramp((g - r * 0.75) / 40) },
  violet: { color: [200, 110, 255], pick: (r, g, b) => ramp((b - 150) / 60) * ramp((b - g - 50) / 50) * ramp((r - g) / 40) },
};
const ramp = (v) => Math.min(1, Math.max(0, v));

/** A layer of only the glowing markings of one colour, flat and bright, to be drawn with additive blending. */
export function glowLayer(part, kind = "green") {
  const { color, pick } = GLOWS[kind];
  const out = new Uint8Array(part.pixels.length);
  const p = part.pixels;
  for (let i = 0; i < p.length; i += 4) {
    const m = pick(p[i], p[i + 1], p[i + 2]) * (p[i + 3] / 255);
    out[i] = color[0]; out[i + 1] = color[1]; out[i + 2] = color[2]; out[i + 3] = Math.floor(m * 255);
  }
  return { width: part.width, height: part.height, pixels: out };
}

/** Problems with tools/creatures.json. Empty when all is well. */
export function checkCreatures(creatures) {
  const problems = [];
  const name = /^[a-z0-9][a-z0-9_-]*$/;
  for (const [creature, spec] of Object.entries(creatures)) {
    if (creature.startsWith("//")) continue;
    if (!name.test(creature)) problems.push(`${creature}: names use lower-case letters, digits, "-" and "_"`);
    if (spec.into !== undefined && !name.test(spec.into)) problems.push(`${creature}: "into" names a folder of pieces, a plain name`);
    const { rows, cols, parts, boxes, cuts = [], glows = [] } = spec;
    if (!(rows >= 1 && cols >= 1)) problems.push(`${creature}: needs rows and cols`);
    if (!Array.isArray(parts) || parts.length !== rows * cols) problems.push(`${creature}: ${rows} x ${cols} needs ${rows * cols} parts`);
    if (boxes && boxes.length !== parts?.length) problems.push(`${creature}: needs one box per part`);
    const made = new Set((parts ?? []).filter(Boolean));
    for (const p of made) if (!name.test(p)) problems.push(`${creature}: part ${p} is not a plain name`);
    for (const { from, to, shape } of cuts) {
      if (!made.has(from)) problems.push(`${creature}: cut from ${from}, which is not a part`);
      if (!Array.isArray(shape) || shape.length < 3) problems.push(`${creature}: cut ${to ?? "(erase)"} needs a shape of 3 or more points`);
      if (to) made.add(to);
    }
    for (const { from, color = "green" } of glows) {
      if (!made.has(from)) problems.push(`${creature}: glow from ${from}, which is not a part`);
      if (!GLOWS[color]) problems.push(`${creature}: glow colour ${color} is not ${Object.keys(GLOWS).join(" or ")}`);
    }
  }
  return problems;
}
