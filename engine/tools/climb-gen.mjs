// Makes the Climb's extra stretches (src/minigames/games/climbMoreLevels.ts): levels 7 to 50, after the 6 story
// stretches, ramping up in height, footing, hazards and critters. Run from engine/: node --no-warnings tools/climb-gen.mjs
//
// Each stretch is built from the floor up out of "beats" (zigzag ledges, a wall-kick shaft, a thorn run, crumbling
// steps, a plank ladder), checked against the tidiness rules (lib/climb-lint.mjs) and played with the real moves
// (lib/platform-search.mjs) until the top can be reached; a failed try starts again with the next seed. The shard goes
// on a reachable side shelf, moss rings on reachable ledges, and critters on reachable footing, introduced one kind at
// a time and then set in pairs that work together. The same seed always makes the same stretches.
//
// Every stretch is two halves (Ryan wanted them twice as long). `--upper` makes the upper halves instead
// (climbMoreUpper.ts), each to stand on its lower half's top shelf (`stack` in climbLevels.ts), and checks the joined
// map. If the lower halves are made again, make the upper ones again after them.

import fs from "fs";
import { TILE } from "../src/minigames/platformer/physics.ts";
import { parse, stack } from "../src/minigames/games/climbLevels.ts";
import { MORE_STRETCHES } from "../src/minigames/games/climbMoreLevels.ts";
import { search } from "./lib/platform-search.mjs";
import { fastestRun } from "./lib/platform-fastest.mjs";
import { lint, GAP, HEAD } from "./lib/climb-lint.mjs";

const COUNT = +(process.env.CLIMB_GEN_COUNT ?? 44), W = 30, L = 2, R = 27;
const UPPER = process.argv.includes("--upper");
const OUT = `src/minigames/games/${UPPER ? "climbMoreUpper" : "climbMoreLevels"}.ts`;

let seed = 1;
const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
const ri = (a, b) => a + Math.floor(rnd() * (b - a + 1));
const chance = (p) => rnd() < p;
const pickW = (pairs) => {
  let t = rnd() * pairs.reduce((a, [, w]) => a + w, 0);
  for (const [v, w] of pairs) if ((t -= w) <= 0) return v;
  return pairs[0][0];
};

// critters arrive one kind at a time, every 4 stretches, then everything mixes
const INTRO = ["beetle", "bat", "lurker", "spitter", "hopper", "gust"];
const LETTER = { beetle: "b", bat: "a", spitter: "p", hopper: "h", lurker: "l", gust: "g", spider: "S" };
const known = (n) => ["spider", ...INTRO.slice(0, Math.min(INTRO.length, Math.floor(n / 4) + 1))];

const NEW_GOAL = {
  beetle: "Rats scurry along their ledges. Jump on a rat's back to bounce up high!",
  bat: "Soot bats flit back and forth across the trunk. Bounce off their backs, or shoo them with B.",
  lurker: "Lurkers hide under the rock and drop when you pass below. Watch for the twitch, then dash.",
  spitter: "Cobras coil on the ledges. When one rears up, it spits a glob along the row: jump over it.",
  hopper: "Spiked slimes crouch, then leap at you. They're squishy: bounce on top, or shoo them away.",
  gust: "Gust imps puff up, then blow you sideways. Mind the edges and the thorns!",
};
const COMBO_GOAL = {
  crossfire: "Cobras on both sides take turns. Find the gap between the globs.",
  gustThorns: "A gust imp blows toward the thorns. Wait for it to stop, or jump into the wind.",
  gustBat: "The wind pushes you into a soot bat's path. Shoo the bat or the imp first.",
  lurkHop: "A slime guards the ledge under a lurker. One bounce, then go!",
  ratRun: "Rats run back and forth on the ledges. Bounce off one to skip a jump.",
  batPair: "Two soot bats cross the same gap at different heights.",
  spiderSpit: "Globs fly across a spider's thread. Wait for both to clear.",
  hopCrumble: "Slimes on crumbling rock: they'll wait for it to break under you.",
};
const PLACE = ["Rusted", "Mossy", "Whistling", "Tangled", "Hollow", "Creaking", "Gloomy", "Twisting", "Copper", "Dripping", "Glimmering", "Rattling", "Knotted", "Echoing", "Ironbark", "Shadowed"];
const THING = ["Rafters", "Ledges", "Galleries", "Burrows", "Shafts", "Steps", "Hollows", "Roots", "Scaffolds", "Nooks", "Spires", "Chimneys"];

// --- building ---------------------------------------------------------------------------------------------------------

