// The side-view platformer's rules, in art pixels (16 px tiles; the game draws everything 4x). Pure TypeScript with
// no imports, so the level checker (tools/climb-test.mjs) runs the very same moves the player does.
//
// The hero runs, jumps (higher while A is held), slides down walls and kicks off them, and grabs a ledge he only just
// misses and pulls himself up. A wall kick carries him across by itself and he clings to the wall he meets, so tapping A
// alone zigzags up a shaft (Ryan, 2026-12-23); the d-pad still steers him out onto a ledge. Coyote time and a jump buffer make the timing forgiving for small hands.

export const TILE = 16;

/** What a map cell is. */
export const Cell = {
  Empty: 0,
  Rock: 1,
  /** A plank: solid from above only; down + A drops through. */
  Plank: 2,
  /** Thorns: hurt on touch (they sit in the bottom half of the cell, or the top half if hanging). */
  Thorns: 3,
  ThornsDown: 4,
  /** Crumbling rock: solid until stood on a moment, then it falls and grows back. */
  Crumble: 5,
  /** A light plank: a plank the game makes come and go (it adds it to `gone` while it's out). */
  Ghost: 6,
  /** A cracked plank: a plank that falls a moment after it's stood on, like crumbling rock. */
  Cracked: 7,
} as const;
export type Cell = (typeof Cell)[keyof typeof Cell];

export interface Grid {
  w: number;
  h: number;
  cells: Uint8Array;
  /** Crumble cells that have fallen for now (index -> seconds until back). */
  gone?: Map<number, number>;
  /** Open sky below the map (falling out is possible) instead of a rock floor. */
  open?: boolean;
  /** Planks that float along a path. The game moves them before each step and notes how far (dx, dy). */
  movers?: Mover[];
}

/** A moving plank: solid from above only, `w` art pixels wide, its top at y. */
export interface Mover {
  x: number;
  y: number;
  w: number;
  dx: number;
  dy: number;
}

export const cellAt = (g: Grid, cx: number, cy: number): Cell => {
  if (cx < 0 || cx >= g.w) return Cell.Rock;
  if (cy < 0 || cy >= g.h) return cy < 0 || g.open ? Cell.Empty : Cell.Rock;
  const i = cy * g.w + cx;
  if (g.gone?.has(i)) return Cell.Empty;
  return g.cells[i] as Cell;
};

const solid = (c: Cell) => c === Cell.Rock || c === Cell.Crumble;
/** Cells you stand on from above only. */
export const plank = (c: Cell) => c === Cell.Plank || c === Cell.Ghost || c === Cell.Cracked;

export const P = {
  w: 12,
  h: 30,
  runMax: 96,
  runAccel: 950,
  airAccel: 700,
  friction: 1200,
  /** Lowered a touch (Ryan, 2026-12-13) for more forgiving moves in the air; the jump is trimmed to keep its height. */
  gravity: 880,
  fallMax: 240,
  jump: 315,
  /** The second jump, in the air. */
  airJump: 265,
  /** Letting go of A early cuts the rise to this share. */
  jumpCut: 0.45,
  /** Gravity is softer near the top of a held jump, for a floaty, readable apex. */
  apexBand: 45,
  apexGravity: 0.55,
  wallSlide: 60,
  /** On first touching a wall he holds still this long before he starts to slide. */
  grip: 0.14,
  wallKickX: 140,
  wallKickY: 290,
  /** Still pressing toward the wall: a shorter hop out, to come back higher on the same wall. */
  wallHopX: 120,
  /** A kick carries him across this long with no steering; then he slows as in any jump. */
  kickCarry: 0.8,
  /** Pushing at a wall is remembered this long, so a boy who jumps at it and lets go of the d-pad still clings. */
  lean: 0.5,
  /** Pressing away from a wall takes this long to let go of it, so "away and A" is still a kick... */
  peel: 0.1,
  /** ...and so is A this soon after letting go. */
  wallCoyote: 0.1,
  /** After a wall kick, steering back toward the wall is muffled this long. */
  kickLock: 0.15,
  coyote: 0.1,
  buffer: 0.13,
  /** A ledge is grabbed when its lip is between this far above the head and this far below it. */
  grabAbove: 3,
  grabBelow: 9,
  climbTime: 0.5,
};

export interface Pad {
  x: number; // -1, 0, 1
  up: boolean;
  down: boolean;
  jump: boolean; // pressed this frame
  jumpHeld: boolean;
}

