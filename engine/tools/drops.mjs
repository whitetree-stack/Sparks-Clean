// Brings new pictures, videos and sound from drops/ (beside engine/) into the game: npm run drops
//
//   drops/sheets/<sheet>.png                       ->  cut into drops/... first, as tools/sheets.json lists
//   drops/rooms/<room>.png, <room>_<time>.png      ->  assets/images/rooms/<name>.webp
//   drops/pictures/<name>.png                      ->  assets/images/pictures/<name>.webp
//   drops/sprites/<who>_<outfit>_<face>.png        ->  assets/images/sprites/<name>.webp, on the sprite canvas
//                                                      (and its twins: <name>_down, <name>_talk, <name>_down_talk)
//   drops/items/<name>.png                         ->  assets/images/items/<name>.webp, trimmed to the object
//   drops/minigames/<game>/<name>.png              ->  assets/images/minigames/<game>/<name>.webp, see-through kept
//                                                      (tiles_<name>.png tile sheets and pixel_<name>.png sprite sheets: lossless, never resized)
//   drops/videos/<name>.mp4                        ->  assets/clips/story/<name>.webm
//   drops/loops/<room>.mp4, <room>_<time>.mp4      ->  assets/clips/rooms/<name>.webm, silent, with the join hidden
//   drops/music/<name>.mp3|wav|ogg                 ->  assets/audio/music/<name>.ogg, levelled (see SOUND below)
//   drops/ambience/<name>.mp3|wav|ogg              ->  assets/audio/ambience/<name>.ogg
//   drops/sfx/<name>.mp3|wav|ogg                   ->  assets/audio/sfx/<name>.ogg, mono, silence trimmed
//   drops/voice/<speaker>_<hash>.mp3|wav|m4a       ->  assets/audio/voice/<name>.ogg, mono, silence trimmed (the voice
//                                                      sheet names each clip: npm run voice-sheet)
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

import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, statSync, unlinkSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, parse, relative, resolve, sep } from "node:path";
import { CANVAS, fitCloseUp, fitSprite } from "../src/engine/sprites.mjs";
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
// <who>_<outfit>_<face>, and its twins looking down (_down) and talking (_talk, _down_talk).
const SPRITE = /^([a-z][a-z0-9]*)_([a-z0-9-]+)_([a-z0-9-]+)(?:_down)?(?:_talk)?$/;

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

// --- items: the objects the story shows ("# item:"), trimmed to what is drawn, so each fills its place ------------
for (const drop of files("items", PICTURE)) {
  if (!NAME.test(drop.name)) { notes.push(`items/${drop.name}: use lower-case letters, digits, "-" and "_" in the name; left alone`); continue; }
  const dest = join(ASSETS, "images", "items", `${drop.name}.webp`);
  if (!stale(drop, dest)) { same.push(`items/${drop.name}`); continue; }
  const m = measure(drop.path);
  if (!m) { failed.push(`items/${drop.name}: needs a see-through background round the object`); continue; }
  run(`items/${drop.name}`, dest, ["-i", drop.path,
    "-vf", `format=rgba,crop=${m.right - m.left + 1}:${m.feet - m.top + 1}:${m.left}:${m.top},scale='min(1000,iw)':'min(1000,ih)':force_original_aspect_ratio=decrease:flags=lanczos`,
    "-frames:v", "1", "-c:v", "libwebp", "-quality", "92"]);
}

// --- sprites --------------------------------------------------------------------------------------------------

/** The figure in a picture with a see-through background: its top, its feet, its sides, and the middle of its feet. */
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
  let top = -1, bottom = -1, clear = 0, first = width, last = -1;
  for (let y = 0; y < height; y++) {
    let any = false;
    for (let x = 0; x < width; x++) {
      if (raw[y * width + x] < 8) clear++;
      if (solid(x, y)) { any = true; first = Math.min(first, x); last = Math.max(last, x); }
    }
    if (any) { if (top < 0) top = y; bottom = y; }
  }
  if (top < 0 || clear < width * height * 0.05) return null; // no figure, or no see-through background
  // The middle of the feet: the outer edges of everything in the lowest 15% of the figure.
  let left = width, right = -1;
  for (let y = Math.round(bottom - 0.15 * (bottom - top)); y <= bottom; y++) {
    for (let x = 0; x < width; x++) if (solid(x, y)) { left = Math.min(left, x); right = Math.max(right, x); }
  }
  return { top, feet: bottom, left: first, right: last, middle: (left + right) / 2 };
}

