// Gear Fit's rules, with no drawing, so the level tools can run them in node. The board is the clocktower's peg wall:
// 7 pegs across, 4 down. Gears come in three sizes, and whether two gears on nearby pegs mesh, miss each other or
// clash is fixed by how far apart the pegs are (see `relation`). The drive wheel turns clockwise; every mesh turns the
// next gear the other way. A train jams if it meets a stuck gear or closes a loop of odd length (two gears that would
// each have to turn both ways).

export const COLS = 7;
export const ROWS = 4;
export const PEGS = COLS * ROWS;

export type Size = 0 | 1 | 2;
export const SIZES: Size[] = [0, 1, 2];
export const SIZE_NAME = ["small", "medium", "large"] as const;
/** Pitch radius of each size, in pixels on the 1920×1080 wall: small+medium = a row apart, medium+medium = a peg across. */
export const RADIUS = [75, 110, 145];

export type Spin = "cw" | "ccw" | "any";

export interface Board {
  name: string;
  goal: string;
  /** Peg and gear size of the drive wheel (turns clockwise). */
  drive: [number, Size];
  /** The clock hands to set turning: peg, gear size, and which way they must turn. */
  hands: [number, Size, Spin][];
  /** Pegs with an acorn jammed on them: nothing can go there. */
  acorns: number[];
  /** Gears jammed fast by acorns: any train that meshes with one stops. */
  stuck: [number, Size][];
  /** Gears in the tray: small, medium, large (null = as many as you like). */
  tray: [number, number, number] | null;
  /** The fewest gears that do it, and one way (peg, size). */
  par: number;
  solution: [number, Size][];
}

export type Relation = "mesh" | "clash" | "free";

/** How two gears on pegs a and b get on. Same peg: clash. */
export function relation(a: number, za: Size, b: number, zb: Size): Relation {
  const dx = Math.abs((a % COLS) - (b % COLS)), dy = Math.abs(Math.floor(a / COLS) - Math.floor(b / COLS));
  if (dx === 0 && dy === 0) return "clash";
  const lo = Math.min(za, zb), hi = Math.max(za, zb);
  if (dy === 0 && dx === 1) {
    // a peg across: medium+medium or small+large mesh; small+small and small+medium miss; bigger pairs clash
    if ((lo === 1 && hi === 1) || (lo === 0 && hi === 2)) return "mesh";
    return lo === 0 ? "free" : "clash";
  }
  if (dx === 0 && dy === 1) {
    // a row apart: small+medium mesh, small+small miss, anything bigger clashes
    if (lo === 0 && hi === 1) return "mesh";
    return lo === 0 && hi === 0 ? "free" : "clash";
  }
  if (dx === 1 && dy === 1) return lo === 2 ? "mesh" : "free";
  return "free";
}

/** Every gear on the wall, fixed or placed. */
export interface Gear {
  peg: number;
  size: Size;
  kind: "drive" | "hands" | "stuck" | "placed";
}

export function fixedGears(b: Board): Gear[] {
  return [
    { peg: b.drive[0], size: b.drive[1], kind: "drive" },
    ...b.hands.map(([peg, size]): Gear => ({ peg, size, kind: "hands" })),
    ...b.stuck.map(([peg, size]): Gear => ({ peg, size, kind: "stuck" })),
  ];
}

/** Can a gear of this size go on this peg, next to these gears? */
export function fits(b: Board, gears: Gear[], peg: number, size: Size): boolean {
  if (b.acorns.includes(peg)) return false;
  return gears.every((g) => relation(g.peg, g.size, peg, size) !== "clash");
}

export interface Motion {
  /** Per gear (same order as given): +1 clockwise, -1 the other way, 0 still. */
  spin: number[];
  /** The drive's train is jammed (a stuck gear, or a gear asked to turn both ways). */
  jammed: boolean;
  /** Which gears are jammed, to shake them. */
  jam: boolean[];
}