export type Mode = "ground" | "air" | "wall" | "hang" | "climb";

export interface Body {
  /** Bottom middle of the box. */
  x: number;
  y: number;
  vx: number;
  vy: number;
  mode: Mode;
  facing: 1 | -1;
  /** The side the wall is on while sliding or hanging. */
  wallSide: 1 | -1;
  coyote: number;
  buffer: number;
  lock: number;
  /** Seconds left of a wall kick's flight, and which way it goes. */
  carry: number;
  carryDir: 1 | -1;
  /** Rising from a kick: letting go of A doesn't cut it short. */
  sprung: boolean;
  /** Seconds left of having pushed at the wall on this side. */
  lean: number;
  leanSide: 1 | -1;
  /** How long he has pressed away from the wall he's on; and time left to still kick off the one he let go of. */
  peel: number;
  wallCoyote: number;
  /** Time in the current mode (the climb uses it). */
  t: number;
  /** Ledge corner while hanging or climbing. */
  corner: { x: number; y: number };
  /** Events this step, for sounds and dust. */
  jumped: boolean;
  kicked: boolean;
  landed: number; // fall speed at landing, or 0
  grabbed: boolean;
  climbed: boolean;
  doubled: boolean;
  /** Jumps left in the air (one, given back on the ground, on a wall or on a ledge). */
  airJumps: number;
  /** Seconds standing on each crumble cell, by index. */
  standing: number[];
}

export function newBody(x: number, y: number): Body {
  return { x, y, vx: 0, vy: 0, mode: "air", facing: 1, wallSide: 1, coyote: 0, buffer: 0, lock: 0, carry: 0, carryDir: 1, sprung: false, lean: 0, leanSide: 1, peel: 0, wallCoyote: 0, t: 0, corner: { x: 0, y: 0 }, jumped: false, kicked: false, landed: 0, grabbed: false, climbed: false, doubled: false, airJumps: 1, standing: [] };
}

const box = (b: Body) => ({ l: b.x - P.w / 2, r: b.x + P.w / 2, t: b.y - P.h, bt: b.y });

/** Any solid cell overlapping the box? (Planks don't count here.) */
function hits(g: Grid, l: number, t: number, r: number, bt: number): boolean {
  for (let cy = Math.floor(t / TILE); cy <= Math.floor((bt - 0.001) / TILE); cy++)
    for (let cx = Math.floor(l / TILE); cx <= Math.floor((r - 0.001) / TILE); cx++) if (solid(cellAt(g, cx, cy))) return true;
  return false;
}

/** Ground right under the feet: rock, or a plank whose top the feet are on. */
export function onGround(g: Grid, b: Body, dropping = false): boolean {
  const { l, r } = box(b);
  const cy = Math.floor((b.y + 0.5) / TILE);
  for (let cx = Math.floor(l / TILE); cx <= Math.floor((r - 0.001) / TILE); cx++) {
    const c = cellAt(g, cx, cy);
    if (solid(c)) return true;
    if (plank(c) && !dropping && Math.abs(b.y - cy * TILE) < 0.5) return true;
  }
  return !dropping && riding(g, b) !== null;
}

/** The moving plank the feet stand on, if any (`before`: where it was before this step's move). */
export function riding(g: Grid, b: Body, before = false): Mover | null {
  if (!g.movers) return null;
  for (const m of g.movers) {
    const mx = before ? m.x - m.dx : m.x, my = before ? m.y - m.dy : m.y;
    if (b.x + P.w / 2 > mx + 1 && b.x - P.w / 2 < mx + m.w - 1 && Math.abs(b.y - my) < 0.75) return m;
  }
  return null;
}

function touchingWall(g: Grid, b: Body, side: 1 | -1, within = 1): boolean {
  const { l, r, t, bt } = box(b);
  return side > 0 ? hits(g, r, t + 4, r + within, bt - 4) : hits(g, l - within, t + 4, l, bt - 4);
}

