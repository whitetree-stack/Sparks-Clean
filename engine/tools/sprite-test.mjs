import assert from "node:assert/strict";
import { CANVAS, layered, mirrored, placeFor, spotsFor, spriteFor, tintFor } from "../src/engine/sprites.mjs";

const made = (names) => (name) => names.includes(name);
const have = made(["sprites/pip_everyday_neutral", "sprites/pip_everyday_happy", "sprites/pip_raincoat_neutral"]);
assert.equal(spriteFor("pip", "everyday", "happy", have), "sprites/pip_everyday_happy");
assert.equal(spriteFor("pip", "raincoat", "happy", have), "sprites/pip_raincoat_neutral", "a face that is not made shows the neutral one in the same outfit");
assert.equal(spriteFor("pip", "pyjamas", "happy", have), "sprites/pip_everyday_happy", "an outfit that is not made shows the everyday one");
assert.equal(spriteFor("mo", "everyday", "happy", have), null, "nothing made: not drawn");

assert.deepEqual(spotsFor(0), []);
assert.deepEqual(spotsFor(1), [0.5]);
for (let n = 2; n <= 5; n++) {
  const spots = spotsFor(n);
  assert.equal(spots.length, n);
  assert.ok(spots.every((x, i) => x > 0 && x < 1 && (i === 0 || x > spots[i - 1])), `left to right, inside the picture (${n})`);
  assert.ok(Math.abs(spots[0] + spots[n - 1] - 1) < 1e-9, "balanced about the middle");
}

// A figure 0.8 picture-heights tall with its feet at 0.97: the canvas lines land where they should.
const { top, height } = placeFor(0.8, 0.97);
assert.ok(Math.abs(top + (height * CANVAS.feet) / CANVAS.height - 0.97) < 1e-9, "feet on the floor");
assert.ok(Math.abs((height * (CANVAS.feet - CANVAS.top)) / CANVAS.height - 0.8) < 1e-9, "the figure is the size asked for");

// Sprites are drawn facing right: on their own they face the middle, so a pair faces each other.
assert.equal(mirrored(0.32), false, "left of the middle: faces right, as drawn");
assert.equal(mirrored(0.68), true, "right of the middle: mirrored to face left");
assert.equal(mirrored(0.5), false, "in the very middle: as drawn");
assert.equal(mirrored(0.2, "left"), true, "# look: left wins");
assert.equal(mirrored(0.8, "right"), false, "# look: right wins");

assert.deepEqual(tintFor([128, 128, 128], 0.5), [1, 1, 1], "plain grey light changes nothing");
const order = layered([{ x: 0.2 }, { x: 0.5 }, { x: 0.8 }]);
assert.equal(order.at(-1).x, 0.5, "the one in the middle stands in front");
console.log("sprite-test: all passed");
