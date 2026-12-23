// Checks the Climb's critters (src/minigames/games/climbFoes.ts) do what they're meant to, on small test maps with a
// stand-in hero: beetles keep to their ledge and bounce a stomping hero, bats stay out of the rock, cobras turn to the boy and spit
// globs that stop at rock, hoppers leap and land, lurkers drop and reel back, gust blooms push only along their row, and the
// B tool shoos them for good. Run from engine/.
import { newBody, TILE } from "../src/minigames/platformer/physics.ts";
import { parse } from "../src/minigames/games/climbLevels.ts";
import { Foes, BEETLE, BAT, SPITTER, GUST, HOPPER } from "../src/minigames/games/climbFoes.ts";

let problems = 0;
const fail = (why) => { problems++; console.error("  " + why); };
const DT = 1 / 60;

function setup(rows, heroAt = [0, 0]) {
  const L = parse(rows);
  const foes = new Foes(L.grid, L.foes);
  const body = newBody(heroAt[0], heroAt[1]);
  body.mode = "ground";
  const log = { hurt: 0, bounce: 0 };
  const host = {
    body, speed: 1, canHurt: () => true,
    hurt: () => log.hurt++, bounce: () => { log.bounce++; body.vy = -BEETLE.bounce; body.mode = "air"; },
    burst: () => {}, sound: () => {},
  };
  const run = (secs, each = () => {}) => { for (let t = 0; t < secs; t += DT) { foes.update(DT, host); each(); } };
  return { L, foes, body, host, log, run };
}

// beetle: stays on its 6-tile ledge, turning at both ends
{
  const { foes, run } = setup([
    "##########",
    "#........#",
    "#........#",
    "#...b....#",
    "#..######.",
    "#........#",
    "##########",
  ], [16, 16]);
  const k = foes.list[0];
  let lo = Infinity, hi = -Infinity;
  run(12, () => { lo = Math.min(lo, k.x); hi = Math.max(hi, k.x); });
  if (lo < 3 * TILE || hi > 9 * TILE) fail(`beetle walked off its ledge (${lo.toFixed(0)}..${hi.toFixed(0)})`);
  if (hi - lo < 3 * TILE) fail("beetle hardly moved");
}
// beetle stomp: bounce up, beetle shooed
{
  const { foes, body, log, run } = setup(["#######", "#.....#", "#..b..#", "#######"]);
  const k = foes.list[0];
  body.x = k.x; body.y = k.y - 12; body.vy = 120; body.mode = "air";
  run(DT);
  if (log.bounce !== 1 || !k.gone) fail("stomping a beetle didn't bounce");
  if (log.hurt) fail("stomping a beetle hurt");
}
// bat: never inside rock, stays near home
{
  const { L, foes, run } = setup(["##############", "#............#", "#....a...#...#", "#............#", "##############"], [500, 40]);
  const b = foes.list[0];
  run(20, () => {
    const c = L.grid.cells[Math.floor(b.y / TILE) * L.grid.w + Math.floor(b.x / TILE)];
    if (c === 1) fail("bat flew into rock");
  });
}
// spitter (cobra on a ledge): turns to the boy, spits along its row, and the glob stops at the far rock
{
  const { foes, run } = setup(["##########", "#........#", "#p.......#", "##########"], [8 * TILE, 3 * TILE]);
  let first = null, maxX = 0;
  run(SPITTER.wait + SPITTER.warn + 2, () => { first ??= foes.seeds[0] ?? null; for (const s of foes.seeds) maxX = Math.max(maxX, s.x); });
  if (!first) fail("spitter never spat");
  else {
    if (first.life > 0) fail("seed didn't stop at the rock");
    if (first.vx <= 0) fail("spitter didn't spit toward the boy");
    if (Math.floor(first.y / TILE) !== 2) fail("seed isn't flying along the spitter's row");
  }
  if (maxX > 9 * TILE + 4) fail("seed went through the rock");
}
{
  const { foes, run } = setup(["##########", "#........#", "#.......p#", "##########"], [6 * TILE, 3 * TILE]);
  foes.list[0].x = 3 * TILE; // faces away from its wall at first; the boy is to its right, so it must turn
  run(SPITTER.wait + SPITTER.warn + 0.1);
  if (foes.list[0].dir !== 1) fail("spitter didn't turn to face the boy");
}
// hopper: leaps at a nearby hero and lands on the floor again
{
  const { foes, body, run } = setup(["############", "#..........#", "#..........#", "#..........#", "#..h.......#", "############"]);
  const h = foes.list[0];
  body.x = h.x + 50; body.y = h.y;
  let leapt = false;
  run(HOPPER.crouch + 2, () => { if (h.phase === 2) leapt = true; });
  if (!leapt) fail("hopper didn't leap");
  if (h.phase === 2 || Math.abs(h.y - 5 * TILE) > 0.5) fail(`hopper didn't land (y ${h.y.toFixed(1)}, phase ${h.phase})`);
}
// lurker: drops onto a hero passing under it, then reels back up
{
  const { foes, body, run } = setup(["#######", "#######", "#..l..#", "#.....#", "#.....#", "#.....#", "#.....#", "#######"]);
  const l = foes.list[0];
  body.x = l.x; body.y = 7 * TILE;
  let low = l.y;
  run(1.5, () => { low = Math.max(low, l.y); });
  if (low < 6 * TILE) fail("lurker didn't drop");
  body.x = 500;
  run(4);
  if (l.y > l.hy + 0.5 || l.phase !== 0) fail("lurker didn't reel back up");
}
// gust: pushes along its row while blowing, not outside it
{
  const { foes, body, run } = setup(["############", "#..........#", "#g.........#", "#..........#", "#..........#", "#..........#", "############"]);
  const g = foes.list[0];
  run(GUST.calm + GUST.warn + 0.2);
  if (g.phase !== 2) fail("gust isn't blowing on time");
  body.x = 6 * TILE; body.y = 3 * TILE + 8;
  if (foes.push(body) <= 0) fail("gust doesn't push along its row");
  body.y = 6 * TILE;
  if (foes.push(body) !== 0) fail("gust pushes outside its row");
}
// bat stomp: landing on a bat bounces the boy and shoos it, no hurt
{
  const { foes, body, log, run } = setup(["##########", "#........#", "#........#", "#...a....#", "#........#", "##########"]);
  const a = foes.list[0];
  run(DT);
  body.x = a.x; body.y = a.y - BAT.h / 2 - 2; body.vy = 120; body.mode = "air";
  run(DT);
  if (!log.bounce || !a.gone) fail("landing on a bat didn't bounce");
  if (log.hurt) fail("landing on a bat hurt");
}
// shoo: the B tool sends critters away
{
  const { foes, host, run } = setup(["#######", "#.....#", "#..b..#", "#######"]);
  const k = foes.box(foes.list[0]);
  foes.shoo((q) => q.x0 > k.x1 + 1, host);
  if (foes.list[0].gone) fail("B shooed a beetle it didn't touch");
  foes.shoo((q) => q.x1 >= k.x1 && q.x0 <= k.x1, host);
  if (!foes.list[0].gone) fail("B didn't shoo the beetle when the blade touched its edge");
  run(60);
  if (!foes.list[0].gone) fail("a shooed beetle came back");
}

if (problems) { console.error(`climb-foes-test: ${problems} problem(s)`); process.exit(1); }
console.log("climb-foes-test: beetle, bat, spitter, hopper, lurker, gust and shooing (for good) all behave");
