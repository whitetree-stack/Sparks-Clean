// Plays every Skybridge Crossing stretch with the game's own moves to prove all three beacon shards and the beacon gate
// can be reached from the start without falling. Moving planks are stood in for by planks at both ends of their track,
// with a ride from one end to the other. Light planks count as always there and wind as calm: both come and go, so
// the player can wait. Shadows are left out: they can be dodged or shooed. Run from engine/.
// Flags: --verbose, --map (prints each map with the reached standing spots), or a stretch number from 0.
import { Cell, TILE } from "../src/minigames/platformer/physics.ts";
import { parse, STRETCHES, STORY_STRETCHES } from "../src/minigames/games/skybridgeLevels.ts";
import { search, showMap } from "./lib/platform-search.mjs";

const verbose = process.argv.includes("--verbose");
const only = process.argv.find((a) => /^\d+$/.test(a));

function check(stretch) {
  const L = parse(stretch.rows);
  const grid = { ...L.grid, cells: L.grid.cells.slice(), movers: [], gone: new Map() };
  const ends = L.tracks.map((t) => {
    const a = t.axis === "x" ? { x: t.lo, y: t.y } : { x: t.x, y: t.lo };
    const b = t.axis === "x" ? { x: t.hi, y: t.y } : { x: t.x, y: t.hi };
    for (const e of [a, b]) for (let x = e.x; x < e.x + t.w; x += TILE) grid.cells[(e.y / TILE) * grid.w + x / TILE] = Cell.Plank;
    return { a, b, w: t.w };
  });
  const got = new Set();
  let gate = false;
  const watch = (b) => {
    L.shards.forEach((s, i) => { if (Math.abs(b.x - s.x) < 12 && b.y >= s.y - 4 && b.y - 30 <= s.y + 4) got.add(i); });
    if (Math.abs(b.x - L.gate.x) < 10 && Math.abs(b.y - L.gate.y) < 2) gate = true;
  };
  const more = (b) => {
    const out = [];
    for (const { a, b: e, w } of ends) {
      for (const [p, q] of [[a, e], [e, a]]) if (Math.abs(b.y - p.y) < 0.5 && b.x > p.x && b.x < p.x + w) out.push({ x: b.x - p.x + q.x, y: q.y });
    }
    return out;
  };
  const seen = search(grid, L.start, { watch, more, done: () => gate && got.size === L.shards.length });
  const bad = [];
  if (L.shards.length !== 3) bad.push(`${L.shards.length} shards (want 3)`);
  if (!L.gate.x) bad.push("no beacon gate");
  if (!gate) bad.push("the beacon gate can't be reached");
  L.shards.forEach((s, i) => { if (!got.has(i)) bad.push(`shard ${i + 1} (column ${Math.floor(s.x / TILE)}) can't be reached`); });
  if (stretch.rows.some((r) => r.length !== grid.w)) bad.push("rows of different lengths");
  if (process.argv.includes("--map")) showMap(stretch.rows, seen);
  return { bad, spots: seen.size };
}

let problems = 0;
STRETCHES.forEach((s, i) => {
  if (only !== undefined && +only !== i) return;
  const t0 = Date.now();
  const { bad, spots } = check(s);
  if (verbose) console.log(`  ${i + 1} ${s.name}: ${spots} places searched, ${Date.now() - t0} ms`);
  for (const why of bad) { problems++; console.error(`  ${s.name}: ${why}`); }
});
if (STORY_STRETCHES > STRETCHES.length) { problems++; console.error("  more story stretches than stretches"); }
if (problems) { console.error(`skybridge-test: ${problems} problem(s)`); process.exit(1); }
console.log(`skybridge-test: ${STRETCHES.length} stretches, every shard and the gate reachable`);
