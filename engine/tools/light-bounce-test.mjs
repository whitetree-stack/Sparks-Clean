// Checks every Light Bounce garden: it isn't solved before the first turn, and its stored solution really blooms every
// flower in exactly par turns. With --full it also searches each garden to prove no shorter solution exists (slow:
// about a minute). Run from engine/.
import * as L from "../src/minigames/games/lightBounceBoard.ts";
import { GARDENS, STORY_GARDENS } from "../src/minigames/games/lightBounceLevels.ts";

const full = process.argv.includes("--full");
let bad = 0;
const fail = (g, why) => { bad++; console.error(`  ${g.name}: ${why}`); };
GARDENS.forEach((g) => {
  const b = L.parse(g.rows);
  if (g.rows.some((r) => r.length !== b.w)) fail(g, "rows of different lengths");
  const start = L.settle(b, L.startState(b));
  if (L.solved(b, start)) fail(g, "solved before the first turn");
  const s = L.cloneState(start);
  for (const i of g.solution) {
    if (!L.turnable(b, s, i)) { fail(g, `solution turns cell ${i}, which can't be turned then`); return; }
    s.slash[i] = !s.slash[i];
    L.settle(b, s);
  }
  if (!L.solved(b, s)) fail(g, "stored solution doesn't bloom every flower");
  if (g.solution.length !== g.par) fail(g, `solution is ${g.solution.length} turns but par is ${g.par}`);
  if (full) {
    const best = L.solve(b, L.startState(b), 400000);
    if (!best || best.turns !== g.par) fail(g, `the fewest turns is ${best?.turns}, not ${g.par}`);
  }
});
if (STORY_GARDENS > GARDENS.length) { bad++; console.error("  more story gardens than gardens"); }
if (bad) { console.error(`light-bounce-test: ${bad} problem(s)`); process.exit(1); }
console.log(`light-bounce-test: ${GARDENS.length} gardens, all solutions check out${full ? " and are the shortest" : ""}`);
