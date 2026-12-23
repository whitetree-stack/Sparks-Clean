// Hold the Light's places: each one a clearing in the forest at night, drawn as a text map and grown into a full map
// (rocks, trees, terraces with stairs, paths, flowers) the same way every time. No pictures here, so the tests can
// check every map: that nothing walled off is left open, and that critters always find a way to him.
//
// One letter is a block of 2 x 2 tiles (32 art px):
//   T  woods, nobody gets in          .  grass          :  a dirt path          *  where he starts (the rune circle)
//   #  a terrace, a step up: its edge is a stone wall, with stairs at  v (bottom)  ^ (top)  < (left)  > (right)
//   t  a tree     G  a great old tree    p  a pine     o  a boulder    O  tall rocks    s  small stones
//   n  a bush     =  a log               ,  flowers    L  a beacon stone he can light

export const TILE = 16;
const B = 2;

export interface Box { x0: number; y0: number; x1: number; y1: number }
/** A tree, rock or plant standing at (x, y), its bottom middle, in art px. */
export interface Prop { k: string; x: number; y: number }

export interface HoldPlace {
  name: string;
  /** Which trees grow here, and how many of the leafy ones have turned gold (0 to 1). */
  woods: "pine" | "leaf" | "mixed";
  autumn: number;
  /** Moonlight or dawn over the whole ground: a colour multiplied in. */
  tint?: string;
  seed: number;
  /** Groves and rock piles per hundred tiles of map. */
  clutter: number;
  rows: string[];
}

/** What stands how wide and deep on the ground, in tiles; trunks take one tile but are thinner than it. */
const TREES = {
  pine: ["pine1", "pine2", "pine3", "pine4", "pine6", "pine7", "pine8", "fir1", "fir2", "spruce1", "spruce2", "spruce3"],
  leaf: ["tree1", "tree2", "tree3", "tree4", "tree5"],
  /** Low ones for the near side of a wood, where tall trees would hide him. */
  low: ["pine5", "tree5", "bush", "bush", "bush", "b9", "b10"],
};
const ROCKS = { small: ["s4", "s5", "s6", "s3", "s9", "b5"], boulder: ["s0", "s1", "b9", "b10", "b11", "b12", "m2", "m5"], tall: ["m0", "m1", "m3", "m4", "t0", "t1", "t2", "t3", "w0", "w1", "w2", "w3", "w4", "b13"] };
/** Width on the ground and how deep, in px. */
const FEET: Record<string, [number, number]> = {
  s0: [26, 12], s1: [28, 11], s3: [14, 10], s4: [13, 10], s5: [12, 8], s6: [10, 8], s9: [15, 11],
  b5: [22, 12], b9: [28, 14], b10: [30, 13], b11: [30, 14], b12: [42, 15], b13: [44, 22],
  m0: [24, 15], m1: [22, 14], m2: [24, 15], m3: [28, 15], m4: [30, 15], m5: [30, 15],
  t0: [29, 24], t1: [30, 24], t2: [32, 24], t3: [31, 24], w0: [38, 24], w1: [41, 22], w2: [46, 22], w3: [41, 20], w4: [40, 20],
  log2: [26, 7], tree6: [18, 9],
};
const TRUNK: [number, number] = [9, 7];
const FLOWERS = ["flower1", "flower2", "flower3", "flower4", "flower5", "flower6"];

/** A random that gives the same place every time. */
export function seeded(seed: number): () => number {
  let s = seed;
  return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
}

export class HoldMap {
  readonly place: HoldPlace;
  /** Size in tiles, and in art px. */
  readonly w: number;
  readonly h: number;
  readonly W: number;
  readonly H: number;
  /** 0 open; 1 a wall, a cliff or thick woods (the whole tile); 2 something standing on it (`box`). */
  readonly solid: Uint8Array;
  readonly box: (Box | undefined)[];
  readonly raised: Uint8Array;
  /** Stairs, by tile: the cliff sheet's tile to draw. */
  readonly stairs = new Map<number, number>();
  readonly dirt: Uint8Array;
  readonly mid: Uint8Array;
  readonly deep: Uint8Array;
  /** Standing things, and the little plants painted on the ground. */
  readonly props: Prop[] = [];
  readonly flora: Prop[] = [];
  readonly beacons: { x: number; y: number }[] = [];
  readonly start = { x: 0, y: 0 };
  /** For every tile, the nearest open one he can walk to (itself, if it is one). */
  readonly near: Int32Array;
  readonly open: number[] = [];

