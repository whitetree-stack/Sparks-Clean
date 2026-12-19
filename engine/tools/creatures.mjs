// Cuts creature parts sheets into the pictures a minigame rig moves: npm run creatures (npm run drops does this too).
//
//   drops/creatures/<name>.png  ->  assets/images/creatures/<name>/<part>.png, as listed in tools/creatures.json
//
// A parts sheet is one generated picture with a creature's pieces in a grid (head, body, one leg segment, a key
// pose...), made together so they match. The haze generators leave around see-through pictures is cleaned off.
// Pieces stay .png: the rig scales and turns them, and the soft edges matter.
//
// A head sheet's talking twin, <sheet>_talk.png (the same heads with the mouths open), needs no entry of its own: each
// twin head is lined up on its head and only the mouth is kept (tools/lib/talk.mjs), into
// assets/images/creatures/<sheet>_talk/<part>.png, so a figure can swap the two while it speaks. A twin from another
// image maker may be a .jpg on a plain background at another size: its heads are found on it and fitted first.
//
// A head sheet whose talking twin can't be generated can say `"talk": "made"`: its talking heads are then made in
// code from the closed-mouth heads (tools/lib/mouth.mjs), into <set>_talk/.
//
// A sheet drawn facing left can say `"mirror": true`: it is flipped before it is cut.
//
// A set too big for one sheet comes in parts, <set>_1.png, <set>_2.png..., each with its own entry and `"into": "<set>"`,
// so every part's pieces land in assets/images/creatures/<set>/. Their twins are <set>_talk_1.png and so on.
//
//   npm run creatures -- --dry     say what would happen and change nothing
//
// Needs ffmpeg and ffprobe on the PATH.

import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, readdirSync, renameSync, statSync } from "node:fs";
import { join, parse, resolve } from "node:path";
import { checkCreatures, cleanSheet, crop, cutShape, despeckle, findBoxes, glowLayer } from "./lib/creatures.mjs";
import { TWIN, mouthOnly } from "./lib/talk.mjs";
import { madeMouth } from "./lib/mouth.mjs";

const ROOT = resolve(import.meta.dirname, "..");
const SPEC = join(import.meta.dirname, "creatures.json");

function readPicture(path) {
  const [width, height] = execFileSync("ffprobe", ["-v", "error", "-select_streams", "v:0", "-show_entries", "stream=width,height", "-of", "csv=p=0", path], { encoding: "utf8" })
    .trim().split(",").map(Number);
  const raw = execFileSync("ffmpeg", ["-v", "error", "-i", path, "-frames:v", "1", "-f", "rawvideo", "-pix_fmt", "rgba", "-"],
    { maxBuffer: width * height * 4 + 1024, stdio: ["ignore", "pipe", "ignore"] });
  return { width, height, rgba: new Uint8Array(raw.buffer, raw.byteOffset, raw.length) };
}

function writePicture(path, { width, height, pixels }) {
  mkdirSync(resolve(path, ".."), { recursive: true });
  const part = path.replace(/\.png$/, ".part.png");
  execFileSync("ffmpeg", ["-y", "-v", "error", "-f", "rawvideo", "-pix_fmt", "rgba", "-s", `${width}x${height}`, "-i", "-", "-frames:v", "1", part],
    { input: pixels, stdio: ["pipe", "ignore", "pipe"] });
  renameSync(part, path);
}

/** Every picture a creature's entry makes. */
const outputs = (spec) => [...spec.parts.filter(Boolean), ...(spec.cuts ?? []).map((c) => c.to).filter(Boolean), ...(spec.glows ?? []).map((g) => g.to)];

