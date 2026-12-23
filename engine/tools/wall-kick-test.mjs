// The wall kick's promise (src/minigames/platformer/physics.ts): tapping A alone, with the d-pad let go, zigzags up a
// shaft between two walls, whether the taps come early or late; and the d-pad still steers him. Run from engine/.
// --verbose prints how far each rhythm climbs.
import { Cell, newBody, P, step, TILE } from "../src/minigames/platformer/physics.ts";

const DT = 1 / 60;
const verbose = process.argv.includes("--verbose");
const bad = [];
const pad = (over = {}) => ({ x: 0, up: false, down: false, jump: false, jumpHeld: false, ...over });

/** A shaft `gap` cells wide and 60 tall, with a floor; `ledge`: the right wall stops at this row, with room above it. */
function shaft(gap, ledge = 0) {
  const w = gap + 8, h = 60, cells = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (y >= h - 2 || x < 4 || (x >= 4 + gap && y >= ledge)) cells[y * w + x] = Cell.Rock;
  return { w, h, cells, gone: new Map() };
}

/** On the left wall, half way up, everything let go. */
function onWall(grid) {
  const b = newBody(4 * TILE + P.w / 2, 45 * TILE);
  b.vy = 10;
  for (let i = 0; i < 3; i++) step(grid, b, pad({ x: -1 }), DT);
  return b;
}

// gaps the maps use for shafts (4 and 5), and one either side
for (const gap of [3, 4, 5, 6])
  for (const wait of [1, 6, 12, 20]) {
    const grid = shaft(gap), b = onWall(grid), y0 = b.y;
    const sides = [];
    let on = 0;
    for (let f = 0; f < 60 * 8 && b.y > 6 * TILE && sides.length < 10; f++) {
      on = b.mode === "wall" ? on + 1 : 0;
      const jump = on === wait;
      step(grid, b, pad({ jump, jumpHeld: jump }), DT);
      if (b.kicked) sides.push(b.wallSide);
      if (b.mode === "ground") break;
    }
    const zigzag = sides.length >= 4 && sides.every((s, i) => i === 0 || s === -sides[i - 1]);
    const up = (y0 - b.y) / TILE / Math.max(1, sides.length);
    if (verbose) console.log(`  gap ${gap}, tap ${wait} frames after touching: ${sides.length} kicks, ${up.toFixed(2)} rows each`);
    if (!zigzag) bad.push(`gap ${gap}, tap after ${wait} frames: he doesn't go from wall to wall (${sides.length} kicks)`);
    else if (up < (gap <= 5 && wait <= 12 ? 1 : 0.3)) bad.push(`gap ${gap}, tap after ${wait} frames: only ${up.toFixed(2)} rows a kick`);
  }

// A pressed a little before he meets the wall still kicks, and doesn't spend the double jump
{
  const grid = shaft(5), b = onWall(grid);
  step(grid, b, pad({ jump: true, jumpHeld: true }), DT);
  let pressed = false, kicked = false, doubled = false;
  for (let f = 0; f < 60 && !kicked; f++) {
    const jump = !pressed && 9 * TILE - (b.x + P.w / 2) < 14;
    pressed ||= jump;
    step(grid, b, pad({ jump, jumpHeld: jump }), DT);
    kicked ||= b.kicked;
    doubled ||= b.doubled;
  }
  if (!kicked || doubled) bad.push("A just before the wall is lost, or spent on the double jump");
}

// let go of the d-pad on a wall and he stays; away and A together is a kick; away held, or down, lets go
{
  const grid = shaft(5);
  const after = (p, frames) => { const b = onWall(grid); for (let f = 0; f < frames; f++) step(grid, b, pad(p), DT); return b; };
  if (after({}, 40).mode !== "wall") bad.push("he falls off the wall when the d-pad is let go");
  if (after({ x: 1 }, 20).mode === "wall") bad.push("holding away doesn't let go of the wall");
  if (after({ down: true }, 5).mode === "wall") bad.push("down doesn't let go of the wall");
  const b = after({ x: 1 }, 8);
  step(grid, b, pad({ x: 1, jump: true, jumpHeld: true }), DT);
  if (!b.kicked) bad.push("away, then A, isn't a kick");
}

// jump at a wall, let go of the d-pad on the way up, and he still clings to it
{
  const grid = shaft(5), b = newBody(4 * TILE + 20, 58 * TILE);
  b.mode = "ground";
  for (let f = 0; f < 45 && b.mode !== "wall"; f++) step(grid, b, pad({ x: f < 14 ? -1 : 0, jump: f === 3, jumpHeld: f >= 3 && f < 14 }), DT);
  if (b.mode !== "wall") bad.push("he doesn't cling to a wall he jumped at if the d-pad is let go");
}

// steering back in the air beats the kick's own push
{
  const grid = shaft(12), b = onWall(grid);
  step(grid, b, pad({ jump: true }), DT);
  let far = 0;
  for (let f = 0; f < 50; f++) { step(grid, b, pad({ x: f > 8 ? -1 : 0 }), DT); far = Math.max(far, b.x); }
  if (b.x > far - 8) bad.push("he can't steer back out of a kick");
}

// tapping up beside a wall that stops at a ledge puts him on the ledge
for (const row of [36, 37, 38, 39]) {
  const grid = shaft(4, row), b = onWall(grid);
  let on = 0, there = false;
  for (let f = 0; f < 60 * 8 && !there; f++) {
    on = b.mode === "wall" || b.mode === "hang" ? on + 1 : 0;
    const jump = on === 8;
    step(grid, b, pad({ jump, jumpHeld: jump }), DT);
    there = b.mode === "ground" && b.y === row * TILE && b.x > 8 * TILE;
  }
  if (!there) bad.push(`tapping A doesn't bring him onto a ledge at row ${row}`);
}

for (const why of bad) console.error(`  ${why}`);
if (bad.length) { console.error(`wall-kick-test: ${bad.length} problem(s)`); process.exit(1); }
console.log("wall-kick-test: tapping A climbs every shaft, and the d-pad still steers");
