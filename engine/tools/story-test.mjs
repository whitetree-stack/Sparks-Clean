// Plays the story without a screen, down every branch (up to a limit), and fails if ink reports an error, a branch
// runs on without reaching a choice or an end, or no ending can be reached: part of npm test.

import assert from "node:assert/strict";
import { Story } from "inkjs";
import { compileStory, scanStory } from "./lib/story.mjs";

const { json } = compileStory();
const names = scanStory().names.map((n) => n.variable);
const MAX_STATES = 20000, MAX_LINES = 2000;

const story = new Story(json);
const problems = [];
story.onError = (message, type) => { if (type !== 1) problems.push(message); };
story.BindExternalFunction("unlocked", () => false, true);
story.BindExternalFunction("has_picture", () => true, true);
for (const variable of names) { try { story.variablesState[variable] = "Sam"; } catch { /* not declared: check.mjs reports it */ } }

let states = 0, endings = 0, lines = 0;
const seen = new Set();
const stack = [story.state.toJson()];
while (stack.length && states < MAX_STATES) {
  story.state.LoadJson(stack.pop());
  let run = 0;
  while (story.canContinue) {
    story.Continue();
    lines++;
    assert.ok(++run < MAX_LINES, `the story runs for ${MAX_LINES} lines without a choice or an end near "${story.currentText?.trim()}"`);
  }
  states++;
  if (story.currentChoices.length === 0) { endings++; continue; }
  // The same place with the same variables has been explored already.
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
assert.deepEqual(problems, [], "ink reported errors");
assert.ok(endings > 0, "no ending was reached");
console.log(`story-test: ${states} positions, ${lines} lines, ${endings} ending${endings === 1 ? "" : "s"} reached${states >= MAX_STATES ? " (stopped at the limit)" : ""}; all passed`);
