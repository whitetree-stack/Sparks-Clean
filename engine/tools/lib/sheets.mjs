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
 * Finds the cells of a sheet laid out in `rows` x `cols`, read left to right, top to bottom.
 * @returns {{ boxes: ({x:number,y:number,w:number,h:number}|null)[], found: boolean }}
 */
export function findCells(solid, width, height, rows, cols) {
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
  return { boxes, found };
}

/**
 * Copies each box out onto a canvas the same size for every cell of the sheet, so states of one object line up
 * when the game swaps them. `align` "bottom" stands figures on the same line; "center" centres them.
 * @returns {{ width: number, height: number, pixels: Uint8Array }[]}
 */
export function cutCells(rgba, solid, width, boxes, { align = "center", margin = 16 } = {}) {
  const real = boxes.filter(Boolean);
  const w = Math.max(...real.map((b) => b.w)) + 2 * margin, h = Math.max(...real.map((b) => b.h)) + 2 * margin;
  return boxes.map((b) => {
    if (!b) return null;
    const pixels = new Uint8Array(w * h * 4);
    const ox = Math.round((w - b.w) / 2), oy = align === "bottom" ? h - margin - b.h : Math.round((h - b.h) / 2);
    for (let y = 0; y < b.h; y++) {
      for (let x = 0; x < b.w; x++) {
        const from = (b.y + y) * width + b.x + x;
        if (!solid[from]) continue;
        const to = ((oy + y) * w + ox + x) * 4;
        pixels.set(rgba.subarray(from * 4, from * 4 + 4), to);
        if (pixels[to + 3] <= CLEAR) pixels[to + 3] = 255; // a keyed sheet has no alpha of its own
      }
    }
    return { width: w, height: h, pixels };
  });
}

/** Problems with the sheet list: names, cell counts. Empty when all is well. */
export function checkSheets(sheets) {
  const problems = [];
  const name = /^[a-z0-9][a-z0-9_-]*$/, out = /^(sprites|pictures|minigames\/[a-z0-9_]+)\/[a-z0-9][a-z0-9_-]*$/;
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
      if (!out.test(file)) problems.push(`${sheet}: ${file} is not sprites/<name>, pictures/<name> or minigames/<game>/<name>`);
      if (seen.has(file)) problems.push(`${sheet}: ${file} is made by two sheets`);
      seen.add(file);
    }
  }
  return problems;
}
