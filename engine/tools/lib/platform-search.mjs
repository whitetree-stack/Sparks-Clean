// Searches a platformer map with the game's own moves (src/minigames/platformer/physics.ts): from every place the hero
// can stand, it tries walks, walk-offs, drops through planks, and jumps of every run-up, hold length and steer, with
// wall kicks (zigzag and same-wall) and ledge grabs. Used by climb-test.mjs and skybridge-test.mjs.
import { newBody, step, TILE } from "../../src/minigames/platformer/physics.ts";

const DT = 1 / 60;
const clone = (b) => ({ ...b, corner: { ...b.corner }, standing: [] });
const pad = (x = 0) => ({ x, up: false, down: false, jump: false, jumpHeld: false });

/** Runs a policy until the hero stands again (or hangs and climbs, which ends standing). */
export function play(grid, from, policy, watch) {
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

export const POLICIES = policies();


/**
 * Every standing spot reachable from `from`. `watch(b)` sees each frame of every move; `done()` ends early; `more(b)`
 * may add spots a move can't find by itself (a ride on a moving plank).
 */
export function search(grid, from, { watch = () => {}, done = () => false, more = () => [] } = {}) {
  const start = newBody(from.x, from.y);
  start.mode = "ground";
  const key = (b) => `${Math.round(b.x / 6)},${Math.round(b.y)}`;
  const seen = new Set([key(start)]);
  const queue = [start];
  const add = (b) => {
    const k = key(b);
    if (seen.has(k)) return;
    seen.add(k);
    queue.push(b);
  };
  while (queue.length && !done()) {
    const b = queue.shift();
    for (const policy of POLICIES) {
      const end = play(grid, b, policy, watch);
      if (end) add(end);
    }
    for (const m of more(b)) {
      const nb = clone(b);
      Object.assign(nb, m, { mode: "ground", vx: 0, vy: 0 });
      add(nb);
    }
  }
  return seen;
}

/** Prints the map with reached standing spots marked 'o'. */
export function showMap(rows, seen) {
  const out = rows.map((r) => [...r]);
  for (const k of seen) {
    const [qx, y] = k.split(",").map(Number);
    const cy = Math.round(y / TILE) - 1, cx = Math.floor((qx * 6) / TILE);
    if (out[cy] && out[cy][cx] === ".") out[cy][cx] = "o";
  }
  console.log(out.map((r, i) => `${String(i).padStart(3)} ${r.join("")}`).join("\n"));
}
