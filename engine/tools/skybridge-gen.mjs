// Makes Skybridge Crossing's extra stretches (src/minigames/games/skybridgeMoreLevels.ts): levels 5 to 40, for the
// Minigames page, after the story's four. Run from engine/: node --no-warnings tools/skybridge-gen.mjs [level ...]
//
// Each stretch is a hand-written run of set pieces (PLANS below), which this lays out from left to right, growing
// longer gaps, thinner planks and longer rides from level to level. A layout is kept only if it's tidy
// (lib/sky-lint.mjs) and can be played through in real time with the real moves (lib/sky-timed.mjs), without needing
// the double jump; otherwise the next seed is tried. The same plan always makes the same stretch.
//
// A piece is  name  then any of:  *  a beacon shard here    ~  gusts of wind across it    /swbz  critters on it.
import fs from "fs";
import { lint } from "./lib/sky-lint.mjs";
import { timed } from "./lib/sky-timed.mjs";

const OUT = "src/minigames/games/skybridgeMoreLevels.ts", FIRST = 5, H = 28, FLOOR = H - 1;

const PLANS = [
  // one idea at a time
  ["Snowdrop Steps", "A gentle walk over the mossy hills. The first shard is up on a ledge.", "crags* bridge* rest hill*"],
  ["Creaky Planks", "Old planks crack and fall when you stand on them. Keep your feet moving!", "cracks* rest bridge* cracks*"],
  ["Firefly Bridges", "Planks of light come and go. Hop on when they glow, and off when they blink.", "ghosts* crags* rest ghosts*"],
  ["The Long Slide", "Ride the sliding planks. Look up: one shard waits above the ride.", "slide* rest bridge* slide*"],
  ["Goat Stairs", "Up the planks like a mountain goat, then down the other side.", "stairs* drop rest crags* stairs* drop"],
  ["Flapper Flats", "Flappers loop between the floating ledges. Bounce off their backs!", "isles*/s rest bridge* isles*/s"],
  // two ideas together
  ["Crystal Isles", "Hop along the glowing ledges, then leap down to the moss below.", "isles* stairs drop* rest isles*"],
  ["Mite Market", "Mites march up and down every bridge. Jump over them, or on them.", "bridge*/w crags* rest bridge*/w"],
  ["Chimney Pass", "Kick from wall to wall to climb the chimneys. A shard sits on top of one.", "chimney* drop rest bridge* chimney* drop"],
  ["Whistling Gap", "The wind blows across the broken bridge. Wait for it to drop, then jump.", "crags* span~ rest span*~ bridge*"],
  ["Bush Garden", "Some of these bushes have eyes. Get close, step back, then hop over!", "crags*/b bridge* rest crags*/b"],
  ["Cloud Lifts", "Rising planks carry you up the cliffs. Jump left from the top for a shard.", "lift* drop rest ghosts* lift*"],
  // critters that work together
  ["Sparks on the Bridge", "Zappers watch the bridges. When one fires, jump the spark, then run.", "bridge*/z crags* rest bridge*/z"],
  ["Rattlebone Road", "Cracking planks with mites waiting on the far side. Look before you leap!", "cracks* bridge/w rest cracks*/s bridge*/w"],
  ["The Glowing Ladder", "Climb by the light planks and the old ones, all the way up.", "ghosts* stairs* ghosts rest drop stairs*"],
  ["Twin Slides", "Two sliding planks in a row. Step from one to the other when they meet.", "slides* crags*/b rest slides*"],
  ["Leaping Falls", "Up high, and down again in great big leaps. Soft moss at the bottom!", "stairs* drop rest lift* drop bridge*"],
  ["Washing Line", "Flappers ride the wind between the planks. Bounce one, or let it pass.", "span*~/s crags* rest isles/s span*~"],
  // longer roads
  ["Shepherd's Path", "A long walk for a good shepherd: hills, bridges, and three lost shards.", "crags*/b bridge*/w hill rest cracks bridge*/w"],
  ["Lantern Parade", "Light planks, one after another. Find their rhythm and dance across.", "ghosts* bridge*/z rest ghosts/s crags ghosts*"],
  ["The Crooked Chimney", "Two chimneys to kick up and a wind that wants to help. Or does it?", "chimney* span~ rest crags*/b chimney* drop"],
  ["Gale Ledge", "Strong gusts over tiny islands. Land, wait for calm, and go again.", "isles*~/s crags/w rest isles~ bridge*/s span*~"],
  ["Miller's Lifts", "Ride up, hop across and ride up again.", "lift*/w bridge*/w drop rest lift*/b cracks/s"],
  ["Sleepy Bushes", "Tiptoe past the bushes and mind the zapper keeping watch over them.", "crags/b bridge*/z rest slide* crags*/b"],
  // tricky mixes
  ["Storm Bridge", "Wind, planks and sparks. Take it one plank at a time.", "span*~/s bridge/z rest cracks* span~/s crags*/b"],
  ["Shooting Stars", "Jump for the shards that hang in the sky above the lights.", "ghosts*/s slide/w rest ghosts*/s bridge/w ghosts*"],
  ["Clockmaker's Way", "Slides and lifts, all turning like a clock. Everything comes round again.", "slides*/s lift/w drop rest slide*/b bridge*/z"],
  ["Eagle's Nest", "The highest nest on the mountain holds a shard. How will you get up there?", "crags/w stairs*/b chimney* rest drop/w isles*/s"],
  ["Don't Stop", "Cracked planks as far as you can see. Keep running!", "cracks*/s rest cracks bridge*/z cracks crags/b cracks*"],
  ["Mite Mountain", "Mites below, mites above, and a flapper in between.", "bridge*/w stairs/w crags/w rest drop bridge*/ws hill*/w"],
  // the great crossings
  ["The Howling Mile", "The windiest road there is. Watch the streaks: they tell you when to wait.", "span*~/s isles~ rest bridge*/w span~/s crags/b ghosts*"],
  ["Up and Over", "Every way up, and every way down. Pick your feet up!", "lift*/w drop/b rest stairs*/s chimney/w drop crags*/b"],
  ["Northern Lights", "Lights in the sky, sparks in the dark. Keep your eyes open.", "ghosts/s bridge*/z rest slides*/s ghosts*/s bridge/z"],
  ["Dragon's Back", "Hill after hill, like the spines on a sleeping dragon.", "crags*/b chimney/w drop rest hill*/w bridge*/z cracks/s"],
  ["The Long Way Home", "The longest road on the mountain. Rest at the lanterns: you've earned it.", "slide*/s bridge/w rest isles*~/s lift/b drop rest cracks/s bridge*/z"],
  ["Roof of the World", "The very top. Everything you've learned, all in one crossing!", "ghosts*/s chimney/w bridge/z rest span*~/s drop slides/b rest stairs*/s crags/b"],
];

