// Checks the creature parts cutter (tools/lib/creatures.mjs) on small made-up sheets, and tools/creatures.json.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { checkCreatures, cleanSheet, crop, cutShape, despeckle, findBoxes, glowLayer } from "./lib/creatures.mjs";

let failures = 0;
const check = (ok, what) => { if (!ok) { failures++; console.log(`FAIL ${what}`); } };

/** A w x h sheet of faint grey haze (alpha 20), the way generated "see-through" sheets come. */
function hazy(w, h) {
  const rgba = new Uint8Array(w * h * 4);
  for (let i = 0; i < w * h; i++) rgba.set([120, 120, 120, 20], i * 4);
  return rgba;
}
const fill = (rgba, w, [x0, y0, x1, y1], px) => { for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) rgba.set(px, (y * w + x) * 4); };

// Haze goes clear, the body stays solid, half-clear edges get darker instead of grey.
{
  const px = cleanSheet(new Uint8Array([120, 120, 120, 20, 40, 40, 40, 250, 200, 200, 200, 120]));
  check(px[3] === 0, "haze becomes clear");
  check(px[7] === 255 && px[4] === 40, "solid body is kept as it is");
  check(px[11] > 0 && px[11] < 255 && px[8] < 200, "edge pixel is half clear and darkened");
}

// Boxes: one part per cell; a speck and a claw poking in from the next cell are left out.
{
  const w = 200, h = 100, rgba = hazy(w, h);
  fill(rgba, w, [10, 10, 60, 50], [30, 30, 30, 255]); // part in cell 0
  fill(rgba, w, [60, 30, 72, 34], [30, 30, 30, 255]); // its claw reaching into cell 1 (cells split at x = 67)
  fill(rgba, w, [80, 10, 130, 85], [30, 30, 30, 255]); // part in cell 1 (x 67..133)
  fill(rgba, w, [72, 95, 73, 96], [30, 30, 30, 255]); // a speck
  cleanSheet(rgba);
  const boxes = findBoxes(rgba, w, h, 1, 3, 2);
  check(JSON.stringify(boxes[0]) === JSON.stringify([8, 8, 59, 44]), `cell 0 box ${JSON.stringify(boxes[0])}`);
  check(boxes[1] && boxes[1][0] === 78 && boxes[1][3] === 79, `cell 1 box leaves out the claw and the speck: ${JSON.stringify(boxes[1])}`);
  const part = crop(rgba, w, boxes[0]);
  check(part.width === 59 && part.height === 44, "crop has the box's size");
  check(part.pixels[3] === 0, "clear corner stays clear");
}

// Boots hanging down from the cell above are not part of this cell's box.
{
  const w = 100, h = 200, rgba = hazy(w, h);
  fill(rgba, w, [30, 10, 70, 110], [30, 30, 30, 255]); // the figure in cell 0 (y 0..100), its boots cross into cell 1
  fill(rgba, w, [20, 140, 80, 190], [30, 30, 30, 255]); // the part in cell 1
  cleanSheet(rgba);
  const boxes = findBoxes(rgba, w, h, 2, 1, 2);
  check(boxes[1] && boxes[1][1] === 138, `cell 1 box leaves out the boots from above: ${JSON.stringify(boxes[1])}`);
}

// Despeckle: specks and edge smudges go, the part and a big separate piece stay.
{
  const w = 60, h = 60, part = { width: w, height: h, pixels: new Uint8Array(w * h * 4) };
  fill(part.pixels, w, [10, 10, 40, 40], [30, 30, 30, 255]); // the part (900 px)
  fill(part.pixels, w, [45, 10, 55, 20], [30, 30, 30, 255]); // a separate piece of it (100 px, over 2%)
  fill(part.pixels, w, [50, 50, 52, 52], [30, 30, 30, 255]); // a speck
  fill(part.pixels, w, [0, 55, 15, 60], [30, 30, 30, 255]); // a smudge cut by the edge
  const cleared = despeckle(part);
  const a = (x, y) => part.pixels[(y * w + x) * 4 + 3];
  check(a(20, 20) === 255 && a(50, 15) === 255, "part and its separate piece stay");
  check(a(50, 50) === 0 && a(5, 57) === 0, "speck and edge smudge are cleared");
  check(cleared === 4 + 75, `cleared ${cleared} pixels`);
}

// Cutting a piece out: it leaves the part, except the rows kept as an overlap.
{
  const part = { width: 20, height: 20, pixels: new Uint8Array(20 * 20 * 4).fill(255) };
  const { piece, at } = cutShape(part, [[0, 0], [10, 0], [10, 10], [0, 10]], 6);
  check(piece.width === 10 && piece.height === 10 && at[0] === 0 && at[1] === 0, "piece is the shape's box");
  check(piece.pixels[3] === 255, "piece holds the pixels");
  check(part.pixels[(2 * 20 + 2) * 4 + 3] === 0, "cut rows above keep are gone from the part");
  check(part.pixels[(8 * 20 + 2) * 4 + 3] === 255, "rows from keep down stay in the part");
  check(part.pixels[(2 * 20 + 15) * 4 + 3] === 255, "outside the shape is untouched");
}

// Glow layer: green markings only.
{
  const part = { width: 2, height: 1, pixels: new Uint8Array([200, 255, 40, 255, 30, 30, 30, 255]) };
  const glow = glowLayer(part, "green");
  check(glow.pixels[3] > 200, "bright green marking glows");
  check(glow.pixels[7] === 0, "dark body does not");
  const violet = glowLayer({ width: 2, height: 1, pixels: new Uint8Array([230, 120, 255, 255, 110, 60, 100, 255]) }, "violet");
  check(violet.pixels[3] > 150 && violet.pixels[7] === 0, "violet glow picks the bright violet, not the dull purple leaf");
}

// The real list.
{
  const creatures = JSON.parse(readFileSync(resolve(import.meta.dirname, "creatures.json"), "utf8"));
  const problems = checkCreatures(creatures);
  check(problems.length === 0, `tools/creatures.json: ${problems.join("; ")}`);
  check(checkCreatures({ bad: { rows: 1, cols: 2, parts: ["a"] } }).length > 0, "a wrong part count is caught");
  const erase = { ok: { rows: 1, cols: 1, parts: ["a"], cuts: [{ from: "a", to: null, shape: [[0, 0], [4, 0], [4, 4]] }] } };
  check(checkCreatures(erase).length === 0, "a cut with no target (an erase) is allowed");
}

console.log(failures ? `creature test: ${failures} failed` : "creature test: all good");
if (failures) process.exit(1);
