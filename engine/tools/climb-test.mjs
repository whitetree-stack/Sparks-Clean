// Plays every Climb stretch with the game's own moves (src/minigames/platformer/physics.ts) to prove the way out at the
// top and the light shard can both be reached from the start, without touching thorns. The search is in
// lib/platform-search.mjs. Spiders and falling scrap are left out: they can be dodged or shooed. Run from engine/.
// Flags: --verbose, --map (prints each map with the reached standing spots), or a stretch number from 0.
import { TILE } from "../src/minigames/platformer/physics.ts";
import { parse, STRETCHES, STORY_STRETCHES } from "../src/minigames/games/climbLevels.ts";
import { search, showMap } from "./lib/platform-search.mjs";

const verbose = process.argv.includes("--verbose");
const only = process.argv.find((a) => /^\d+$/.test(a));

function check(stretch) {
  const L = parse(stretch.rows);
  let out = false, shard = !L.shard, highest = L.start.y;
  const watch = (b) => {
    if (b.y <= L.exitY) out = true;
    if (L.shard && Math.abs(b.x - L.shard.x) < 12 && b.y >= L.shard.y - 4 && b.y - 30 <= L.shard.y + 4) shard = true;
    highest = Math.min(highest, b.y);
  };
  const seen = search(L.grid, L.start, { watch, done: () => out && shard });
  const bad = [];
  if (!out) bad.push(`the top can't be reached (highest standing feet: row ${Math.floor(highest / TILE)})`);
  if (!shard) bad.push("the shard can't be reached");
  if (stretch.rows.some((r) => r.length !== L.grid.w)) bad.push("rows of different lengths");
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
if (problems) { console.error(`climb-test: ${problems} problem(s)`); process.exit(1); }
console.log(`climb-test: ${STRETCHES.length} stretches, each top and shard reachable`);
