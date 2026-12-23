// Reads the story and says what is wrong or missing: npm run check
//
// Stops with an error for things that break the game (the story does not compile, a tag the engine does not know,
// a character who is not in cast.json). Lists, without failing, the pictures and sounds the story asks for that are
// not in the game yet.

import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { picturePath } from "../src/engine/sprites.mjs";
import { compileStory, listClipFiles, listMedia, readCast, scanStory } from "./lib/story.mjs";

const errors = [], missing = [];
let cast = {};
try { cast = readCast(); } catch (error) { errors.push(error.message); }
try {
  for (const warning of compileStory().warnings) console.warn(`[ink] ${warning}`);
} catch (error) {
  errors.push(error.message);
}

const scan = scanStory();
for (const p of scan.problems) errors.push(`${p.file}:${p.line}: ${p.message}`);
for (const t of scan.unknownTags) errors.push(`${t.file}:${t.line}: "# ${t.tag}" is not a tag the engine knows`);

// "# game:" must name a minigame the engine has, and keep its result only in a variable the script declares.
const gameIds = new Set(
  readdirSync(join(import.meta.dirname, "../src/minigames/games"))
    .filter((f) => f.endsWith(".ts"))
    .flatMap((f) => [...readFileSync(join(import.meta.dirname, "../src/minigames/games", f), "utf8").matchAll(/^\s*id: "([a-z0-9_]+)"/gm)].map((m) => m[1])),
);
for (const g of scan.games) {
  if (!gameIds.has(g.id)) errors.push(`${g.file}:${g.line}: "# game: ${g.id}" is not a minigame the engine has (${[...gameIds].join(", ")})`);
  if (g.variable && !scan.variables.has(g.variable)) errors.push(`${g.file}:${g.line}: "# game: ${g.id} ${g.variable}" keeps its result in ${g.variable}, which is not declared (VAR ${g.variable} = false)`);
}

const media = listMedia();
const has = (kind, name) => media[kind].some((file) => file.replace(/\.[^.]+$/, "") === name);
const clips = listClipFiles();
const hasClip = (clip) => {
  const full = clip.includes("/") ? clip : `story/${clip}`;
  const at = full.lastIndexOf("/");
  return (clips[full.slice(0, at)] ?? []).some((file) => file.replace(/\.[^.]+$/, "") === full.slice(at + 1));
};
const want = (what, where) => { if (!missing.some((m) => m.what === what)) missing.push({ what, where }); };

const times = new Set(["day", ...scan.uses.filter((u) => u.kind === "time").map((u) => u.value.toLowerCase())]);
const outfits = new Map(Object.keys(cast).map((who) => [who, new Set(["everyday"])]));
for (const use of scan.uses) {
  const where = `${use.file}:${use.line}`;
  const value = use.value.toLowerCase();
  if (use.kind === "who" && !(value in cast)) errors.push(`${where}: "${value}" is not in story/cast.json`);
  else if (use.kind === "room" && !has("images", `rooms/${value}`) && ![...times].some((time) => has("images", `rooms/${value}_${time}`))) want(`assets/images/rooms/${value}`, where);
  else if (use.kind === "picture" && value !== "none" && !has("images", picturePath(value))) want(`assets/images/${picturePath(value)}`, where);
  else if (use.kind === "item" && !(value in cast) && !has("images", `items/${value}`)) want(`assets/images/items/${value}`, where);
  else if (use.kind === "clip" && !hasClip(use.value)) want(`assets/clips/${use.value.includes("/") ? use.value : `story/${use.value}`}`, where);
  else if ((use.kind === "music" || use.kind === "ambience") && !has(use.kind, use.value)) want(`assets/audio/${use.kind}/${use.value}`, where);
  else if (use.kind === "sound" && !has("sfx", use.value)) want(`assets/audio/sfx/${use.value}`, where);
  else if (use.kind === "wear") {
    const [who, outfit] = value.split(" ");
    if (!(who in cast)) errors.push(`${where}: "${who}" is not in story/cast.json`);
    else outfits.get(who).add(outfit);
  }
}
// Every character needs at least a neutral sprite in every outfit worn.
for (const [who, worn] of outfits) {
  if (!scan.uses.some((u) => u.kind === "who" && u.value.toLowerCase() === who)) continue;
  for (const outfit of new Set([...worn].map((o) => cast[who].stills?.[o] ?? o))) {
    if (!has("images", `sprites/${who}_${outfit}_neutral`)) want(`assets/images/sprites/${who}_${outfit}_neutral`, "story/cast.json");
  }
}

if (missing.length) {
  console.log(`Not in the game yet (${missing.length}); the story still plays, with a card or nothing where these go:`);
  for (const m of missing) console.log(`  ${m.what}   (${m.where})`);
}
if (errors.length) {
  console.error(`\n${errors.length} problem${errors.length === 1 ? "" : "s"}:`);
  for (const error of errors) console.error(`  ${error}`);
  process.exit(1);
}
console.log(`check: the story compiles; ${Object.keys(cast).length} characters, ${new Set(scan.uses.filter((u) => u.kind === "room").map((u) => u.value)).size} rooms, ${scan.unlocks.length} unlocks.`);