function blank(h) {
  const g = [];
  for (let y = 0; y < h; y++) g.push([..."##" + ".".repeat(26) + "##"]);
  g[0] = [..."#".repeat(W)];
  for (const y of [1, 2]) for (let x = L; x <= R; x++) g[y][x] = "E";
  g[3] = [..."#".repeat(W)];
  for (const y of [h - 1, h - 2]) g[y] = [..."#".repeat(W)];
  return g;
}

/** Puts a platform (top row y, columns x0..x1) of a kind into the grid. */
function slab(g, y, x0, x1, kind, thick = 1) {
  const ch = kind === "plank" ? "=" : kind === "crumble" ? "C" : "#";
  for (let t = 0; t < (kind === "rock" ? thick : 1); t++) for (let x = x0; x <= x1; x++) if (g[y + t]) g[y + t][x] = ch;
}

/** Keeps a platform off the side walls by 3 or more, or joins it to the wall. */
function snap(x0, x1) {
  if (x0 <= L + 2) x0 = L;
  if (x1 >= R - 2) x1 = R;
  return [x0, x1];
}

function difficulty(n) {
  const d = n / 43;
  return {
    d,
    height: Math.round(42 + d * 52 + ri(-3, 3)),
    width: [Math.max(3, Math.round(7 - d * 4)), Math.max(4, Math.round(10 - d * 4))],
    rise: d < 0.25 ? [2, 3] : d < 0.6 ? [2, 4] : [3, 4],
    crumble: 0.05 + d * 0.3,
    plank: 0.3 - d * 0.1,
    beats: [["ledges", 4], ["shaft", 0.6 + d * 2], ["thorns", 0.6 + d * 2], ["crumbles", d > 0.15 ? 0.5 + d * 1.5 : 0], ["planks", 1.2], ["chimney", UPPER ? 0.7 + d : 0]],
    hang: 0.1 + d * 0.4,
  };
}

