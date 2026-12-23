// Shared by the build (vite.config.ts) and the command-line tools: compiling the ink story, listing clip, sound
// and picture files, and reading the script as text to find everything it asks for.

import { Compiler, CompilerOptions } from "inkjs/full";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join, resolve } from "node:path";

export const ROOT = resolve(import.meta.dirname, "../..");
/** The story is written in story/ beside engine/. STORY_DIR points the build at another one, for tests. */
export const STORY_DIR = process.env.STORY_DIR ? resolve(process.env.STORY_DIR) : resolve(ROOT, "../story");
export const STORY_MAIN = "main.ink";
export const CAST_FILE = join(STORY_DIR, "cast.json");
export const ASSET_DIR = join(ROOT, "assets");
export const CLIP_DIR = join(ASSET_DIR, "clips");

/** Where each kind of sound and picture lives, under assets/. */
export const MEDIA_DIRS = {
  music: "audio/music",
  ambience: "audio/ambience",
  sfx: "audio/sfx",
  voice: "audio/voice",
  images: "images",
};

/** The characters: story/cast.json, { "<id>": { "name": "...", "colour": "#...", "height": 1, "apart": false } }. */
export function readCast(file = CAST_FILE) {
  if (!existsSync(file)) return {};
  const cast = JSON.parse(readFileSync(file, "utf8"));
  for (const [who, entry] of Object.entries(cast)) {
    if (!/^[a-z][a-z0-9]*$/.test(who)) throw new Error(`cast.json: "${who}" must be lower-case letters and digits (it is used in file names)`);
    if (!entry || typeof entry.name !== "string" || !entry.name) throw new Error(`cast.json: "${who}" needs a "name"`);
  }
  return cast;
}

const CLIP_FILE = /\.(webm|mp4)$/i;
const AUDIO_FILE = /\.(ogg|opus|webm|m4a|mp3|wav|flac)$/i;
const IMAGE_FILE = /\.(jpe?g|png|webp|avif|svg)$/i;

/**
 * Compile story/main.ink (and anything it INCLUDEs) to the JSON the ink
 * runtime reads. Returns { json, warnings } or throws with every error listed.
 */
export function compileStory(storyDir = STORY_DIR, main = STORY_MAIN) {
  const messages = [];
  let failed = false;
  const options = new CompilerOptions(
    main,
    [],
    false,
    (message, type) => {
      messages.push(message);
      if (type === 2) failed = true; // 0 = author note, 1 = warning, 2 = error
    },
    {
      ResolveInkFilename: (name) => resolve(storyDir, name),
      LoadInkFileContents: (path) => readFileSync(path, "utf8"),
    },
  );
  let json = null;
  try {
    json = new Compiler(readFileSync(join(storyDir, main), "utf8"), options).Compile().ToJson();
  } catch (error) {
    failed = true;
    if (messages.length === 0) messages.push(String(error));
  }
  if (failed || json === null) {
    throw new Error(`The ink story has errors:\n${messages.join("\n")}`);
  }
  return { json, warnings: messages };
}

/**
 * Every folder under assets/clips that holds clip files, at any depth.
 * Returns { "story": ["fireworks.webm", ...], ... } with forward
 * slashes whatever the operating system.
 */
export function listClipFiles(clipDir = CLIP_DIR) {
  const found = {};
  const walk = (dir, setup) => {
    const files = [];
    for (const entry of readdirSync(dir).sort()) {
      const path = join(dir, entry);
      if (statSync(path).isDirectory()) walk(path, setup ? `${setup}/${entry}` : entry);
      else if (CLIP_FILE.test(entry)) files.push(entry);
    }
    if (setup && files.length > 0) found[setup] = files;
  };
  if (existsSync(clipDir)) walk(clipDir, "");
  return found;
}

/**
 * Music, ambience, sound effects and still images, each as a list of paths inside its own
 * folder: { music: ["morning.ogg"], ambience: ["rain.ogg"], sfx: ["thunder.ogg"], images: [...] }.
 */
