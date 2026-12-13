// Brings new pictures, videos and sound from drops/ (beside engine/) into the game: npm run drops
//
//   drops/sheets/<sheet>.png                       ->  cut into drops/... first, as tools/sheets.json lists
//   drops/rooms/<room>.png, <room>_<time>.png      ->  assets/images/rooms/<name>.webp
//   drops/pictures/<name>.png                      ->  assets/images/pictures/<name>.webp
//   drops/sprites/<who>_<outfit>_<face>.png        ->  assets/images/sprites/<name>.webp, on the sprite canvas
//   drops/minigames/<game>/<name>.png              ->  assets/images/minigames/<game>/<name>.webp, see-through kept
//                                                      (tiles_<name>.png tile sheets and pixel_<name>.png sprite sheets: lossless, never resized)
//   drops/videos/<name>.mp4                        ->  assets/clips/story/<name>.webm
//   drops/music/<name>.mp3|wav|ogg                 ->  assets/audio/music/<name>.ogg
//   drops/ambience/<name>.mp3|wav|ogg              ->  assets/audio/ambience/<name>.ogg
//   drops/creatures/<name>.png                     ->  assets/images/creatures/<name>/<part>.png (tools/creatures.json)
//
// A file is brought in again only when it is newer than what the game has. Names are lower-case letters, digits,
// "-" and "_". A sprite needs a see-through background. It stands on the canvas's feet line; if
// tools/sprite-anchors.json says where its face is, it is lined up on its face with the character's other sprites
// (fitSprite in src/engine/sprites.mjs), else it is scaled to run from the canvas top to the feet and centred on them.
//
//   npm run drops -- --dry     say what would happen and change nothing
//
// Needs ffmpeg and ffprobe on the PATH.

import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, statSync, unlinkSync } from "node:fs";
import { join, parse, relative, resolve, sep } from "node:path";
import { CANVAS, fitSprite } from "../src/engine/sprites.mjs";
import { sliceSheets } from "./sheets.mjs";
import { cutCreatures } from "./creatures.mjs";

const ROOT = resolve(import.meta.dirname, "..");
const DRY = process.argv.includes("--dry");
const fromAt = process.argv.indexOf("--from");
const DROPS = fromAt >= 0 && process.argv[fromAt + 1] ? resolve(process.argv[fromAt + 1]) : resolve(ROOT, "..", "drops");
const ASSETS = join(ROOT, "assets");
/** The largest a room or full picture is kept at (the stage is 1920 x 1080; this leaves room for a slow push in). */
const LARGEST = { width: 2880, height: 1620 };

const PICTURE = /\.(png|jpe?g|webp)$/i, VIDEO = /\.(mp4|mov|mkv|webm)$/i, SOUND = /\.(mp3|wav|ogg|flac|m4a)$/i;
const NAME = /^[a-z0-9][a-z0-9_-]*$/;
const SPRITE = /^([a-z][a-z0-9]*)_([a-z0-9-]+)_([a-z0-9-]+)$/;

const done = [], same = [], notes = [], failed = [];

function files(folder, pattern) {
  const dir = join(DROPS, folder);
  if (!existsSync(dir)) return [];
  const out = [];
  const walk = (at) => {
    for (const entry of readdirSync(at).sort()) {
      const path = join(at, entry);
      if (statSync(path).isDirectory()) walk(path);
      else if (pattern.test(entry)) out.push({ path, name: parse(entry).name.toLowerCase(), mtime: statSync(path).mtimeMs });
      else if (!entry.startsWith(".")) notes.push(`${folder}/${entry}: not a file this folder takes; left alone`);
    }
  };
  walk(dir);
  return out;
}

const stale = (drop, dest) => !existsSync(dest) || drop.mtime > statSync(dest).mtimeMs;

function run(label, dest, args) {
  if (DRY) return void done.push(label);
  mkdirSync(resolve(dest, ".."), { recursive: true });
  const part = dest.replace(/(\.[^.]+)$/, ".part$1");
  try {
    execFileSync("ffmpeg", ["-y", "-v", "error", ...args, part], { stdio: ["ignore", "ignore", "pipe"] });
    renameSync(part, dest);
    done.push(label);
  } catch (error) {
    if (existsSync(part)) unlinkSync(part);
    failed.push(`${label}: ${String(error.stderr || error.message).trim().split("\n").pop()}`);
  }
}