/** One try at a stretch's rock: returns the grid, its start and the platforms (as standing surfaces). */
function build(n, D) {
  const H = D.height;
  const g = blank(H);
  const plats = [];
  let cur = { y: H - 2, x0: L, x1: R, kind: "rock" };
  let side = chance(0.5) ? 1 : -1;
  g[H - 3][ri(4, 8)] = "P";
  const add = (y, x0, x1, kind, thick = 1) => {
    slab(g, y, x0, x1, kind, thick);
    const p = { y, x0, x1, kind, thick };
    plats.push(p);
    return p;
  };
  // room for a platform: HEAD clear rows over it, no footing 1-HEAD rows under it, no slot under GAP wide beside it
  const hard = (c) => c === "#" || c === "C";
  const fits = (y, x0, x1, thick, kind = "rock") => {
    if (y < 5) return false;
    for (let x = x0; x <= x1; x++) {
      for (let k = 1; k <= HEAD; k++) if (y - k > 3 && hard(g[y - k][x])) return false;
      if (kind !== "plank") for (let k = 0; k < HEAD; k++) if (g[y + thick + k] && "#C=^".includes(g[y + thick + k][x])) return false;
    }
    for (let t = 0; t < thick; t++) {
      const row = g[y + t];
      for (let k = 2; k <= GAP; k++) {
        if (x0 > L && !hard(row[x0 - 1]) && hard(row[x0 - k])) return false;
        if (x1 < R && !hard(row[x1 + 1]) && hard(row[x1 + k])) return false;
      }
    }
    return true;
  };
  // the next ledge up from cur, on the given side, `rise` rows higher
  const step = (rise, kind, w, tries = 12) => {
    const saved = side;
    for (let k = 0; k < tries; k++) {
      const kk = k >= 8 && rise <= 3 ? "plank" : kind;
      const c = place1(rise, kk, k ? ri(3, w) : w);
      if (c) { cur = add(c.y, c.x0, c.x1, kk, c.thick); if (chance(0.55)) side = -side; return true; }
      if (k % 3 === 2) side = -side;
    }
    side = saved;
    return false;
  };
  const place1 = (rise, kind, w) => {
    const y = cur.y - rise;
    const gap = rise >= 4 ? ri(0, 1) : rise === 3 ? ri(1, 3) : ri(1, 4);
    let x0, x1;
    if (side > 0) { x0 = cur.x1 + 1 + gap; x1 = x0 + w - 1; }
    else { x1 = cur.x0 - 1 - gap; x0 = x1 - w + 1; }
    if (x1 > R || x0 < L) {
      // no room that way: turn round
      side = -side;
      if (side > 0) { x0 = cur.x1 + 1 + gap; x1 = x0 + w - 1; } else { x1 = cur.x0 - 1 - gap; x0 = x1 - w + 1; }
    }
    if (kind === "plank" && chance(0.5)) { const shift = ri(-2, 2); x0 += shift; x1 += shift; }
    x0 = Math.max(L, x0); x1 = Math.min(R, x1);
    if (x1 - x0 < 2) { x0 = Math.max(L, x1 - 2); x1 = Math.min(R, x0 + 2); }
    [x0, x1] = snap(x0, x1);
    const thick = kind === "rock" ? (rise >= 4 ? 1 : ri(1, 2)) : 1;
    return fits(y, x0, x1, thick, kind) ? { y, x0, x1, thick } : null;
  };
  const kindFor = () => pickW([["rock", 1 - D.plank - D.crumble], ["plank", D.plank], ["crumble", D.crumble]]);
  const w = () => ri(D.width[0], D.width[1]);
  let stuck = 0;
  while (cur.y > 12) {
    const beat = pickW(D.beats);
    if (stuck > 30) return null;
    if (beat === "ledges") { for (let k = ri(2, 3); k-- && cur.y > 12; ) if (!step(ri(...D.rise), kindFor(), w())) stuck++; }
    else if (beat === "planks") { for (let k = ri(2, 4); k-- && cur.y > 12; ) { side = -side; if (!step(3, "plank", ri(4, 6))) stuck++; } }
    else if (beat === "crumbles") { for (let k = ri(2, 3); k-- && cur.y > 12; ) if (!step(2, "crumble", ri(3, 4))) stuck++; }
    else if (beat === "thorns") {
      // a wide ledge with a patch of thorns to jump; carry on from its far end
      const y = cur.y - ri(2, 3), wide = ri(10, 14);
      let x0 = side > 0 ? Math.min(cur.x1 + ri(1, 2), R - wide + 1) : Math.max(L, cur.x0 - ri(1, 2) - wide + 1);
      let x1 = x0 + wide - 1;
      [x0, x1] = snap(x0, x1);
      if ((x0 <= cur.x1 && x1 >= cur.x0 && cur.y - y < 5) || !fits(y, x0, x1, 2)) { if (!step(3, "rock", w())) stuck++; continue; }
      add(y, x0, x1, "rock", 2);
      const tw = ri(2, Math.min(4, Math.floor((x1 - x0 - 3) / 2))), mid = Math.floor((x0 + x1) / 2);
      for (let x = mid - Math.floor(tw / 2); x < mid - Math.floor(tw / 2) + tw; x++) g[y - 1][x] = "^";
      cur = side > 0 ? { y, x0: mid + Math.ceil(tw / 2) + 1, x1, kind: "rock" } : { y, x0, x1: mid - Math.floor(tw / 2) - 2, kind: "rock" };
      side = -side;
    } else if (beat === "chimney") {
      // two pillars standing free over the ledge below, to spring up between; either one's top is the next ledge
      const sw = ri(4, 5), pw = ri(2, 3), tall = ri(7, 10), foot = cur.y - 5, top = foot - tall + 1, wide = sw + pw * 2;
      const x0 = Math.min(R - GAP - wide + 1, Math.max(L + GAP, Math.round((cur.x0 + cur.x1 - wide) / 2) + ri(-2, 2))), x1 = x0 + wide - 1;
      // some footing right below the gap
      const under = cur.x0 <= x0 + pw + sw - 2 && cur.x1 >= x0 + pw + 1;
      let roomy = top >= 11 && under;
      for (let y = top - HEAD; roomy && y < cur.y; y++) for (let x = x0 - GAP; x <= x1 + GAP; x++) if (hard(g[y][x]) && x >= L && x <= R) roomy = false;
      if (!roomy) { stuck++; continue; }
      for (let y = top; y <= foot; y++) for (let x = 0; x < pw; x++) g[y][x0 + x] = g[y][x1 - x] = "#";
      const left = { y: top, x0, x1: x0 + pw - 1, kind: "rock", thick: tall, pillar: true }, right = { ...left, x0: x1 - pw + 1, x1 };
      plats.push(left, right);
      cur = side > 0 ? right : left;
    } else if (beat === "shaft") {
      // a wall-kick shaft between a side wall and a rock pillar; the pillar's top is the next ledge
      const left = (cur.x0 + cur.x1) / 2 < W / 2, sw = ri(4, 5), pw = ri(2, 3), tall = ri(7, 10 + Math.round(D.d * 4));
      const px0 = left ? L + sw : R - sw - pw + 1, px1 = px0 + pw - 1;
      const top = cur.y - tall;
      if (top < 10) { if (!step(3, "rock", w())) stuck++; continue; }
      // a floor at the shaft's foot, reachable from cur
      if (!(left ? cur.x0 <= L + 1 : cur.x1 >= R - 1)) { side = left ? -1 : 1; if (!step(ri(2, 3), "rock", ri(5, 7))) { stuck++; continue; } }
      if (!(left ? cur.x0 <= L + 1 : cur.x1 >= R - 1)) continue;
      const foot = cur.y;
      let roomy = true;
      for (let y = top - 3; y < foot; y++) for (let x = left ? L : px0; x <= (left ? px1 : R); x++) if (g[y][x] !== ".") roomy = false;
      if (!roomy) { stuck++; continue; }
      for (let y = top; y < foot; y++) for (let x = px0; x <= px1; x++) g[y][x] = "#";
      plats.push({ y: top, x0: px0, x1: px1, kind: "rock", thick: foot - top, pillar: true });
      cur = { y: top, x0: px0, x1: px1, kind: "rock" };
      side = left ? 1 : -1;
    }
  }
  // the last ledge at row 6, right under a gap of planks in the top shelf
  if (cur.y - 6 >= 5 && !step(cur.y - 9, "rock", w())) return null;
  if (!step(cur.y - 6, chance(0.5) ? "plank" : "rock", ri(3, 5))) return null;
  const gx0 = Math.max(L, cur.x0 - ri(1, 2)), gx1 = Math.min(R, cur.x1 + ri(1, 2));
  for (let x = gx0; x <= gx1; x++) g[3][x] = "=";
  for (let x = cur.x0; x <= cur.x1; x++) if (g[7][x] === "#" && cur.kind !== "rock") return null;
  return { g, plats, H };
}

