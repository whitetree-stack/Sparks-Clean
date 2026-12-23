// The rules of Rune Match, with no drawing, so tools/rune-match-test.mjs can play it too.
//
// Runes sit in a grid. Swapping two neighbours that makes a line of three or more clears them; the runes above drop
// down and new ones follow. Bigger matches leave a stone behind: four in a line an arrow that clears a whole row or
// column, an L or T a burst that clears the 3 x 3 around it, five in a line a prism that clears every rune of one
// kind. A stone goes off when it is swapped with anything, or when another stone reaches it.
//
// A level's grid is drawn in letters:
//   .  a rune          i  a rune on an ink stain      I  a rune on a thick stain (two goes)
//   #  bare wall       P  a torn page: it can't be matched, only brought down to the bottom of its column

export const RUNES = 6;
export const ROW = 6, COLUMN = 7, BURST = 8, PRISM = 9, PAGE = 10;
export const isRune = (k: number): boolean => k >= 0 && k < RUNES;
export const isStone = (k: number): boolean => k >= ROW && k <= PRISM;

export interface Tile {
  id: number;
  kind: number;
  /** Rows still to fall to its place; the game eases it to 0, the rules only set it. */
  drop: number;
}

/** What one stone did, for the game to draw. */
export interface Blast {
  kind: number;
  cell: number;
  /** The cells it reached. */
  cells: number[];
}

/** Everything one step of clearing did. */
export interface Step {
  /** Cells cleared, with the tile that was there. */
  cleared: { cell: number; tile: Tile }[];
  /** Stones left behind by big matches. */
  made: { cell: number; tile: Tile }[];
  blasts: Blast[];
  /** Cells whose ink got lighter. */
  inked: number[];
}

/** A line, or crossing lines, of one kind of rune. */
interface Group {
  kind: number;
  cells: number[];
  across: number;
  down: number;
}

