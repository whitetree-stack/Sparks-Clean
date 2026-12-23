// Checks the level lists of Cuckoo Chaos, Book Catch, Crystal Song and Hold the Light (cuckooHours.ts, bookShelves.ts,
// crystalVerses.ts and holdWaves.ts beside the games): the story's levels are as they were, and every level can be played and says
// what it wants in a short goal. Run from engine/.
import { SHELVES, STORY_SHELVES } from "../src/minigames/games/bookShelves.ts";
import { readSong, roundsOf, STORY_VERSES, VERSES } from "../src/minigames/games/crystalVerses.ts";
import { HOURS, STORY_HOURS } from "../src/minigames/games/cuckooHours.ts";
import { STORY_WAVES, WAVES } from "../src/minigames/games/holdWaves.ts";

const problems = [];
/** Checks for every game: the story's levels haven't changed, and the goals differ and fit the card. */
function list(game, levels, story, was, print, long = 130) {
  const now = levels.slice(0, story).map(print).join(" ");
  if (now !== was) problems.push(`${game}: the story's levels have changed: ${now}`);
  if (new Set(levels.map((l) => l.goal)).size !== levels.length) problems.push(`${game}: two levels share a goal`);
  levels.forEach((l, i) => { if (!l.goal || l.goal.length > long) problems.push(`${game} ${i + 1}: a goal of one or two short sentences, please`); });
  return (i, why) => problems.push(`${game} ${i + 1}: ${why}`);
}

const chance = (...all) => all.every((n) => n === undefined || (n >= 0 && n <= 1));

let say = list("Cuckoo Chaos", HOURS, STORY_HOURS, "8/2.3 10/2.1 12/1.9 12/2.1 14/1.9", (h) => `${h.shoo}/${h.stay}`);
HOURS.forEach((h, i) => {
  if (!chance(h.cuckoo, h.pair, h.peek, h.choir, (h.triple ?? 0) + h.pair)) say(i, "chances go from 0 to 1");
  if (h.stay < 1.3) say(i, `${h.stay} s is too quick for a six-year-old`);
  if (h.gap[0] > h.gap[1] || h.gap[0] < 0.6) say(i, "the gap between doors");
  // squirrels that turn up in a second, against how many he can shoo
  const each = 1 + h.pair + 2 * (h.triple ?? 0), rate = (each * (1 - h.cuckoo)) / ((h.gap[0] + h.gap[1]) / 2);
  if (rate > 1.4) say(i, `${rate.toFixed(2)} squirrels a second`);
  if (h.doors === 4 && (h.leftOnly || h.order === "sides" || h.order === "mirror")) say(i, "needs the left doors");
});

say = list("Book Catch", SHELVES, STORY_SHELVES, "6/140/3 8/160/4 10/165/4 10/190/6 12/180/8", (s) => `${s.need}/${s.fall}/${s.kinds}`);
SHELVES.forEach((s, i) => {
  if (s.kinds < 2 || s.kinds > 8) say(i, "there are eight runes");
  if (!chance(s.ink, s.twins, s.crowd, s.match, s.mix)) say(i, "chances go from 0 to 1");
  if (s.fall * (1 + (s.mix ?? 0)) > 300) say(i, "falls too fast to read");
  const rate = (s.match ?? 0.45) / s.every;
  if (rate > 1) say(i, `${rate.toFixed(2)} runes a second to catch`);
});

say = list("Crystal Song", VERSES, STORY_VERSES, "3-5 4-6 3-6 4-6 5-7", (v) => `${v.from}-${v.to}`);
VERSES.forEach((v, i) => {
  const rounds = roundsOf(v);
  if (rounds.length < 2 || rounds.length > 5 || rounds.some((n, j) => n <= (rounds[j - 1] ?? 0)) || rounds.at(-1) !== v.to) say(i, `rounds of ${rounds.join(", ")} notes`);
  if (v.beat < 0.3) say(i, "too fast to follow");
  if (v.tuning && v.tuning.some((n, j) => n <= (v.tuning[j - 1] ?? -99))) say(i, "the crystals sing low to high: A, X, B, Y");
  if (v.song) {
    if (readSong(v.song.notes).length !== v.to) say(i, "the last round sings the whole song");
  } else {
    if (v.to > 9) say(i, "too much to remember");
    if (v.held + v.chords > Math.floor((v.spread ? v.to : v.from) / 2)) say(i, "no room for that many long and double notes");
  }
});

say = list("Hold the Light", WAVES, STORY_WAVES, "90/0 100/1 110/2 120/3", (w) => `${w.secs}/${w.stage}`, 210);
if (WAVES.length % 4) problems.push("Hold the Light: a night has four waves");
WAVES.forEach((w, i) => {
  if (w.part !== i % 4) say(i, "out of its place in the night");
  if (i >= STORY_WAVES && (w.part === 0) !== w.picks > 0) say(i, "powers to pick at the start of a night, and only then");
  if (w.secs < 60 || w.secs > 120) say(i, `${w.secs} seconds`);
  if (w.kinds && !Object.values(w.kinds).some((n) => n > 0)) say(i, "no critters");
  if ([...(w.rings ?? []), ...(w.giants?.at ?? [])].some((at) => at <= 0 || at >= 1)) say(i, "rings and giants come during the wave");
});

if (problems.length) { for (const p of problems) console.error("  " + p); console.error(`more-levels-test: ${problems.length} problem(s)`); process.exit(1); }
console.log(`more-levels-test: ${HOURS.length} hours, ${SHELVES.length} shelves, ${VERSES.length} verses and ${WAVES.length} waves to hold`);