/** Hanging thorns under some rock ledges, where nothing stands right below. */
function hangThorns(g, plats, D) {
  for (const p of plats) {
    if (p.kind !== "rock" || p.pillar || !chance(D.hang)) continue;
    const y = p.y + p.thick;
    if (y >= g.length - 3) continue;
    const a = p.x0 + 1, b = p.x1 - 1;
    for (let x = a; x <= b; x++) if (g[y][x] === "." && g[y - 1][x] === "#" && g[y + 1][x] === "." && g[y + 2][x] === "." && g[y + 3]?.[x] === ".") g[y][x] = "v";
  }
}

/** Can the top and the shard shelf (cell x,y) both be reached? Stops searching as soon as they are. */
function quick(g, shelf) {
  const Lp = parse(g.map((r) => r.join("")));
  let out = false, got = false;
  const sx = shelf.x * TILE + TILE / 2, sy = shelf.y * TILE;
  const watch = (b) => {
    if (b.y <= Lp.exitY) out = true;
    if (b.mode === "ground" && Math.abs(b.x - sx) < 12 && Math.abs(b.y - sy) < 2) got = true;
  };
  search(Lp.grid, Lp.start, { watch, done: () => out && got });
  return out && got;
}

function reach(g, start) {
  const rows = g.map((r) => r.join(""));
  const Lp = parse(rows);
  let out = false;
  // every cell any tried move came near, so later touches can stay clear of them all
  const touched = new Set();
  const watch = (b) => {
    if (b.y <= Lp.exitY) out = true;
    for (let cy = Math.floor((b.y - 44) / TILE); cy <= Math.floor((b.y + 2) / TILE); cy++)
      for (let cx = Math.floor((b.x - 8) / TILE); cx <= Math.floor((b.x + 8) / TILE); cx++) touched.add(cy * W + cx);
  };
  const seen = search(Lp.grid, Lp.start, { watch, done: () => false });
  // reached standing cells: the cell the feet are on
  const spots = new Set();
  for (const k of seen) {
    const [qx, y] = k.split(",").map(Number);
    spots.add(`${Math.floor((qx * 6) / TILE)},${Math.round(y / TILE)}`);
  }
  return { out, spots, touched };
}

// --- shaping -------------------------------------------------------------------------------------------------------------

/**
 * Roughens the rock: bulges and shelves on the side walls, lips and chipped corners on ledges, hanging teeth. Every
 * change must keep the map tidy, and they're tried a handful at a time (halving a batch that breaks the way up), so
 * the top and the shard can still be reached.
 */