/** A ledge within reach on `side`: a wall with a clear lip and room to stand on top. */
function ledge(g: Grid, b: Body, side: 1 | -1): { x: number; y: number } | null {
  const { l, r, t } = box(b);
  const wx = side > 0 ? Math.floor((r + 1) / TILE) : Math.floor((l - 1) / TILE);
  const top = t - P.grabAbove, low = t + P.grabBelow;
  for (let cy = Math.floor(top / TILE); cy <= Math.floor(low / TILE); cy++) {
    const lipY = cy * TILE;
    if (lipY < top || lipY > low) continue;
    if (!solid(cellAt(g, wx, cy)) || solid(cellAt(g, wx, cy - 1))) continue;
    // room on top for a standing body, and nothing over the hands
    const cx = side > 0 ? wx * TILE + 1 : (wx + 1) * TILE - 1 - P.w;
    if (hits(g, cx, lipY - P.h, cx + P.w, lipY)) continue;
    // the face really is next to the box
    const face = side > 0 ? wx * TILE : (wx + 1) * TILE;
    if (Math.abs(face - (side > 0 ? r : l)) > 1.5) continue;
    return { x: face, y: lipY };
  }
  return null;
}

/**
 * One step of play. Returns true if the hero touched thorns, for the game to hurt him. `push` is a sideways drift
 * (wind) in art pixels a second, added to the run.
 */