// --- luck ---------------------------------------------------------------------------------------------------------------

let seed = 1;
const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
const ri = (a, b) => a + Math.floor(rnd() * (b - a + 1));
const chance = (p) => rnd() < p;
const pick = (list) => list[ri(0, list.length - 1)];

// --- laying out ---------------------------------------------------------------------------------------------------------

/** Lays out one plan at difficulty `d` (0 to 1). */
function build(plan, d) {
  const g = Array.from({ length: H }, () => Array(420).fill("."));
  const wind = [];
  /** The last column in use and the row of its top. */
  let x = -1, y = 17;
  const set = (cx, cy, ch) => { if (cy >= 0 && cy < H) g[cy][cx] = ch; };
  const run = (x0, w, cy, ch) => { for (let i = 0; i < w; i++) set(x0 + i, cy, ch); };
  const lerp = (a, b) => Math.round(a + (b - a) * d);
  /** A new height near the old one, kept in the middle of the map. */
  const near = (up, down) => Math.min(20, Math.max(9, y + ri(-up, down)));

  /**
   * A crag `gap` cells on, `w` wide, its top on row `top`. `l`/`r`: rounded, stepped sides (not where a bridge joins).
   * It stands on the chasm floor, or floats a few rows deep.
   */
  const crag = (gap, w, top, { l = true, r = true, float = false } = {}) => {
    const x0 = x + gap + 1, x1 = x0 + w - 1, deep = float ? top + ri(3, 5) : FLOOR;
    const ls = l && w >= 5 ? 1 : 0, rs = r && w >= 5 ? (w >= 8 && !float && chance(0.5) ? 2 : 1) : 0;
    for (let cx = x0; cx <= x1; cx++) {
      const drop = Math.max(0, ls - (cx - x0), rs - (x1 - cx));
      for (let cy = top + drop; cy <= Math.min(FLOOR, deep); cy++) set(cx, cy, "#");
    }
    x = x1;
    y = top;
    return { x0: x0 + ls, x1: x1 - rs, y: top, mid: Math.floor((x0 + x1) / 2) };
  };
  const ledge = (x0, w, cy) => run(x0, w, cy, "#");
  /** From rock to rock a pit is 4 or 5 across; planks can be closer. */
  const rockGap = () => (chance(0.3 + d * 0.4) ? 5 : 4);
  const plankGap = () => ri(2, lerp(2.4, 3.4));
  /** A shard up high: a plank to step on, then a ledge. */
  const high = (cx, cy, side) => {
    run(cx - 1, 4, cy - 3, "=");
    const lx = side > 0 ? cx + 5 : cx - 6;
    ledge(lx, 4, cy - 6);
    set(lx + 1 + (side > 0 ? 1 : 0), cy - 7, "*");
  };
  const foe = (ch, cx, cy) => { if (g[cy]?.[cx] === ".") set(cx, cy, ch); };
  /** A walker or a bush on the crag a piece ends with. */
  const guard = (foes, c) => { for (const ch of "bw") if (foes.includes(ch)) foe(ch, c.mid, c.y - 1); };

  const pieces = {
    crags({ shard, foes }) {
      const n = 2 + (chance(0.3 + d * 0.5) ? 1 : 0);
      for (let i = 0; i < n; i++) {
        const c = crag(rockGap(), ri(7, 10), near(2, 2), { float: chance(0.35) });
        if (i === 0 && shard && chance(0.35) && y > 12) {
          // or on top of a tall, thin spire in the way: grab its edge
          const top = y - 3, s = crag(4, 4, top, { l: false, r: false });
          set(s.x0 + ri(1, 2), top - 1, "*");
          y = c.y;
        } else if (i === 0 && shard) high(c.mid, c.y, x > 30 && chance(0.5) ? -1 : 1);
        else if (i === n - 1) guard(foes, c);
      }
    },
    hill({ shard, foes }) {
      // steps up, a top, and steps down, all one rock
      const a = crag(rockGap(), 5, near(0, 2), { r: false });
      const b = crag(0, ri(4, 5), a.y - ri(2, 3), { l: false, r: false });
      const top = crag(0, ri(6, 8), Math.max(7, b.y - ri(2, 3)), { l: false, r: false });
      if (foes.includes("b")) foe("b", top.mid + 1, top.y - 1);
      if (foes.includes("w")) foe("w", top.mid, top.y - 1);
      if (shard) { ledge(top.x1 + 3, 4, top.y - 3); set(top.x1 + 4, top.y - 4, "*"); }
      const c = crag(0, ri(5, 6), top.y + 3, { l: false, r: false });
      crag(0, 5, c.y + 2, { l: false });
    },
    bridge({ shard, foes }) {
      const a = crag(rockGap(), ri(5, 6), near(2, 2), { r: false });
      const len = lerp(9, 13) + ri(0, 2), x0 = x + 1;
      run(x0, len, a.y, "=");
      if (d > 0.15 && !foes.includes("w") && chance(0.6)) run(x0 + Math.floor(len / 2) - 1, 4, a.y, "C");
      if (shard && chance(0.4) && !foes.includes("s")) high(x0 + ri(3, 5), a.y, chance(0.5) ? 1 : -1);
      else if (shard) { const sx = x0 + ri(2, len - 6); run(sx, 4, a.y + 3, d > 0.5 && chance(0.5) ? "G" : "="); set(sx + ri(1, 2), a.y + 2, "*"); }
      x += len;
      const b = crag(0, ri(6, 8), a.y, { l: false });
      if (foes.includes("w")) foe("w", x0 + Math.floor(len / 2), a.y - 1);
      if (foes.includes("s")) foe("s", x0 + Math.floor(len / 2), a.y - 5);
      if (foes.includes("z")) foe("z", b.x1 - 2, a.y - 2);
    },
    planks({ shard, foes }, ch) {
      const n = ri(3, 4) + (d > 0.6 ? 1 : 0), star = Math.floor(n / 2);
      for (let i = 0; i < n; i++) {
        const w = ch === "C" ? ri(lerp(4, 3), 4) : ri(lerp(5, 3.4), 5), cy = near(2, 1);
        const x0 = x + plankGap() + 1;
        run(x0, w, cy, ch);
        if (shard && i === star) {
          // hanging in the air to jump for, or two planks up
          if (chance(0.5)) set(x0 + 1, cy - 4, "*");
          else { run(x0 + 1, 4, cy - 3, ch === "C" ? "=" : ch); set(x0 + ri(1, 3), cy - 6, "*"); }
        }
        if (foes.includes("s") && i === (shard ? 0 : star)) foe("s", x0 + w + 1, cy - 4);
        x = x0 + w - 1;
        y = cy;
      }
    },
    cracks(o) { pieces.planks(o, "C"); },
    ghosts(o) { pieces.planks(o, "G"); },
    span({ shard, foes }) {
      // what the storm left of a bridge
      const n = ri(3, 4);
      for (let i = 0; i < n; i++) {
        const w = ri(4, 6), cy = near(1, 1), x0 = x + ri(2, 3) + 1;
        run(x0, w, cy, "=");
        if (shard && i === 1) { run(x0 + 1, 4, cy - 3, "="); set(x0 + 2, cy - 6, "*"); }
        if (foes.includes("s") && i === 2) foe("s", x0 - 1, cy - 4);
        x = x0 + w - 1;
        y = cy;
      }
    },
    isles({ shard, foes }) {
      const n = ri(3, 4);
      for (let i = 0; i < n; i++) {
        const w = ri(4, 5), cy = near(2, 2), x0 = x + 5;
        if (chance(0.3)) crag(4, w + 1, cy, { float: true });
        else { ledge(x0, w, cy); x = x0 + w - 1; y = cy; }
        if (shard && i === 1) high(x0 + 1, cy, 1);
        if (foes.includes("s") && i === n - 1) foe("s", x0 - 3, cy - 3);
      }
    },
    slide({ shard, foes }) {
      const a = crag(rockGap(), ri(6, 8), near(2, 1), { r: false }), len = lerp(8, 12) + ri(0, 1), x0 = x + 1;
      run(x0, 3, a.y, "H");
      run(x0 + 3, len, a.y, "-");
      if (shard) { const lx = x0 + Math.floor(len / 2); ledge(lx, 3, a.y - 5); set(lx + 1, a.y - 6, "*"); }
      if (foes.includes("s")) foe("s", x0 + len - 2, a.y - 4);
      x += len + 3;
      guard(foes, crag(0, ri(8, 9), a.y, { l: false }));
    },
    slides({ shard, foes }) {
      // two sliding planks that nearly meet
      const a = crag(rockGap(), ri(6, 8), near(1, 1), { r: false }), len = ri(5, 7), x0 = x + 1;
      run(x0, 3, a.y, "H");
      run(x0 + 3, len, a.y, "-");
      const b0 = x0 + len + 3 + 2, up = chance(0.5) ? 1 : 0;
      run(b0, len, a.y - up, "-");
      run(b0 + len, 3, a.y - up, "H");
      if (shard) { const lx = b0 - 2; ledge(lx, 3, a.y - 5 - up); set(lx + 1, a.y - 6 - up, "*"); }
      x = b0 + len + 2;
      if (foes.includes("s")) foe("s", b0 + len - 2, a.y - 5);
      guard(foes, crag(0, ri(8, 9), a.y - up, { l: false }));
    },
    lift({ shard, foes }) {
      const rise = lerp(6, 8), base = Math.max(y, 9 + rise - 1);
      const a = crag(rockGap(), 9, Math.min(20, base), { r: false }), top = a.y - rise;
      run(x + 1, 4, a.y, "I");
      for (let cy = top; cy < a.y; cy++) set(x + 1, cy, "|");
      if (shard) { ledge(x - 6, 4, top + 1); set(x - 5, top, "*"); }
      x += 4;
      guard(foes, crag(0, ri(9, 10), top, { l: false }));
    },
    stairs({ shard, foes }) {
      const a = crag(rockGap(), 13, Math.min(20, Math.max(y, 16)), { r: false }), cliff = x + 1;
      run(cliff - 11, 4, a.y - 3, "=");
      run(cliff - 6, 4, a.y - 6, "=");
      if (shard) { ledge(cliff - 16, 4, a.y - 7); set(cliff - 15, a.y - 8, "*"); run(cliff - 11, 3, a.y - 8, "="); }
      if (foes.includes("s")) foe("s", cliff + 4, a.y - 13);
      guard(foes, crag(0, ri(9, 10), a.y - 9, { l: false }));
    },
    chimney({ shard, foes }) {
      const a = crag(rockGap(), 12, Math.min(20, Math.max(y, 17)), { r: false }), cliff = x + 1;
      const rise = lerp(7, 9), hang = cliff - 4 - 4;
      for (let cy = a.y - rise - (shard ? 1 : 0); cy <= a.y - 6; cy++) run(hang, 4, cy, "#");
      if (shard) set(hang + 1, a.y - rise - 2, "*");
      guard(foes, crag(0, ri(8, 9), a.y - rise, { l: false }));
    },
    drop({ shard, foes }) {
      // down to lower ground in one or two big, easy leaps
      while (y < 14) {
        const down = Math.min(6, 18 - y);
        if (shard) { run(x + 3, 4, y + 3, "="); set(x + 4, y + 2, "*"); shard = false; x += 6; y += 3; continue; }
        const c = crag(4, ri(7, 8), y + Math.max(4, down), { float: y < 9 && chance(0.6) });
        if (y >= 14) guard(foes, c);
      }
      if (shard) high(x - 3, y, 1);
    },
    rest() {
      const c = crag(rockGap(), 9, near(1, 2));
      set(c.mid, c.y - 1, "K");
    },
  };

  crag(0, ri(10, 12), y, { l: false });
  set(3, y - 1, "P");
  for (const token of plan.split(" ")) {
    const [, name, star, windy, , foes] = token.match(/^([a-z]+)(\*)?(~)?(\/([swbz]+))?$/);
    const from = x + 1;
    pieces[name]({ shard: !!star, foes: foes ?? "" });
    if (windy) wind.push({ from, to: x + 3, dir: chance(0.7) ? -1 : 1 });
  }
  const end = crag(rockGap(), 15, near(2, 2), { r: false });
  set(end.x1 - 5, end.y - 1, "E");
  const rows = g.map((r) => r.slice(0, x + 1).join(""));
  // no more empty sky than the highest thing needs
  const first = rows.findIndex((r) => /[^.]/.test(r));
  if (first < 2) return null;
  return { rows: rows.slice(Math.min(Math.max(0, first - 4), H - 17)), wind };
}

