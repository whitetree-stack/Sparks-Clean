import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { checkSheets, clearSpecks, cutCells, findCells, solidMask } from "./lib/sheets.mjs";

/** A sheet with filled rectangles [x, y, w, h, [r, g, b]] on a background ([r, g, b, a]). */
function sheet(width, height, rects, background = [0, 0, 0, 0]) {
  const rgba = new Uint8Array(width * height * 4);
  for (let i = 0; i < width * height; i++) rgba.set(background, i * 4);
  for (const [x0, y0, w, h, rgb] of rects) {
    for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) rgba.set([...rgb, 255], (y * width + x) * 4);
  }
  return rgba;
}

// Six images in 2 rows x 3 columns, not evenly placed (generators never draw an exact grid).
const shapes = [[10, 8, 40, 30], [70, 12, 20, 20], [120, 5, 50, 35], [5, 60, 30, 40], [80, 70, 35, 25], [140, 55, 25, 45]];
const rgba = sheet(180, 110, shapes.map(([x, y, w, h], i) => [x, y, w, h, [10 * i + 50, 100, 150]]));
const { solid, keyed } = solidMask(rgba, 180, 110);
assert.equal(keyed, false, "a see-through sheet uses its alpha");
const { boxes, found } = findCells(solid, 180, 110, 2, 3);
assert.ok(found, "cells found from the gaps");
assert.deepEqual(boxes.map((b) => [b.x, b.y, b.w, b.h]), shapes, "each cell's box, left to right, top to bottom");

const cells = cutCells(rgba, solid, 180, boxes, { align: "bottom", margin: 4 });
assert.ok(cells.every((c) => c.width === 58 && c.height === 53), "every cell cut to the same size");
const alpha = (c, x, y) => c.pixels[(y * c.width + x) * 4 + 3];
assert.equal(alpha(cells[1], 29, 53 - 5), 255, "bottom-aligned: the figure stands on the bottom margin");
assert.equal(alpha(cells[1], 29, 53 - 4), 0, "and the margin is empty");

// A flat background is keyed out from the edges; the same colour enclosed inside a figure stays.
const flat = sheet(60, 30, [[5, 5, 20, 20, [200, 0, 0]], [10, 10, 5, 5, [255, 255, 255]], [35, 5, 20, 20, [0, 0, 200]]], [255, 255, 255, 255]);
const keyedMask = solidMask(flat, 60, 30);
assert.equal(keyedMask.keyed, true, "no alpha: keyed");
assert.equal(keyedMask.solid[12 * 60 + 12], 1, "a hole of background colour inside a figure is kept");
assert.equal(keyedMask.solid[0], 0, "the border is cut away");
const two = findCells(keyedMask.solid, 60, 30, 1, 2);
assert.deepEqual(two.boxes.map((b) => [b.x, b.w]), [[5, 20], [35, 20]]);

// Figures that overlap in their columns (an arm reaching past a neighbour) but don't touch: each cell is its own
// figure, a loose bit joins the nearest figure, and a cut never carries a piece of the neighbour.
const reach = sheet(40, 26, [[2, 2, 20, 10, [200, 0, 0]], [23, 3, 1, 1, [200, 0, 0]], [15, 14, 20, 10, [0, 0, 200]]]);
const reachMask = solidMask(reach, 40, 26).solid;
const fig = findCells(reachMask, 40, 26, 1, 2);
assert.ok(fig.found && fig.owner, "found from the figures");
assert.deepEqual(fig.boxes.map((b) => [b.x, b.y, b.w, b.h]), [[2, 2, 22, 10], [15, 14, 20, 10]]);
const [red, blue] = cutCells(reach, reachMask, 40, fig.boxes, { owner: fig.owner, margin: 0 });
const colours = (c) => new Set(Array.from({ length: c.width * c.height }, (_, i) => c.pixels[i * 4 + 3] ? c.pixels[i * 4 + 2] : -1).filter((b) => b >= 0));
assert.deepEqual([...colours(red)], [0], "the first cut holds only the first figure");
assert.deepEqual([...colours(blue)], [200], "the second only the second");

// A soft edge: faint pixels just outside a figure are kept (hair, anti-aliasing), faint haze far away is not.
const hazy = sheet(30, 20, [[5, 5, 10, 10, [50, 50, 50]]]);
const at = (x, y) => (y * 30 + x) * 4 + 3;
hazy[at(16, 8)] = 10; // a wisp just outside
hazy[at(28, 18)] = 10; // haze far off
const hazyMask = solidMask(hazy, 30, 20).solid;
const hazyCells = findCells(hazyMask, 30, 20, 1, 1);
const [soft] = cutCells(hazy, hazyMask, 30, hazyCells.boxes, { owner: hazyCells.owner, margin: 4, soft: 3 });
const softAlpha = (x, y) => soft.pixels[(y * soft.width + x) * 4 + 3];
assert.equal(softAlpha(4 + 11, 4 + 3), 10, "the wisp beside the figure stays, as faint as it was");
assert.equal([...soft.pixels].filter((v, i) => i % 4 === 3 && v === 10).length, 1, "the far haze is left behind");

// Images that touch can't be told apart: split evenly and say so.
const touching = sheet(40, 12, [[0, 1, 40, 10, [9, 9, 9]]]);
const even = findCells(solidMask(touching, 40, 12).solid, 40, 12, 1, 2);
assert.equal(even.found, false);
assert.deepEqual(even.boxes.map((b) => [b.x, b.w]), [[0, 20], [20, 20]]);

// The real sheet list is sound.
const sheets = JSON.parse(readFileSync(new URL("./sheets.json", import.meta.url), "utf8"));
assert.deepEqual(checkSheets(sheets), []);
assert.ok(checkSheets({ bad: { rows: 1, cols: 2, files: ["sprites/a"] } }).length, "a wrong cell count is caught");
assert.ok(checkSheets({ bad: { rows: 1, cols: 1, files: ["sprites/bob_robe_arms_crossed"] } }).length, "a sprite name the drop tool can't read is caught");
// Specks: a dot of a few pixels is cleared, a sparkle bigger than the limit and the picture itself stay.
{
  const w = 40, h = 40, pixels = new Uint8Array(w * h * 4);
  const fill = (x0, y0, x1, y1) => { for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) pixels.set([200, 200, 200, 255], (y * w + x) * 4); };
  fill(5, 5, 25, 25); // the picture
  fill(30, 30, 32, 32); // a 4-pixel speck
  fill(30, 5, 38, 13); // a 64-pixel sparkle
  const cleared = clearSpecks({ width: w, height: h, pixels });
  assert.equal(cleared, 4, "only the speck is cleared");
  assert.equal(pixels[(31 * w + 31) * 4 + 3], 0, "speck gone");
  assert.equal(pixels[(8 * w + 33) * 4 + 3], 255, "sparkle stays");
  assert.equal(pixels[(10 * w + 10) * 4 + 3], 255, "picture stays");
}

console.log(`sheet-test: all passed (${Object.keys(sheets).filter((k) => !k.startsWith("//")).length} sheets listed)`);
