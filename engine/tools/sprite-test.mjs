import assert from "node:assert/strict";
import { CANVAS, CLOSE_UP, SPRITE_FIT, attend, calledByName, fitCloseUp, fitSprite, handSpot, itemSpot, layered, mirrored, placeFor, spotsFor, spriteFor, tintFor } from "../src/engine/sprites.mjs";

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
// A pair stands together rather than at the picture's edges; a taller pair stands further apart.
const kids = spotsFor([{ size: 0.68 }, { size: 0.56 }]);
const grown = spotsFor([{ size: 0.82 }, { size: 0.82 }]);
assert.ok(kids[1] - kids[0] < 0.25 && grown[1] - grown[0] > kids[1] - kids[0], "room by size");
// Someone apart gets extra room; a big group is squeezed to fit.
const even = spotsFor([{ size: 0.7 }, { size: 0.7 }, { size: 0.7 }]);
const villain = spotsFor([{ size: 0.7 }, { size: 0.7 }, { size: 0.7, apart: true }]);
assert.ok(villain[2] - villain[1] > even[2] - even[1] + 0.05, "apart stands off");
const crowd = spotsFor(Array.from({ length: 8 }, () => ({ size: 0.8, apart: true })));
assert.ok(crowd[0] >= 0.07 - 1e-9 && crowd[7] <= 0.93 + 1e-9, "a crowd fits the picture");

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
// Who looks at whom. Henry, Tristan and Kayla in a row, Tristan nearer to Henry than to her.
{
  const row = [{ who: "henry", x: 0.25, pair: "b" }, { who: "tristan", x: 0.45, pair: "b" }, { who: "kayla", x: 0.72 }];
  const looks = (talk, people = row) => attend(people, talk).map((l) => `${l.at}${l.flip ? "<" : ">"}`).join(" ");
  assert.equal(looks({ speaking: "kayla", heard: ["henry"] }), "kayla> kayla> henry<", "listeners face the speaker; she faces the one she answers");
  assert.equal(looks({ speaking: "tristan", heard: ["kayla", "henry"] }), "tristan> kayla> tristan<", "a brother answers Kayla, though the other stands nearer and spoke last");
  assert.equal(looks({ speaking: "tristan", heard: ["kayla"], named: ["henry"] }), "tristan> henry< tristan<", "but turns to his brother when he calls his name");
  assert.equal(looks({ speaking: "tristan" }), "tristan> henry< tristan<", "with nobody heard yet: the nearest");
  assert.equal(looks({ arrived: ["kayla"], heard: ["henry", "kayla"] }), "kayla> kayla> henry<", "on narration they turn to whoever walks in");
  const before = row.map((p, i) => ({ ...p, before: [{ at: "tristan", flip: false }, { at: "henry", flip: true }, { at: "gone", flip: false }][i] }));
  assert.equal(looks({}, before), "tristan> henry< null<", "on narration they keep looking at the same person; nobody is left facing off stage");
  assert.equal(looks({ speaking: "kayla", heard: ["henry"] }, row.map((p) => (p.who === "tristan" ? { ...p, look: "left" } : p))), "kayla> kayla< henry<", "# look wins");
  assert.deepEqual(attend([{ who: "pip", x: 0.7 }], { speaking: "pip" }), [{ at: null, flip: true }], "someone alone faces the middle");
  const cast = [{ who: "dad", name: "Dad" }, { who: "kayla", name: "Aunt Kayla" }, { who: "henry", name: "Henry", also: ["boys"] }];
  const called = (text) => calledByName(text, cast).join();
  assert.equal(called("Thanks, Dad!"), "dad");
  assert.equal(called("Aunt Kayla?!"), "kayla");
  assert.equal(called("Go get 'em, boys! And tell your Aunt Kayla I was careful!"), "henry");
  assert.equal(called("And we saw Dad there. Dad's hammer is huge."), "", "talked about, not talked to");
}