/** Cuts every creature sheet in drops/creatures/ that is newer than its pictures. */
export function cutCreatures(drops, { dry = false, assets = join(ROOT, "assets") } = {}) {
  const report = { done: [], same: [], notes: [], failed: [] };
  const dir = join(drops, "creatures");
  if (!existsSync(dir)) return report;
  const creatures = JSON.parse(readFileSync(SPEC, "utf8"));
  for (const problem of checkCreatures(creatures)) report.failed.push(`tools/creatures.json: ${problem}`);
  if (report.failed.length) return report;

  for (const entry of readdirSync(dir).sort()) {
    if (entry.startsWith(".")) continue;
    const { name: raw, ext } = parse(entry);
    const name = raw.toLowerCase();
    if (!/^\.(png|webp|jpe?g)$/i.test(ext)) { report.notes.push(`creatures/${entry}: a parts sheet is a .png; left alone`); continue; }
    // <sheet>_talk, or <sheet>_talk_<n> for a twin of a sheet split in parts (<sheet>_<n>).
    const twin = creatures[name] ? null : /^(.+)_talk(_\d+)?$/.exec(name);
    if (twin) {
      const twinOf = twin[1] + (twin[2] ?? "");
      if (!creatures[twinOf]?.boxes) { report.notes.push(`creatures/${entry}: a talking twin of ${twinOf}, which is not measured in tools/creatures.json; left alone`); continue; }
      cutTwin(join(dir, entry), creatures[twinOf].into ?? twinOf, creatures[twinOf], assets, dry, report);
      continue;
    }
    const spec = creatures[name];
    if (!spec) { report.notes.push(`creatures/${entry}: not in tools/creatures.json; left alone`); continue; }
    const path = join(dir, entry), made = statSync(path).mtimeMs;
    const outDir = join(assets, "images", "creatures", spec.into ?? name);
    const outs = outputs(spec).map((p) => join(outDir, `${p}.png`));
    if (outs.every((out) => existsSync(out) && statSync(out).mtimeMs >= made)) { report.same.push(`creatures/${name}`); continue; }
    if (dry) { report.done.push(`creatures/${name} -> ${outs.length} parts`); continue; }
    try {
      const sheet = readPicture(path);
      cleanSheet(sheet.rgba);
      if (spec.mirror) mirror(sheet);
      const found = findBoxes(sheet.rgba, sheet.width, sheet.height, spec.rows, spec.cols);
      const boxes = spec.boxes ?? found;
      if (!spec.boxes) report.notes.push(`creatures/${name}: no boxes in tools/creatures.json, so the rig's measurements may not fit. Found: ${JSON.stringify(found)}`);
      const pieces = new Map();
      let specks = 0;
      spec.parts.forEach((part, i) => {
        if (!part || !boxes[i]) return;
        const piece = crop(sheet.rgba, sheet.width, boxes[i]);
        specks += despeckle(piece);
        pieces.set(part, piece);
      });
      if (specks) report.notes.push(`creatures/${name}: cleared ${specks} stray pixels`);
      for (const { from, to, shape, keep } of spec.cuts ?? []) {
        const cut = cutShape(pieces.get(from), shape, keep ?? Infinity);
        if (to) pieces.set(to, cut.piece); // to: null just erases the shape
      }
      for (const { from, to, color } of spec.glows ?? []) pieces.set(to, glowLayer(pieces.get(from), color));
      for (const [part, picture] of pieces) writePicture(join(outDir, `${part}.png`), picture);
      report.done.push(`creatures/${name} -> ${pieces.size} parts`);
      if (spec.talk === "made") madeTwins(pieces, `${spec.into ?? name}_talk`, assets, report);
    } catch (error) {
      report.failed.push(`creatures/${entry}: ${String(error.stderr || error.message).trim().split("\n").pop()}`);
    }
  }
  return report;
}

/** Flips a sheet left to right in place, for one drawn facing the wrong way (`"mirror": true`; boxes are measured on the flipped sheet). */
function mirror({ width, height, rgba }) {
  for (let y = 0; y < height; y++) {
    for (let l = y * width * 4, r = ((y + 1) * width - 1) * 4; l < r; l += 4, r -= 4) {
      for (let c = 0; c < 4; c++) { const t = rgba[l + c]; rgba[l + c] = rgba[r + c]; rgba[r + c] = t; }
    }
  }
}

/** A part of a sheet with `grow` pixels more on every side; see-through where that runs off the sheet. */
function cropGrown(rgba, width, height, [bx, by, bw, bh], grow) {
  const w = bw + 2 * grow, h = bh + 2 * grow, pixels = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const sx = bx - grow + x, sy = by - grow + y;
    if (sx < 0 || sy < 0 || sx >= width || sy >= height) continue;
    const from = (sy * width + sx) * 4;
    if (rgba[from + 3] > 8) pixels.set(rgba.subarray(from, from + 4), (y * w + x) * 4);
  }
  return { width: w, height: h, pixels };
}

/** The sheet with its plain background keyed out (the corner colour), for finding the heads on it. */
function keyed({ width, height, rgba }) {
  const out = new Uint8Array(rgba), bg = [0, 1, 2].map((c) => rgba[c]);
  for (let i = 0; i < width * height; i++) {
    const d = Math.max(...[0, 1, 2].map((c) => Math.abs(rgba[i * 4 + c] - bg[c])));
    out[i * 4 + 3] = d > 28 ? 255 : 0;
  }
  return out;
}

/**
 * A twin head found at `box` on its sheet, scaled and moved so its box lands on the head's own solid box, on a
 * canvas `grow` bigger each way than the head picture (as cropGrown gives). Opaque: the head is the mask.
 */
function fitted(sheet, [tx, ty, tw, th], head, grow) {
  let x0 = head.width, y0 = head.height, x1 = -1, y1 = -1;
  for (let y = 0; y < head.height; y++) for (let x = 0; x < head.width; x++) {
    if (head.pixels[(y * head.width + x) * 4 + 3] < 128) continue;
    x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y);
  }
  const k = Math.sqrt(((x1 - x0 + 1) / tw) * ((y1 - y0 + 1) / th));
  // Centred on the boxes' middles, so hair drawn a little longer or wider shifts nothing much.
  const hx = (x0 + x1) / 2, hy = (y0 + y1) / 2, sx0 = tx + tw / 2, sy0 = ty + th / 2;
  const w = head.width + 2 * grow, h = head.height + 2 * grow, pixels = new Uint8Array(w * h * 4);
  const { width: W, height: H, rgba } = sheet;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const fx = sx0 + (x - grow - hx) / k, fy = sy0 + (y - grow - hy) / k;
    const ix = Math.floor(fx), iy = Math.floor(fy), ax = fx - ix, ay = fy - iy;
    if (ix < 0 || iy < 0 || ix + 1 >= W || iy + 1 >= H) continue;
    const o = (y * w + x) * 4;
    for (let c = 0; c < 3; c++) {
      const at = (xx, yy) => rgba[(yy * W + xx) * 4 + c];
      pixels[o + c] = Math.round((at(ix, iy) * (1 - ax) + at(ix + 1, iy) * ax) * (1 - ay) + (at(ix, iy + 1) * (1 - ax) + at(ix + 1, iy + 1) * ax) * ay);
    }
    pixels[o + 3] = 255;
  }
  return { width: w, height: h, pixels };
}

