// Plays every Skybridge Crossing stretch with the game's own moves to prove all three beacon shards and the beacon gate
// can be reached from the start without falling. Moving planks are stood in for by planks at both ends of their track,
// with a ride from one end to the other. Light planks count as always there and wind as calm: both come and go, so
// the player can wait. Then it plays each stretch again in real time (lib/sky-timed.mjs), with the planks, lights and
// gusts moving as they do in the game. Critters are left out: they can be dodged or shooed. The extra stretches also
// have to be tidy (lib/sky-lint.mjs). Stretches are shared out over the processor's cores. Run from engine/.
// Flags: --verbose, --map (prints each map with the reached standing spots), or a stretch number from 0.
import os from "os";
import { isMainThread, parentPort, Worker } from "worker_threads";
import { Cell, TILE } from "../src/minigames/platformer/physics.ts";
import { parse, STRETCHES, STORY_STRETCHES } from "../src/minigames/games/skybridgeLevels.ts";
import { search, showMap } from "./lib/platform-search.mjs";
import { lint } from "./lib/sky-lint.mjs";
import { timed } from "./lib/sky-timed.mjs";

const verbose = process.argv.includes("--verbose");
const only = process.argv.find((a) => /^\d+$/.test(a));

/** What every map needs: three shards, a start, a gate, and rows of one length. */
function shape(stretch) {
  const L = parse(stretch.rows), bad = [];
  if (L.shards.length !== 3) bad.push(`${L.shards.length} shards (want 3)`);
  if (!L.gate.x) bad.push("no beacon gate");
  if (!L.start.x) bad.push("no start");
  if (stretch.rows.some((r) => r.length !== L.grid.w)) bad.push("rows of different lengths");
  return { bad, spots: 0 };
}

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
  bad.push(...shape(stretch).bad);
  if (!gate) bad.push("the beacon gate can't be reached");
  L.shards.forEach((s, i) => { if (!got.has(i)) bad.push(`shard ${i + 1} (column ${Math.floor(s.x / TILE)}) can't be reached`); });
  if (process.argv.includes("--map")) showMap(stretch.rows, seen);
  return { bad, spots: seen.size };
}

function judge(i) {
  // the still search is for the story's four, where the clock makes the difference; real time proves the rest by itself
  const s = STRETCHES[i], t0 = Date.now(), { bad, spots } = i < STORY_STRETCHES || only !== undefined ? check(s) : shape(s);
  if (i >= STORY_STRETCHES) for (const p of lint(s.rows)) bad.push(`row ${p.y}, column ${p.x}: ${p.why}`);
  const run = bad.length ? { ok: true, secs: 0 } : timed(s);
  if (!run.ok) bad.push(`can't be played in real time: stuck on the way to column ${run.at}`);
  return { i, bad, note: `${spots ? `${spots} places searched, ` : ""}played in ${Math.round(run.secs)} s, ${Date.now() - t0} ms` };
}

if (!isMainThread) {
  parentPort.on("message", (i) => parentPort.postMessage(judge(i)));
} else {
  const todo = STRETCHES.map((_, i) => i).filter((i) => only === undefined || +only === i), results = [];
  const count = todo.length;
  await new Promise((done, fail) => {
    for (let n = Math.min(count, os.cpus().length); n--; ) {
      const w = new Worker(new URL(import.meta.url), { argv: process.argv.slice(2) });
      const next = () => (todo.length ? w.postMessage(todo.shift()) : void w.terminate());
      w.on("error", fail);
      w.on("message", (r) => { results.push(r); next(); if (results.length === count) done(); });
      next();
    }
  });
  let problems = 0;
  for (const { i, bad, note } of results.sort((a, b) => a.i - b.i)) {
    if (verbose) console.log(`  ${i + 1} ${STRETCHES[i].name}: ${note}`);
    for (const why of bad) { problems++; console.error(`  ${i + 1} ${STRETCHES[i].name}: ${why}`); }
  }
  if (STORY_STRETCHES !== 4) { problems++; console.error("  the story plays the first 4 stretches"); }
  if (new Set(STRETCHES.map((s) => s.name)).size !== STRETCHES.length) { problems++; console.error("  two stretches share a name"); }
  if (problems) { console.error(`skybridge-test: ${problems} problem(s)`); process.exit(1); }
  console.log(`skybridge-test: ${count} stretches, every shard and the gate reachable, in real time too`);
}
