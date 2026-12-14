// Plays the story down every branch (as story-test.mjs does) and checks that each line the game would voice has its
// clip on the voice sheet (tools/voice-sheet.mjs), so every clip made from the sheet is found by the game. Also checks
// the SHA-1 the names are made from. Part of npm test.

import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { Story } from "inkjs";
import { sha1, voiceFile } from "../src/engine/voices.mjs";
import { compileStory, readCast } from "./lib/story.mjs";
import { holdLightShouts, voiceSheet } from "./voice-sheet.mjs";

for (const text of ["", "abc", "Aunt Kayla: Allez, les garçons!", "x".repeat(300)]) {
  assert.equal(sha1(text), createHash("sha1").update(text).digest("hex"), `sha1 of ${JSON.stringify(text.slice(0, 20))}`);
}

const cast = readCast();
const speakerOf = (text) => {
  const colon = text.indexOf(": ");
  if (colon < 1) return "";
  return Object.keys(cast).find((who) => cast[who].name === text.slice(0, colon)) ?? "";
};
const sheet = new Set(voiceSheet().map((r) => r.file.replace(/\.mp3$/, "")));

const story = new Story(compileStory().json);
story.onError = () => {};
story.BindExternalFunction("unlocked", () => false, true);
story.BindExternalFunction("has_picture", () => true, true);

const MAX_STATES = 20000;
const missing = new Map();
const reached = new Set();
let states = 0;
const seen = new Set();
const stack = [story.state.toJson()];
while (stack.length && states < MAX_STATES) {
  story.state.LoadJson(stack.pop());
  while (story.canContinue) {
    const text = (story.Continue() ?? "").trim();
    const file = voiceFile(text, speakerOf(text));
    if (!file) continue;
    reached.add(file);
    if (!sheet.has(file)) missing.set(file, text);
  }
  states++;
  if (story.currentChoices.length === 0) continue;
  const key = `${story.currentChoices.map((c) => c.sourcePath).join(",")}|${JSON.stringify(JSON.parse(story.state.toJson()).variablesState ?? {})}`;
  if (seen.has(key)) continue;
  seen.add(key);
  const here = story.state.toJson();
  for (let i = story.currentChoices.length - 1; i >= 0; i--) {
    story.state.LoadJson(here);
    story.ChooseChoiceIndex(i);
    stack.push(story.state.toJson());
  }
}
// Hold the Light names each shout from its own table, so the names there must be the cast's.
const shouts = holdLightShouts();
assert.equal(shouts.length, 6, "Hold the Light's six family shouts");
for (const { who, name } of shouts) assert.equal(name, cast[who]?.name, `Hold the Light's helper "${who}" is called "${name}", but story/cast.json says "${cast[who]?.name}"`);

assert.deepEqual([...missing].map(([file, text]) => `${file}: ${text}`), [], "voiced lines the voice sheet does not name");
console.log(`voice-test: ${reached.size} voiced lines reached, all on the sheet of ${sheet.size}; all passed`);
