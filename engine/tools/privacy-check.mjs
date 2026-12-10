// Looks through what you are about to publish for anything that could
// identify you: your user name or home folder baked into a program, hidden
// metadata in pictures, sound and video (image generators often store the
// whole prompt and workflow there), and source maps.
//
//   npm run privacy                  checks assets/, story/, dist/ and release/
//   npm run privacy -- some/folder   checks that folder or file as well
//
// To have it look for particular words too (your name, your business, an
// e-mail address), put them one per line in a file called private-words.txt
// in the project folder. That file is never published.
//
// Exits with an error code if it finds anything.

import { spawnSync } from "node:child_process";
import { existsSync, openSync, readSync, closeSync, readFileSync, readdirSync, statSync } from "node:fs";
import { homedir, hostname, userInfo } from "node:os";
import { extname, join, relative, resolve, sep } from "node:path";
import { ROOT } from "./lib/story.mjs";

const MEDIA = /\.(webm|mp4|mov|mkv|ogg|opus|mp3|m4a|wav|flac)$/i;
const IMAGE = /\.(png|jpe?g|webp|avif|gif)$/i;
/** Container tags every encoder writes; they say nothing about you. */
const HARMLESS_TAGS = new Set([
  "encoder", "duration", "handler_name", "vendor_id", "language", "major_brand", "minor_version",
  "compatible_brands", "creation_time", // creation_time is checked separately below
]);
/** Media files are large and only carry metadata at their ends, so only this much of each end is read for words. */
const EDGE = 2 * 1024 * 1024;
const WHOLE_FILE_LIMIT = 400 * 1024 * 1024;

const extra = process.argv.slice(2).filter((arg) => !arg.startsWith("--"));
const asked = [
  ...["assets", "../story", "dist", "release"].map((name) => resolve(ROOT, name)),
  ...extra.map((path) => resolve(path)),
].filter(existsSync);
// A folder inside one that is already on the list would only be read twice.
const targets = asked.filter(
  (path, index) => asked.indexOf(path) === index && !asked.some((other) => other !== path && path.startsWith(other + sep)),
);

// --- what to look for ------------------------------------------------------

const words = new Map(); // lower-case word -> why it is on the list
const add = (word, why) => {
  const clean = word?.trim();
  // Very short or generic names would match everywhere and mean nothing.
  if (clean && clean.length >= 3 && !["root", "user", "admin", "home", "localhost"].includes(clean.toLowerCase())) {
    words.set(clean.toLowerCase(), why);
  }
};
add(userInfo().username, "your user name on this computer");
add(homedir(), "your home folder");
add(hostname(), "this computer's name");
const wordFile = join(ROOT, "private-words.txt");
if (existsSync(wordFile)) {
  for (const line of readFileSync(wordFile, "utf8").split(/\r?\n/)) add(line, "listed in private-words.txt");
}