// Where each sprite's face is, to line a character's sprites up on their faces (see fitSprite).
const ANCHORS = JSON.parse(readFileSync(new URL("./sprite-anchors.json", import.meta.url), "utf8"));
delete ANCHORS["//"];
// How tall each close-up's whole figure would be in its picture (see fitCloseUp), and the outfits drawn that way.
const CLOSEUPS = JSON.parse(readFileSync(new URL("./closeups.json", import.meta.url), "utf8"));
const CLOSE_OUTFITS = new Set(CLOSEUPS.outfits);
for (const drop of files("sprites", PICTURE)) {
  const named = SPRITE.exec(drop.name);
  if (!named) { notes.push(`sprites/${drop.name}: a sprite is named <who>_<outfit>_<face>, as in pip_everyday_happy; left alone`); continue; }
  const dest = join(ASSETS, "images", "sprites", `${drop.name}.webp`);
  if (!stale(drop, dest)) { same.push(drop.name); continue; }
  const m = measure(drop.path);
  if (!m) { notes.push(`sprites/${drop.name}: no see-through background found; not placed`); continue; }
  // Close-ups (head to thighs) run off the bottom of the canvas, at the size their figure really is.
  if (CLOSE_OUTFITS.has(named[2])) {
    const fit = fitCloseUp(m, CLOSEUPS[drop.name]);
    if (!CLOSEUPS[drop.name]) notes.push(`sprites/${drop.name}: not measured yet (tools/closeups.json), so its size is a guess`);
    place(drop, dest, fit);
    continue;
  }
  if (m.feet - m.top < 900) notes.push(`sprites/${drop.name}: the figure is only ${m.feet - m.top} px tall, so it will look soft; make it larger`);
  // A talking twin is its still with another mouth, so it is placed exactly as the still is.
  const { scale, x, y, anchored } = fitSprite(drop.name.replace(/_talk$/, ""), m, ANCHORS);
  if (!anchored && ANCHORS[drop.name]) notes.push(`sprites/${drop.name}: drawn again since its face was measured (tools/sprite-anchors.json), so it stands on its feet without lining up`);
  place(drop, dest, { scale, x, y });
}

