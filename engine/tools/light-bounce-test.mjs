// Checks every Light Bounce garden: it can be solved, it isn't solved before the first turn, and how many turns the
// best solution takes (par, for the stars). Run from engine/: node tools/light-bounce-test.mjs [-v]
import * as L from "../src/minigames/games/lightBounceBoard.ts";
import { GARDENS } from "../src/minigames/games/lightBounceLevels.ts";

const verbose = process.argv.includes("-v");
let bad = 0;
GARDENS.forEach((g, n) => {
  const b = L.parse(g.rows);
  const start = L.startState(b);
  const settled = L.settle(b, L.cloneState(start));
  const sol = L.solve(b, start);
  const turnables = b.cells.filter((_, i) => L.turnable(b, start, i)).length;
  const problem = !sol ? "can't be solved" : sol.turns === 0 ? "solved before the first turn" : "";
  if (problem) bad++;
  console.log(`${n + 1}. ${g.name}: ${problem || `par ${sol.turns}`} (${L.flowers(b).length} flowers, ${turnables} prisms)`);
  if (verbose) {
    const lit = new Set(L.trace(b, settled).segments.flatMap((s) => {
      const cells = [];
      const steps = Math.round(Math.abs(s.x1 - s.x0) + Math.abs(s.y1 - s.y0));
      for (let k = 0; k <= steps; k++) cells.push(`${Math.round(s.x0 + Math.sign(s.x1 - s.x0) * k)},${Math.round(s.y0 + Math.sign(s.y1 - s.y0) * k)}`);
      return cells;
    }));
    g.rows.forEach((r, y) => console.log("   " + [...r.padEnd(b.w, ".")].map((ch, x) => (ch === "." && lit.has(`${x},${y}`) ? "*" : ch)).join("")));
  }
});
if (bad) { console.error(`light-bounce-test: ${bad} garden(s) need fixing`); process.exit(1); }
console.log("light-bounce-test: all passed");