/** Home folders of any user, as they appear inside programs: C:\Users\name\ or /home/name/. */
const HOME_PATHS = [/[A-Za-z]:\\Users\\([^\\/:*?"<>|\r\n\0]{1,40})\\/g, /\/(?:home|Users)\/([A-Za-z0-9._ -]{1,40})\//g];
const NOBODY = new Set(["public", "default", "runner", "runneradmin", "builder", "build"]);

// --- reading files ---------------------------------------------------------

function* walk(path) {
  const stat = statSync(path);
  if (stat.isFile()) return void (yield { path, size: stat.size });
  for (const entry of readdirSync(path)) {
    if (entry === "node_modules" || entry === ".git") continue;
    yield* walk(join(path, entry));
  }
}

/** The file's bytes; for big media, only the first and last stretch. */
function read({ path, size }) {
  if (size <= EDGE * 2 || (!MEDIA.test(path) && size <= WHOLE_FILE_LIMIT)) return readFileSync(path);
  const fd = openSync(path, "r");
  const head = Buffer.alloc(EDGE);
  const tail = Buffer.alloc(EDGE);
  readSync(fd, head, 0, EDGE, 0);
  readSync(fd, tail, 0, EDGE, size - EDGE);
  closeSync(fd);
  return Buffer.concat([head, tail]);
}

// --- the checks ------------------------------------------------------------

const findings = []; // { file, what }
const report = (path, what) => findings.push({ file: relative(ROOT, path) || path, what });

function checkWords(path, bytes) {
  // Programs store text both one byte per letter and two (Windows), and
  // two-byte text can start on an odd or an even byte; look at all three.
  const views = [bytes.toString("latin1"), bytes.toString("utf16le"), bytes.subarray(1).toString("utf16le")];
  const seen = new Set();
  for (const text of views) {
    const lower = text.toLowerCase();
    for (const [word, why] of words) {
      if (!seen.has(word) && lower.includes(word)) {
        seen.add(word);
        report(path, `contains "${word}" (${why})`);
      }
    }
    for (const pattern of HOME_PATHS) {
      for (const match of text.matchAll(pattern)) {
        const who = match[1];
        const key = `home:${who.toLowerCase()}`;
        if (seen.has(key) || NOBODY.has(who.toLowerCase())) continue;
        seen.add(key);
        report(path, `contains a home folder path for the user "${who}": ${match[0]}`);
      }
    }
  }
}

function checkImage(path, bytes) {
  const ext = extname(path).toLowerCase();
  if (ext === ".png") {
    // PNG text chunks: where ComfyUI, Automatic1111 and others keep the prompt and workflow.
    const keys = [];
    for (let at = 8; at + 12 <= bytes.length; ) {
      const length = bytes.readUInt32BE(at);
      const type = bytes.toString("latin1", at + 4, at + 8);
      if (["tEXt", "iTXt", "zTXt"].includes(type)) {
        const data = bytes.subarray(at + 8, at + 8 + Math.min(length, 80));
        keys.push(data.toString("latin1").split("\0")[0]);
      }
      if (type === "eXIf") keys.push("EXIF");
      if (type === "IEND") break;
      at += 12 + length;
    }
    if (keys.length > 0) report(path, `has hidden text stored in it: ${[...new Set(keys)].join(", ")}`);
  } else {
    const text = bytes.toString("latin1");
    const kinds = [];
    if (text.includes("Exif\0\0") || text.includes("EXIF")) kinds.push("EXIF (camera, date, sometimes location)");
    if (text.includes("http://ns.adobe.com/xap/1.0/") || text.includes("<x:xmpmeta")) kinds.push("XMP (editing software, author)");
    if (kinds.length > 0) report(path, `has metadata stored in it: ${kinds.join("; ")}`);
  }
}

let ffprobeMissing = false;
function checkMedia(path) {
  if (ffprobeMissing) return;
  const probe = spawnSync("ffprobe", ["-v", "error", "-show_entries", "format_tags:stream_tags", "-of", "json", path], {
    encoding: "utf8",
  });
  if (probe.error?.code === "ENOENT") return void (ffprobeMissing = true);
  let info;
  try {
    info = JSON.parse(probe.stdout);
  } catch {
    return;
  }
  const tags = { ...(info.format?.tags ?? {}) };
  for (const stream of info.streams ?? []) Object.assign(tags, stream.tags ?? {});
  const telling = Object.entries(tags).filter(([key, value]) => {
    const name = key.toLowerCase();
    if (name === "creation_time") return !String(value).startsWith("1970"); // a real date says when it was made
    if (name === "encoder") return !/^(lavf|lavc|libvpx|libopus|opus|lame)/i.test(String(value)); // a named app or generator
    return !HARMLESS_TAGS.has(name);
  });
  if (telling.length > 0) {
    report(path, `has tags stored in it: ${telling.map(([k, v]) => `${k}=${String(v).slice(0, 60)}`).join("; ")}`);
  }
}

let files = 0;
for (const target of targets) {
  for (const file of walk(target)) {
    files++;
    if (file.path.endsWith(".map")) report(file.path, "is a source map: it contains the original source code and file paths");
    const bytes = read(file);
    checkWords(file.path, bytes);
    if (IMAGE.test(file.path)) checkImage(file.path, bytes);
    if (MEDIA.test(file.path)) checkMedia(file.path);
    if (/\.(js|css)$/.test(file.path) && bytes.toString("latin1").includes("sourceMappingURL=")) {
      report(file.path, "points at a source map");
    }
  }
}

// --- the report ------------------------------------------------------------

console.log(`Checked ${files} file(s) in: ${targets.map((t) => relative(ROOT, t) || t).join(", ") || "nothing"}`);
console.log(`Looked for: ${[...words.keys()].map((w) => `"${w}"`).join(", ")}, any user's home folder path,`);
console.log("hidden text in images, tags in sound and video, and source maps.");
if (!existsSync(wordFile)) {
  console.log("Tip: list your name, business and e-mail in private-words.txt to have those looked for too.");
}
if (ffprobeMissing) console.log("Sound and video tags were NOT checked: ffprobe (part of ffmpeg) was not found.");

if (findings.length === 0) {
  console.log("\nNothing found.");
} else {
  console.log(`\n${findings.length} thing(s) to look at:`);
  for (const { file, what } of findings) console.log(`  ${file}\n      ${what}`);
  console.log("\nImages and clips: re-save them without metadata (npm run encode strips it from clips and sound).");
  console.log("Programs: build with npm run release, which keeps your folders out of the program.");
}

// What the program says about itself, for a last look by eye.
const conf = JSON.parse(readFileSync(join(ROOT, "src-tauri", "tauri.conf.json"), "utf8"));
console.log(`\nThe game calls itself "${conf.productName}" (${conf.identifier}), version ${conf.version}.`);
process.exit(findings.length === 0 ? 0 : 1);