// --- sheets: cut first, so their pictures are brought in below -------------------------------------------------
{
  const cut = sliceSheets(DROPS, { dry: DRY });
  done.push(...cut.done); same.push(...cut.same); notes.push(...cut.notes); failed.push(...cut.failed);
}

// --- rooms and full pictures ----------------------------------------------------------------------------------
for (const folder of ["rooms", "pictures"]) {
  for (const drop of files(folder, PICTURE)) {
    if (!NAME.test(drop.name)) { notes.push(`${folder}/${drop.name}: use lower-case letters, digits, "-" and "_" in the name; left alone`); continue; }
    const dest = join(ASSETS, "images", folder, `${drop.name}.webp`);
    if (!stale(drop, dest)) { same.push(drop.name); continue; }
    run(`${folder}/${drop.name}`, dest, ["-i", drop.path,
      "-vf", `scale='min(${LARGEST.width},iw)':'min(${LARGEST.height},ih)':force_original_aspect_ratio=decrease:flags=lanczos`,
      "-frames:v", "1", "-c:v", "libwebp", "-quality", "90"]);
  }
}

// --- minigame pictures: backdrops, layers and the objects cut from sheets, kept see-through ---------------------
for (const drop of files("minigames", PICTURE)) {
  const game = relative(join(DROPS, "minigames"), resolve(drop.path, "..")).split(sep).join("/");
  if (!NAME.test(drop.name) || !/^[a-z0-9_]+$/.test(game)) { notes.push(`minigames/${game}/${drop.name}: use drops/minigames/<game>/<name>.png, lower-case letters, digits, "-" and "_"; left alone`); continue; }
  const dest = join(ASSETS, "images", "minigames", game, `${drop.name}.webp`);
  if (!stale(drop, dest)) { same.push(`${game}/${drop.name}`); continue; }
  // Pixel art (tiles_*.png, pixel_*.png) stays pixel-exact: lossless and never resized.
  if (drop.name.startsWith("tiles_") || drop.name.startsWith("pixel_")) {
    run(`minigames/${game}/${drop.name}`, dest, ["-i", drop.path, "-vf", "format=rgba", "-frames:v", "1", "-c:v", "libwebp", "-lossless", "1"]);
    continue;
  }
  // Tall pictures (a tower cutaway) keep their height: only the longer side is capped.
  run(`minigames/${game}/${drop.name}`, dest, ["-i", drop.path,
    "-vf", `format=rgba,scale='if(gt(iw,ih),min(${LARGEST.width},iw),-2)':'if(gt(iw,ih),-2,min(${LARGEST.width},ih))':flags=lanczos`,
    "-frames:v", "1", "-c:v", "libwebp", "-quality", "92"]);
}

// --- sprites --------------------------------------------------------------------------------------------------

/** The figure in a picture with a see-through background: its top, its feet, and the middle of its feet. */
function measure(path) {
  let width, height, raw;
  try {
    [width, height] = execFileSync("ffprobe", ["-v", "error", "-select_streams", "v:0", "-show_entries", "stream=width,height", "-of", "csv=p=0", path], { encoding: "utf8" }).trim().split(",").map(Number);
    raw = execFileSync("ffmpeg", ["-v", "error", "-i", path, "-vf", "alphaextract,format=gray", "-frames:v", "1", "-f", "rawvideo", "-"],
      { maxBuffer: width * height + 1024, stdio: ["ignore", "pipe", "ignore"] });
  } catch {
    return null;
  }
  if (!width || raw.length < width * height) return null;
  const solid = (x, y) => raw[y * width + x] > 24;
  let top = -1, bottom = -1, clear = 0;
  for (let y = 0; y < height; y++) {
    let any = false;
    for (let x = 0; x < width; x++) {
      if (raw[y * width + x] < 8) clear++;
      if (!any && solid(x, y)) any = true;
    }
    if (any) { if (top < 0) top = y; bottom = y; }
  }
  if (top < 0 || clear < width * height * 0.05) return null; // no figure, or no see-through background
  // The middle of the feet: the outer edges of everything in the lowest 15% of the figure.
  let left = width, right = -1;
  for (let y = Math.round(bottom - 0.15 * (bottom - top)); y <= bottom; y++) {
    for (let x = 0; x < width; x++) if (solid(x, y)) { left = Math.min(left, x); right = Math.max(right, x); }
  }
  return { top, feet: bottom, middle: (left + right) / 2 };
}