function shape(g, shelf) {
  const H = g.length;
  const okCell = (x, y) => y > 5 && y < H - 3 && x >= L && x <= R && !nearSpecial(g, x, y, 2) && !(Math.abs(x - shelf.x) <= 2 && Math.abs(y - shelf.y) <= 4);
  const ops = [];
  for (let n = 0; n < Math.round(H * 0.4); n++) {
    const side = chance(0.5) ? -1 : 1, len = ri(2, 7), y0 = ri(6, H - 4 - len), deep = ri(1, len >= 5 ? 3 : 2);
    const cells = [];
    for (let k = 0; k < len; k++) {
      const d = Math.max(1, Math.min(deep, k + 1, len - k));
      for (let j = 0; j < d; j++) cells.push([side < 0 ? L + j : R - j, y0 + k]);
    }
    ops.push({ cells, to: "#" });
  }
  for (let n = 0; n < Math.round(H / 10); n++) {
    const side = chance(0.5) ? -1 : 1, d = ri(1, 3), y = ri(7, H - 5), cells = [];
    for (let j = 0; j < d; j++) cells.push([side < 0 ? L + j : R - j, y]);
    ops.push({ cells, to: "#" });
  }
  for (let y = 6; y < H - 3; y++)
    for (let x = L + 1; x < R; x++) {
      if (g[y][x] !== "#" || g[y - 1][x] === "#") continue;
      if (g[y][x - 1] === "." && chance(0.35)) ops.push({ cells: chance(0.5) ? [[x - 1, y]] : [[x - 1, y], [x - 2, y]], to: "#" });
      if (g[y][x + 1] === "." && g[y][x - 1] === "#" && chance(0.35)) ops.push({ cells: chance(0.5) ? [[x + 1, y]] : [[x + 1, y], [x + 2, y]], to: "#" });
      if (g[y + 1][x] === "#" && g[y + 2]?.[x] === "." && (g[y + 1][x - 1] !== "#" || g[y + 1][x + 1] !== "#") && chance(0.5)) ops.push({ cells: [[x, y + 1]], to: "." });
      if (g[y + 1][x] === "." && g[y][x - 1] === "#" && g[y][x + 1] === "#" && chance(0.1)) ops.push({ cells: [[x, y + 1]], to: "#" });
    }
  for (let k = ops.length - 1; k > 0; k--) { const j = Math.floor(rnd() * (k + 1)); [ops[k], ops[j]] = [ops[j], ops[k]]; }
  // apply the ones that keep the map tidy
  const tidy = () => lint(g.map((r) => r.join(""))).length === 0;
  const applied = [];
  for (const op of ops) {
    if (!op.cells.every(([x, y]) => okCell(x, y) && g[y][x] === (op.to === "#" ? "." : "#"))) continue;
    for (const [x, y] of op.cells) g[y][x] = op.to;
    if (tidy()) applied.push(op);
    else for (const [x, y] of op.cells) g[y][x] = op.to === "#" ? "." : "#";
  }
  const undo = (list) => { for (const op of list) for (const [x, y] of op.cells) g[y][x] = op.to === "#" ? "." : "#"; };
  const redo = (list) => { for (const op of list) for (const [x, y] of op.cells) g[y][x] = op.to; };
  // all at once first; if that breaks the way up, take them back and add them in halving batches
  if (quick(g, shelf)) return applied.length;
  undo(applied);
  let kept = 0;
  const tryBatch = (list, depth) => {
    redo(list);
    if (tidy() && quick(g, shelf)) { kept += list.length; return; }
    undo(list);
    if (depth >= 3 || list.length < 2) return;
    const h = Math.ceil(list.length / 2);
    tryBatch(list.slice(0, h), depth + 1);
    tryBatch(list.slice(h), depth + 1);
  };
  for (let i = 0; i < applied.length; i += 8) tryBatch(applied.slice(i, i + 8), 1);
  return kept;
}

// --- dressing ---------------------------------------------------------------------------------------------------------

/** Standing surfaces the search reached: runs of floor with clear cells above, by row. */
function surfaces(g, spots) {
  const out = [];
  for (let y = 5; y < g.length - 2; y++) {
    let x = L;
    while (x <= R) {
      const ok = (c) => "#C=".includes(g[y][c]) && g[y - 1][c] === "." && g[y - 2][c] === "." && spots.has(`${c},${y}`);
      if (!ok(x)) { x++; continue; }
      let e = x;
      while (e + 1 <= R && ok(e + 1)) e++;
      out.push({ y, x0: x, x1: e, kind: g[y][x] === "=" ? "plank" : g[y][x] === "C" ? "crumble" : "rock", thorns: g[y - 1].slice(Math.max(L, x - 4), e + 5).includes("^") });
      x = e + 1;
    }
  }
  return out;
}

const free = (g, x, y) => g[y]?.[x] === ".";
const nearSpecial = (g, x, y, r = 3) => {
  for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) if ("PK*bahplgSF".includes(g[y + dy]?.[x + dx] ?? "#")) return true;
  return false;
};

