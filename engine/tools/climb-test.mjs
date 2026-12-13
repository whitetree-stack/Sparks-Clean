// Plays every Climb stretch with the game's own moves (src/minigames/platformer/physics.ts) to prove the way out at the
// top and the light shard can both be reached from the start, without touching thorns. It searches from every place
// the hero can stand: walks, jumps of every length with every steer, wall kicks (zigzag and same-wall), ledge grabs
// and drops through planks. Spiders and falling scrap are left out: they can be dodged or shooed. Run from engine/.
import { newBody, step, TILE } from "../src/minigames/platformer/physics.ts";
import { parse, STRETCHES, STORY_STRETCHES } from "../src/minigames/games/climbLevels.ts";

const DT = 1 / 60;
const verbose = process.argv.includes("--verbose");
const only = process.argv.find((a) => /^\d+$/.test(a));

const clone = (b) => ({ ...b, corner: { ...b.corner }, standing: [] });
const pad = (x = 0) => ({ x, up: false, down: false, jump: false, jumpHeld: false });

/** Runs a policy until the hero stands again (or hangs and climbs, which ends standing). */
function play(grid, from, policy, watch) {
  const b = clone(from);
  let air = false;
  const memo = {};
  for (let f = 0; f < 720; f++) {
    const p = policy(f, b, memo);
    if (step(grid, b, p, DT)) return null;
    watch(b);
    if (b.mode !== "ground") air = true;
    else if (air || policy.walk) return f > 0 ? b : null;
    if (b.y > grid.h * TILE) return null;
  }
  return b.mode === "ground" ? b : null;
}

function policies() {
  const out = [];
  // walks along the ground
  for (const d of [-1, 1]) for (const n of [6, 14, 28]) {
    const p = (f) => pad(f < n ? d : 0);
    p.walk = true;
    out.push(p);
  }
  // walk off an edge
  for (const d of [-1, 1]) out.push((f) => pad(d));
  // drop through a plank
  for (const d of [-1, 0, 1]) out.push((f) => { const p = pad(f < 2 ? 0 : d); if (f === 0) { p.down = true; p.jump = p.jumpHeld = true; } else p.down = f < 4; return p; });
  // jumps: run-up, how long A is held, how to steer, and what to do on walls
  for (const d of [-1, 0, 1]) for (const run of d ? [0, 6, 14, 26] : [0]) for (const hold of [7, 60]) for (const steer of ["with", "none", "back", "late"]) for (const kick of ["none", "zig", "same"]) {
    if (!d && steer !== "with" && steer !== "none") continue;
    out.push((f, b, m) => {
      if (f < run) return pad(d);
      const g = f - run;
      const p = pad();
      if (g === 0) { p.jump = p.jumpHeld = true; m.jumpAt = 0; m.dir = d; }
      if (b.mode === "hang") { p.up = true; return p; }
      if (b.mode === "wall" && kick !== "none" && b.t > 2 / 60 && g - (m.jumpAt ?? 0) > 4) {
        p.jump = true;
        m.jumpAt = g;
        m.dir = kick === "zig" ? -b.wallSide : b.wallSide;
      }
      p.jumpHeld = p.jump || g - (m.jumpAt ?? 0) < hold;
      const dir = m.dir ?? d;
      if (m.jumpAt > 0) p.x = dir;
      else if (steer === "with") p.x = d;
      else if (steer === "back") p.x = g < 10 ? d : -d;
      else if (steer === "late") p.x = b.vy < 0 ? 0 : d;
      else p.x = 0;
      return p;
    });
  }
  return out;
}

const POLICIES = policies();

function check(stretch) {
  const L = parse(stretch.rows);
  const grid = L.grid;
  const start = newBody(L.start.x, L.start.y);
  start.mode = "ground";
  const key = (b) => `${Math.round(b.x / 6)},${Math.round(b.y)}`;
  const seen = new Set([key(start)]);
  const queue = [start];
  let out = false, shard = !L.shard, highest = start.y;
  const watch = (b) => {
    if (b.y <= L.exitY) out = true;
    if (L.shard && Math.abs(b.x - L.shard.x) < 12 && b.y >= L.shard.y - 4 && b.y - 30 <= L.shard.y + 4) shard = true;
    highest = Math.min(highest, b.y);
  };
  while (queue.length && !(out && shard)) {
    const b = queue.shift();
    for (const policy of POLICIES) {
      const end = play(grid, b, policy, watch);
      if (!end) continue;
      const k = key(end);
      if (seen.has(k)) continue;
      seen.add(k);
      queue.push(end);
    }
  }
  const bad = [];
  if (!out) bad.push(`the top can't be reached (highest standing feet: row ${Math.floor(highest / TILE)})`);
  if (!shard) bad.push("the shard can't be reached");
  if (L.rows?.some?.((r) => r.length !== grid.w) || stretch.rows.some((r) => r.length !== grid.w)) bad.push("rows of different lengths");
  if (process.argv.includes("--map")) {
    const rows = stretch.rows.map((r) => [...r]);
    for (const k of seen) { const [qx, y] = k.split(",").map(Number); const cy = Math.round(y / TILE) - 1, cx = Math.floor((qx * 6) / TILE); if (rows[cy] && rows[cy][cx] === ".") rows[cy][cx] = "o"; }
    console.log(rows.map((r, i) => `${String(i).padStart(3)} ${r.join("")}`).join("\n"));
  }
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