export function listMedia(assetDir = ASSET_DIR) {
  const list = (folder, pattern) => {
    const found = [];
    const walk = (dir, prefix) => {
      for (const entry of readdirSync(dir).sort()) {
        const path = join(dir, entry);
        if (statSync(path).isDirectory()) walk(path, `${prefix}${entry}/`);
        else if (pattern.test(entry)) found.push(prefix + entry);
      }
    };
    const root = join(assetDir, ...folder.split("/"));
    if (existsSync(root)) walk(root, "");
    return found;
  };
  return {
    music: list(MEDIA_DIRS.music, AUDIO_FILE),
    ambience: list(MEDIA_DIRS.ambience, AUDIO_FILE),
    sfx: list(MEDIA_DIRS.sfx, AUDIO_FILE),
    voice: list(MEDIA_DIRS.voice, AUDIO_FILE),
    images: list(MEDIA_DIRS.images, IMAGE_FILE),
  };
}

/** Every tag the engine knows (src/engine/director.ts: readTags). */
export const TAGS = ["room", "time", "with", "enter", "exit", "wear", "face", "look", "picture", "item", "clip", "music", "ambience", "sound", "wait", "silent", "push", "tunnel", "shake", "flash", "burst", "sparkles", "smoke", "unlock", "name", "game", "fade"];
/** The effect tags, and the words they take (src/engine/director.ts: readEffect, EFFECT_COLOURS). */
export const EFFECT_TAGS = ["shake", "flash", "burst", "sparkles", "smoke"];
export const EFFECT_COLOURS = ["white", "gold", "blue", "green", "red", "purple", "silver", "pink"];
const EFFECT_PLACES = ["left", "middle", "centre", "center", "right"];

/**
 * Read the ink files as text and list what the script asks for: rooms, times of day, who appears in which outfit
 * with which face, full pictures, clips, music and ambience, what it unlocks, and the names it asks the player for.
 * It reads top to bottom, the way you read the script, not the way the story branches when played.
 */
export function scanStory(storyDir = STORY_DIR, main = STORY_MAIN) {
  const scan = {
    uses: [],          // { kind: "room" | "time" | "who" | "face" | "wear" | "picture" | "item" | "clip" | "music" | "ambience" | "sound", value, file, line }
    unlocks: [],       // { id, title, file, line }
    names: [],         // { variable, prompt, file, line }
    games: [],         // { id, variable, file, line }
    variables: new Set(),
    unknownTags: [],   // { tag, file, line }
    problems: [],      // { file, line, message }
    seen: new Set(),
  };
  scanFile(main, storyDir, scan);
  return scan;
}

