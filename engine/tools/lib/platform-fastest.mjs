// The fastest run through a platformer map with the moves lib/platform-search.mjs knows, as the pad pressed each frame.
// climb-gen.mjs uses it to see how long a stretch takes; the pads can also be replayed in the real game to film it.
import { newBody, step, TILE, P } from "../../src/minigames/platformer/physics.ts";
import { POLICIES } from "./platform-search.mjs";

const DT = 1 / 60;
const clone = (b) => ({ ...b, corner: { ...b.corner }, standing: [] });
/** A frame's pad in one number: left 1, right 2, up 4, down 8, A held 16, A just pressed 32. */
const bits = (p) => (p.x < 0 ? 1 : 0) | (p.x > 0 ? 2 : 0) | (p.up ? 4 : 0) | (p.down ? 8 : 0) | (p.jumpHeld || p.jump ? 16 : 0) | (p.jump ? 32 : 0);

/** One move, until he stands again; `hit(b)` marks the goal, and `stop` ends the move there. */
function run(grid, from, policy, hit, stop) {
  const b = clone(from), pads = [], memo = {};
  let air = false, got = false;
  for (let f = 0; f < 400; f++) {
    const p = policy(f, b, memo);
    pads.push(bits(p));
    if (step(grid, b, p, DT)) return null;
    if (hit(b)) { got = true; if (stop) return { b, pads, got }; }
    if (b.mode !== "ground") air = true;
    else if ((air || policy.walk) && f > 0) return { b, pads, got };
    if (b.y > grid.h * TILE) return null;
  }
  return null;
}

/** Quickest way from standing at `start` to `hit`, trying the soonest-reached places first. */
function fastest(grid, start, hit, stop) {
  const key = (b) => `${Math.round(b.x / 6)},${Math.round(b.y)}`;
  const best = new Map([[key(start), 0]]);
  // a heap, soonest on top
  const heap = [];
  const push = (n) => {
    let i = heap.push(n) - 1;
    while (i) { const up = (i - 1) >> 1; if (heap[up].t <= n.t) break; heap[i] = heap[up]; i = up; }
    heap[i] = n;
  };
  const pop = () => {
    const top = heap[0], n = heap.pop();
    for (let i = 0; heap.length; ) {
      let c = 2 * i + 1;
      if (c + 1 < heap.length && heap[c + 1].t < heap[c].t) c++;
      if (c >= heap.length || heap[c].t >= n.t) { heap[i] = n; break; }
      heap[i] = heap[c];
      i = c;
    }
    return top;
  };
  push({ b: start, t: 0, prev: null, pads: [] });
  while (heap.length) {
    const n = pop();
    if (n.goal) {
      const parts = [];
      for (let k = n; k; k = k.prev) parts.unshift(k.pads);
      return { b: n.b, pads: parts.flat() };
    }
    if (n.t > (best.get(key(n.b)) ?? Infinity)) continue;
    for (const policy of POLICIES) {
      const r = run(grid, n.b, policy, hit, stop);
      // A has to be let go before it can be pressed again
      if (!r || (n.pads.at(-1) & 16 && r.pads[0] & 16)) continue;
      const t = n.t + r.pads.length, k = key(r.b);
      if (r.got) push({ b: r.b, t, prev: n, pads: r.pads, goal: true });
      else if (t < (best.get(k) ?? Infinity)) { best.set(k, t); push({ b: r.b, t, prev: n, pads: r.pads }); }
    }
  }
  return null;
}

/** Start, then the shard, then the top (`L` from climbLevels' `parse`). The pads frame by frame, or null. */
export function fastestRun(L) {
  const start = newBody(L.start.x, L.start.y);
  start.mode = "ground";
  const shard = fastest(L.grid, start, (b) => Math.abs(b.x - L.shard.x) < 11 && L.shard.y > b.y - P.h - 3 && L.shard.y < b.y + 3, false);
  const top = shard && fastest(L.grid, shard.b, (b) => b.y <= L.exitY, true);
  return top && [...shard.pads, ...top.pads];
}
