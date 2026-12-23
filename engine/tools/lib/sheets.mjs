// Cutting a sheet (one generated picture holding several images in a grid) into separate pictures.
// Plain functions on RGBA pixels, shared by tools/drops.mjs and tools/sheet-test.mjs.
//
// Image generators lose details between attempts, so related images (a character's faces, an object's states) are
// made together on one sheet and cut apart here. The generator never draws an exact grid, so the cells are found
// from the empty space between the images; an even split is the fallback.

/** Alpha at or below this counts as empty. */
const CLEAR = 24;

/**
 * Which pixels hold something. Uses the alpha channel when the sheet is see-through; otherwise the flat background
 * colour, sampled from the border, is flood-filled away from the edges (so the same colour inside a figure stays).
 * @returns {{ solid: Uint8Array, keyed: boolean }}
 */
export function solidMask(rgba, width, height, tolerance = 48) {
  const n = width * height;
  const solid = new Uint8Array(n);
  let clear = 0;
  for (let i = 0; i < n; i++) if (rgba[i * 4 + 3] <= CLEAR) clear++; else solid[i] = 1;
  if (clear >= n * 0.05) return { solid, keyed: false };

  // No see-through background: key out the border colour.
  const border = [];
  for (let x = 0; x < width; x += 4) border.push(x, (height - 1) * width + x);
  for (let y = 0; y < height; y += 4) border.push(y * width, y * width + width - 1);
  const median = (c) => border.map((i) => rgba[i * 4 + c]).sort((a, b) => a - b)[border.length >> 1];
  const key = [median(0), median(1), median(2)];
  const near = (i) => Math.abs(rgba[i * 4] - key[0]) + Math.abs(rgba[i * 4 + 1] - key[1]) + Math.abs(rgba[i * 4 + 2] - key[2]) <= tolerance;
  solid.fill(1);
  const stack = border.filter(near);
  for (const i of stack) solid[i] = 0;
  while (stack.length) {
    const i = stack.pop(), x = i % width;
    for (const j of [x > 0 ? i - 1 : -1, x < width - 1 ? i + 1 : -1, i - width, i + width]) {
      if (j >= 0 && j < n && solid[j] && near(j)) { solid[j] = 0; stack.push(j); }
    }
  }
  return { solid, keyed: true };
}

/**
 * Splits [from, to) into `parts` spans at the widest empty gaps of `filled` (one flag per row or column).
 * Falls back to equal parts when there are not enough gaps. Returns the spans and whether gaps were found.
 */
export function splitSpans(filled, from, to, parts) {
  const even = () => Array.from({ length: parts }, (_, i) => [from + Math.round(((to - from) * i) / parts), from + Math.round(((to - from) * (i + 1)) / parts)]);
  if (parts === 1) return { spans: [[from, to]], found: true };
  const gaps = [];
  let start = -1, seen = false;
  for (let i = from; i < to; i++) {
    if (!filled[i]) { if (start < 0) start = i; }
    else { if (start >= 0 && seen) gaps.push([start, i]); start = -1; seen = true; }
  }
  // Only gaps between content count; keep the widest, then put them back in order.
  const cuts = gaps.sort((a, b) => b[1] - b[0] - (a[1] - a[0])).slice(0, parts - 1).sort((a, b) => a[0] - b[0]);
  if (cuts.length < parts - 1) return { spans: even(), found: false };
  // A gap far narrower than the others is probably a hole inside one image: distrust the split.
  const widest = cuts.reduce((m, [a, b]) => Math.max(m, b - a), 0);
  if (cuts.some(([a, b]) => b - a < Math.max(2, widest * 0.1))) return { spans: even(), found: false };
  const spans = [];
  let at = from;
  for (const [a, b] of cuts) { const mid = (a + b) >> 1; spans.push([at, mid]); at = mid; }
  spans.push([at, to]);
  return { spans, found: true };
}

/** The box around what is solid inside a region, ignoring specks; null when it is empty. */
export function contentBox(solid, width, [x0, x1], [y0, y1]) {
  const rows = new Uint32Array(y1 - y0), cols = new Uint32Array(x1 - x0);
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) if (solid[y * width + x]) { rows[y - y0]++; cols[x - x0]++; }
  const speck = 2;
  const first = (a) => a.findIndex((v) => v > speck), last = (a) => a.length - 1 - [...a].reverse().findIndex((v) => v > speck);
  const top = first(rows), left = first(cols);
  if (top < 0 || left < 0) return null;
  return { x: x0 + left, y: y0 + top, w: last(cols) - left + 1, h: last(rows) - top + 1 };
}