function scanFile(file, storyDir, scan) {
  if (scan.seen.has(file)) return;
  scan.seen.add(file);
  const path = join(storyDir, file);
  if (!existsSync(path)) {
    scan.problems.push({ file, line: 0, message: `INCLUDE file not found: ${file}` });
    return;
  }
  stripComments(readFileSync(path, "utf8")).split(/\r?\n/).forEach((rawLine, index) => {
    const line = index + 1;
    const raw = rawLine.trim();
    if (!raw) return;
    const include = raw.match(/^INCLUDE\s+(.+)$/);
    if (include) return scanFile(include[1].trim(), storyDir, scan);
    const declared = raw.match(/^VAR\s+(\w+)/);
    if (declared) scan.variables.add(declared[1]);
    if (/^(VAR|CONST|LIST|EXTERNAL)\b/.test(raw) || raw.startsWith("~")) return;
    const hash = raw.search(/(?<!\\)#/);
    if (hash === -1) return;
    for (const tag of raw.slice(hash).split("#").map((t) => t.trim()).filter(Boolean)) {
      const colon = tag.indexOf(":");
      const key = (colon === -1 ? tag : tag.slice(0, colon)).trim().toLowerCase();
      const value = colon === -1 ? "" : tag.slice(colon + 1).trim();
      const use = (kind, v) => scan.uses.push({ kind, value: v, file, line });
      const people = () => value.split(/[,\s]+/).filter((w) => w && w !== "nobody" && w !== "and");
      if (!TAGS.includes(key)) scan.unknownTags.push({ tag, file, line });
      else if (key === "room" || key === "time" || key === "clip") use(key, value);
      else if (key === "picture") value.split(",").map((name) => name.trim()).filter(Boolean).forEach((name) => use(key, name));
      else if (key === "item") {
        const words = value.toLowerCase().split(/[,\s]+/).filter(Boolean);
        if (!words.length) scan.problems.push({ file, line, message: `"# item:" needs an object, as in "# item: kite mo", or "none"` });
        const held = words[words.length - 1] === "held" && !!words.pop();
        if (held && words.length < 2) scan.problems.push({ file, line, message: `"# item: ${value}" needs an object and whoever holds it, as in "# item: kite mo held"` });
        words.filter((word) => word !== "none").forEach((word) => use(key, word));
      }
      else if (key === "music" || key === "ambience") {
        const name = value.replace(/\s+\d+(\.\d+)?$/, "");
        if (name && name !== "stop") use(key, name);
      } else if (key === "sound") {
        const [name, volume] = value.split(/\s+/);
        if (!name) scan.problems.push({ file, line, message: `"# sound:" needs the name of a sound, as in "# sound: thunder"` });
        else if (volume !== undefined && !(Number(volume) >= 0 && Number(volume) <= 1)) scan.problems.push({ file, line, message: `"# sound: ${value}": the volume after the name is from 0 to 1, as in "# sound: thunder 0.5"` });
        else use("sound", name);
      } else if (key === "with" || key === "enter" || key === "exit") people().forEach((who) => use("who", who));
      else if (key === "wear") {
        const [who, outfit] = value.split(/\s+/);
        if (who && outfit) use("wear", `${who} ${outfit}`);
        else scan.problems.push({ file, line, message: `"# wear:" needs a character and an outfit, as in "# wear: pip raincoat"` });
      } else if (key === "face") use("face", value);
      else if (key === "look") {
        if (!/^([a-z][a-z0-9_-]*\s+)?(left|right|auto)$/i.test(value)) scan.problems.push({ file, line, message: `"# look:" is left, right or auto, for the speaker or a character: "# look: left", "# look: mo right"` });
        else if (/\s/.test(value)) use("who", value.split(/\s+/)[0]);
      }
      else if (EFFECT_TAGS.includes(key)) {
        for (const word of value.toLowerCase().split(/\s+/).filter(Boolean)) {
          if (/^\d*\.?\d+$/.test(word)) {
            if (Number(word) > 1) scan.problems.push({ file, line, message: `"# ${key}: ${value}": a strength is from 0 to 1` });
          } else if (!EFFECT_COLOURS.includes(word) && !EFFECT_PLACES.includes(word)) use("who", word);
        }
      }
      else if (key === "unlock") {
        const [, id, title] = value.match(/^(\S+)\s*(.*)$/) ?? [];
        if (id) scan.unlocks.push({ id, title: title || id, file, line });
      } else if (key === "name") {
        const [, variable, prompt] = value.match(/^(\S+)\s*(.*)$/) ?? [];
        if (variable) scan.names.push({ variable, prompt, file, line });
      } else if (key === "game") {
        const [id, variable = ""] = value.split(/\s+/);
        if (id) scan.games.push({ id: id.toLowerCase(), variable, file, line });
        else scan.problems.push({ file, line, message: `"# game:" needs a minigame, as in "# game: book_catch"` });
      }
    }
  });
}

/** Remove // and block comments, keeping line numbers intact. */
function stripComments(source) {
  return source
    .replace(/\/\*[\s\S]*?\*\//g, (block) => block.replace(/[^\n]/g, ""))
    .replace(/(^|[^:\\])\/\/.*$/gm, "$1");
}
