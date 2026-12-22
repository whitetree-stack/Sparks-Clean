// Plays every line of the story through the real director, without a screen, and fails if anyone on stage faces the
// wrong way: listeners face whoever is speaking, the speaker faces whoever they call by name (or someone, at least),
// and nobody at the end of the row looks off stage. In the ending's close rooms everyone looks at the player instead. Part of npm test. `npm run staging` prints the whole story with
// who stands where: "H> T>* <K" is Henry, Tristan (speaking) and Kayla, each arrow the way they face.

import { Story } from "inkjs";
import { createServer } from "vite";
import { compileStory, readCast } from "./lib/story.mjs";

const print = process.argv.includes("--print");
const server = await createServer({ server: { middlewareMode: true, hmr: false, ws: false }, appType: "custom", logLevel: "error", optimizeDeps: { noDiscovery: true } });
const { Director } = await server.ssrLoadModule("/src/engine/director.ts");
const { config } = await server.ssrLoadModule("/src/config.ts");

const cast = readCast();
const story = new Story(compileStory().json);
story.BindExternalFunction("unlocked", () => false, true);
story.BindExternalFunction("has_picture", () => true, true);

// Every picture counts as made, and the screen only remembers who was put on it.
let stage = [];
const nothing = new Proxy({}, { get: () => () => {} });
const ui = new Proxy({}, { get: (_, call) => (call === "sprites" ? (list) => { stage = list; } : () => {}) });
const director = new Director(story, cast, nothing, { image: (name) => `${name}.png`, imagesStarting: () => [] }, nothing, nothing, ui, config);
const KEPT = ["speaking", "scene", "facing", "image", "drawn", "heard", "named", "arrived"];
const keep = () => structuredClone(Object.fromEntries(KEPT.map((field) => [field, director[field]])));

const problems = [], told = new Set(), seen = new Set();
const check = (text) => {
  const row = [...stage].sort((a, b) => a.x - b.x);
  const shown = row.map((s) => `${s.flip ? "<" : ""}${s.who}${s.flip ? "" : ">"}${s.who === director.speaking ? "*" : ""}`).join(" ");
  if (told.has(`${shown}|${text}`)) return;
  told.add(`${shown}|${text}`);
  if (print) console.log(`${shown.padEnd(52)} ${text}`);
  // Up close (config.ts: closeRooms) everyone looks out at the player, so nobody is ever mirrored, and in their home
  // clothes the picture reaches past the bottom of the frame, so no cut edge shows.
  if (row.some((s) => s.close)) {
    for (const s of row) if (s.flip || !s.close) problems.push(`${s.who} doesn't face the player: ${shown}  ${text}`);
    for (const s of row) if (s.outfit !== "home" || s.top + s.height < 1) problems.push(`${s.who} shows a cut edge or the wrong clothes: ${shown}  ${text}`);
    return;
  }
  if (row.length < 2) return;
  const looked = director.scene.cast.filter((m) => m.look).map((m) => m.who);
  const speaker = row.find((s) => s.who === director.speaking);
  row.forEach((s, i) => {
    if (looked.includes(s.who)) return; // "# look": the script says so
    const wrong = speaker && s !== speaker && s.flip !== speaker.x < s.x ? "faces away from the speaker"
      : i === 0 && s.flip || i === row.length - 1 && !s.flip ? "faces off stage"
      : s === speaker && director.named.some((who) => row.some((q) => q.who === who)) && !director.named.some((who) => row.some((q) => q.who === who && q.x < s.x === s.flip)) ? "faces away from the one they call by name"
      : "";
    if (wrong) problems.push(`${s.who} ${wrong}: ${shown}  ${text}`);
  });
};

const stack = [{ ink: story.state.toJson(), kept: keep(), stage: [] }];
while (stack.length) {
  const from = stack.pop();
  story.state.LoadJson(from.ink);
  Object.assign(director, structuredClone(from.kept));
  stage = from.stage;
  for (let more = true; more; ) {
    const run = director.readRun();
    for (const line of run.lines) {
      director.stage(line);
      check(line.text);
    }
    if (run.game) director.setResult(run.game, { cleared: true, stars: 3 });
    more = run.choices.length === 0 && story.canContinue;
  }
  const key = story.currentChoices.map((c) => c.sourcePath).join();
  if (!key || seen.has(key)) continue;
  seen.add(key);
  const ink = story.state.toJson(), kept = keep(), here = stage;
  for (let i = story.currentChoices.length - 1; i >= 0; i--) {
    story.state.LoadJson(ink);
    story.ChooseChoiceIndex(i);
    stack.push({ ink: story.state.toJson(), kept, stage: here });
  }
}
await server.close();

if (problems.length) {
  console.error(`staging-test: ${problems.length} wrong of ${told.size} lines\n${problems.slice(0, 20).join("\n")}`);
  process.exit(1);
}
console.log(`staging-test: ${told.size} staged lines; everyone faces the right way`);
