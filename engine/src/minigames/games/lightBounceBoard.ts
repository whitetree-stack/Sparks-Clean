// The rules of Light Bounce, kept apart from the drawing so a solver can check every grid (tools/light-bounce-test.mjs
// runs it over all of them). A board is a grid of cells: sun lamps send out a beam, prisms turn it by a right angle,
// planters stop it, ice melts where it shines, coloured glass tints it, and frozen flowers bloom when light of the
// right colour reaches them. A bloomed flower becomes a prism of its own that can be turned.
//
// Grids are written as text, one character per cell:
//   .  floor             #  planter (stops light)     i  ice (melts in light, then it is floor)
//   /  \  prism           >  <  ^  v  sun lamp, shining that way
//   f  g  flower (any light); it blooms into a / or \ prism
//   p  q  rose flower (rose light only), blooms into / or \       P  rose glass
//   c  d  bluebell (blue light only), blooms into / or \           C  blue glass

export type Colour = "gold" | "rose" | "blue";
export type Dir = 0 | 1 | 2 | 3; // right, down, left, up
export const DX = [1, 0, -1, 0], DY = [0, 1, 0, -1];

export type Cell =
  | { t: "floor" }
  | { t: "wall" }
  | { t: "ice" }
  | { t: "glass"; colour: Colour }
  | { t: "lamp"; dir: Dir }
  | { t: "prism"; slash: boolean; fixed?: boolean }
  | { t: "flower"; colour: Colour | null; slash: boolean };

export interface Board {
  w: number;
  h: number;
  cells: Cell[];
}

export function parse(rows: string[]): Board {
  const h = rows.length, w = Math.max(...rows.map((r) => r.length));
  const cells: Cell[] = [];
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const ch = rows[y][x] ?? ".";
      cells.push(cellOf(ch));
    }
  return { w, h, cells };
}

function cellOf(ch: string): Cell {
  switch (ch) {
    case "#": return { t: "wall" };
    case "i": return { t: "ice" };
    case "/": return { t: "prism", slash: true };
    case "\\": return { t: "prism", slash: false };
    case ">": return { t: "lamp", dir: 0 };
    case "v": return { t: "lamp", dir: 1 };
    case "<": return { t: "lamp", dir: 2 };
    case "^": return { t: "lamp", dir: 3 };
    case "f": return { t: "flower", colour: null, slash: true };
    case "g": return { t: "flower", colour: null, slash: false };
    case "p": return { t: "flower", colour: "rose", slash: true };
    case "q": return { t: "flower", colour: "rose", slash: false };
    case "c": return { t: "flower", colour: "blue", slash: true };
    case "d": return { t: "flower", colour: "blue", slash: false };
    case "P": return { t: "glass", colour: "rose" };
    case "C": return { t: "glass", colour: "blue" };
    default: return { t: "floor" };
  }
}

/** What changes as the puzzle is played: which way each turnable piece faces, what has bloomed and melted. */
export interface State {
  /** Per cell: true = "/", false = "\", for prisms and bloomed flowers. */
  slash: boolean[];
  bloomed: boolean[];
  melted: boolean[];
}

export function startState(b: Board): State {
  return {
    slash: b.cells.map((c) => (c.t === "prism" || c.t === "flower" ? c.slash : false)),
    bloomed: b.cells.map(() => false),
    melted: b.cells.map(() => false),
  };
}

export const cloneState = (s: State): State => ({ slash: [...s.slash], bloomed: [...s.bloomed], melted: [...s.melted] });

/** Cells the player can turn: prisms, and flowers once bloomed. */
export function turnable(b: Board, s: State, i: number): boolean {
  const c = b.cells[i];
  return (c.t === "prism" && !c.fixed) || (c.t === "flower" && s.bloomed[i]);
}

/** A straight run of light, from cell centre to cell centre, in one colour. */
export interface Segment { lamp: number; x0: number; y0: number; x1: number; y1: number; colour: Colour }

/** Where a lamp's beam ends: in a frozen flower, on ice, or against a planter, a lamp or the board's edge. */
export interface End { lamp: number; kind: "flower" | "ice" | "stop"; cell: number; colour: Colour }

export interface Trace {
  segments: Segment[];
  /** Cells the light reaches: flowers it lands on (with its colour), ice it shines on. */
  litFlowers: Map<number, Set<Colour>>;
  litIce: Set<number>;
  ends: End[];
}

