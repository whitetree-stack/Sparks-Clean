// Tidiness rules for Skybridge maps, on the text rows (see games/skybridgeLevels.ts for the letters). Returns a list of
// problems. The same feel as the Climb's rules (climb-lint.mjs): nothing cramped, nothing standing on air.
//  - pits and gaps between rock are at least GAP cells across (a lift's shaft counts as filled);
//  - HEAD clear rows of rock over every place to stand;
//  - walkers, bushes, posts, the start and the gate stand on something wide enough;
//  - nothing nasty right by the start, the gate or a lantern post.

export const GAP = 4, HEAD = 4;
const FLOOR = "#=CG";

export function lint(rows) {
  const H = rows.length, W = rows[0].length, out = [];
  const at = (x, y) => (y < 0 || y >= H || x < 0 || x >= W ? "." : rows[y][x]);
  const bad = (y, x, why) => out.push({ y, x, why });
  const foes = [], calm = [];
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const ch = at(x, y);
      if ("PEKwb".includes(ch) && !FLOOR.includes(at(x, y + 1))) bad(y, x, `'${ch}' with nothing under it`);
      if ((ch === "w" || ch === "b") && (!FLOOR.includes(at(x - 1, y + 1)) || !FLOOR.includes(at(x + 1, y + 1)))) bad(y, x, `'${ch}' on too small a footing`);
      if ("swbz".includes(ch)) foes.push({ x, y, ch });
      if ("PEK".includes(ch)) calm.push({ x, y, ch });
      if ("sz*".includes(ch)) for (const [dx, dy] of [[1, 0], [-1, 0], [0, -1], [0, 1]]) if (ch !== "*" && at(x + dx, y + dy) === "#") bad(y, x, `'${ch}' up against rock`);
      if (ch === "#" || !FLOOR.includes(ch) || at(x, y - 1) === "#") continue;
      for (let k = 1; k <= HEAD; k++) if (at(x, y - k) === "#") { bad(y, x, `only ${k - 1} clear over a plank`); break; }
    }
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      if (at(x, y) !== "#" || at(x, y - 1) === "#") continue;
      for (let k = 2; k <= HEAD; k++) if (at(x, y - k) === "#") { bad(y, x, `only ${k - 1} clear over rock`); break; }
    }
  for (let y = 0; y < H; y++)
    for (let x = 1; x < W; x++) {
      if (at(x, y) === "#" || at(x - 1, y) !== "#") continue;
      let e = x;
      while (e < W && at(e, y) !== "#") e++;
      if (e < W && e - x < GAP) bad(y, x, `gap only ${e - x} wide`);
    }
  for (const f of foes) {
    for (const c of calm) if (Math.abs(c.x - f.x) < (c.ch === "P" ? 9 : 5) && Math.abs(c.y - f.y) < 6) bad(f.y, f.x, `'${f.ch}' too near '${c.ch}'`);
    for (const o of foes) if (o !== f && Math.abs(o.x - f.x) < 4 && Math.abs(o.y - f.y) < 4) bad(f.y, f.x, `'${f.ch}' on top of '${o.ch}'`);
  }
  return out;
}