export function step(g: Grid, b: Body, pad: Pad, dt: number, push = 0): boolean {
  b.jumped = b.kicked = b.grabbed = b.climbed = b.doubled = false;
  if (b.mode !== "air") b.airJumps = 1;
  // a moving plank carries whoever stands on it
  if (b.mode === "ground") {
    const m = riding(g, b, true);
    if (m) {
      moveX(g, b, m.dx);
      b.y = m.y;
    }
  }
  b.landed = 0;
  b.t += dt;
  b.buffer = pad.jump ? P.buffer : Math.max(0, b.buffer - dt);
  b.lock = Math.max(0, b.lock - dt);
  b.carry = b.mode === "air" ? Math.max(0, b.carry - dt) : 0;
  b.wallCoyote = Math.max(0, b.wallCoyote - dt);
  if (b.mode !== "air" || b.vy > P.apexBand) b.sprung = false;
  const toward = pad.x > 0 ? 1 : -1;
  if (b.mode !== "air" || pad.down || (pad.x && toward !== b.leanSide)) b.lean = 0;
  else b.lean = Math.max(0, b.lean - dt);
  if (pad.x && b.mode === "air" && touchingWall(g, b, toward)) { b.lean = P.lean; b.leanSide = toward; }

  if (b.mode === "climb") {
    if (b.t >= P.climbTime) {
      b.mode = "ground";
      b.t = 0;
      b.x = b.corner.x + b.wallSide * (P.w / 2 + 1);
      b.y = b.corner.y;
      b.vx = b.vy = 0;
      b.climbed = true;
    }
    return thorny(g, b);
  }
  if (b.mode === "hang") {
    b.vx = b.vy = 0;
    const toward = pad.x === b.wallSide;
    if (pad.jump || pad.up || toward) {
      b.mode = "climb";
      b.t = 0;
      b.buffer = 0;
    } else if (pad.down || pad.x === -b.wallSide) {
      b.mode = "air";
      b.t = 0;
      b.x -= b.wallSide * 2;
      b.lock = 0.15;
    }
    return false;
  }

  // --- run ---
  const grounded = b.mode === "ground";
  // steering back against a kick ends its flight, once the kick has got him clear of the wall
  if (b.carry > 0 && pad.x === -b.carryDir && b.lock <= 0) b.carry = 0;
  const want = b.carry > 0 && pad.x !== -b.carryDir ? b.carryDir * P.wallKickX : pad.x * P.runMax;
  const accel = grounded ? (pad.x ? P.runAccel : P.friction) : P.airAccel;
  const steer = b.lock > 0 && Math.sign(pad.x) === b.wallSide ? 0.15 : 1;
  if (b.vx < want) b.vx = Math.min(want, b.vx + accel * steer * dt);
  else if (b.vx > want) b.vx = Math.max(want, b.vx - accel * steer * dt);
  if (pad.x) b.facing = pad.x > 0 ? 1 : -1;

  // --- jump ---
  if (grounded) b.coyote = P.coyote;
  else b.coyote = Math.max(0, b.coyote - dt);
  const dropping = pad.down && b.buffer > 0 && grounded && onPlankOnly(g, b);
  if (dropping) {
    b.y += 2;
    b.mode = "air";
    b.buffer = 0;
    b.coyote = 0;
  } else if (b.buffer > 0 && b.coyote > 0) {
    b.vy = -P.jump;
    b.mode = "air";
    b.buffer = b.coyote = 0;
    b.jumped = true;
  } else if (b.buffer > 0 && b.mode !== "ground") {
    // a wall kick: from a slide, or from just beside a wall
    const side = b.mode === "wall" ? b.wallSide : touchingWall(g, b, 1) ? 1 : touchingWall(g, b, -1) ? -1 : b.wallCoyote > 0 ? b.wallSide : 0;
    if (side) {
      const back = pad.x === side;
      b.vx = -side * (back ? P.wallHopX : P.wallKickX);
      b.vy = -P.wallKickY;
      b.facing = side > 0 ? -1 : 1;
      b.mode = "air";
      b.lock = P.kickLock;
      b.carry = back ? 0 : P.kickCarry;
      b.carryDir = -side as 1 | -1;
      b.lean = 0;
      b.sprung = true;
      b.wallCoyote = 0;
      b.wallSide = side as 1 | -1;
      b.buffer = 0;
      b.kicked = true;
    } else if (b.carry > 0 && touchingWall(g, b, b.carryDir, P.wallKickX * P.buffer)) {
      // A a moment early on the way to the next wall: keep it for the kick, don't spend the double jump
    } else if (b.airJumps > 0 && b.mode === "air") {
      // the double jump
      b.vy = -P.airJump;
      b.airJumps--;
      b.buffer = 0;
      b.carry = 0;
      b.sprung = false;
      b.doubled = true;
      if (pad.x) b.vx = pad.x * Math.max(Math.abs(b.vx), P.runMax * 0.8);
    }
  }
  // a tap jumps low, but a tapped kick is as good as a held one
  if (!pad.jumpHeld && b.vy < 0 && b.mode === "air" && !b.sprung && !b.doubled && b.t > 0) b.vy = Math.max(b.vy, -P.jump * P.jumpCut);

  // --- fall ---
  let grav = P.gravity;
  if ((pad.jumpHeld || b.sprung) && Math.abs(b.vy) < P.apexBand) grav *= P.apexGravity;
  b.vy = Math.min(b.vy + grav * dt, b.mode !== "wall" ? P.fallMax : b.t < P.grip ? 0 : P.wallSlide);

  // --- move, x then y ---
  const prevY = b.y;
  // feet on a plank hold against the wind much better than a body in the air
  // (and wind can't pull him off a wall)
  moveX(g, b, (b.vx + push * (b.mode === "ground" ? 0.3 : b.mode === "wall" ? 0 : 1)) * dt);
  const wasAir = b.mode !== "ground";
  const fallV = b.vy;
  const landedNow = moveY(g, b, b.vy * dt, prevY, pad.down && pad.jumpHeld);

  // --- what mode now ---
  if (landedNow) {
    if (wasAir) b.landed = fallV;
    if (b.mode !== "ground") b.t = 0;
    b.mode = "ground";
  } else if (onGround(g, b, false) && b.vy >= 0) {
    b.mode = "ground";
  } else {
    if (b.mode === "ground") { b.mode = "air"; b.t = 0; }
    // the way he's pressing, being carried by a kick, or pushed a moment ago
    const into = (pad.x > 0 ? 1 : pad.x < 0 ? -1 : b.carry > 0 ? b.carryDir : b.lean > 0 ? b.leanSide : 0) as 1 | -1 | 0;
    // ledge grab: falling or near the top of a jump, pressing toward the wall (or already sliding on it)
    const side = b.mode === "wall" ? b.wallSide : into;
    if (side && b.vy > -40) {
      const lip = ledge(g, b, side);
      if (lip) {
        b.mode = "hang";
        b.t = 0;
        b.wallSide = side;
        b.facing = side;
        b.corner = lip;
        b.x = lip.x - side * (P.w / 2);
        b.y = lip.y + P.h + 2;
        b.vx = b.vy = 0;
        b.grabbed = true;
        return thorny(g, b);
      }
    }
    if (b.mode === "wall") {
      // he stays on by himself: down lets go, and so does pressing away for a moment
      b.peel = pad.x === -b.wallSide ? b.peel + dt : 0;
      b.vx = 0;
      if (pad.down || b.peel >= P.peel || !touchingWall(g, b, b.wallSide)) {
        b.mode = "air";
        b.t = 0;
        b.wallCoyote = pad.down ? 0 : P.wallCoyote;
      }
    } else if (into && b.vy > 0 && !pad.down && b.lock <= 0 && touchingWall(g, b, into)) {
      // wall slide: falling while pressing, or carried, into a wall
      b.mode = "wall";
      b.t = 0;
      b.peel = 0;
      b.carry = 0;
      b.wallSide = into;
      b.facing = -into as 1 | -1;
    }
  }
  return thorny(g, b);
}