/** Follow every lamp's beam across the board as it stands. */
export function trace(b: Board, s: State): Trace {
  const out: Trace = { segments: [], litFlowers: new Map(), litIce: new Set(), ends: [] };
  const seen = new Set<string>();
  b.cells.forEach((c, i) => {
    if (c.t !== "lamp") return;
    let x = i % b.w, y = Math.floor(i / b.w), dir: Dir = c.dir, colour: Colour = "gold";
    let sx = x, sy = y;
    const lamp = i;
    const seg = (x1: number, y1: number) => out.segments.push({ lamp, x0: sx, y0: sy, x1, y1, colour });
    for (let steps = 0; steps < 400; steps++) {
      const key = `${x},${y},${dir},${colour}`;
      if (seen.has(key)) break;
      seen.add(key);
      const nx = x + DX[dir], ny = y + DY[dir];
      if (nx < 0 || ny < 0 || nx >= b.w || ny >= b.h) {
        seg(x + DX[dir] * 0.5, y + DY[dir] * 0.5);
        out.ends.push({ lamp, kind: "stop", cell: -1, colour });
        break;
      }
      const j = ny * b.w + nx, cell = b.cells[j];
      x = nx;
      y = ny;
      if (cell.t === "wall" || cell.t === "lamp" || (cell.t === "ice" && !s.melted[j])) {
        if (cell.t === "ice") out.litIce.add(j);
        seg(x - DX[dir] * 0.5, y - DY[dir] * 0.5);
        out.ends.push({ lamp, kind: cell.t === "ice" ? "ice" : "stop", cell: j, colour });
        break;
      }
      if (cell.t === "glass") {
        seg(x, y);
        colour = cell.colour;
        sx = x;
        sy = y;
        continue;
      }
      const mirror = cell.t === "prism" || (cell.t === "flower" && s.bloomed[j]);
      if (cell.t === "flower" && !s.bloomed[j]) {
        seg(x, y);
        out.ends.push({ lamp, kind: "flower", cell: j, colour });
        if (!out.litFlowers.has(j)) out.litFlowers.set(j, new Set());
        out.litFlowers.get(j)!.add(colour);
        break;
      }
      if (mirror) {
        seg(x, y);
        dir = bounce(dir, s.slash[j]);
        sx = x;
        sy = y;
      }
    }
  });
  return out;
}

/** "/" turns right to up and down to left; "\" turns right to down and up to left. */
export function bounce(dir: Dir, slash: boolean): Dir {
  if (slash) return ([3, 2, 1, 0] as Dir[])[dir];
  return ([1, 0, 3, 2] as Dir[])[dir];
}

/** Does light of this colour wake this flower? Plain flowers take any light; coloured ones only their own. */
export function wakes(cell: Cell, colour: Colour): boolean {
  return cell.t === "flower" && (cell.colour === null || cell.colour === colour);
}

/**
 * Let the light do its work until nothing more changes: flowers it reaches bloom (and turn the beam from then on),
 * ice it touches melts. The game does the same over time; the solver does it at once.
 */
export function settle(b: Board, s: State): State {
  for (let guard = 0; guard < 50; guard++) {
    const t = trace(b, s);
    let changed = false;
    for (const [i, colours] of t.litFlowers) if (!s.bloomed[i] && [...colours].some((c) => wakes(b.cells[i], c))) { s.bloomed[i] = true; changed = true; }
    for (const i of t.litIce) if (!s.melted[i]) { s.melted[i] = true; changed = true; }
    if (!changed) break;
  }
  return s;
}

export const flowers = (b: Board) => b.cells.flatMap((c, i) => (c.t === "flower" ? [i] : []));
export const solved = (b: Board, s: State) => flowers(b).every((i) => s.bloomed[i]);

const keyOf = (b: Board, s: State) => b.cells.map((_, i) => (turnable(b, s, i) ? (s.slash[i] ? "/" : "\\") : s.bloomed[i] || s.melted[i] ? "*" : ".")).join("");

/**
 * The fewest turns to bloom every flower from here, and the first turn to make: a breadth-first search over the
 * board's states. Returns null if it can't be done from here (only start over helps).
 */
export function solve(b: Board, from: State, limit = 200000): { turns: number; first: number; end: State; moves: number[] } | null {
  const start = settle(b, cloneState(from));
  if (solved(b, start)) return { turns: 0, first: -1, end: start, moves: [] };
  const queue: { s: State; turns: number; first: number; moves: number[] }[] = [{ s: start, turns: 0, first: -1, moves: [] }];
  const seen = new Set([keyOf(b, start)]);
  for (let head = 0; head < queue.length && seen.size < limit; head++) {
    const { s, turns, first, moves } = queue[head];
    for (let i = 0; i < b.cells.length; i++) {
      if (!turnable(b, s, i)) continue;
      const next = cloneState(s);
      next.slash[i] = !next.slash[i];
      settle(b, next);
      const k = keyOf(b, next);
      if (seen.has(k)) continue;
      seen.add(k);
      const f = first < 0 ? i : first;
      if (solved(b, next)) return { turns: turns + 1, first: f, end: next, moves: [...moves, i] };
      queue.push({ s: next, turns: turns + 1, first: f, moves: [...moves, i] });
    }
  }
  return null;
}