  constructor(place: HoldPlace) {
    this.place = place;
    const rows = place.rows, w = (this.w = rows[0].length * B), h = (this.h = rows.length * B), n = w * h;
    this.W = w * TILE;
    this.H = h * TILE;
    this.solid = new Uint8Array(n);
    this.box = new Array(n);
    this.raised = new Uint8Array(n);
    this.dirt = new Uint8Array(n);
    this.mid = new Uint8Array(n);
    this.deep = new Uint8Array(n);
    this.near = new Int32Array(n).fill(-1);
    const R = seeded(place.seed);
    this.terraces(rows, R);
    this.ground(rows, R);
    this.plant(rows, R);
    this.groves(R);
    this.settle();
    this.scatter(R);
    this.props.sort((a, b) => a.y - b.y);
  }

  at(rows: string[], cx: number, cy: number): string {
    return rows[cy]?.[cx] ?? "T";
  }

  /** The stone walls round each terrace, and the stairs through them. */
  private terraces(rows: string[], R: () => number): void {
    const { w, h, raised } = this, cw = rows[0].length;
    // everything a terrace's edge goes round is up on it: what can't be reached from the woods without crossing the edge
    const low = new Set([0]);
    for (const i of low) for (const j of [i - 1, i + 1, i - cw, i + cw]) {
      const x = j % cw, y = Math.floor(j / cw);
      if (j >= 0 && y < rows.length && Math.abs(x - (i % cw)) <= 1 && !"#^v<>".includes(rows[y][x])) low.add(j);
    }
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) raised[y * w + x] = low.has((y >> 1) * cw + (x >> 1)) ? 0 : 1;
    const r = (x: number, y: number) => x >= 0 && y >= 0 && x < w && y < h && raised[y * w + x] === 1;
    // corners stepped off, so a terrace looks like a hillock and not a box
    const cuts: number[] = [];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      if (!r(x, y)) continue;
      for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
        if (r(x + sx, y) || r(x, y + sy)) continue;
        // how far both edges run straight from here with no stairs
        let len = 0;
        const edge = (X: number, Y: number) => r(X, Y) && "#,".includes(this.at(rows, X >> 1, Y >> 1));
        while (len < 9 && edge(x - sx * len, y) && !r(x - sx * len, y + sy) && edge(x, y - sy * len) && !r(x + sx, y - sy * len)) len++;
        const n = len >= 8 ? 2 + Math.floor(R() * 3) : len >= 6 ? 2 : 0;
        for (let j = 0; j < n; j++) for (let i = 0; i < (n - j) * (n > 3 ? 1 : 2) - (n > 3 ? 0 : 1); i++) if (i < len - 3) cuts.push((y - sy * j) * w + x - sx * i);
      }
    }
    for (const i of cuts) raised[i] = 0;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = y * w + x, c = this.at(rows, x >> 1, y >> 1);
      if (!r(x, y)) {
        // the wall's face, below its rim
        if (r(x, y - 1)) this.solid[i] = 1;
        continue;
      }
      if (this.rim(x, y) !== 98) this.solid[i] = 1;
      const run = (dx: number, dy: number, ch: string) => this.at(rows, (x + dx) >> 1, (y + dy) >> 1) === ch;
      if (c === "v" && !r(x, y + 1)) {
        const k = !run(-1, 0, "v") ? 0 : !run(1, 0, "v") ? 2 : 1;
        this.stairs.set(i, 28 + k);
        this.stairs.set(i + w, 50 + k);
      } else if (c === "^" && !r(x, y - 1)) this.stairs.set(i, !run(-1, 0, "^") ? 6 : !run(1, 0, "^") ? 8 : 7);
      else if ((c === "<" && !r(x - 1, y)) || (c === ">" && !r(x + 1, y))) this.stairs.set(i, (c === "<" ? 5 : 9) + 22 * (!run(0, -1, c) ? 0 : !run(0, 1, c) ? 2 : 1));
    }
    for (const i of this.stairs.keys()) this.solid[i] = 0;
  }

  /** The cliff sheet's rim tile for a raised tile: which of its corners touch lower ground (98: none, it's all ground). */
  rim(x: number, y: number): number {
    const { w, h, raised } = this;
    const r = (dx: number, dy: number) => { const X = x + dx, Y = y + dy; return X < 0 || Y < 0 || X >= w || Y >= h || raised[Y * w + X] === 1; };
    const n = r(0, -1), s = r(0, 1), l = r(-1, 0), e = r(1, 0);
    const k = (n && l && r(-1, -1) ? 0 : 1) + (n && e && r(1, -1) ? 0 : 2) + (s && l && r(-1, 1) ? 0 : 4) + (s && e && r(1, 1) ? 0 : 8);
    return [98, 23, 25, 2, 67, 44, 24, 1, 69, 68, 48, 3, 90, 66, 70, 99][k];
  }

  /** Dirt where the paths run, darker grass under the woods and in patches. */
  private ground(rows: string[], R: () => number): void {
    const { w, h } = this;
    // rough noise: random spots, blurred twice
    const noise = () => {
      let a = Float32Array.from({ length: w * h }, () => R());
      for (let k = 0; k < 3; k++) {
        const b = new Float32Array(w * h);
        for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
          let s = 0, c = 0;
          for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
            const X = x + dx, Y = y + dy;
            if (X < 0 || Y < 0 || X >= w || Y >= h) continue;
            s += a[Y * w + X];
            c++;
          }
          b[y * w + x] = s / c;
        }
        a = b;
      }
      return a;
    };
    const a = noise(), b = noise(), d = noise(), path = new Float32Array(w * h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      // how much path lies round here, so its edges come out rounded
      let s = 0;
      for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) if (":*v^<>".includes(this.at(rows, (x + dx) >> 1, (y + dy) >> 1))) s++;
      path[y * w + x] = s / 25;
    }
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = y * w + x;
      let woods = 0;
      for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) if (this.at(rows, (x + dx) >> 1, (y + dy) >> 1) === "T") woods++;
      this.mid[i] = a[i] > 0.52 || woods > 3 ? 1 : 0;
      this.deep[i] = b[i] > 0.555 || woods > 11 ? 1 : 0;
      this.dirt[i] = !this.solid[i] && (path[i] + (d[i] - 0.5) * 2.6 > 0.42 || (!woods && d[i] > 0.585)) ? 1 : 0;
    }
  }

  private plant(rows: string[], R: () => number): void {
    const { w, place } = this;
    const any = (l: readonly string[]) => l[Math.floor(R() * l.length)];
    const golden = (k: string) => (k.startsWith("tree") && R() < place.autumn ? `${k}y` : k);
    const tree = () => golden(any(place.woods === "pine" ? TREES.pine : place.woods === "leaf" ? TREES.leaf : R() < 0.5 ? TREES.pine : TREES.leaf));
    for (let cy = 0; cy < rows.length; cy++) for (let cx = 0; cx < rows[0].length; cx++) {
      const c = rows[cy][cx], x = (cx * B + 1) * TILE, y = (cy * B + 1) * TILE;
      if (c === "T") {
        for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) this.solid[(cy * B + dy) * w + cx * B + dx] = 1;
        // the near side of a wood, just below open ground, grows only low things
        const near = this.at(rows, cx, cy - 1) !== "T" || (this.at(rows, cx, cy - 2) !== "T" && R() < 0.5);
        const k = near ? golden(any(TREES.low)) : tree();
        this.props.push({ k, x: Math.round(x + (R() - 0.5) * 18), y: Math.round(y + (near ? 2 : 6) + (R() - 0.5) * 14) });
        if (R() < 0.3) this.props.push({ k: "bush", x: Math.round(x + (R() - 0.5) * 26), y: Math.round(y + 10 + (R() - 0.5) * 8) });
      } else if (c === "t") this.stand(tree(), x, y + 10);
      else if (c === "p") this.stand(any(TREES.pine), x, y + 10);
      else if (c === "G") this.stand(golden("tree6"), x, y + 12);
      else if (c === "o") this.stand(any(ROCKS.boulder), x, y + 12);
      else if (c === "O") this.stand(any(ROCKS.tall), x, y + 14);
      else if (c === "s") this.stand(any(ROCKS.small), x + Math.round((R() - 0.5) * 8), y + 10);
      else if (c === "=") this.stand("log2", x, y + 8);
      else if (c === "n") {
        this.props.push({ k: "bush", x: x - 8, y: y + 2 }, { k: "bush", x: x + 6, y: y + 9 });
      } else if (c === ",") for (let i = 0; i < 3; i++) this.flora.push({ k: any(FLOWERS), x: Math.round(x - 12 + i * 12 + R() * 4), y: Math.round(y + (R() - 0.5) * 22) });
      else if (c === "L") {
        this.beacons.push({ x, y: y + 6 });
        this.block(x, y + 6, 16, 9);
      } else if (c === "*") { this.start.x = x; this.start.y = y; }
    }
  }

  /** Little groves and rock piles out in the open, off the paths and away from stairs and where he starts. */
  private groves(R: () => number): void {
    const { w, place, solid, dirt } = this;
    const any = (l: readonly string[]) => l[Math.floor(R() * l.length)];
    const roomy = (x: number, y: number, r: number) => {
      const c = this.cell(x, y);
      for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) { const j = c + dy * w + dx; if (solid[j] !== 0 || this.stairs.has(j)) return false; }
      return Math.hypot(x - this.start.x, y - this.start.y) > 90;
    };
    const want = Math.round((this.w * this.h * place.clutter) / 100);
    for (let made = 0, tries = 0; made < want && tries < 4000; tries++) {
      const x = R() * this.W, y = R() * this.H;
      if (!roomy(x, y, 3) || dirt[this.cell(x, y)]) continue;
      made++;
      const stony = R() < 0.4, n = 2 + Math.floor(R() * 3), a0 = R() * 6.3;
      for (let k = 0; k < n; k++) {
        const a = a0 + (k / n) * 6.3, px = Math.round(x + Math.cos(a) * 17), py = Math.round(y + Math.sin(a) * 13);
        if (solid[this.cell(px, py)]) continue;
        if (stony) this.stand(any(k ? ROCKS.small : R() < 0.5 ? ROCKS.boulder : ROCKS.tall), px, py);
        else if (k && R() < 0.35) this.props.push({ k: "bush", x: px, y: py });
        else {
          const leafy = place.woods === "leaf" || (place.woods === "mixed" && R() < 0.5), t = any(leafy ? TREES.leaf : TREES.pine);
          this.stand(leafy && R() < place.autumn ? `${t}y` : t, px, py);
        }
      }
    }
  }

  private stand(k: string, x: number, y: number): void {
    this.props.push({ k, x, y });
    const [fw, fh] = FEET[k.replace(/y$/, "")] ?? TRUNK;
    this.block(x, y, fw, fh);
  }

  /** Something stands here: `fw` wide and `fh` deep, up from its foot. */
  private block(x: number, y: number, fw: number, fh: number): void {
    const b: Box = { x0: x - fw / 2, y0: y - fh, x1: x + fw / 2, y1: y };
    for (let j = Math.floor(b.y0 / TILE); j <= Math.floor((b.y1 - 0.01) / TILE); j++)
      for (let i = Math.floor(b.x0 / TILE); i <= Math.floor((b.x1 - 0.01) / TILE); i++) {
        const c = j * this.w + i;
        if (!this.solid[c]) { this.solid[c] = 2; this.box[c] = b; }
      }
  }

  /** Close every pocket he can't walk to, then find each tile's nearest open one. */
  private settle(): void {
    const { w, h, solid, near } = this, n = w * h;
    const first = Math.floor(this.start.y / TILE) * w + Math.floor(this.start.x / TILE);
    const queue = [first];
    near[first] = first;
    const around = (i: number, f: (j: number) => void) => {
      const x = i % w;
      if (x > 0) f(i - 1);
      if (x < w - 1) f(i + 1);
      if (i >= w) f(i - w);
      if (i < n - w) f(i + w);
    };
    for (let q = 0; q < queue.length; q++) around(queue[q], (j) => { if (near[j] < 0 && !solid[j]) { near[j] = j; queue.push(j); } });
    this.open.push(...queue);
    for (let i = 0; i < n; i++) if (!solid[i] && near[i] < 0) solid[i] = 1;
    for (let q = 0; q < queue.length; q++) around(queue[q], (j) => { if (near[j] < 0) { near[j] = near[queue[q]]; queue.push(j); } });
  }

  /** Grass tufts, flowers and pebbles on the open ground. */
  private scatter(R: () => number): void {
    for (const i of this.open) {
      const x = (i % this.w) * TILE, y = Math.floor(i / this.w) * TILE;
      // no pebbles: a rock always means "go round"
      if (this.dirt[i] || this.stairs.has(i)) continue;
      const r = R();
      const k = r < 0.09 ? "grass1" : r < 0.16 ? "grass2" : r < 0.175 ? FLOWERS[Math.floor(R() * 6)] : r < 0.181 ? "log1" : "";
      if (k) this.flora.push({ k, x: Math.round(x + 4 + R() * 8), y: Math.round(y + 6 + R() * 9) });
    }
    this.flora.sort((a, b) => a.y - b.y);
  }

  // --- moving about ------------------------------------------------------------------------------------------------

  cell(x: number, y: number): number {
    const cx = Math.max(0, Math.min(this.w - 1, Math.floor(x / TILE))), cy = Math.max(0, Math.min(this.h - 1, Math.floor(y / TILE)));
    return cy * this.w + cx;
  }

  /** The nearest spot he can walk to: (x, y) itself on open ground. */
  freeSpot(x: number, y: number): { x: number; y: number } {
    const c = this.cell(x, y), o = this.near[c];
    if (o === c && x >= 0 && y >= 0 && x < this.W && y < this.H) return { x, y };
    return { x: (o % this.w) * TILE + TILE / 2, y: Math.floor(o / this.w) * TILE + TILE / 2 };
  }

  /** Keep a body of radius `r` out of everything solid; it slides along what it touches. */
  keepOut(p: { x: number; y: number }, r: number): void {
    // right inside a wall (thrown there): back to the nearest open ground
    const c = this.cell(p.x, p.y);
    if (this.solid[c] === 1) Object.assign(p, this.freeSpot(p.x, p.y));
    for (let pass = 0; pass < 2; pass++) {
      const x0 = Math.floor((p.x - r) / TILE), x1 = Math.floor((p.x + r) / TILE), y0 = Math.floor((p.y - r) / TILE), y1 = Math.floor((p.y + r) / TILE);
      for (let j = y0; j <= y1; j++) for (let i = x0; i <= x1; i++) {
        const out = i < 0 || j < 0 || i >= this.w || j >= this.h, s = out ? 1 : this.solid[j * this.w + i];
        if (!s) continue;
        const b = s === 2 ? this.box[j * this.w + i]! : { x0: i * TILE, y0: j * TILE, x1: (i + 1) * TILE, y1: (j + 1) * TILE };
        const nx = Math.max(b.x0, Math.min(p.x, b.x1)), ny = Math.max(b.y0, Math.min(p.y, b.y1)), dx = p.x - nx, dy = p.y - ny, d2 = dx * dx + dy * dy;
        if (d2 >= r * r) continue;
        if (d2 > 1e-6) {
          const d = Math.sqrt(d2);
          p.x = nx + (dx / d) * r;
          p.y = ny + (dy / d) * r;
        } else {
          // its middle is inside: out by the nearest side
          const l = p.x - b.x0, e = b.x1 - p.x, t = p.y - b.y0, u = b.y1 - p.y, m = Math.min(l, e, t, u);
          if (m === l) p.x = b.x0 - r;
          else if (m === e) p.x = b.x1 + r;
          else if (m === t) p.y = b.y0 - r;
          else p.y = b.y1 + r;
        }
      }
    }
  }

  /** Whether something small flying low (a zapper's spark) hits a tree, rock or wall here. */
  hits(x: number, y: number): boolean {
    const c = this.cell(x, y), s = this.solid[c];
    if (s !== 2) return s === 1;
    const b = this.box[c]!;
    return x > b.x0 && x < b.x1 && y > b.y0 && y < b.y1;
  }

  /** A straight walk from a to b with nothing in the way, for a body as wide as a critter (the tiles they stand on
   *  don't count). */
  clear(ax: number, ay: number, bx: number, by: number): boolean {
    const a = this.cell(ax, ay), b = this.cell(bx, by), dx = bx - ax, dy = by - ay, n = Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) / 6), wide = 6 / (Math.hypot(dx, dy) || 1);
    for (let k = 1; k < n; k++) {
      for (const side of [-1, 1]) {
        const c = this.cell(ax + (dx * k) / n + dy * side * wide, ay + (dy * k) / n - dx * side * wide);
        if (this.solid[c] && c !== a && c !== b) return false;
      }
    }
    return true;
  }
}