/**
 * Labels the separate pieces of a sheet (8-connected solid pixels).
 * @returns {{ labels: Int32Array, pieces: { area: number, x0: number, y0: number, x1: number, y1: number }[] }}
 *   labels[i] is the piece's index + 1, or 0 for empty.
 */
export function pieces(solid, width, height) {
  const labels = new Int32Array(width * height), found = [], stack = [];
  for (let start = 0; start < labels.length; start++) {
    if (!solid[start] || labels[start]) continue;
    const id = found.length + 1, p = { area: 0, x0: width, y0: height, x1: -1, y1: -1 };
    labels[start] = id; stack.push(start);
    while (stack.length) {
      const i = stack.pop(), x = i % width, y = (i - x) / width;
      p.area++; if (x < p.x0) p.x0 = x; if (x > p.x1) p.x1 = x; if (y < p.y0) p.y0 = y; if (y > p.y1) p.y1 = y;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
        const j = ny * width + nx;
        if (solid[j] && !labels[j]) { labels[j] = id; stack.push(j); }
      }
    }
    found.push(p);
  }
  return { labels, pieces: found };
}

/**
 * Finds cells from the figures themselves: the rows x cols largest pieces are the figures, and every smaller loose
 * bit (a strand of hair, a sparkle) joins the nearest one. This works when figures overlap in their columns (an arm
 * reaching past a neighbour's elbow) as long as they don't touch. It gives up (null) when the largest pieces don't
 * sit one per cell of an even grid, which is what happens when two figures touch.
 * @returns {{ boxes: {x:number,y:number,w:number,h:number}[], owner: Int32Array } | null}
 *   owner[i] is the cell index + 1 a pixel belongs to, or 0.
 */
export function findFigures(solid, width, height, rows, cols) {
  const n = rows * cols;
  const { labels, pieces: all } = pieces(solid, width, height);
  if (all.length < n) return null;
  const order = all.map((_, i) => i).sort((a, b) => all[b].area - all[a].area);
  const figures = order.slice(0, n);
  // The figures must be clearly bigger than any loose bit, and sit one per cell of an even grid.
  if (all.length > n && all[order[n]].area * 2 > all[order[n - 1]].area) return null;
  const centre = (p) => [(p.x0 + p.x1) / 2, (p.y0 + p.y1) / 2];
  const cellOf = (p) => { const [cx, cy] = centre(p); return Math.min(rows - 1, Math.floor((cy / height) * rows)) * cols + Math.min(cols - 1, Math.floor((cx / width) * cols)); };
  const cellFor = new Int32Array(all.length + 1);
  const taken = new Set();
  for (const f of figures) {
    const cell = cellOf(all[f]);
    if (taken.has(cell)) return null;
    taken.add(cell);
    cellFor[f + 1] = cell + 1;
  }
  // Loose bits join the nearest figure, if close enough to belong to it.
  const reach = Math.max(8, Math.round(width * 0.06));
  const gap = (a, b) => Math.max(0, a.x0 - b.x1, b.x0 - a.x1) + Math.max(0, a.y0 - b.y1, b.y0 - a.y1);
  for (const i of order.slice(n)) {
    let best = -1, bestGap = Infinity;
    for (const f of figures) { const g = gap(all[i], all[f]); if (g < bestGap) { bestGap = g; best = f; } }
    if (bestGap <= reach) cellFor[i + 1] = cellFor[best + 1];
  }
  const owner = new Int32Array(labels.length);
  const box = Array.from({ length: n }, () => ({ x0: width, y0: height, x1: -1, y1: -1 }));
  for (let i = 0; i < labels.length; i++) {
    const cell = labels[i] && cellFor[labels[i]];
    if (!cell) continue;
    owner[i] = cell;
    const b = box[cell - 1], x = i % width, y = (i - x) / width;
    if (x < b.x0) b.x0 = x; if (x > b.x1) b.x1 = x; if (y < b.y0) b.y0 = y; if (y > b.y1) b.y1 = y;
  }
  return { boxes: box.map((b) => ({ x: b.x0, y: b.y0, w: b.x1 - b.x0 + 1, h: b.y1 - b.y0 + 1 })), owner };
}

