// Plays every Climb stretch with the game's own moves (src/minigames/platformer/physics.ts) to prove the way out at the
// top and the light shard can both be reached from the start, without touching thorns, and that the map is tidy
// (lib/climb-lint.mjs: nothing hangs from nothing, no cramped gaps), with moss rings often enough. The search is in
// lib/platform-search.mjs. Spiders and critters are left out: they can be dodged or
// shooed, and since a shooed one never comes back, no way up may need one to bounce on. Run from engine/.
// Flags: --verbose, --map (prints each map with the reached standing spots), or a stretch number from 0.
import { TILE } from "../src/minigames/platformer/physics.ts";
import { parse, STRETCHES, STORY_STRETCHES } from "../src/minigames/games/climbLevels.ts";
import { search, showMap } from "./lib/platform-search.mjs";
import { lint } from "./lib/climb-lint.mjs";
import { Worker, isMainThread, parentPort, workerData } from "node:worker_threads";
import { availableParallelism } from "node:os";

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
  // out of hearts, he wakes at the last moss ring: no more than this many rows to climb again
  const wakes = [L.start.y, ...L.checkpoints.map((k) => k.y), L.exitY].sort((a, b) => a - b);
  const far = Math.max(...wakes.slice(1).map((y, i) => (y - wakes[i]) / TILE));
  if (far > 40) bad.push(`${far} rows with no moss ring`);
  for (const p of lint(stretch.rows)) bad.push(`row ${p.y}, column ${p.x}: ${p.why}`);
  if (process.argv.includes("--map")) showMap(stretch.rows, seen);
  return { bad, spots: seen.size };
}

// The stretches are shared out among worker threads (there are 50, and each search takes a second or three).
if (!isMainThread) {
  const out = [];
  for (const i of workerData) {
    const t0 = Date.now();
    const { bad, spots } = check(STRETCHES[i]);
    out.push({ i, bad, line: `  ${i + 1} ${STRETCHES[i].name}: ${spots} places searched, ${Date.now() - t0} ms` });
  }
  parentPort.postMessage(out);
} else {
  const todo = STRETCHES.map((_, i) => i).filter((i) => only === undefined || +only === i);
  const n = Math.max(1, Math.min(availableParallelism(), todo.length, 8));
  const parts = Array.from({ length: n }, (_, k) => todo.filter((_, j) => j % n === k));
  const results = (await Promise.all(parts.map((part) => new Promise((res, rej) => {
    const w = new Worker(new URL(import.meta.url), { workerData: part, argv: process.argv.slice(2), execArgv: process.execArgv });
    w.on("message", res);
    w.on("error", rej);
  })))).flat().sort((a, b) => a.i - b.i);
  let problems = 0;
  for (const r of results) {
    if (verbose) console.log(r.line);
    for (const why of r.bad) { problems++; console.error(`  ${STRETCHES[r.i].name}: ${why}`); }
  }
  if (STORY_STRETCHES > STRETCHES.length) { problems++; console.error("  more story stretches than stretches"); }
  if (problems) { console.error(`climb-test: ${problems} problem(s)`); process.exit(1); }
  console.log(`climb-test: ${STRETCHES.length} stretches, each top and shard reachable, all tidy`);
}
