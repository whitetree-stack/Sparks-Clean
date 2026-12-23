// Tidiness rules for Climb maps, on the text rows (see games/climbLevels.ts for the letters). Returns a list of
// problems, each with its row and column. Used by climb-test.mjs and the level generator.
//  - nothing hangs from nothing: hanging thorns, falling scrap, lurkers and spider threads need rock above; thorns
//    and walking enemies need something under them; wall enemies need a wall beside them.
//  - no cramped gaps: the boys are drawn about two and a half tiles tall and two tiles wide, and a full jump rises
//    about three and a half tiles, so every gap between rock is at least GAP tiles across and every place to stand
//    has HEAD clear tiles above it (Ryan found 3 and 3 possible but fiddly: "more annoying than challenging").
//  - no cobra spits, and no gazer fires, along a moss ring's row: that's where a boy out of hearts wakes up.

export const GAP = 4, HEAD = 4;
const solid = (ch) => ch === "#" || ch === "C";
const floor = (ch) => ch === "#" || ch === "C" || ch === "=";

export function lint(rows) {
  const H = rows.length, W = rows[0].length, out = [];
  const at = (x, y) => (x < 0 || x >= W || y >= H ? "#" : y < 0 ? "." : rows[y][x]);
  const firstE = rows.findIndex((r) => r.includes("E"));
  const bad = (y, x, why) => out.push({ y, x, why });
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const ch = at(x, y);
      if (ch === "v" && at(x, y - 1) !== "#" && at(x, y - 1) !== "v") bad(y, x, "hanging thorns with nothing above");
      if (ch === "^" && !floor(at(x, y + 1))) bad(y, x, "thorns with nothing under them");
      if ((ch === "F" || ch === "l" || ch === "d") && at(x, y - 1) !== "#" && at(x, y - 1) !== "=") bad(y, x, ({ F: "scrap", l: "lurker", d: "ember bat" })[ch] + " not under rock");
      if (ch === "S") {
        let t = y;
        while (t > 0 && at(x, t - 1) !== "#") t--;
        if (t === 0) bad(y, x, "spider thread tied to nothing");
      }
      if ("bhpuonKP".includes(ch) && !floor(at(x, y + 1))) bad(y, x, `'${ch}' with nothing under it`);
      if (ch === "z" && ![at(x - 1, y), at(x + 1, y), at(x, y - 1)].some(solid) && !floor(at(x, y + 1))) bad(y, x, "a gazer stuck to nothing");
      if (ch === "g" && at(x - 1, y) !== "#" && at(x + 1, y) !== "#") bad(y, x, `'${ch}' not by a wall`);
    }
  rows.forEach((r, y) => { const m = /K[^#C]*[pz]|[pz][^#C]*K/.exec(r); if (m) bad(y, m.index, "something fires at a moss ring"); });
  // gaps between rock along each row, below the way out
  for (let y = firstE + 1; y < H; y++) {
    let x = 0;
    while (x < W) {
      if (solid(at(x, y))) { x++; continue; }
      let e = x;
      while (e < W && !solid(at(e, y))) e++;
      if (x > 0 && e < W && e - x < GAP) bad(y, x, `gap only ${e - x} wide`);
      x = e;
    }
  }
  // headroom over every place to stand
  for (let y = firstE + HEAD; y < H; y++)
    for (let x = 0; x < W; x++) {
      if (!floor(at(x, y)) || solid(at(x, y - 1)) || at(x, y - 1) === "=" || at(x, y - 1) === "^") continue;
      for (let k = 1; k <= HEAD; k++) if (solid(at(x, y - k))) { bad(y - 1, x, `only ${k - 1} clear above a place to stand`); break; }
    }
  return out;
}
