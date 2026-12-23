// Checks Vine Blaster's list of waves (src/minigames/games/vineWaves.ts): the story's five are as they were, every
// wave has something in it and room to play, and names aren't used twice. Run from engine/.
import { STORY_WAVES, WAVES } from "../src/minigames/games/vineWaves.ts";

const KINDS = ["vine", "tendril", "spitter", "old", "heart"];
const problems = [];
const count = (w) => KINDS.reduce((n, k) => n + (w[k] ?? 0), 0);
if (STORY_WAVES !== 5) problems.push("the story plays the first 5 waves");
const story = WAVES.slice(0, STORY_WAVES).map(count).join(" ");
if (story !== "6 9 13 14 10") problems.push(`the story's waves have changed size: ${story}`);
if (new Set(WAVES.map((w) => w.name)).size !== WAVES.length) problems.push("two waves share a name");
WAVES.forEach((w, i) => {
  const say = (why) => problems.push(`${i + 1} ${w.name}: ${why}`), n = count(w), pack = w.pack ?? 1;
  if (n < 6 || n > 40) say(`${n} vines`);
  if (!w.goal || w.goal.length > 110) say("a goal of one or two short sentences, please");
  if (pack > w.at) say("a pack bigger than the most at once");
  if (n % pack) say(`${n} vines don't make whole packs of ${pack}`);
  if (w.spread && (!w.from || w.from.length > pack)) say("a pack too small to come from all its sides");
  if ((w.heart ?? 0) && w.creep > 40) say("hearts creep too fast to learn from");
});
if (problems.length) { for (const p of problems) console.error("  " + p); console.error(`vine-blaster-test: ${problems.length} problem(s)`); process.exit(1); }
console.log(`vine-blaster-test: ${WAVES.length} waves, ${STORY_WAVES} in the story`);