assert.deepEqual(tintFor([128, 128, 128], 0.5), [1, 1, 1], "plain grey light changes nothing");
const order = layered([{ x: 0.2 }, { x: 0.5 }, { x: 0.8 }]);
assert.equal(order.at(-1).x, 0.5, "the one in the middle stands in front");
// Lining sprites up on their faces. Two drawings of one character: the second is drawn 10% bigger, its face 20 px
// to the left of its feet's middle.
const fig = { top: 100, feet: 1099, middle: 400 };
const plain = fitSprite("pip_everyday_happy", fig, {});
assert.equal(plain.anchored, false, "no anchors: stands on its feet");
assert.ok(Math.abs(plain.y + fig.top * plain.scale - CANVAS.top) < 1e-9 && Math.abs(plain.x + fig.middle * plain.scale - CANVAS.width / 2) < 1e-9, "top on the top line, centred on the feet");
const anchors = {
  pip_everyday_neutral: { size: 1, anchor: [0, -900], height: 1000 },
  pip_everyday_happy: { size: 1.1, anchor: [-22, -990], height: 1000 },
};
const face = (name) => { const p = fitSprite(name, fig, anchors); const a = anchors[name].anchor;
  return { ...p, fx: p.x + p.scale * (fig.middle + a[0]), fy: p.y + p.scale * (fig.feet + a[1]), feet: p.y + p.scale * fig.feet }; };
const [n, h] = [face("pip_everyday_neutral"), face("pip_everyday_happy")];
assert.ok(n.anchored && h.anchored);
assert.ok(Math.abs(n.scale / h.scale - 1.1) < 1e-9, "drawn bigger: shrunk to the same head size");
assert.ok(Math.abs(n.fx - h.fx) < 1e-9 && Math.abs(n.fy - h.fy) < 1e-9, "the faces land in the same spot");
assert.ok(Math.abs(n.feet - CANVAS.feet) < 1e-9 && Math.abs(h.feet - CANVAS.feet) < 1e-9, "both stand on the floor");
const leaning = { ...anchors, pip_everyday_sad: { size: 1, anchor: [0, -700], height: 1000 } };
const sad = fitSprite("pip_everyday_sad", fig, leaning);
assert.ok(CANVAS.feet - (sad.y + sad.scale * fig.feet) <= SPRITE_FIT.float + 1e-9, "a crouch lifts the feet only so far");
assert.equal(fitSprite("pip_everyday_happy", { ...fig, top: 300 }, anchors).anchored, false, "drawn again since measuring: on its feet");

// Close-ups: a whole figure of the height given, its head at the top line, drawn at the same size as a full sprite's.
const near = fitCloseUp({ top: 10, feet: 2047, middle: 680 }, 3400);
assert.ok(Math.abs(near.scale * 3400 - CLOSE_UP.figure) < 1e-9 && Math.abs(near.y + near.scale * 10 - CANVAS.top) < 1e-9, "sized by the whole figure, head at the top");
const seen = placeFor(1.4, 1.6, CLOSE_UP.figure);
assert.ok(Math.abs(seen.top + (seen.height * CANVAS.top) / CANVAS.height - 0.2) < 1e-9, "the head is one whole figure above the floor");
assert.deepEqual(layered([{ x: 0.5 }, { x: 0.2, front: true }]).map((s) => s.x), [0.5, 0.2], "whoever is in front is drawn last");

// An object on show: over its holder when there is room, clear of a tall neighbour's head, on the side the holder faces.
const alone = itemSpot(0.5, null, [{ x: 0.5, top: 0.5, size: 0.4 }]);
assert.ok(Math.abs(alone.x - 0.5) < 0.02 && alone.y + alone.height / 2 < 0.5, "over the holder's head");
const crowded = [{ x: 0.3, top: 0.45, size: 0.5 }, { x: 0.5, top: 0.2, size: 0.8 }, { x: 0.7, top: 0.45, size: 0.5 }];
assert.ok(itemSpot(0.5, "right", crowded).x > 0.6 && itemSpot(0.5, "left", crowded).x < 0.4, "toward whoever it is for");
// Held out, an object sits on the palm, on the side its holder faces, whichever way round they are.
const palm = { x: 0.5, top: 0.2, height: 0.79 }, hold = { tall: 200, grip: 1 };
const right = handSpot({ ...palm, flip: false }, [1000, 500], hold), left = handSpot({ ...palm, flip: true }, [1000, 500], hold);
assert.ok(Math.abs(right.x + left.x - 1) < 1e-9 && right.x > 0.5, "the hand is mirrored with its owner");
assert.ok(Math.abs(right.y + right.height / 2 - 0.45) < 1e-9 && Math.abs(right.height - 0.1) < 1e-9, "its bottom rests on the palm, at true size");
for (const holder of [0, 0.5, 1]) {
  const row = itemSpot(holder, null, [], 4);
  assert.ok(row.x - row.width / 2 >= 0 && row.x + row.width / 2 <= 1, "four side by side stay in the picture");
}
console.log("sprite-test: all passed");
