// Checks every Gear Fit wall: the fixed gears don't touch, the clocks aren't turning before a gear is hung, and the
// stored answer hangs each gear where it fits, from the tray, to set every clock turning in exactly par gears. With
// --full it also searches each wall to prove no answer uses fewer gears. Run from engine/.
import * as G from "../src/minigames/games/gearFitBoard.ts";
import { BOARDS, STORY_BOARDS } from "../src/minigames/games/gearFitLevels.ts";

const full = process.argv.includes("--full");
let bad = 0;
const fail = (b, why) => { bad++; console.error(`  ${b.name}: ${why}`); };
BOARDS.forEach((b) => {
  const fixed = G.fixedGears(b);
  for (let i = 0; i < fixed.length; i++)
    for (let j = i + 1; j < fixed.length; j++)
      if (G.relation(fixed[i].peg, fixed[i].size, fixed[j].peg, fixed[j].size) !== "free") fail(b, `fixed gears on pegs ${fixed[i].peg} and ${fixed[j].peg} touch`);
  if (G.solved(b, fixed)) fail(b, "a clock turns before any gear is hung");
  const tray = (b.tray ?? [99, 99, 99]).slice();
  const placed = [];
  for (const [peg, z] of b.solution) {
    const gears = G.placedGears(b, placed);
    if (!G.fits(b, gears, peg, z)) { fail(b, `the answer's gear on peg ${peg} doesn't fit`); return; }
    if (--tray[z] < 0) { fail(b, `the answer uses more ${G.SIZE_NAME[z]} gears than the tray holds`); return; }
    placed.push([peg, z]);
  }
  if (!G.solved(b, G.placedGears(b, placed))) fail(b, "the stored answer doesn't set every clock turning");
  if (b.solution.length !== b.par) fail(b, `the answer is ${b.solution.length} gears but par is ${b.par}`);
  if (full) {
    const best = G.solve(b, 3000000, b.par);
    if (!best || best.par !== b.par) fail(b, `the fewest gears is ${best?.par}, not ${b.par}`);
  }
});
if (STORY_BOARDS > BOARDS.length) { bad++; console.error("  more story walls than walls"); }
if (bad) { console.error(`gear-fit-test: ${bad} problem(s)`); process.exit(1); }
console.log(`gear-fit-test: ${BOARDS.length} walls, all answers check out${full ? " and are the shortest" : ""}`);
