import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { checkSheets, cutCells, findCells, solidMask } from "./lib/sheets.mjs";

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

// Images that touch can't be told apart: split evenly and say so.
const touching = sheet(40, 12, [[0, 1, 40, 10, [9, 9, 9]]]);
const even = findCells(solidMask(touching, 40, 12).solid, 40, 12, 1, 2);
assert.equal(even.found, false);
assert.deepEqual(even.boxes.map((b) => [b.x, b.w]), [[0, 20], [20, 20]]);

// The real sheet list is sound.
const sheets = JSON.parse(readFileSync(new URL("./sheets.json", import.meta.url), "utf8"));
assert.deepEqual(checkSheets(sheets), []);
assert.ok(checkSheets({ bad: { rows: 1, cols: 2, files: ["sprites/a"] } }).length, "a wrong cell count is caught");
console.log(`sheet-test: all passed (${Object.keys(sheets).filter((k) => !k.startsWith("//")).length} sheets listed)`);