/** Places one critter of a kind, near a surface if given. Returns its cell, or null. */
function place(g, kind, surfs, near) {
  const H = g.length;
  const pool = near ? [near] : surfs.filter((s) => s.y < H - 4 && s.y > 8);
  for (let tries = 0; tries < 30; tries++) {
    const s = pool[ri(0, pool.length - 1)];
    if (!s) return null;
    let x, y;
    if (kind === "beetle" || kind === "hopper" || kind === "spitter") {
      if (s.x1 - s.x0 < (kind === "beetle" ? 3 : 2)) continue;
      // rats run the middle; slimes sit at an end; cobras coil at the end nearer a wall, to spit across the gap
      const nearL = s.x0 - L < R - s.x1;
      x = kind === "beetle" ? ri(s.x0 + 1, s.x1 - 1) : kind === "spitter" ? (chance(0.75) === nearL ? s.x0 : s.x1) : chance(0.5) ? s.x0 : s.x1;
      y = s.y - 1;
    } else if (kind === "bat") {
      x = ri(Math.max(L + 3, s.x0 - 4), Math.min(R - 3, s.x1 + 4)); y = s.y - ri(3, 5);
      let room = 0;
      for (let dx = -3; dx <= 3; dx++) if (free(g, x + dx, y) && free(g, x + dx, y - 1) && free(g, x + dx, y + 1)) room++;
      if (room < 7) continue;
    } else if (kind === "lurker" || kind === "spider") {
      x = ri(s.x0, s.x1);
      let up = s.y - 1;
      while (up > 4 && free(g, x, up - 1)) up--;
      if (s.y - up < 4 || s.y - up > 10 || up <= 4) continue;
      y = kind === "spider" ? s.y - 2 : up;
      if (g[up - 1][x] !== "#") continue;
    } else {
      // gust: by the side wall (or a pillar) a row or two above the surface, facing across
      y = s.y - ri(1, 2);
      const wallL = (() => { let c = s.x0; while (c > L && free(g, c - 1, y)) c--; return free(g, c, y) && g[y][c - 1] === "#" ? c : null; })();
      const wallR = (() => { let c = s.x1; while (c < R && free(g, c + 1, y)) c++; return free(g, c, y) && g[y][c + 1] === "#" ? c : null; })();
      x = kind === "gust" && s.thorns ? (wallL ?? wallR) : chance(0.5) ? (wallL ?? wallR) : (wallR ?? wallL);
      if (x == null) continue;
      if (Math.abs(x - (s.x0 + s.x1) / 2) > 12) continue;
    }
    if (!free(g, x, y) || nearSpecial(g, x, y, kind === "spitter" || kind === "gust" ? 2 : 3)) continue;
    if (kind === "spitter" && s.kind === "crumble") continue;
    g[y][x] = LETTER[kind];
    if (lint(g.map((r) => r.join(""))).length) { g[y][x] = "."; continue; }
    return { x, y, s };
  }
  return null;
}

/** Two critters set up to work together. */
function combo(g, name, surfs) {
  const H = g.length;
  const mid = surfs.filter((s) => s.y < H - 6 && s.y > 9);
  const s = mid[ri(0, mid.length - 1)];
  if (!s) return false;
  const undo = () => { /* placements are checked one by one; a half combo is still fine */ };
  if (name === "crossfire") {
    const a = place(g, "spitter", surfs, s);
    if (!a) return false;
    const b = surfs.find((t) => t !== s && Math.abs(t.y - s.y) <= 4 && (t.x0 + t.x1) / 2 < W / 2 !== (s.x0 + s.x1) / 2 < W / 2);
    return !!place(g, "spitter", surfs, b ?? s);
  }
  if (name === "gustThorns") {
    const t = surfs.filter((q) => q.thorns && q.y < H - 4);
    return t.length ? !!place(g, "gust", surfs, t[ri(0, t.length - 1)]) : false;
  }
  if (name === "gustBat") return !!(place(g, "gust", surfs, s) && place(g, "bat", surfs, s));
  if (name === "lurkHop") return !!(place(g, "hopper", surfs, s) && place(g, "lurker", surfs, s));
  if (name === "ratRun") return !!(place(g, "beetle", surfs, s) && place(g, "beetle", surfs));
  if (name === "batPair") return !!(place(g, "bat", surfs, s) && place(g, "bat", surfs, s));
  if (name === "spiderSpit") return !!(place(g, "spider", surfs, s) && place(g, "spitter", surfs, s));
  if (name === "hopCrumble") {
    const c = surfs.filter((q) => q.kind === "crumble");
    return c.length ? !!place(g, "hopper", surfs, c[ri(0, c.length - 1)]) : !!place(g, "hopper", surfs, s);
  }
  undo();
  return false;
}

const COMBOS = { crossfire: ["spitter"], gustThorns: ["gust"], gustBat: ["gust", "bat"], lurkHop: ["lurker", "hopper"], ratRun: ["beetle"], batPair: ["bat"], spiderSpit: ["spitter"], hopCrumble: ["hopper"] };

