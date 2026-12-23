// Leaving the game never loses more than the stretch since the last choice or minigame: plays the whole story through
// the real director and fails if a finished minigame isn't saved, or if its save doesn't carry on with the very next
// line, on the same stage. Part of npm test.

import { Story } from "inkjs";
import { createServer } from "vite";
import { compileStory, readCast } from "./lib/story.mjs";

const server = await createServer({ server: { middlewareMode: true, hmr: false, ws: false }, appType: "custom", logLevel: "error", optimizeDeps: { noDiscovery: true } });
const { Director } = await server.ssrLoadModule("/src/engine/director.ts");
const { config } = await server.ssrLoadModule("/src/config.ts");
const { json } = compileStory(), cast = readCast(), problems = [];

/** The game's own director, with a screen that notes what is put on it. */
function player() {
  const on = { lines: [], choices: [], picture: "", music: "", game: null, ended: false, saves: [] };
  const quiet = (known) => new Proxy({}, { get: (_, call) => known[call] ?? (() => {}) });
  const story = new Story(json);
  story.BindExternalFunction("unlocked", () => false, true);
  story.BindExternalFunction("has_picture", () => true, true);
  let pick = () => {};
  const ui = quiet({
    subtitle: (text) => { if (text) on.lines.push(text); },
    choices: (labels, choose) => { on.choices = labels; pick = choose; },
    image: (path) => { on.picture = path ?? ""; },
    minigame: (id, done) => { on.game = { id, done }; },
    ended: () => { on.ended = true; },
  });
  const sound = quiet({ play: (kind, name) => { if (kind === "music") on.music = name; }, current: (kind) => (kind === "music" ? on.music : "") });
  const media = { image: (name) => `${name}.png`, imagesStarting: () => [] };
  const director = new Director(story, cast, { has: () => false }, media, quiet({}), sound, ui, { ...config, sceneFadeMs: 0 });
  director.onCheckpoint = (checkpoint) => on.saves.push(checkpoint);
  return { on, director, pick: (i) => pick(i) };
}

const settle = () => new Promise((done) => setImmediate(done));
/** Play on until `stop` says so. Choices not taken yet are taken first, so the story always gets on. */
async function play({ on, director, pick }, stop) {
  const taken = new Set();
  let shown = 0, since = Date.now();
  while (!stop() && Date.now() - since < 20000) {
    if (on.lines.length !== shown) [shown, since] = [on.lines.length, Date.now()];
    if (director.state === "idle" && on.choices.length) {
      const fresh = on.choices.findIndex((label) => !taken.has(label)), i = Math.max(0, fresh);
      taken.add(on.choices[i]);
      pick(i);
    } else if (director.state === "reading") director.advance();
    else director.skip();
    await settle();
  }
  if (!stop()) problems.push(`the story stopped after "${on.lines.at(-1)}"`);
}

const whole = player();
void whole.director.start();
const games = [];
while (!whole.on.ended && !problems.length) {
  await play(whole, () => whole.on.game || whole.on.ended);
  const { game, saves, lines } = whole.on;
  if (!game) break;
  whole.on.game = null;
  const choice = saves.at(-1), before = saves.length, from = lines.length;
  game.done({ cleared: true, stars: 3 });
  await settle();
  const save = whole.director.checkpoint();
  if (saves.length !== before + 1 || saves.at(-1) !== save) problems.push(`nothing is saved after ${game.id}`);
  await play(whole, () => lines.length > from);
  games.push({ id: game.id, save, choice, next: lines[from], picture: whole.on.picture, music: whole.on.music });
}

for (const { id, save, choice, next, picture, music } of games) {
  const again = player();
  // As it comes back from storage.
  if (!(await again.director.load(JSON.parse(JSON.stringify(save)), 0))) problems.push(`the save after ${id} doesn't load`);
  await play(again, () => again.on.lines.length > 0);
  const got = again.on;
  if (got.lines[0] !== next) problems.push(`the save after ${id} goes on with "${got.lines[0]}", not "${next}"`);
  if (got.picture !== picture) problems.push(`the save after ${id} shows ${got.picture || "nothing"}, not ${picture}`);
  if (got.music !== music) problems.push(`the save after ${id} plays ${got.music || "nothing"}, not ${music}`);
  await again.director.stop();
  if (save === choice) problems.push(`the save after ${id} is still the last choice`);
}

await whole.director.stop();
await server.close();
if (games.length < 9) problems.push(`only ${games.length} minigames were reached`);
if (problems.length) {
  for (const problem of problems.slice(0, 20)) console.error("  " + problem);
  console.error(`save-test: ${problems.length} problem(s)`);
  process.exit(1);
}
console.log(`save-test: the whole story played, and all ${games.length} saves made after a minigame carry on where they were; all passed`);
process.exit(0);