/**
 * Finds the cells of a sheet laid out in `rows` x `cols`, read left to right, top to bottom: from the separate
 * figures when it can (see findFigures), else from the empty space between them, else an even split.
 * @returns {{ boxes: ({x:number,y:number,w:number,h:number}|null)[], found: boolean, owner: Int32Array | null }}
 */
export function findCells(solid, width, height, rows, cols) {
  const figures = findFigures(solid, width, height, rows, cols);
  if (figures) return { boxes: figures.boxes, found: true, owner: figures.owner };
  const rowFilled = new Uint8Array(height);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) if (solid[y * width + x]) { rowFilled[y] = 1; break; }
  const r = splitSpans(rowFilled, 0, height, rows);
  let found = r.found;
  const boxes = [];
  for (const [y0, y1] of r.spans) {
    const colFilled = new Uint8Array(width);
    for (let x = 0; x < width; x++) for (let y = y0; y < y1; y++) if (solid[y * width + x]) { colFilled[x] = 1; break; }
    const c = splitSpans(colFilled, 0, width, cols);
    found &&= c.found;
    for (const xs of c.spans) boxes.push(contentBox(solid, width, xs, [y0, y1]));
  }
  return { boxes, found, owner: null };
}

/**
 * Copies each box out onto a canvas the same size for every cell of the sheet, so states of one object line up
 * when the game swaps them. `align` "bottom" stands figures on the same line; "center" centres them. With `owner`
 * (from findCells), only the pixels of that cell's own figure are copied, never a neighbour's hand or tail. `soft`
 * (pixels, at most `margin`, for see-through sheets with an owner) also keeps the faint, nearly see-through pixels
 * that far around the figure: wisps of hair and soft edges, which would otherwise be cut hard.
 * @returns {{ width: number, height: number, pixels: Uint8Array }[]}
 */
export function cutCells(rgba, solid, width, boxes, { align = "center", margin = 16, owner = null, soft = 0 } = {}) {
  const real = boxes.filter(Boolean);
  const w = Math.max(...real.map((b) => b.w)) + 2 * margin, h = Math.max(...real.map((b) => b.h)) + 2 * margin;
  const height = rgba.length / 4 / width;
  const r = owner ? Math.min(soft, margin) : 0;
  return boxes.map((b, cell) => {
    if (!b) return null;
    const pixels = new Uint8Array(w * h * 4);
    const ox = Math.round((w - b.w) / 2), oy = align === "bottom" ? h - margin - b.h : Math.round((h - b.h) / 2);
    // The region copied: the box, grown by the soft edge. `keep` marks its pixels that belong to this cell.
    const x0 = Math.max(0, b.x - r), y0 = Math.max(0, b.y - r), x1 = Math.min(width, b.x + b.w + r), y1 = Math.min(height, b.y + b.h + r);
    const rw = x1 - x0, rh = y1 - y0;
    let keep = new Uint8Array(rw * rh);
    for (let y = 0; y < rh; y++) for (let x = 0; x < rw; x++) {
      const from = (y0 + y) * width + x0 + x;
      keep[y * rw + x] = solid[from] && (!owner || owner[from] === cell + 1) ? 1 : 0;
    }
    if (r > 0) keep = grow(keep, rw, rh, r);
    for (let y = 0; y < rh; y++) {
      for (let x = 0; x < rw; x++) {
        if (!keep[y * rw + x]) continue;
        const from = (y0 + y) * width + x0 + x;
        if (owner && owner[from] && owner[from] !== cell + 1) continue; // never a neighbour's pixels
        if (!solid[from] && (r === 0 || rgba[from * 4 + 3] === 0)) continue;
        const tx = ox + (x0 + x - b.x), ty = oy + (y0 + y - b.y);
        if (tx < 0 || ty < 0 || tx >= w || ty >= h) continue;
        const to = (ty * w + tx) * 4;
        pixels.set(rgba.subarray(from * 4, from * 4 + 4), to);
        if (solid[from] && pixels[to + 3] <= CLEAR) pixels[to + 3] = 255; // a keyed sheet has no alpha of its own
      }
    }
    return { width: w, height: h, pixels };
  });
}

