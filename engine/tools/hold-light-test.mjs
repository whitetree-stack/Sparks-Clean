// Checks Hold the Light's places (holdPlaces.ts, grown by holdMaps.ts beside the game): every map is whole, everything
// open can be reached, whatever drops lands where he can pick it up, and critters on the ground find their way round
// the trees, rocks and walls to him from everywhere without getting caught.

import { Flow, HoldMap, TILE } from "../src/minigames/games/holdMaps.ts";
import { PLACES } from "../src/minigames/games/holdPlaces.ts";
import { WAVES } from "../src/minigames/games/holdWaves.ts";

const problems = [];
const nights = WAVES.length / 4;
if (PLACES.length !== nights + 1) problems.push(`${nights} nights and Endless need ${nights + 1} places, not ${PLACES.length}`);

let walks = 0;
for (const place of PLACES) {
  const say = (text) => problems.push(`${place.name}: ${text}`);
  const { rows } = place, wide = rows[0].length;
  if (rows.some((r) => r.length !== wide)) { say("its rows aren't all as long"); continue; }
  if (rows.some((r) => /[^T.:*#tGpoOsn=,Lv^<>]/.test(r))) say("a letter nobody knows");
  if (rows.join("").split("*").length !== 2) say("needs one start (*)");
  if (/[^T]/.test(rows[0] + rows.at(-1) + rows.map((r) => r[0] + r.at(-1)).join(""))) say("its edge must be woods");
  const map = new HoldMap(place), { w, h, solid } = map;
  // room for him where he starts
  const s = map.cell(map.start.x, map.start.y);
  for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) if (solid[s + dy * w + dx]) say(`something stands ${dx}, ${dy} from the start`);
  // everything not solid is one open space, and what falls on a solid spot goes to an open one close by
  const open = new Set(map.open);
  let up = 0;
  for (let i = 0; i < w * h; i++) {
    if (!solid[i] !== open.has(i)) say(`tile ${i % w}, ${Math.floor(i / w)} is open but walled off`);
    const at = map.freeSpot((i % w) * TILE + 5, Math.floor(i / w) * TILE + 11);
    if (!open.has(map.cell(at.x, at.y))) say(`a mote at ${i % w}, ${Math.floor(i / w)} lands inside something`);
    if (open.has(i) && map.raised[i]) up++;
  }
  if (rows.join("").includes("#") && up < 60) say("nobody can get up on its terraces");
  // the walkers: from spread-out tiles to a few places he might stand, sliding along whatever they touch, as in the game
  const flow = new Flow(map), R = (k) => map.open[Math.floor((k * 0.61803) % 1 * map.open.length)];
  for (let g = 1; g <= 5; g++) {
    const goal = g === 1 ? s : R(g * 7), gx = (goal % w) * TILE + 8, gy = Math.floor(goal / w) * TILE + 8;
    flow.to(gx, gy);
    // by the way round only, then as a slow one does in the game: straight at him whenever that looks open
    for (let n = 0; n < 520; n++) {
      const from = R((n % 260) + g * 1000), f = { x: (from % w) * TILE + 1 + (n * 5) % 14, y: Math.floor(from / w) * TILE + 1 + (n * 3) % 14 }, r = 5 + (n % 3), pace = n < 260 ? 0.8 : 0.3;
      map.keepOut(f, r);
      const want = flow.dist[map.near[map.cell(f.x, f.y)]] * 1.6 + 60;
      let far = 0, straight = false, step = 0;
      // up to about twice the length of the way round
      while (Math.hypot(f.x - gx, f.y - gy) > 16 && far < want * 2.2) {
        if (n >= 260 && step++ % 14 === 0) straight = map.clear(f.x, f.y, gx, gy);
        const l = Math.hypot(gx - f.x, gy - f.y), d = straight ? { x: (gx - f.x) / l, y: (gy - f.y) / l } : flow.way(f.x, f.y);
        f.x += d.x * pace;
        f.y += d.y * pace;
        far += pace;
        map.keepOut(f, r);
        if (solid[map.cell(f.x, f.y)] === 1) { say(`a critter got into a wall at ${f.x | 0}, ${f.y | 0}`); break; }
      }
      walks++;
      if (Math.hypot(f.x - gx, f.y - gy) > 16) say(`a critter ${r} wide got caught at ${f.x.toFixed(1)}, ${f.y.toFixed(1)} on its way from ${from % w}, ${Math.floor(from / w)} to ${goal % w}, ${Math.floor(goal / w)}`);
    }
  }
}

if (problems.length) {
  console.error(problems.slice(0, 40).join("\n"));
  console.error(`hold-light-test: ${problems.length} problems`);
  process.exit(1);
}
console.log(`hold-light-test: ${PLACES.length} places, ${walks} walks to him, nobody caught`);
