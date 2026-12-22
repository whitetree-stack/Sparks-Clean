// The voice sheet: every line that gets a recorded voice, in script order, with the clip's file name, the mood and
// the lines either side (for the voice maker's context). npm run voice-sheet -- --out <folder>
//
// Reads the ink files as text, top to bottom, the way you read the script. tools/voice-test.mjs plays the story
// down every branch and checks that each voiced line it meets has its clip named here, so the two never disagree.
// Hold the Light's family shouts are added from its HELPERS table.
//
// Each line's delivery for Eleven v3/v4 lives in tools/voice-tags.json, by file name: the line with audio tags in
// square brackets, like "[whispers, sleepy] Hey, Henry... are you asleep?". The tags change only how the clip is read;
// the file name comes from the line alone. A line with no entry there goes out untagged.
//
//   npm run voice-sheet                     counts only
//   npm run voice-sheet -- --out ../voice   writes all_lines.csv and one sheet per voice there

import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { voiceFile } from "../src/engine/voices.mjs";
import { STORY_DIR, readCast } from "./lib/story.mjs";

/** The story's files in reading order. */
const FILES = ["act1", "hub", "region1_library", "region2_valley", "region3_conservatory", "region4_clocktower", "region5_skybridge"];
const HOLD_LIGHT = resolve(import.meta.dirname, "../src/minigames/games/holdLight.ts");
const TAGS_FILE = resolve(import.meta.dirname, "voice-tags.json");

/** Each line's audio-tagged text, by file name without ".mp3". */
export function voiceTags() {
  return JSON.parse(readFileSync(TAGS_FILE, "utf8"));
}

/** The line with its tags taken out, to check a tagged line still says the same words. */
export const untagged = (text) => text.replace(/\[[^\]]*\]\s*/g, "").trim();

/** Every voiced line: { file, voice, line, tagged, mood, scene, before, after, before_who, after_who }. */
export function voiceSheet(storyDir = STORY_DIR) {
  const cast = readCast(join(storyDir, "cast.json"));
  const byName = Object.fromEntries(Object.entries(cast).map(([id, entry]) => [entry.name, id]));
  const all = [];
  for (const f of FILES) {
    let knot = "", stitch = "", pending = [];
    const faces = {};
    for (const raw of readFileSync(join(storyDir, `${f}.ink`), "utf8").split(/\r?\n/)) {
      const s = raw.trim();
      if (!s || s.startsWith("//")) continue;
      let m = s.match(/^===\s*(?:function\s+)?(\w+)/);
      if (m) { knot = m[1]; stitch = ""; pending = []; continue; }
      m = s.match(/^=\s*(\w+)/);
      if (m) { stitch = m[1]; pending = []; continue; }
      if (s.startsWith("#")) { pending.push(s); continue; }
      if (/^(VAR|INCLUDE|~|\{|\}|-|\*|\+|->)/.test(s)) continue;
      const hash = s.indexOf("#");
      const text = (hash === -1 ? s : s.slice(0, hash)).replace(/\s*->.*$/, "").trim();
      const tags = [...pending, hash === -1 ? "" : s.slice(hash)].join(" ");
      pending = [];
      if (!/[A-Za-z]/.test(text) || /#\s*silent\b/.test(tags)) continue; // a silent line is a note, never read out
      const colon = text.indexOf(": ");
      const who = colon > 0 ? byName[text.slice(0, colon)] ?? "" : "";
      const words = who ? text.slice(colon + 2) : text;
      for (const [, face] of tags.matchAll(/#\s*face:\s*([\w\- ]+?)\s*(?=#|$)/g)) {
        const p = face.split(/\s+/);
        if (p.length === 1) faces[who] = p[0];
        else faces[p[0]] = p[1];
      }
      all.push({
        text, who, place: `${f}|${knot}|${stitch}`,
        voice: who ? cast[who].name : "Narrator",
        line: words.replace(/[*~]/g, ""),
        mood: who ? faces[who] ?? "" : "",
        scene: stitch ? `${knot}.${stitch}` : knot,
      });
    }
  }
  const rows = [];
  const seen = new Set();
  all.forEach((r, i) => {
    const file = voiceFile(r.text, r.who);
    if (!file || seen.has(file)) return;
    seen.add(file);
    const prev = i > 0 && all[i - 1].place === r.place ? all[i - 1] : null;
    const next = i + 1 < all.length && all[i + 1].place === r.place ? all[i + 1] : null;
    rows.push({
      file: `${file}.mp3`, voice: r.voice, line: r.line, mood: r.mood, scene: r.scene,
      before: prev?.line ?? "", after: next?.line ?? "", before_who: prev?.voice ?? "", after_who: next?.voice ?? "",
    });
  });
  for (const { who, line } of holdLightShouts()) {
    const file = voiceFile(`${cast[who].name}: ${line}`, who);
    if (!file || seen.has(file)) continue;
    seen.add(file);
    rows.push({ file: `${file}.mp3`, voice: cast[who].name, line, mood: "cheering", scene: "hold_light (minigame shout)", before: "", after: "", before_who: "", after_who: "" });
  }
  // A tagged line whose words no longer match (the script changed) is left out until it is tagged again.
  const tags = voiceTags();
  for (const r of rows) {
    const tagged = tags[r.file.replace(/\.mp3$/, "")];
    r.tagged = tagged && untagged(tagged) === r.line ? tagged : r.line;
  }
  return rows;
}

/** The family's shouts in Hold the Light, read from its HELPERS table. */
export function holdLightShouts() {
  const source = readFileSync(HOLD_LIGHT, "utf8");
  return [...source.matchAll(/^\s*(\w+): \{ name: "([^"]*)", line: "([^"]*)"/gm)].map(([, who, name, line]) => ({ who, name, line }));
}

function csv(rows) {
  const cols = ["#", "file", "voice", "line", "tagged", "mood", "scene", "before", "after", "before_who", "after_who"];
  const cell = (v) => (/[",\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : String(v));
  return "﻿" + [cols.join(","), ...rows.map((r, i) => cols.map((c) => cell(c === "#" ? i + 1 : r[c])).join(","))].join("\r\n") + "\r\n";
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const rows = voiceSheet();
  const counts = {};
  for (const r of rows) counts[r.voice] = (counts[r.voice] ?? 0) + 1;
  console.log(`${rows.length} voiced lines: ${Object.entries(counts).map(([v, n]) => `${v} ${n}`).join(", ")}`);
  const at = process.argv.indexOf("--out");
  if (at >= 0 && process.argv[at + 1]) {
    const out = resolve(process.argv[at + 1]);
    mkdirSync(out, { recursive: true });
    writeFileSync(join(out, "all_lines.csv"), csv(rows));
    for (const voice of Object.keys(counts)) writeFileSync(join(out, `${voice.toLowerCase().replace(/ /g, "_")}.csv`), csv(rows.filter((r) => r.voice === voice)));
    console.log(`Written to ${out}`);
  }
}