/** The way to him from everywhere: each tile's walking distance, worked out again whenever he steps on a new tile. */
export class Flow {
  readonly dist: Int32Array;
  private at = -1;
  private readonly rings: number[][] = Array.from({ length: 32 }, () => []);
  private readonly map: HoldMap;
  /** Beside a wall or a trunk: a little farther, so they walk round corners instead of along them. */
  private readonly tight: Uint8Array;

  constructor(map: HoldMap) {
    this.map = map;
    this.dist = new Int32Array(map.w * map.h);
    this.tight = new Uint8Array(map.w * map.h);
    for (const i of map.open) for (const d of [-1, 1, -map.w, map.w]) if (map.solid[i + d]) this.tight[i] = 5;
  }

  to(x: number, y: number): void {
    const { w, solid, near } = this.map, goal = near[this.map.cell(x, y)];
    if (goal === this.at) return;
    this.at = goal;
    const { dist, rings, tight } = this;
    dist.fill(1 << 28);
    dist[goal] = 0;
    rings[0].push(goal);
    // rings of tiles, nearest first (Dial's way: no step costs more than 19)
    for (let d = 0, left = 1; left > 0; d++) {
      const ring = rings[d & 31];
      for (let q = 0; q < ring.length; q++) {
        const i = ring[q];
        left--;
        if (dist[i] !== d) continue;
        const l = !solid[i - 1], r = !solid[i + 1], u = !solid[i - w], b = !solid[i + w];
        const go = (j: number, cost: number) => {
          const n = d + cost + tight[j];
          if (n < dist[j]) { dist[j] = n; rings[n & 31].push(j); left++; }
        };
        if (l) go(i - 1, 10);
        if (r) go(i + 1, 10);
        if (u) go(i - w, 10);
        if (b) go(i + w, 10);
        if (l && u && !solid[i - w - 1]) go(i - w - 1, 14);
        if (r && u && !solid[i - w + 1]) go(i - w + 1, 14);
        if (l && b && !solid[i + w - 1]) go(i + w - 1, 14);
        if (r && b && !solid[i + w + 1]) go(i + w + 1, 14);
      }
      ring.length = 0;
    }
  }

  /** Which way to walk from here: towards the next tile on the way to him. */
  way(x: number, y: number): { x: number; y: number } {
    const { w, near, solid } = this.map, c = near[this.map.cell(x, y)];
    let best = c, bd = this.dist[c];
    if (c === this.map.cell(x, y)) {
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const j = c + dy * w + dx;
        if (solid[j] || (dx && dy && (solid[c + dx] || solid[c + dy * w]))) continue;
        if (this.dist[j] < bd) { bd = this.dist[j]; best = j; }
      }
    }
    const tx = (best % w) * TILE + 8 - x, ty = Math.floor(best / w) * TILE + 8 - y, d = Math.hypot(tx, ty) || 1;
    return { x: tx / d, y: ty / d };
  }
}