const why = {};
function make(i) {
  const [name, goal, plan] = PLANS[i], d = i / (PLANS.length - 1);
  for (let attempt = 0; attempt < 600; attempt++) {
    seed = 7919 * (i + 1) + attempt * 104729;
    const s = build(plan, d);
    if (!s) { why.high = (why.high ?? 0) + 1; continue; }
    const problems = lint(s.rows);
    if ((s.rows.join("").match(/\*/g) ?? []).length !== 3) problems.push({ why: "not three shards" });
    if (problems.length) { const k = problems[0].why; why[k] = (why[k] ?? 0) + 1; if (process.env.DEBUG && why[k] === 1) console.error(name, problems[0], "\n" + s.rows.join("\n")); continue; }
    const t = timed(s, 500);
    if (!t.ok) { why.timed = (why.timed ?? 0) + 1; if (process.env.DEBUG && why.timed < 4) console.error(name, "timed out at", t.at, "\n" + s.rows.join("\n")); continue; }
    console.error(`  ${i + FIRST} ${name}: ${s.rows[0].length} x ${s.rows.length}, ${Math.round(t.secs)} s, try ${attempt + 1}`);
    return { name, goal, ...s };
  }
  throw new Error(`${name}: no good layout ${JSON.stringify(why)}`);
}