/** Talking heads made in code from closed-mouth heads (`"talk": "made"`), for a set with no twin sheet. */
function madeTwins(pieces, name, assets, report) {
  const outDir = join(assets, "images", "creatures", name);
  let count = 0;
  for (const [part, picture] of pieces) {
    if (part === "blink") continue;
    const { pixels, notes, same } = madeMouth({ width: picture.width, height: picture.height, pixels: picture.pixels });
    if (same) continue; // drawn open already
    for (const note of notes) report.notes.push(`creatures/${name}: ${part}: ${note}`);
    if (notes.length) continue;
    writePicture(join(outDir, `${part}.png`), { width: picture.width, height: picture.height, pixels });
    count++;
  }
  report.done.push(`creatures/${name} -> ${count} talking heads made in code`);
}

/** A head sheet's talking twin: each head again, with only the twin's open mouth laid over it. */
function cutTwin(path, base, spec, assets, dry, report) {
  const name = `${base}_talk`;
  const outDir = join(assets, "images", "creatures", name), baseDir = join(assets, "images", "creatures", base);
  const parts = spec.parts.filter(Boolean);
  const made = statSync(path).mtimeMs;
  const outs = parts.map((p) => join(outDir, `${p}.png`));
  const newest = Math.max(made, ...parts.map((p) => (existsSync(join(baseDir, `${p}.png`)) ? statSync(join(baseDir, `${p}.png`)).mtimeMs : 0)));
  if (outs.every((out) => existsSync(out) && statSync(out).mtimeMs >= newest)) { report.same.push(`creatures/${name}`); return; }
  if (dry) { report.done.push(`creatures/${name} -> ${parts.length} talking heads`); return; }
  try {
    const sheet = readPicture(path);
    // A twin from another image maker can come at another size and layout, on a plain background (a .jpg): its heads
    // are found on it and each is fitted onto its head's box first; the mouth step lines them up exactly.
    const loose = /\.jpe?g$/i.test(path) || spec.boxes.some((b) => b && (b[0] + b[2] > sheet.width || b[1] + b[3] > sheet.height));
    const found = loose ? findBoxes(keyed(sheet), sheet.width, sheet.height, spec.rows, spec.cols, 0) : null;
    if (!loose) cleanSheet(sheet.rgba);
    if (spec.mirror) mirror(sheet);
    let count = 0;
    spec.parts.forEach((part, i) => {
      if (!part || !spec.boxes[i]) return;
      const basePath = join(baseDir, `${part}.png`);
      if (!existsSync(basePath)) { report.notes.push(`creatures/${name}: ${base}/${part} is not cut yet`); return; }
      const base = readPicture(basePath);
      const head = { width: base.width, height: base.height, pixels: base.rgba };
      if (loose && !found[i]) { report.notes.push(`creatures/${name}: ${part}: no head found on the twin sheet`); return; }
      const twin = loose ? fitted(sheet, found[i], head, TWIN.reach) : cropGrown(sheet.rgba, sheet.width, sheet.height, spec.boxes[i], TWIN.reach);
      const { pixels, notes } = mouthOnly(head, twin);
      for (const note of notes) report.notes.push(`creatures/${name}: ${part}: ${note}`);
      writePicture(join(outDir, `${part}.png`), { width: head.width, height: head.height, pixels });
      count++;
    });
    report.done.push(`creatures/${name} -> ${count} talking heads`);
  } catch (error) {
    report.failed.push(`creatures/${name}: ${String(error.stderr || error.message).trim().split("\n").pop()}`);
  }
}

if (process.argv[1] && resolve(process.argv[1]) === resolve(import.meta.filename)) {
  const fromAt = process.argv.indexOf("--from");
  const drops = fromAt >= 0 && process.argv[fromAt + 1] ? resolve(process.argv[fromAt + 1]) : resolve(ROOT, "..", "drops");
  const r = cutCreatures(drops, { dry: process.argv.includes("--dry") });
  for (const [title, items] of [["Cut", r.done], ["Already cut", r.same], ["Notes", r.notes], ["Failed", r.failed]]) {
    if (items.length) { console.log(`\n${title} (${items.length})`); for (const item of items) console.log(`  ${item}`); }
  }
  if (!r.done.length && !r.same.length && !r.failed.length) console.log(`No parts sheets in ${join(drops, "creatures")}`);
  if (r.failed.length) process.exit(1);
}
