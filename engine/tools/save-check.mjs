// Will saves made with an older build still load? npm run save-check -- <git ref> [more refs]
//
// Takes the story from each ref (a branch, tag or commit: whatever build the players have), walks it down every
// branch, and makes a checkpoint at each choice, as the game does when it saves. Each one is then loaded into the
// current story the way the director's `restore` does it:
//   loads exactly       ink takes the saved state and every path on from it plays without an error
//   restarts its scene  the state no longer fits, but the save's knot still exists: the scene starts over
//   very start          the knot has gone too: the game starts from the beginning (the player loses their place)
// Fails only if a save would go back to the very start. Not part of npm test, since it needs git history.

import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Story } from "inkjs";
import { compileStory } from "./lib/story.mjs";

const refs = process.argv.slice(2);
if (refs.length === 0) {
  console.error("Name the build(s) whose saves to check: npm run save-check -- main");
  process.exit(2);
}

const MAX_CHECKPOINTS = 5000, MAX_RUN = 3000;
const knotOf = (path) => (path ?? "").split(".")[0];
const prepare = (story) => {
  story.onError = () => {};
  story.BindExternalFunction("unlocked", () => false, true);
  story.BindExternalFunction("has_picture", () => true, true);
  return story;
};
const run = (story) => { for (let n = 0; story.canContinue && n < MAX_RUN; n++) story.Continue(); };

/** The director's probe: read on, and down every choice from there. Throws if ink reports an error. */
function probe(story) {
  const problems = [];
  story.onError = (message, type) => { if (type !== 1) problems.push(message); };
  run(story);
  const after = story.state.toJson();
  const choices = story.currentChoices.length; // counted now: the list changes as each one is played
  for (let i = 0; i < choices; i++) {
    story.state.LoadJson(after);
    story.ChooseChoiceIndex(i);
    run(story);
  }
  if (problems.length) throw new Error(problems[0]);
}

/** A checkpoint at every distinct choice in the story. */
function checkpoints(story) {
  const found = [], seen = new Set(), stack = [story.state.toJson()];
  while (stack.length && found.length < MAX_CHECKPOINTS) {
    story.state.LoadJson(stack.pop());
    run(story);
    if (story.currentChoices.length === 0) continue;
    const key = story.currentChoices.map((c) => c.sourcePath).join(",");
    if (seen.has(key)) continue;
    seen.add(key);
    const here = story.state.toJson();
    found.push({ ink: here, knot: knotOf(story.currentChoices[0].sourcePath) });
    for (let i = story.currentChoices.length - 1; i >= 0; i--) {
      story.state.LoadJson(here);
      story.ChooseChoiceIndex(i);
      stack.push(story.state.toJson());
    }
  }
  return found;
}

const root = execFileSync("git", ["rev-parse", "--show-toplevel"], { encoding: "utf8" }).trim();
const current = prepare(new Story(compileStory().json));
const fresh = current.state.toJson();
let lost = 0;

for (const ref of refs) {
  const dir = mkdtempSync(join(tmpdir(), "save-check-"));
  try {
    const tar = execFileSync("git", ["archive", ref, "story"], { cwd: root, maxBuffer: 1 << 28 });
    execFileSync("tar", ["-x", "-C", dir], { input: tar });
    const old = prepare(new Story(compileStory(join(dir, "story")).json));
    let exact = 0, scene = 0;
    const gone = new Map();
    for (const cp of checkpoints(old)) {
      try {
        current.state.LoadJson(cp.ink);
        probe(current);
        exact++;
        continue;
      } catch { /* falls back, as restore does */ }
      current.state.LoadJson(fresh);
      try {
        current.ChoosePathString(cp.knot);
        scene++;
      } catch {
        gone.set(cp.knot, (gone.get(cp.knot) ?? 0) + 1);
      }
    }
    const start = [...gone.values()].reduce((a, b) => a + b, 0);
    lost += start;
    console.log(`${ref}: ${exact + scene + start} saves | load exactly ${exact} | restart their scene ${scene} | very start ${start}`);
    for (const [knot, n] of gone) console.log(`  knot "${knot}" is gone (${n} saves)`);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

if (lost > 0) process.exit(1);