/** Which way everything turns. */
export function motion(gears: Gear[]): Motion {
  const n = gears.length;
  const spin = new Array<number>(n).fill(0);
  const drive = gears.findIndex((g) => g.kind === "drive");
  const seen = new Array<boolean>(n).fill(false);
  let jammed = false;
  const queue = [drive];
  seen[drive] = true;
  spin[drive] = 1;
  for (let h = 0; h < queue.length; h++) {
    const i = queue[h];
    for (let j = 0; j < n; j++) {
      if (j === i || relation(gears[i].peg, gears[i].size, gears[j].peg, gears[j].size) !== "mesh") continue;
      if (gears[j].kind === "stuck") jammed = true;
      if (!seen[j]) {
        seen[j] = true;
        spin[j] = -spin[i];
        queue.push(j);
      } else if (spin[j] === spin[i]) jammed = true;
    }
  }
  const jam = seen.map((s, i) => jammed && (s || gears[i].kind === "stuck") && meshesAny(gears, i, seen));
  if (jammed) spin.fill(0);
  return { spin, jammed, jam };
}

function meshesAny(gears: Gear[], i: number, train: boolean[]): boolean {
  if (train[i]) return true;
  return gears.some((g, j) => train[j] && relation(g.peg, g.size, gears[i].peg, gears[i].size) === "mesh");
}

/** Every set of hands turning the right way. */
export function solved(b: Board, gears: Gear[], m = motion(gears)): boolean {
  if (m.jammed) return false;
  let k = 0;
  return gears.every((g, i) => {
    if (g.kind !== "hands") return true;
    const want = b.hands[k++][2];
    return m.spin[i] !== 0 && (want === "any" || (want === "cw") === (m.spin[i] > 0));
  });
}

export function placedGears(b: Board, placed: [number, Size][]): Gear[] {
  return [...fixedGears(b), ...placed.map(([peg, size]): Gear => ({ peg, size, kind: "placed" }))];
}

/**
 * The fewest gears that set every hand turning the right way, and one way to do it. A best-first search over the
 * gears hung so far, that only ever adds a gear meshing with the drive's train (a gear anywhere else does nothing),
 * guided by how many pegs still lie between the train and each unturned clock (never more than the gears it needs, so
 * the first answer found is a shortest one). Null if it can't be done in `maxGears`, or the search gives up past
 * `limit` boards.
 */
export function solve(b: Board, limit = 400000, maxGears = 14): { par: number; solution: [number, Size][] } | null {
  const fixed = fixedGears(b);
  const key = (p: [number, Size][]) => p.map(([peg, z]) => peg * 3 + z).sort((x, y) => x - y).join(",");
  const cheb = (a: number, c: number) => Math.max(Math.abs((a % COLS) - (c % COLS)), Math.abs(Math.floor(a / COLS) - Math.floor(c / COLS)));
  const buckets: [number, Size][][][] = [];
  const push = (p: [number, Size][], f: number) => (buckets[f] ??= []).push(p);
  const seen = new Set<string>([""]);
  push([], 0);
  for (let f = 0; f < buckets.length || f <= maxGears; f++) {
    const bucket = buckets[f];
    if (!bucket) continue;
    while (bucket.length) {
      const placed = bucket.pop()!;
      const gears = [...fixed, ...placed.map(([peg, size]): Gear => ({ peg, size, kind: "placed" }))];
      const m = motion(gears);
      if (solved(b, gears, m)) return { par: placed.length, solution: placed };
      if (m.jammed || placed.length >= maxGears) continue;
      const used = [0, 0, 0];
      for (const [, z] of placed) used[z]++;
      const train = gears.filter((_, i) => m.spin[i] !== 0);
      for (let peg = 0; peg < PEGS; peg++) {
        for (const z of SIZES) {
          if (b.tray && used[z] >= b.tray[z]) continue;
          if (!train.some((g) => relation(g.peg, g.size, peg, z) === "mesh")) continue;
          if (!fits(b, gears, peg, z)) continue;
          const p: [number, Size][] = [...placed, [peg, z]];
          const k = key(p);
          if (seen.has(k)) continue;
          seen.add(k);
          if (seen.size > limit) return null;
          // a lower bound on the gears still needed: each new gear reaches at most one peg further
          const child: Gear[] = [...gears, { peg, size: z, kind: "placed" }];
          const cm = motion(child);
          if (cm.jammed) continue;
          const reach = child.filter((_, i) => cm.spin[i] !== 0);
          let h = 0;
          child.forEach((g, i) => {
            if (g.kind === "hands" && cm.spin[i] === 0) h = Math.max(h, Math.min(...reach.map((r) => cheb(r.peg, g.peg))) - 1);
          });
          const g2 = p.length + Math.max(0, h);
          if (g2 <= maxGears) push(p, Math.max(f, g2));
        }
      }
    }
  }
  return null;
}