function dress(n, D, g, spots) {
  const H = g.length;
  let surfs = surfaces(g, spots);
  // moss rings every 24 rows or so, on a roomy ledge
  for (let y = H - 26; y > 12; y -= ri(22, 28)) {
    const s = surfs.filter((q) => Math.abs(q.y - y) < 8 && q.x1 - q.x0 >= 2).sort((a, b) => Math.abs(a.y - y) - Math.abs(b.y - y))[0];
    if (s) { const x = Math.round((s.x0 + s.x1) / 2); if (free(g, x, s.y - 1) && !nearSpecial(g, x, s.y - 1, 2)) g[s.y - 1][x] = "K"; }
  }
  const kinds = known(n), fresh = INTRO[Math.floor(n / 4)] && n % 4 === 0 && n / 4 < INTRO.length ? INTRO[n / 4] : null;
  let goal = null;
  // the new critter of this tier, a few of them so it's learned
  if (fresh) {
    for (let k = 0; k < 3; k++) place(g, fresh, surfs);
    goal = NEW_GOAL[fresh];
  }
  const budget = Math.round(2 + D.d * 9 + H / 30);
  let used = 0;
  // pairs that play off each other, once two kinds are known
  const combos = Object.entries(COMBOS).filter(([, need]) => need.every((k) => kinds.includes(k))).map(([name]) => name);
  let featured = null;
  if (n >= 8 && combos.length) {
    const count = Math.min(4, 1 + Math.floor(D.d * 4));
    for (let k = 0; k < count; k++) {
      const name = combos[ri(0, combos.length - 1)];
      if (combo(g, name, surfs)) { used += 2; featured ??= name; }
    }
  }
  while (used < budget) {
    const kind = kinds[ri(0, kinds.length - 1)];
    place(g, kind, surfs);
    used++;
  }
  if (!goal) goal = featured ? COMBO_GOAL[featured] : "Climb to the light at the top, and find the shard on the way.";
  return goal;
}

/** A side shelf for the shard, off the main way up. */
function shardShelf(g, spots, plats) {
  const H = g.length;
  const cands = plats.filter((p) => !p.pillar && p.y < H - 8 && p.y > 10);
  for (let tries = 0; tries < 40; tries++) {
    const p = cands[ri(0, cands.length - 1)];
    if (!p) break;
    const toLeft = (p.x0 + p.x1) / 2 > W / 2;
    const y = p.y - ri(2, 3), w = ri(3, 4);
    const x0 = toLeft ? L : R - w + 1, x1 = x0 + w - 1;
    let clear = true;
    for (let yy = y - 4; yy <= y + 3; yy++) for (let x = x0; x <= x1; x++) if (g[yy]?.[x] !== ".") clear = false;
    if (!clear) continue;
    slab(g, y, x0, x1, "rock");
    g[y - 1][toLeft ? x0 + 1 : x1 - 1] = "*";
    if (lint(g.map((r) => r.join(""))).length) { slab(g, y, x0, x1, "empty"); for (let x = x0; x <= x1; x++) g[y][x] = "."; g[y - 1][toLeft ? x0 + 1 : x1 - 1] = "."; continue; }
    return { x: toLeft ? x0 + 1 : x1 - 1, y };
  }
  return null;
}

const reasons = {};
function why(r, g, at) {
  reasons[r] = (reasons[r] ?? 0) + 1;
  if (process.env.DEBUG && g && (reasons[r] <= 1)) console.error(r, at ? `row ${at.y} col ${at.x}` : "", "\n" + g.map((x, i) => String(i).padStart(3) + " " + x.join("")).join("\n"));
}
/** The upper half of a made stretch, with the joined map tidy and about twice as long to climb. Every other one has the shard; the side shelf without it gets a moss ring. */
function makeUpper(n) {
  const low = MORE_STRETCHES[n], shard = n % 2 === 1, was = fastestRun(parse(low.rows)).length;
  // when ten in a row are too quick (the lower half's shard can be a long way round), the next ten are taller
  for (let skip = 0; skip < 60; skip++) {
    const { rows, tried } = make(n, 50021 + skip * 611953, 1 + 0.2 * Math.floor(skip / 10));
    // its floor is the lower half's shelf; a moss ring stands where he'd have started
    const half = rows.slice(0, -2).map((r) => r.replace("P", "K")).map((r) => (shard ? r : r.replace("*", "K")));
    const whole = stack({ rows: half, shard }, low.rows);
    const bad = lint(whole);
    if (bad.length) { why("joined: " + bad[0].why); continue; }
    // about twice as long to climb, not just twice as tall
    const run = fastestRun(parse(whole));
    if (!run) { why("joined: not climbable"); continue; }
    const longer = run.length / was;
    if (longer < 1.75 || longer > 2.6) { why(`joined: ${longer.toFixed(1)}x as long`); continue; }
    console.error(`  ${n + 7} ${low.name}: ${low.rows.length} + ${half.length} rows, ${longer.toFixed(2)}x as long, half ${skip + 1}, try ${tried}`);
    return { rows: half, shard };
  }
  throw new Error(`stretch ${n + 7}: no upper half ${JSON.stringify(reasons)}`);
}

