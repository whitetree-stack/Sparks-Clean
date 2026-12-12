// Cuts sheets into separate pictures: npm run sheets (npm run drops does this first, so it is rarely run alone).
//
//   drops/sheets/<sheet>.png  ->  drops/<file>.png for each cell, as listed in tools/sheets.json
//
// A sheet is one generated picture holding several related images in a grid (a character's faces, an object's
// states), made together so they match. tools/sheets.json says each sheet's rows and columns and the file each cell
// becomes, left to right, top to bottom; null throws a cell away. Every cell of a sheet is cut to the same size, so
// states of one object line up. A sheet should have a see-through background; a flat colour is keyed out instead.
//
//   npm run sheets -- --dry     say what would happen and change nothing
//
// Needs ffmpeg and ffprobe on the PATH.

import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, readdirSync, renameSync, statSync } from "node:fs";
import { join, parse, resolve } from "node:path";
import { checkSheets, clearSpecks, cutCells, findCells, solidMask } from "./lib/sheets.mjs";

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
    const spec = sheets[sheet];
    if (!spec) { report.notes.push(`sheets/${entry}: not in tools/sheets.json; left alone`); continue; }
    const path = join(dir, entry), made = statSync(path).mtimeMs;
    const outs = spec.files.map((file) => file && join(drops, `${file}.png`));
    if (outs.every((out) => !out || (existsSync(out) && statSync(out).mtimeMs >= made))) { report.same.push(sheet); continue; }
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