// Where each sprite's face is, to line a character's sprites up on their faces (see fitSprite).
const ANCHORS = JSON.parse(readFileSync(new URL("./sprite-anchors.json", import.meta.url), "utf8"));
delete ANCHORS["//"];
for (const drop of files("sprites", PICTURE)) {
  const named = SPRITE.exec(drop.name);
  if (!named) { notes.push(`sprites/${drop.name}: a sprite is named <who>_<outfit>_<face>, as in pip_everyday_happy; left alone`); continue; }
  const dest = join(ASSETS, "images", "sprites", `${drop.name}.webp`);
  if (!stale(drop, dest)) { same.push(drop.name); continue; }
  const m = measure(drop.path);
  if (!m) { notes.push(`sprites/${drop.name}: no see-through background found; not placed`); continue; }
  if (m.feet - m.top < 900) notes.push(`sprites/${drop.name}: the figure is only ${m.feet - m.top} px tall, so it will look soft; make it larger`);
  const { scale, x, y, anchored } = fitSprite(drop.name, m, ANCHORS);
  if (!anchored && ANCHORS[drop.name]) notes.push(`sprites/${drop.name}: drawn again since its face was measured (tools/sprite-anchors.json), so it stands on its feet without lining up`);
  const pad = 4000;
  run(`sprites/${drop.name}`, dest, ["-i", drop.path, "-vf",
    `format=rgba,scale=iw*${scale.toFixed(5)}:-1:flags=lanczos,pad=iw+${2 * pad}:ih+${2 * pad}:${pad}:${pad}:color=black@0,`
    + `crop=${CANVAS.width}:${CANVAS.height}:${Math.round(pad - x)}:${Math.round(pad - y)}`,
    "-frames:v", "1", "-c:v", "libwebp", "-quality", "92"]);
}

// --- videos and sound -----------------------------------------------------------------------------------------
for (const drop of files("videos", VIDEO)) {
  if (!NAME.test(drop.name)) { notes.push(`videos/${drop.name}: use lower-case letters, digits, "-" and "_" in the name; left alone`); continue; }
  const dest = join(ASSETS, "clips", "story", `${drop.name}.webm`);
  if (!stale(drop, dest)) { same.push(drop.name); continue; }
  let sound = false;
  try { sound = execFileSync("ffprobe", ["-v", "error", "-select_streams", "a:0", "-show_entries", "stream=index", "-of", "csv=p=0", drop.path], { encoding: "utf8" }).trim() !== ""; } catch { /* treated as silent */ }
  run(`videos/${drop.name}`, dest, ["-i", drop.path, "-c:v", "libvpx-vp9", "-crf", "31", "-b:v", "0", "-row-mt", "1", "-g", "30", "-pix_fmt", "yuv420p",
    ...(sound ? ["-af", "loudnorm", "-c:a", "libopus", "-b:a", "128k"] : ["-an"]), "-map_metadata", "-1"]);
}
for (const kind of ["music", "ambience"]) {
  for (const drop of files(kind, SOUND)) {
    if (!NAME.test(drop.name)) { notes.push(`${kind}/${drop.name}: use lower-case letters, digits, "-" and "_" in the name; left alone`); continue; }
    const dest = join(ASSETS, "audio", kind, `${drop.name}.ogg`);
    if (!stale(drop, dest)) { same.push(drop.name); continue; }
    run(`${kind}/${drop.name}`, dest, ["-i", drop.path, "-vn", "-c:a", "libopus", "-b:a", "128k", "-map_metadata", "-1"]);
  }
}

// --- creature parts sheets (minigame rigs) -------------------------------------------------------------------
{
  const r = cutCreatures(DROPS, { dry: DRY, assets: ASSETS });
  done.push(...r.done); same.push(...r.same); notes.push(...r.notes); failed.push(...r.failed);
}

const list = (title, items) => { if (items.length) { console.log(`\n${title} (${items.length})`); for (const item of items) console.log(`  ${item}`); } };
console.log(`drops: ${DROPS}${existsSync(DROPS) ? "" : "  (no such folder yet)"}`);
console.log(`${done.length} ${DRY ? "would be brought in" : "brought in"}, ${same.length} already in the game`);
list(DRY ? "Would bring in" : "Brought in", done);
list("Notes", notes);
list("Failed", failed);
if (failed.length) process.exit(1);