/** `salt` makes other tries at the same stretch; `tall` stretches it. */
function make(n, salt = 0, tall = 1) {
  for (let attempt = 0; attempt < +(process.env.TRIES ?? 400); attempt++) {
    seed = 7919 * (n + 1) + attempt * 104729 + salt;
    const D = difficulty(n);
    D.height = Math.round(D.height * tall);
    const built = build(n, D);
    if (!built) { why("stuck building"); continue; }
    const { g, plats } = built;
    hangThorns(g, plats, D);
    const lp = lint(g.map((r) => r.join("")));
    if (lp.length) { why("lint: " + lp[0].why.replace(/[0-9]+/g, "n"), g, lp[0]); continue; }
    const shelf = shardShelf(g, null, plats);
    if (!shelf) { why("no shard shelf"); continue; }
    const t0 = Date.now();
    if (!quick(g, shelf)) { why("top or shelf not reached"); continue; }
    const shaped = shape(g, shelf);
    if (process.env.DEBUG) console.error(`    shaped ${shaped} in ${Date.now() - t0} ms`);
    const { out, spots } = reach(g);
    if (!out) { why("top not reached", g); continue; }
    if (!spots.has(`${shelf.x},${shelf.y}`)) { why("shelf not reached"); continue; }
    if (process.env.DEBUG) console.error(`    search ${Date.now() - t0} ms`);
    const goal = dress(n, D, g, spots);
    const rows = g.map((r) => r.join(""));
    if (lint(rows).length) continue;
    const name = `${PLACE[(n * 5 + 3) % PLACE.length]} ${THING[(n * 7 + 1) % THING.length]}`;
    if (!UPPER) console.error(`  ${n + 7} ${name}: ${rows.length} rows, try ${attempt + 1}`);
    return { name, goal, rows, tried: attempt + 1, look: { moss: +(0.1 + (n / 43) * 0.6).toFixed(2) } };
  }
  throw new Error(`stretch ${n + 7}: no good layout ${JSON.stringify(reasons)}`);
}

const only = process.argv.slice(2).filter((a) => /^\d+$/.test(a)).map(Number);
// CLIMB_GEN_FROM / CLIMB_GEN_COUNT make part of the set (into the cache folder, for running several at once);
// --assemble writes the TS from the cache without making anything.
const CACHE = `/tmp/climb-gen${UPPER ? "-upper" : ""}`;
fs.mkdirSync(CACHE, { recursive: true });
const FROM = +(process.env.CLIMB_GEN_FROM ?? 0);
if (!process.argv.includes("--assemble")) for (let n = FROM; n < COUNT; n++) if (!only.length || only.includes(n + 7)) fs.writeFileSync(`${CACHE}/${n}.json`, JSON.stringify(UPPER ? makeUpper(n) : make(n)));
if (process.env.CLIMB_GEN_FROM && !process.argv.includes("--assemble")) process.exit(0);
const all = [];
for (let n = 0; n < 44; n++) all.push(JSON.parse(fs.readFileSync(`${CACHE}/${n}.json`, "utf8")));
const upperTs = () => `// Made by tools/climb-gen.mjs --upper: don't edit by hand, run it again. The upper halves of levels 7 to ${all.length + 6}
// of the Climb: \`stack\` (climbLevels.ts) stands each on its lower half (climbMoreLevels.ts).
import type { Upper } from "./climbLevels.ts";

export const MORE_UPPERS: Upper[] = [
${all.map((s) => `  {\n    shard: ${s.shard},\n    rows: [\n${s.rows.map((r) => `      "${r}",`).join("\n")}\n    ],\n  },`).join("\n")}
];
`;
const lowerTs = () => `// Made by tools/climb-gen.mjs: don't edit by hand, run it again. Levels 7 to ${all.length + 6} of the Climb, after the story's
// six (climbLevels.ts), ramping up; critters arrive one kind at a time (see climbFoes.ts), then in pairs.
import type { Stretch } from "./climbLevels.ts";

export const MORE_STRETCHES: Stretch[] = [
${all.map((s) => `  {\n    name: ${JSON.stringify(s.name)},\n    goal: ${JSON.stringify(s.goal)},\n    look: { moss: ${s.look.moss} },\n    rows: [\n${s.rows.map((r) => `      "${r}",`).join("\n")}\n    ],\n  },`).join("\n")}
];
`;
fs.writeFileSync(OUT, UPPER ? upperTs() : lowerTs());
console.log(`climb-gen: wrote ${all.length} stretches to ${OUT}`);