// one level, for the parent below
if (process.env.SKY_GEN) {
  const i = +process.env.SKY_GEN;
  fs.writeFileSync(1, JSON.stringify(make(i)));
  process.exit(0);
}
const { spawn } = await import("child_process");
const os = await import("os");
const only = process.argv.slice(2).map((n) => +n - FIRST);
const { MORE_STRETCHES: had } = fs.existsSync(OUT) ? await import("../" + OUT) : { MORE_STRETCHES: [] };
const all = PLANS.map((_, i) => (only.length && !only.includes(i) ? had[i] : null));
const todo = all.flatMap((s, i) => (s ? [] : [i]));
let failed = 0;
await Promise.all(Array.from({ length: os.cpus().length }, async () => {
  for (let i; (i = todo.shift()) !== undefined; ) {
    const out = await new Promise((done) => {
      const p = spawn(process.execPath, ["--no-warnings", process.argv[1]], { env: { ...process.env, SKY_GEN: String(i) }, stdio: ["ignore", "pipe", "inherit"] });
      let text = "";
      p.stdout.on("data", (t) => (text += t));
      p.on("close", () => done(text));
    });
    try { all[i] = JSON.parse(out); } catch { failed++; if (out) console.log(out); }
  }
}));
if (failed) { console.error(`skybridge-gen: ${failed} stretches had no good layout; nothing written`); process.exit(1); }
fs.writeFileSync(OUT, `// Made by tools/skybridge-gen.mjs: don't edit by hand, change its plans and run it again. Levels ${FIRST} to ${all.length + FIRST - 1} of
// Skybridge Crossing, for the Minigames page, after the story's four (skybridgeLevels.ts).
import type { Stretch } from "./skybridgeLevels.ts";

export const MORE_STRETCHES: Stretch[] = [
${all.map((s) => `  {
    name: ${JSON.stringify(s.name)},
    goal: ${JSON.stringify(s.goal)},
${s.wind?.length ? `    wind: [${s.wind.map((w) => `{ from: ${w.from}, to: ${w.to}, dir: ${w.dir} }`).join(", ")}],\n` : ""}    rows: [
${s.rows.map((r) => `      "${r}",`).join("\n")}
    ],
  },`).join("\n")}
];
`);
console.log(`skybridge-gen: wrote ${all.length} stretches to ${OUT}`);