function onPlankOnly(g: Grid, b: Body): boolean {
  const { l, r } = box(b);
  const cy = Math.floor((b.y + 0.5) / TILE);
  let on = false;
  for (let cx = Math.floor(l / TILE); cx <= Math.floor((r - 0.001) / TILE); cx++) {
    const c = cellAt(g, cx, cy);
    if (solid(c)) return false;
    if (plank(c)) on = true;
  }
  return on || riding(g, b) !== null;
}

function moveX(g: Grid, b: Body, dx: number): void {
  if (!dx) return;
  const stepSize = Math.sign(dx) * Math.min(Math.abs(dx), 4);
  let left = dx;
  while (Math.abs(left) > 1e-6) {
    const d = Math.abs(left) < Math.abs(stepSize) ? left : stepSize;
    const { l, r, t, bt } = box(b);
    if (hits(g, l + d, t, r + d, bt - 0.01)) {
      // flush against the wall
      if (d > 0) b.x = Math.floor((r + d) / TILE) * TILE - P.w / 2;
      else b.x = (Math.floor((l + d) / TILE) + 1) * TILE + P.w / 2;
      b.vx = 0;
      return;
    }
    b.x += d;
    left -= d;
  }
}

/** Returns true if the feet came down on something. */
function moveY(g: Grid, b: Body, dy: number, prevY: number, dropping: boolean): boolean {
  if (!dy) return false;
  const stepSize = Math.sign(dy) * Math.min(Math.abs(dy), 4);
  let left = dy;
  while (Math.abs(left) > 1e-6) {
    const d = Math.abs(left) < Math.abs(stepSize) ? left : stepSize;
    const { l, r, t, bt } = box(b);
    if (hits(g, l + 0.01, t + d, r - 0.01, bt + d)) {
      if (d > 0) {
        b.y = Math.floor((bt + d) / TILE) * TILE;
        b.vy = 0;
        return true;
      }
      b.y = (Math.floor((t + d) / TILE) + 1) * TILE + P.h;
      b.vy = 0;
      return false;
    }
    // planks catch the feet on the way down, if the feet were above the plank's top
    if (d > 0 && !dropping) {
      const cy = Math.floor((bt + d) / TILE);
      const top = cy * TILE;
      if (prevY <= top + 0.01 && bt <= top + 0.01 && bt + d >= top) {
        for (let cx = Math.floor((l + 0.01) / TILE); cx <= Math.floor((r - 0.01) / TILE); cx++) {
          if (plank(cellAt(g, cx, cy))) {
            b.y = top;
            b.vy = 0;
            return true;
          }
        }
      }
      for (const m of g.movers ?? []) {
        if (prevY <= m.y + 1.5 && bt <= m.y + 1.5 && bt + d >= m.y && r > m.x + 1 && l < m.x + m.w - 1) {
          b.y = m.y;
          b.vy = 0;
          return true;
        }
      }
    }
    b.y += d;
    left -= d;
  }
  return false;
}

/** Touching thorns? They fill the half of the cell they point out of, a little inset. */
export function thorny(g: Grid, b: Body): boolean {
  const { l, r, t, bt } = box(b);
  for (let cy = Math.floor(t / TILE); cy <= Math.floor((bt - 0.01) / TILE); cy++)
    for (let cx = Math.floor(l / TILE); cx <= Math.floor((r - 0.01) / TILE); cx++) {
      const c = cellAt(g, cx, cy);
      if (c !== Cell.Thorns && c !== Cell.ThornsDown) continue;
      const x0 = cx * TILE + 2, x1 = cx * TILE + TILE - 2;
      const y0 = c === Cell.Thorns ? cy * TILE + 8 : cy * TILE, y1 = c === Cell.Thorns ? cy * TILE + TILE : cy * TILE + 8;
      if (r > x0 && l < x1 && bt > y0 && t < y1) return true;
    }
  return false;
}

/** Crumble cells under the feet, for the game to start their countdown. */
export function crumblesUnder(g: Grid, b: Body): number[] {
  if (b.mode !== "ground") return [];
  const { l, r } = box(b);
  const cy = Math.floor((b.y + 0.5) / TILE);
  const out: number[] = [];
  for (let cx = Math.floor(l / TILE); cx <= Math.floor((r - 0.001) / TILE); cx++) {
    const c = cellAt(g, cx, cy);
    if (c === Cell.Crumble || (c === Cell.Cracked && Math.abs(b.y - cy * TILE) < 0.5)) out.push(cy * g.w + cx);
  }
  return out;
}
