// Plays a Skybridge stretch against the clock, the way it really runs: light planks fade on their beat, planks slide
// and lift, cracked planks fall away under the feet and gusts push. Goes for the shards from left to right, then the
// gate, always trying the most promising footing first, and waiting where that helps. The still search
// (platform-search.mjs) proves every spot can be reached; this proves the timings can be met too, without the double
// jump. Critters are left out: they can be dodged or shooed.
import { crumblesUnder, newBody, step, TILE, Cell } from "../../src/minigames/platformer/physics.ts";
import { BEAT, moverAt, parse, windAt } from "../../src/minigames/games/skybridgeLevels.ts";
import { POLICIES } from "./platform-search.mjs";

const DT = 1 / 60;
const NONE = { x: 0, up: false, down: false, jump: false, jumpHeld: false };
const clone = (b) => ({ ...b, corner: { ...b.corner }, standing: [] });

function world(stretch) {
  const L = parse(stretch.rows), g = L.grid;
  const runs = (cell) => {
    const out = [];
    for (let y = 0; y < g.h; y++)
      for (let x = 0; x < g.w; x++) {
        if (g.cells[y * g.w + x] !== cell) continue;
        let e = x;
        while (e + 1 < g.w && g.cells[y * g.w + e + 1] === cell) e++;
        out.push({ y, x0: x, x1: e, cells: Array.from({ length: e - x + 1 }, (_, i) => y * g.w + x + i) });
        x = e;
      }
    return out;
  };
  const ghosts = runs(Cell.Ghost), cracked = runs(Cell.Cracked), crackOf = new Map();
  cracked.forEach((f, i) => f.cells.forEach((c) => crackOf.set(c, i)));
  g.movers = L.tracks.map((t) => ({ x: t.x, y: t.y, w: t.w, dx: 0, dy: 0 }));
  /** Sets the world to time `t`, with cracked planks as in `cr` (seconds stood on; -1 whole). */
  const set = (t, cr) => {
    g.gone.clear();
    for (const f of ghosts) if (!BEAT.on(t, f.x0)) for (const c of f.cells) g.gone.set(c, 1);
    cr.forEach((s, i) => { if (s >= 0.45) for (const c of cracked[i].cells) g.gone.set(c, 1); });
    L.tracks.forEach((tr, i) => {
      const m = g.movers[i], now = moverAt(tr, t), was = moverAt(tr, t - DT);
      m.x = now.x; m.y = now.y; m.dx = now.x - was.x; m.dy = now.y - was.y;
    });
  };
  /** Runs `policy` (or waits `frames`) from a state; returns the state he next stands in, or null if he falls. */
  const run = (from, policy, frames, watch) => {
    const b = clone(from.b), memo = {}, cr = from.cr.slice();
    const pads = [];
    let t = from.t, air = false;
    for (let f = 0; f < (frames ?? 600); f++) {
      t += DT;
      set(t, cr);
      const pad = policy ? policy(f, b, memo) : NONE;
      pads.push({ ...pad });
      if (step(g, b, pad, DT, windAt(stretch.wind, b.x, t))) return null;
      const under = new Set(crumblesUnder(g, b).map((c) => crackOf.get(c)));
      for (let i = 0; i < cr.length; i++) if (cr[i] >= 0 || under.has(i)) { cr[i] = Math.max(0, cr[i]) + DT; if (cr[i] > 4) cr[i] = -1; }
      watch(b);
      if (b.y > g.h * TILE + 8) return null;
      if (b.mode !== "ground") air = true;
      else if (policy && (air || policy.walk) && (air || f > 26)) break;
      if (!policy && b.mode !== "ground") return null;
    }
    return b.mode === "ground" ? { b, t, cr, pads, prev: from } : null;
  };
  return { L, g, run, fresh: () => cracked.map(() => -1) };
}

/** Can the shards and the gate be had in real time? Returns how long it took and the pad, frame by frame. */
export function timed(stretch, limit = 2500) {
  const { L, g, run, fresh } = world(stretch);
  const b0 = newBody(L.start.x, L.start.y);
  b0.mode = "ground";
  let from = { b: b0, t: 0, cr: fresh() };
  const got = new Set();
  let gate = false;
  const watch = (b) => {
    L.shards.forEach((s, i) => { if (Math.abs(b.x - s.x) < 12 && b.y >= s.y - 4 && b.y - 30 <= s.y + 4) got.add(i); });
    if (Math.abs(b.x - L.gate.x) < 10 && Math.abs(b.y - L.gate.y) < 2) gate = true;
  };
  const targets = [...L.shards.map((s, i) => ({ x: s.x, y: s.y, done: () => got.has(i) })).sort((a, b) => a.x - b.x), { ...L.gate, done: () => gate }];
  for (const target of targets) {
    if (target.done()) continue;
    const visits = new Map(), open = [];
    const add = (s) => {
      const spot = `${Math.round(s.b.x / 10)},${Math.round(s.b.y / 8)}`, when = `${spot}@${Math.floor(s.t) % 12}`;
      if (visits.has(when)) return;
      const n = visits.get(spot) ?? 0;
      visits.set(when, 1);
      visits.set(spot, n + 1);
      open.push({ s, p: Math.abs(s.b.x - target.x) + 0.8 * Math.abs(s.b.y - target.y) + n * 14 });
    };
    add(from);
    let found = null;
    for (let n = 0; n < limit && open.length && !found; n++) {
      let best = 0;
      for (let i = 1; i < open.length; i++) if (open[i].p < open[best].p) best = i;
      const { s } = open.splice(best, 1)[0];
      for (const policy of POLICIES) {
        const had = [...got];
        const end = run(s, policy, null, watch);
        if (target.done()) {
          if (end) { found = end; break; }
          // touched it but fell after: not good enough
          got.clear(); had.forEach((i) => got.add(i)); gate = false;
          continue;
        }
        got.clear(); had.forEach((i) => got.add(i));
        if (end) add(end);
      }
      if (!found) for (const f of [20, 50, 130, 330]) { const w = run(s, null, f, watch); if (w) add(w); }
    }
    if (!found) return { ok: false, at: Math.floor(target.x / TILE) };
    from = found;
  }
  const pads = [];
  for (let s = from; s.prev; s = s.prev) pads.unshift(s.pads);
  return { ok: true, secs: from.t, pads: pads.flat() };
}