/** Scales a picture and puts it on the sprite canvas with its corner at x, y. */
function place(drop, dest, { scale, x, y }) {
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

// A room's picture, moving. The end of the video melts into its start, so it loops without a jump: the clip begins
// `melt` seconds in, and its last `melt` seconds dissolve into the part that was skipped. tools/loops.json says where
// to cut a video, and for how long to melt it.
const LOOPS_FILE = new URL("loops.json", import.meta.url);
const LOOPS = JSON.parse(readFileSync(LOOPS_FILE, "utf8"));
const LOOPS_TIME = statSync(LOOPS_FILE).mtimeMs;
const LOOP_MELT = 1.5, LOOP_FPS = 24;
for (const drop of files("loops", VIDEO)) {
  if (!NAME.test(drop.name)) { notes.push(`loops/${drop.name}: use lower-case letters, digits, "-" and "_" in the name; left alone`); continue; }
  if (!["webp", "svg"].some((ext) => existsSync(join(ASSETS, "images", "rooms", `${drop.name}.${ext}`)))) notes.push(`loops/${drop.name}: no room picture has this name, so it will never show`);
  const dest = join(ASSETS, "clips", "rooms", `${drop.name}.webm`);
  const cut = LOOPS[drop.name];
  if (!stale(drop, dest) && !(cut && LOOPS_TIME > statSync(dest).mtimeMs)) { same.push(`loops/${drop.name}`); continue; }
  // Counted in whole frames, so nothing is shown twice or skipped at the join.
  const frames = (t) => Math.round(t * LOOP_FPS);
  const from = frames(cut?.from ?? 0), to = frames(cut?.to ?? videoSeconds(drop.path)), melt = frames(cut?.melt ?? LOOP_MELT);
  if (to - from < 3 * melt || to - from < 3 * LOOP_FPS) { failed.push(`loops/${drop.name}: ${((to - from) / LOOP_FPS).toFixed(1)} s is too short to loop; make it 6 s or longer`); continue; }
  run(`loops/${drop.name}`, dest, ["-i", drop.path, "-filter_complex",
    `[0:v]fps=${LOOP_FPS},scale=1920:1080:force_original_aspect_ratio=increase:flags=lanczos,crop=1920:1080,unsharp=5:5:0.4,split[a][b];`
    + `[a]trim=start_frame=${from + melt}:end_frame=${to},setpts=PTS-STARTPTS[body];[b]trim=start_frame=${from}:end_frame=${from + melt},setpts=PTS-STARTPTS[head];`
    + `[body][head]xfade=transition=fade:duration=${melt / LOOP_FPS}:offset=${(to - from - 2 * melt) / LOOP_FPS},format=yuv420p[v]`,
    "-map", "[v]", "-an", "-c:v", "libvpx-vp9", "-crf", "24", "-b:v", "3500k", "-row-mt", "1", "-cpu-used", "2", // comes to about 5 Mbit/s: the Flip 2 has little to spare
    "-g", "999", // one keyframe: each further one shows as a flicker over a picture that hardly moves
    "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", "-map_metadata", "-1"]);
}

/** The length of the picture itself: the sound can run a little longer. */
function videoSeconds(path) {
  try {
    const out = execFileSync("ffprobe", ["-v", "error", "-select_streams", "v:0", "-show_entries", "stream=duration:format=duration", "-of", "default=nw=1:nk=1", path], { encoding: "utf8" });
    return out.split("\n").map(Number).find((n) => n > 0) ?? 0;
  } catch {
    return 0;
  }
}

// Every sound is levelled to one loudness for its kind, so the volume holds steady from scene to scene. LUFS is how
// loud a sound seems; -18 is usual for game music. The game decodes a whole track into memory while it plays (about
// 23 MB a minute), so a track longer than `longest` seconds is flagged: cut it with "to" in src/sound-tracks.json.
const SOUND_KINDS = {
  music: { lufs: -18, channels: 2, bitrate: "96k", longest: 150 },
  ambience: { lufs: -26, channels: 2, bitrate: "64k", longest: 60 },
  sfx: { lufs: -18, channels: 1, bitrate: "64k", longest: 8, trim: true },
  // Speech sits a little above the music, which also dips under it while a line is spoken (src/engine/sound.ts).
  // `tail`: a 15 ms fade and this many seconds of quiet at the end, so a line whose last sound came back cut short
  // doesn't click and the next one doesn't crowd it.
  voice: { lufs: -16, channels: 1, bitrate: "48k", longest: 30, trim: true, tail: 0.15 },
};
const TRACKS_FILE = new URL("../src/sound-tracks.json", import.meta.url);
const TRACKS = JSON.parse(readFileSync(TRACKS_FILE, "utf8"));
const TRACKS_TIME = statSync(TRACKS_FILE).mtimeMs;
/** Silence cut from both ends of a sound effect, so it plays the instant it is asked for. */
const TRIM = "silenceremove=start_periods=1:start_threshold=-55dB,areverse,silenceremove=start_periods=1:start_threshold=-55dB,areverse";

function seconds(path) {
  try {
    return Number(execFileSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", path], { encoding: "utf8" }).trim()) || 0;
  } catch {
    return 0;
  }
}

/** The loudest a peak may be after levelling, in dB, and the most a limiter may hold peaks down to reach a level. */
const PEAK = -1, LIMIT_MOST = 6;

/** How long the end of a loop blends into the music just before its start, so the jump back is never heard. */
const LOOP_BLEND = 0.75;

/**
 * The part of a sound the game keeps, as an ffmpeg filter graph from [0:a] to [cut]: from "from" to "to". A track
 * that loops after an intro has its last moments blended into the moments before "loop", so when playback jumps from
 * the end back to "loop" it carries straight on.
 */
function cutGraph(track, length) {
  const from = Number(track?.from) || 0, to = Number(track?.to) || length, loop = Number(track?.loop) || 0;
  const blend = Math.min(track?.blend ?? LOOP_BLEND, loop - from, (to - loop) / 4);
  if (!track?.once && loop > from && blend > 0.05) {
    const at = (t) => t.toFixed(4);
    return `[0:a]asplit=3[a][b][c];`
      + `[a]atrim=start=${at(from)}:end=${at(to - blend)},asetpts=PTS-STARTPTS[head];`
      + `[b]atrim=start=${at(to - blend)}:end=${at(to)},asetpts=PTS-STARTPTS,afade=t=out:d=${blend}:curve=qsin[out];`
      + `[c]atrim=start=${at(loop - blend)}:end=${at(loop)},asetpts=PTS-STARTPTS,afade=t=in:d=${blend}:curve=qsin[in];`
      + `[out][in]amix=inputs=2:normalize=0[blend];[head][blend]concat=n=2:v=0:a=1[cut]`;
  }
  if (to >= length) return `[0:a]atrim=start=${from.toFixed(4)},asetpts=PTS-STARTPTS[cut]`;
  // Cut short: a quick fade, so it never stops with a click.
  const fade = Math.min(0.5, (to - from) / 10);
  return `[0:a]atrim=start=${from.toFixed(4)}:end=${to.toFixed(4)},asetpts=PTS-STARTPTS,afade=t=out:st=${(to - from - fade).toFixed(4)}:d=${fade.toFixed(4)}[cut]`;
}

/** ffmpeg's measure of a sound's loudness (loudnorm's first pass), or null if it could not be read. */
function measureLoudness(graph, path, filters) {
  const chain = [...filters, "loudnorm=print_format=json"].join(",");
  const result = spawnSync("ffmpeg", ["-hide_banner", "-nostats", "-i", path, "-filter_complex", `${graph};[cut]${chain}[out]`, "-map", "[out]", "-f", "null", "-"], { encoding: "utf8", maxBuffer: 1 << 24 });
  const found = (result.stderr ?? "").match(/\{[^{}]*"input_i"[^{}]*\}/);
  if (!found) return null;
  try { return JSON.parse(found[0]); } catch { return null; }
}

for (const [kind, rules] of Object.entries(SOUND_KINDS)) {
  for (const drop of files(kind, SOUND)) {
    if (!NAME.test(drop.name)) { notes.push(`${kind}/${drop.name}: use lower-case letters, digits, "-" and "_" in the name; left alone`); continue; }
    const dest = join(ASSETS, "audio", kind, `${drop.name}.ogg`);
    const track = TRACKS[`${kind}/${drop.name}`];
    const changed = track && existsSync(dest) && TRACKS_TIME > statSync(dest).mtimeMs;
    if (!stale(drop, dest) && !changed) { same.push(`${kind}/${drop.name}`); continue; }

    const full = seconds(drop.path);
    const graph = cutGraph(track, full);
    const length = (Number(track?.to) || full) - (Number(track?.from) || 0);
    if (length > rules.longest && !track?.once) {
      notes.push(`${kind}/${drop.name}: ${Math.round(length)} s long; over ${rules.longest} s it takes a lot of memory while it plays. Cut it with "to" in src/sound-tracks.json`);
    }
    if (DRY) { done.push(`${kind}/${drop.name}`); continue; }

    // Work from a plain decoded copy: straight from some files (Ogg Vorbis among them) the Opus copy comes out a few
    // milliseconds short, which would put a loop's end out of step with its start.
    const plain = join(tmpdir(), `sparks-drop-${process.pid}.wav`);
    const decoded = spawnSync("ffmpeg", ["-v", "error", "-y", "-i", drop.path, "-vn", "-c:a", "pcm_f32le", plain]);
    if (decoded.status !== 0) { failed.push(`${kind}/${drop.name}: ffmpeg could not read it`); continue; }

    const filters = rules.trim ? [TRIM] : [];
    const m = measureLoudness(graph, plain, filters);
    if (m && Number.isFinite(Number(m.input_i)) && Number(m.input_i) > -70) {
      // One steady change of level, so the music keeps its own ups and downs and a loop's end and start match.
      // (loudnorm's own second pass quietly switches to riding the level when a track is very dynamic.)
      // Peaks the change would push past -1 dB are held down by a limiter, by at most LIMIT_MOST dB; a track that
      // would need more comes out a little under its target instead.
      const headroom = PEAK - Number(m.input_tp);
      const gain = Math.min(rules.lufs - Number(m.input_i), headroom + LIMIT_MOST);
      filters.push(`volume=${gain.toFixed(2)}dB`);
      if (gain > headroom) filters.push(`alimiter=limit=${(10 ** (PEAK / 20)).toFixed(3)}:attack=5:release=100:level=0:latency=1`);
    } else if (m && Number.isFinite(Number(m.input_tp))) {
      // Too short or too quiet to measure loudness: bring its peak up to -3 dB instead.
      filters.push(`volume=${(-3 - Number(m.input_tp)).toFixed(1)}dB`);
    } else {
      notes.push(`${kind}/${drop.name}: its loudness could not be measured, so it was brought in at its own level`);
    }
    if (rules.tail) filters.push(`areverse,afade=t=in:d=0.015,areverse,apad=pad_dur=${rules.tail}`);
    const chain = filters.length ? filters.join(",") : "anull";
    run(`${kind}/${drop.name}`, dest, ["-i", plain, "-filter_complex", `${graph};[cut]${chain}[out]`, "-map", "[out]", "-ac", String(rules.channels), "-ar", "48000",
      "-c:a", "libopus", "-b:a", rules.bitrate, "-map_metadata", "-1"]);
    try { unlinkSync(plain); } catch { /* already gone */ }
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
