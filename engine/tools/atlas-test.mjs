// The dev page's map of the story (src/dev/atlas.ts): fails if a scene of the script can't be found by playing, or if a
// jump to any line, choice or minigame doesn't come up there, on a stage, through the real director. Part of npm test.

import { Story } from "inkjs";
import { createServer } from "vite";
import { compileStory, readCast } from "./lib/story.mjs";

const server = await createServer({ server: { middlewareMode: true, hmr: false, ws: false }, appType: "custom", logLevel: "error", optimizeDeps: { noDiscovery: true } });
const { Atlas } = await server.ssrLoadModule("/src/dev/atlas.ts");
const { Director } = await server.ssrLoadModule("/src/engine/director.ts");
const { config } = await server.ssrLoadModule("/src/config.ts");

const { json } = compileStory(), cast = readCast(), problems = [];
const media = { image: (name) => `${name}.png`, imagesStarting: () => [] };
const atlas = new Atlas(json, cast, media, [], () => false, config);
const scenes = await atlas.scenes();

// Knots that only send the story on (or work something out) have no line of their own to start from.
const SILENT = ["beacons_lit", "navigation_hub"];
const found = new Set(scenes.map((scene) => scene.id));
for (const id of atlas.order()) if (!found.has(id) && !SILENT.includes(id)) problems.push(`${id} is never reached`);

// The game's own director, with a screen that only remembers what was put on it.
const story = new Story(json);
story.BindExternalFunction("unlocked", () => false, true);
story.BindExternalFunction("has_picture", () => true, true);
const shown = { text: "", choices: [], picture: "", clip: "", music: "" };
const quiet = (known) => new Proxy({}, { get: (_, call) => known[call] ?? (() => {}) });
const ui = quiet({
  subtitle: (text) => { shown.text ||= text; },
  choices: (labels) => { if (labels.length) shown.choices = labels; },
  image: (path) => { shown.picture = path ?? ""; },
});
const clips = { has: (name) => ((shown.clip ||= name), false) };
const sound = quiet({ play: (kind, name) => { if (kind === "music") shown.music ||= name; }, current: () => "" });
const director = new Director(story, cast, clips, media, quiet({}), sound, ui, { ...config, sceneFadeMs: 0 });
const settle = () => new Promise((done) => setImmediate(done));

let jumps = 0;
for (const scene of scenes) {
  for (const entry of scene.entries) {
    const moments = atlas.moments(scene, entry);
    if (!moments.length) problems.push(`${scene.id} (${entry.lit.join(", ")}) has nothing to start from`);
    for (const { kind, text, at } of moments) {
      jumps++;
      Object.assign(shown, { text: "", choices: [], picture: "", clip: "", music: "" });
      const where = `${scene.id} (${entry.lit.join(", ") || "none lit"}): ${kind} "${text.slice(0, 60)}"`;
      if (!(await director.load(at, 0))) problems.push(`${where} doesn't load`);
      for (let i = 0; i < 4; i++) await settle();
      if (!shown.text && !shown.clip) {
        director.skip(); // "# wait:" before the line
        await new Promise((done) => setTimeout(done, 120));
      }
      if (kind === "clip") {
        if (!shown.clip) problems.push(`${where} doesn't play`);
        continue;
      }
      const got = kind === "choice" ? shown.choices.join("  /  ") : shown.text;
      if (got !== text) problems.push(`${where} comes up as "${got}"`);
      if (!shown.picture) problems.push(`${where} has no picture`);
      if (at.music && shown.music !== at.music) problems.push(`${where} has the wrong music`);
    }
  }
}
await director.stop();
await server.close();

if (problems.length) {
  for (const problem of problems.slice(0, 20)) console.error("  " + problem);
  console.error(`atlas-test: ${problems.length} problem(s)`);
  process.exit(1);
}
console.log(`atlas-test: ${scenes.length} scenes, ${jumps} places to jump to; all passed`);
process.exit(0);