/** A small repeatable random source, so a test can play the same game twice. */
export function seeded(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export class Board {
  readonly w: number;
  readonly h: number;
  readonly wall: boolean[];
  readonly ink: number[];
  tiles: (Tile | null)[];
  /** How many kinds of rune the level uses, 4 to 6. */
  readonly kinds: number;
  private random: () => number;
  private nextId = 1;

  constructor(rows: string[], kinds: number, random: () => number) {
    this.kinds = kinds;
    this.random = random;
    this.h = rows.length;
    this.w = rows[0].length;
    const letters = rows.join("").split("");
    this.wall = letters.map((c) => c === "#");
    this.ink = letters.map((c) => (c === "i" ? 1 : c === "I" ? 2 : 0));
    this.tiles = letters.map((c) => (c === "#" ? null : this.make(c === "P" ? PAGE : 0)));
    this.deal();
  }

  /** The same board to try a move on, leaving this one alone. */
  copy(): Board {
    const b: Board = Object.create(Board.prototype);
    return Object.assign(b, this, { ink: [...this.ink], tiles: this.tiles.map((t) => t && { ...t }) });
  }

  private make(kind: number, drop = 0): Tile {
    return { id: this.nextId++, kind, drop };
  }

  private anyRune(): number {
    return Math.floor(this.random() * this.kinds);
  }

  /** Give every rune a new kind, with nothing matched yet and at least one swap that works. Stones and pages stay. */
  deal(): void {
    for (let go = 0; go < 200; go++) {
      this.tiles.forEach((tile, i) => {
        if (!tile || !isRune(tile.kind)) return;
        do tile.kind = this.anyRune();
        while (this.makesThree(i));
      });
      if (this.groups().length === 0 && this.moves().length > 0) return;
    }
  }

  /** While dealing in reading order: would this cell finish a line with the two before it, or the two above? */
  private makesThree(i: number): boolean {
    const kind = this.tiles[i]!.kind, x = i % this.w;
    const same = (j: number) => j >= 0 && this.tiles[j]?.kind === kind;
    return (x >= 2 && same(i - 1) && same(i - 2)) || (same(i - this.w) && same(i - 2 * this.w));
  }

  /** The cell next to this one, or -1 past the edge. */
  beside(i: number, dx: number, dy: number): number {
    const x = (i % this.w) + dx, y = Math.floor(i / this.w) + dy;
    return x < 0 || y < 0 || x >= this.w || y >= this.h ? -1 : y * this.w + x;
  }

  swap(a: number, b: number): void {
    [this.tiles[a], this.tiles[b]] = [this.tiles[b], this.tiles[a]];
  }

  /** Would swapping these two do anything? */
  works(a: number, b: number): boolean {
    const p = this.tiles[a], q = this.tiles[b];
    if (!p || !q) return false;
    // A stone goes off whatever it is swapped with.
    if (isStone(p.kind) || isStone(q.kind)) return true;
    if (p.kind === q.kind) return false;
    this.swap(a, b);
    const ok = this.inLine(a) || this.inLine(b);
    this.swap(a, b);
    return ok;
  }

  /** Is the rune here part of three or more in a line? */
  private inLine(i: number): boolean {
    const kind = this.tiles[i]?.kind ?? -1;
    if (!isRune(kind)) return false;
    const run = (dx: number, dy: number) => {
      let n = 0;
      for (let j = this.beside(i, dx, dy); j >= 0 && this.tiles[j]?.kind === kind; j = this.beside(j, dx, dy)) n++;
      return n;
    };
    return run(-1, 0) + run(1, 0) >= 2 || run(0, -1) + run(0, 1) >= 2;
  }

  /** Every swap that works, as pairs of cells. */
  moves(): [number, number][] {
    const out: [number, number][] = [];
    for (let i = 0; i < this.tiles.length; i++)
      for (const j of [this.beside(i, 1, 0), this.beside(i, 0, 1)]) if (j >= 0 && this.works(i, j)) out.push([i, j]);
    return out;
  }

  /** The matches on the board now: lines of three or more, joined where lines of the same kind cross. */
  private groups(): Group[] {
    const lines: Group[] = [];
    const scan = (dx: number, dy: number) => {
      for (let i = 0; i < this.tiles.length; i++) {
        const kind = this.tiles[i]?.kind ?? -1;
        if (!isRune(kind)) continue;
        const before = this.beside(i, -dx, -dy);
        if (before >= 0 && this.tiles[before]?.kind === kind) continue;
        const cells = [i];
        for (let j = this.beside(i, dx, dy); j >= 0 && this.tiles[j]?.kind === kind; j = this.beside(j, dx, dy)) cells.push(j);
        if (cells.length >= 3) lines.push({ kind, cells, across: dx ? cells.length : 0, down: dy ? cells.length : 0 });
      }
    };
    scan(1, 0);
    scan(0, 1);
    const out: Group[] = [];
    for (const line of lines) {
      const joined = out.filter((g) => g.kind === line.kind && g.cells.some((c) => line.cells.includes(c)));
      const all = joined.reduce<Group>(
        (g, o) => ({ kind: g.kind, cells: [...new Set([...g.cells, ...o.cells])], across: Math.max(g.across, o.across), down: Math.max(g.down, o.down) }),
        line,
      );
      for (const g of joined) out.splice(out.indexOf(g), 1);
      out.push(all);
    }
    return out;
  }

  /**
   * Clear whatever is matched now, once. Null when nothing is.
   * @param focus the two cells just swapped, so a new stone lands where the player moved
   */
  match(focus: number[] = []): Step | null {
    const groups = this.groups();
    if (!groups.length) return null;
    const stones: { cell: number; kind: number }[] = [];
    for (const g of groups) {
      const longest = Math.max(g.across, g.down);
      const kind = longest >= 5 ? PRISM : g.across >= 3 && g.down >= 3 ? BURST : g.across === 4 ? ROW : g.down === 4 ? COLUMN : -1;
      if (kind < 0) continue;
      const cell = focus.find((f) => g.cells.includes(f)) ?? g.cells[Math.floor(g.cells.length / 2)];
      stones.push({ cell, kind });
    }
    const step = this.clear(groups.flatMap((g) => g.cells), []);
    for (const { cell, kind } of stones) {
      const tile = this.make(kind);
      this.tiles[cell] = tile;
      step.made.push({ cell, tile });
    }
    return step;
  }

  /**
   * After a swap: set off the stones in it. Null if neither tile is one. Two stones together do something bigger.
   * @param at where the player's own tile ended up, which is where a pair goes off
   */
  setOff(at: number, other: number): Step | null {
    const p = this.tiles[at], q = this.tiles[other];
    if (!p || !q || (!isStone(p.kind) && !isStone(q.kind))) return null;
    if (!isStone(p.kind) || !isStone(q.kind)) {
      const cell = isStone(p.kind) ? at : other, tile = this.tiles[cell]!, mate = isStone(p.kind) ? q : p;
      return this.clear([], [this.blast(cell, tile.kind, isRune(mate.kind) ? mate.kind : undefined)]);
    }
    // A pair: both are used up here, then the bigger blast goes out.
    const kinds = [p.kind, q.kind], prisms = kinds.filter((k) => k === PRISM).length, bursts = kinds.filter((k) => k === BURST).length;
    p.kind = q.kind = -1;
    const blasts: Blast[] = [];
    if (prisms === 2) blasts.push({ kind: PRISM, cell: at, cells: this.all() });
    else if (prisms === 1) {
      // Every rune of the commonest kind turns into the other stone, and they all go.
      const mate = kinds.find((k) => k !== PRISM)!, kind = this.commonest();
      const cells = this.all().filter((i) => this.tiles[i]!.kind === kind);
      blasts.push({ kind: PRISM, cell: at, cells });
      cells.forEach((c, n) => blasts.push(this.blast(c, mate === BURST ? BURST : n % 2 ? COLUMN : ROW)));
    } else if (bursts === 2) blasts.push({ kind: BURST, cell: at, cells: this.around(at, 2) });
    else if (bursts === 1)
      for (const d of [-1, 0, 1]) {
        const r = this.beside(at, 0, d), c = this.beside(at, d, 0);
        if (r >= 0) blasts.push(this.blast(r, ROW));
        if (c >= 0) blasts.push(this.blast(c, COLUMN));
      }
    else blasts.push(this.blast(at, ROW), this.blast(at, COLUMN));
    return this.clear([at, other], blasts);
  }

  /** Set off one stone where it stands. */
  tap(cell: number): Step | null {
    const tile = this.tiles[cell];
    return tile && isStone(tile.kind) ? this.clear([], [this.blast(cell, tile.kind)]) : null;
  }

  private all(): number[] {
    return this.tiles.flatMap((t, i) => (t ? [i] : []));
  }

  private around(cell: number, reach: number): number[] {
    const out: number[] = [];
    for (let dy = -reach; dy <= reach; dy++)
      for (let dx = -reach; dx <= reach; dx++) {
        const j = this.beside(cell, dx, dy);
        if (j >= 0 && !this.wall[j]) out.push(j);
      }
    return out;
  }

  private commonest(): number {
    const count = new Array<number>(RUNES).fill(0);
    for (const t of this.tiles) if (t && isRune(t.kind)) count[t.kind]++;
    return count.indexOf(Math.max(...count));
  }

  /** What a stone reaches from a cell. A prism takes one kind of rune: the one it was swapped with, or the commonest. */
  private blast(cell: number, kind: number, take = this.commonest()): Blast {
    const x = cell % this.w, y = Math.floor(cell / this.w);
    const cells =
      kind === ROW ? this.all().filter((i) => Math.floor(i / this.w) === y)
      : kind === COLUMN ? this.all().filter((i) => i % this.w === x)
      : kind === BURST ? this.around(cell, 1)
      : [cell, ...this.all().filter((i) => this.tiles[i]!.kind === take)];
    return { kind, cell, cells };
  }

  /** Take these cells off the board, and everything the stones among them reach in turn. Pages stay. */
  private clear(cells: number[], blasts: Blast[]): Step {
    const step: Step = { cleared: [], made: [], blasts, inked: [] };
    const gone = new Set<number>();
    const queue = [...cells, ...blasts.flatMap((b) => b.cells)];
    const fired = new Set(blasts.map((b) => b.cell));
    for (let n = 0; n < queue.length; n++) {
      const cell = queue[n], tile = this.tiles[cell];
      if (gone.has(cell) || !tile || tile.kind === PAGE) continue;
      gone.add(cell);
      if (isStone(tile.kind) && !fired.has(cell)) {
        fired.add(cell);
        const b = this.blast(cell, tile.kind);
        blasts.push(b);
        queue.push(...b.cells);
      }
    }
    for (const cell of gone) {
      step.cleared.push({ cell, tile: this.tiles[cell]! });
      this.tiles[cell] = null;
      if (this.ink[cell] > 0) {
        this.ink[cell]--;
        step.inked.push(cell);
      }
    }
    return step;
  }

  /** Let everything fall into the gaps and fill up from the top. Bare wall splits a column: each part fills itself. */
  fall(): boolean {
    let moved = false;
    for (let x = 0; x < this.w; x++) {
      let bottom = this.h - 1;
      while (bottom >= 0) {
        if (this.wall[bottom * this.w + x]) { bottom--; continue; }
        let top = bottom;
        while (top > 0 && !this.wall[(top - 1) * this.w + x]) top--;
        let to = bottom;
        for (let y = bottom; y >= top; y--) {
          const tile = this.tiles[y * this.w + x];
          if (!tile) continue;
          if (to !== y) {
            this.tiles[to * this.w + x] = tile;
            this.tiles[y * this.w + x] = null;
            tile.drop = to - y;
            moved = true;
          }
          to--;
        }
        const short = to - top + 1;
        for (let y = to; y >= top; y--) {
          this.tiles[y * this.w + x] = this.make(this.anyRune(), short);
          moved = true;
        }
        bottom = top - 1;
      }
    }
    return moved;
  }

  /** Take away the pages that have reached the bottom of their column. */
  takePages(): { cell: number; tile: Tile }[] {
    const out: { cell: number; tile: Tile }[] = [];
    this.tiles.forEach((tile, i) => {
      if (tile?.kind !== PAGE || !this.isFloor(i)) return;
      out.push({ cell: i, tile });
      this.tiles[i] = null;
    });
    return out;
  }

  /** The lowest cell of its column. */
  isFloor(i: number): boolean {
    for (let j = this.beside(i, 0, 1); j >= 0; j = this.beside(j, 0, 1)) if (!this.wall[j]) return false;
    return true;
  }
}

/** What a level asks for: runes of a kind to gather, ink to lift, pages to bring down. */
export interface Goals {
  runes: Partial<Record<number, number>>;
  ink: number;
  pages: number;
}

/** Take one step's results off what is still to do. */
export function countStep(left: Goals, step: Step): void {
  for (const { tile } of step.cleared) if (left.runes[tile.kind]) left.runes[tile.kind]!--;
  left.ink = Math.max(0, left.ink - step.inked.length);
}

export const remaining = (g: Goals): number => Object.values(g.runes).reduce<number>((a, b) => a + (b ?? 0), 0) + g.ink + g.pages;

/** Make one swap's first step on a board. Null if it does nothing (the tiles are then back where they were). */
export function play(board: Board, from: number, to: number): Step | null {
  if (!board.works(from, to)) return null;
  board.swap(from, to);
  return board.setOff(to, from) ?? board.match([to, from]);
}

/** The swap that does most for what is left to do: the hint, and how the test plays. */
export function bestMove(board: Board, left: Goals): [number, number] | null {
  let best: [number, number] | null = null, top = -Infinity;
  for (const [a, b] of board.moves()) {
    const trial = board.copy();
    const step = play(trial, a, b);
    if (!step) continue;
    let score = step.cleared.length * 0.2 + step.made.length * 2.5 - step.blasts.length;
    const need = { ...left.runes };
    for (const { cell, tile } of step.cleared) {
      if ((need[tile.kind] ?? 0) > 0) {
        need[tile.kind]!--;
        score += 2;
      }
      // Anything cleared under a page brings it down.
      if (left.pages > 0) for (let y = Math.floor(cell / board.w) - 1; y >= 0; y--) if (board.tiles[y * board.w + (cell % board.w)]?.kind === PAGE) score += 3;
    }
    score += step.inked.length * 3;
    // Low on the board shakes more loose above.
    score += Math.floor(a / board.w) * 0.05;
    if (score > top) [best, top] = [[a, b], score];
  }
  return best;
}
