// Cuts sheets into separate pictures: npm run sheets (npm run drops does this first, so it is rarely run alone).
//
//   drops/sheets/<sheet>.png  ->  drops/<file>.png for each cell, as listed in tools/sheets.json
//
// A sheet is one generated picture holding several related images in a grid (a character's faces, an object's
// states), made together so they match. tools/sheets.json says each sheet's rows and columns and the file each cell
// becomes, left to right, top to bottom; null throws a cell away. Every cell of a sheet is cut to the same size, so
// states of one object line up. A sheet should have a see-through background; a flat colour is keyed out instead.
//
// A sprite sheet can have twins with the same layout, cut into the same files with a suffix:
//
//   <sheet>_down.png       the same characters looking down (at someone shorter)  ->  <file>_down.png
//   <sheet>_talk.png       the same, mouths open                                  ->  <file>_talk.png
//   <sheet>_down_talk.png  looking down, mouths open                              ->  <file>_down_talk.png
//
// A _down twin is cut like any sheet. A talking twin never comes back exactly the same, so only its mouths are taken:
// each is laid over the closed-mouth sprite it matches (tools/lib/talk.mjs), which must be cut first, so swapping the
// two while a character speaks moves nothing but the mouth.
//
//   npm run sheets -- --dry     say what would happen and change nothing
//
// Needs ffmpeg and ffprobe on the PATH.

import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, readdirSync, renameSync, statSync } from "node:fs";
import { join, parse, resolve } from "node:path";
import { checkSheets, clearSpecks, cutCells, findCells, solidMask } from "./lib/sheets.mjs";
import { mouthOntoStill } from "./lib/talk.mjs";

/** How far down a character's still the head reaches (crown to just under the chin), as a part of its height. */
const HEAD = { pipwick: 0.42, logan: 0.28, tristan: 0.22, henry: 0.23, bedimurk: 0.22, other: 0.17 };

const SHEETS = resolve(import.meta.dirname, "sheets.json");

function readPicture(path) {
  const [width, height] = execFileSync("ffprobe", ["-v", "error", "-select_streams", "v:0", "-show_entries", "stream=width,height", "-of", "csv=p=0", path], { encoding: "utf8" })
    .trim().split(",").map(Number);
  const rgba = execFileSync("ffmpeg", ["-v", "error", "-i", path, "-frames:v", "1", "-f", "rawvideo", "-pix_fmt", "rgba", "-"],
    { maxBuffer: width * height * 4 + 1024, stdio: ["ignore", "pipe", "ignore"] });
  return { width, height, rgba: new Uint8Array(rgba.buffer, rgba.byteOffset, rgba.length) };
}

function writePicture(path, { width, height, pixels }) {
  mkdirSync(resolve(path, ".."), { recursive: true });
  const part = path.replace(/\.png$/, ".part.png");
  execFileSync("ffmpeg", ["-y", "-v", "error", "-f", "rawvideo", "-pix_fmt", "rgba", "-s", `${width}x${height}`, "-i", "-", "-frames:v", "1", part],
    { input: pixels, stdio: ["pipe", "ignore", "pipe"] });
  renameSync(part, path);
}