/** A mask grown by `r` pixels in every direction (a square reach), in two passes. */
function grow(mask, w, h, r) {
  const across = new Uint8Array(mask.length), out = new Uint8Array(mask.length);
  for (let y = 0; y < h; y++) {
    let last = -Infinity;
    for (let x = 0; x < w; x++) { if (mask[y * w + x]) last = x; if (x - last <= r) across[y * w + x] = 1; }
    last = Infinity;
    for (let x = w - 1; x >= 0; x--) { if (mask[y * w + x]) last = x; if (last - x <= r) across[y * w + x] = 1; }
  }
  for (let x = 0; x < w; x++) {
    let last = -Infinity;
    for (let y = 0; y < h; y++) { if (across[y * w + x]) last = y; if (y - last <= r) out[y * w + x] = 1; }
    last = Infinity;
    for (let y = h - 1; y >= 0; y--) { if (across[y * w + x]) last = y; if (last - y <= r) out[y * w + x] = 1; }
  }
  return out;
}

/** Problems with the sheet list: names, cell counts. Empty when all is well. */
export function checkSheets(sheets) {
  const problems = [];
  const name = /^[a-z0-9][a-z0-9_-]*$/, out = /^(sprites|pictures|items|minigames\/[a-z0-9_]+)\/[a-z0-9][a-z0-9_-]*$/;
  const sprite = /^sprites\/[a-z][a-z0-9]*_[a-z0-9-]+_[a-z0-9-]+$/; // the drop tool's sprite names
  const seen = new Set();
  for (const [sheet, spec] of Object.entries(sheets)) {
    if (sheet.startsWith("//")) continue;
    if (!name.test(sheet)) problems.push(`${sheet}: sheet names use lower-case letters, digits, "-" and "_"`);
    const { rows, cols, files, align = "center" } = spec;
    if (!(rows >= 1 && cols >= 1)) problems.push(`${sheet}: needs rows and cols`);
    if (!Array.isArray(files) || files.length !== rows * cols) problems.push(`${sheet}: ${rows} x ${cols} needs ${rows * cols} files, has ${files?.length}`);
    if (!["center", "bottom"].includes(align)) problems.push(`${sheet}: align is "center" or "bottom"`);
    for (const file of files ?? []) {
      if (file === null) continue; // a cell that is thrown away
      if (!out.test(file)) problems.push(`${sheet}: ${file} is not sprites/<name>, pictures/<name>, items/<name> or minigames/<game>/<name>`);
      else if (file.startsWith("sprites/") && !sprite.test(file)) problems.push(`${sheet}: ${file} is not sprites/<who>_<outfit>_<face> (use "-" inside a face, as in arms-crossed)`);
      if (seen.has(file)) problems.push(`${sheet}: ${file} is made by two sheets`);
      seen.add(file);
    }
  }
  return problems;
}

/**
 * Clears specks from a cut picture in place: blobs (alpha above CLEAR, touching sideways or corner to corner) of
 * fewer than `most` pixels. Generators leave stray dots in the "clear" background; small sparkles that belong to the
 * picture are bigger than this. Returns how many pixels it cleared.
 */
export function clearSpecks({ width: w, height: h, pixels }, most = 40) {
  const seen = new Uint8Array(w * h);
  let cleared = 0;
  for (let start = 0; start < w * h; start++) {
    if (seen[start] || pixels[start * 4 + 3] <= CLEAR) continue;
    const blob = [start], stack = [start];
    seen[start] = 1;
    while (stack.length && blob.length <= most) {
      const i = stack.pop(), x = i % w, y = (i / w) | 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const nx = x + dx, ny = y + dy, j = ny * w + nx;
        if (nx < 0 || ny < 0 || nx >= w || ny >= h || seen[j] || pixels[j * 4 + 3] <= CLEAR) continue;
        seen[j] = 1; blob.push(j); stack.push(j);
      }
    }
    if (blob.length > most) { // a real part of the picture: mark the rest of it seen without keeping it in memory
      while (stack.length) {
        const i = stack.pop(), x = i % w, y = (i / w) | 0;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
          const nx = x + dx, ny = y + dy, j = ny * w + nx;
          if (nx < 0 || ny < 0 || nx >= w || ny >= h || seen[j] || pixels[j * 4 + 3] <= CLEAR) continue;
          seen[j] = 1; stack.push(j);
        }
      }
      continue;
    }
    for (const i of blob) pixels.fill(0, i * 4, i * 4 + 4);
    cleared += blob.length;
  }
  return cleared;
}