/** Cuts every sheet in drops/sheets/ that is newer than its pictures. Returns what it did, for the caller to list. */
export function sliceSheets(drops, { dry = false } = {}) {
  const report = { done: [], same: [], notes: [], failed: [] };
  const dir = join(drops, "sheets");
  if (!existsSync(dir)) return report;
  const sheets = JSON.parse(readFileSync(SHEETS, "utf8"));
  for (const problem of checkSheets(sheets)) report.failed.push(`tools/sheets.json: ${problem}`);
  if (report.failed.length) return report;

  for (const entry of readdirSync(dir).sort()) {
    if (entry.startsWith(".")) continue;
    const { name, ext } = parse(entry);
    const sheet = name.toLowerCase();
    if (!/^\.(png|webp)$/i.test(ext)) { report.notes.push(`sheets/${entry}: a sheet is a .png; left alone`); continue; }
    // A twin: <sheet>_down, <sheet>_talk or <sheet>_down_talk, cut into the sheet's files with that suffix.
    const twin = sheets[sheet] ? null : /^(.+?)(_down)?(_talk)?$/.exec(sheet);
    const spec = sheets[sheet] ?? (twin && (twin[2] || twin[3]) ? sheets[twin[1]] : undefined);
    if (!spec) { report.notes.push(`sheets/${entry}: not in tools/sheets.json; left alone`); continue; }
    const looks = twin?.[2] ?? "", talks = !!twin?.[3];
    if (talks && !spec.files.every((file) => !file || file.startsWith("sprites/"))) { report.notes.push(`sheets/${entry}: only sprite sheets have talking twins; left alone`); continue; }
    const path = join(dir, entry), made = statSync(path).mtimeMs;
    const outs = spec.files.map((file) => file && join(drops, `${file}${looks}${talks ? "_talk" : ""}.png`));
    // A talking twin is made again when it or its closed-mouth sprite is newer.
    const bases = spec.files.map((file) => file && join(drops, `${file}${looks}.png`));
    const newest = (i) => Math.max(made, talks && bases[i] && existsSync(bases[i]) ? statSync(bases[i]).mtimeMs : 0);
    if (outs.every((out, i) => !out || (existsSync(out) && statSync(out).mtimeMs >= newest(i)))) { report.same.push(sheet); continue; }
    if (dry) { report.done.push(`sheets/${sheet} -> ${spec.files.filter(Boolean).length} pictures`); continue; }
    try {
      const { width, height, rgba } = readPicture(path);
      const { solid, keyed } = solidMask(rgba, width, height);
      const { boxes, found, owner } = findCells(solid, width, height, spec.rows, spec.cols);
      if (keyed) report.notes.push(`sheets/${sheet}: no see-through background, so the flat background colour was cut away; check the edges`);
      if (!found) report.notes.push(`sheets/${sheet}: the images touch or are missing, so it was split evenly; check the cuts`);
      const cells = cutCells(rgba, solid, width, boxes, { align: spec.align ?? "center", owner, soft: keyed ? 0 : 6 });
      let specks = 0;
      cells.forEach((cell, i) => {
        if (!outs[i]) return;
        if (!cell) { report.notes.push(`sheets/${sheet}: cell ${i + 1} (${spec.files[i]}) is empty`); return; }
        specks += clearSpecks(cell);
        if (talks) {
          if (!existsSync(bases[i])) { report.notes.push(`sheets/${sheet}: ${spec.files[i]}${looks} is not cut yet, so it has no talking twin`); return; }
          const base = readPicture(bases[i]), who = spec.files[i].slice("sprites/".length).split("_")[0];
          const still = { width: base.width, height: base.height, pixels: base.rgba };
          const { pixels, notes } = mouthOntoStill(still, cell, HEAD[who] ?? HEAD.other);
          for (const note of notes) report.notes.push(`sheets/${sheet}: ${spec.files[i]}: ${note}`);
          writePicture(outs[i], { width: still.width, height: still.height, pixels });
          return;
        }
        writePicture(outs[i], cell);
      });
      if (specks) report.notes.push(`sheets/${sheet}: cleared ${specks} stray pixels`);
      report.done.push(`sheets/${sheet} -> ${spec.files.filter(Boolean).length} pictures`);
    } catch (error) {
      report.failed.push(`sheets/${sheet}: ${String(error.stderr || error.message).trim().split("\n").pop()}`);
    }
  }
  return report;
}

if (process.argv[1] && resolve(process.argv[1]) === resolve(import.meta.filename)) {
  const fromAt = process.argv.indexOf("--from");
  const drops = fromAt >= 0 && process.argv[fromAt + 1] ? resolve(process.argv[fromAt + 1]) : resolve(import.meta.dirname, "..", "..", "drops");
  const dry = process.argv.includes("--dry");
  const { done, same, notes, failed } = sliceSheets(drops, { dry });
  console.log(`sheets: ${join(drops, "sheets")}`);
  console.log(`${done.length} ${dry ? "would be cut" : "cut"}, ${same.length} already cut`);
  for (const [title, items] of [[dry ? "Would cut" : "Cut", done], ["Notes", notes], ["Failed", failed]]) {
    if (items.length) { console.log(`\n${title} (${items.length})`); for (const item of items) console.log(`  ${item}`); }
  }
  if (failed.length) process.exit(1);
}
