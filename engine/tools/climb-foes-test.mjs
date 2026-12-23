// Checks the Climb's critters (src/minigames/games/climbFoes.ts) do what they're meant to, on small test maps with a
// stand-in hero: beetles keep to their ledge and bounce a stomping hero, bats stay out of the rock, cobras turn to the boy and spit
// globs that stop at rock, hoppers leap and land, lurkers drop and reel back, gust blooms push only along their row, the newer
// five as their own notes say, and the B tool shoos them for good. Run from engine/.
import { newBody, TILE } from "../src/minigames/platformer/physics.ts";
import { coins, parse, STRETCHES } from "../src/minigames/games/climbLevels.ts";
import { Foes, BEETLE, BAT, SPITTER, GUST, HOPPER, EMBER, OOZE, NEST, GAZER } from "../src/minigames/games/climbFoes.ts";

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
// ember: asleep it hurts nobody; it swoops at a boy below, never into rock, and gets back to its perch
{
  const { L, foes, body, log, run } = setup(["############", "#..........#", "#...d......#", "#..........#", "#..........#", "#..........#", "#..........#", "############"].map((r, y) => (y === 1 ? "############" : r)), [500, 100]);
  const d = foes.list[0];
  body.x = d.x; body.y = d.y + 8;
  run(0.5);
  if (log.hurt || d.phase) fail("a sleeping ember bat woke for, or hurt, a boy right beside it");
  body.x = d.x + 60; body.y = 7 * TILE;
  let low = d.y;
  run(EMBER.wake + 4, () => {
    low = Math.max(low, d.y);
    if (d.phase >= 2) body.x = 500;
    if (L.grid.cells[Math.floor(d.y / TILE) * L.grid.w + Math.floor(d.x / TILE)] === 1) fail("ember bat flew into rock");
  });
  if (low < 5 * TILE) fail("ember bat didn't swoop");
  if (d.phase !== 0 || Math.abs(d.y - d.hy) > 0.5) fail("ember bat didn't get home");
}
// grub: bounces a boy again and again, and stays
{
  const { foes, body, log, run } = setup(["##########", "#........#", "#...u....#", "##########"]);
  const u = foes.list[0];
  for (let i = 0; i < 3; i++) {
    body.x = u.x; body.y = u.y - 20; body.vy = 120; body.mode = "air";
    run(DT);
    body.y = 0;
    run(0.5);
  }
  if (log.bounce !== 3 || u.gone || log.hurt) fail(`grub: ${log.bounce} bounces of 3, ${log.hurt} hurts, ${u.gone ? "gone" : "still there"}`);
}
// ooze: a stomp bursts it, its seed is harmless, and it grows back whole
{
  const { foes, body, log, run } = setup(["############", "#..........#", "#....o.....#", "############"]);
  const o = foes.list[0];
  body.x = o.x; body.y = o.y - 26; body.vy = 120; body.mode = "air";
  run(DT);
  if (log.bounce !== 1 || o.phase !== 1) fail("stomping an ooze didn't burst it");
  body.x = o.x; body.y = o.y; body.vy = 0;
  run(OOZE.burst + OOZE.seed - 0.1);
  if (log.hurt) fail("an ooze's seed hurt");
  body.x = 500;
  run(OOZE.grow + 0.3);
  if (o.phase !== 0) fail("ooze didn't grow back");
}
// nest: hatches for a boy nearby, and the spiderling runs at him but keeps to its ledge
{
  const { foes, body, run } = setup(["################", "#..............#", "#....n.........#", "#..#######.....#", "#..............#", "################"], [500, 48]);
  const n = foes.list[0];
  run(1);
  if (n.phase) fail("nest hatched with nobody near");
  body.x = n.x + 60; body.y = n.y;
  run(NEST.crack + 0.3);
  if (n.phase !== 2) fail("nest didn't hatch");
  body.x = 15 * TILE;
  run(5);
  if (n.x > 10 * TILE || n.x < 7 * TILE) fail(`spiderling is at ${n.x.toFixed(0)}, not at the end of its ledge`);
}
// gazer: fires straight out from what it's stuck to, and the spark stops at rock
for (const [rows, dx, dy, on] of [
  [["##########", "#........#", "#z.......#", "#........#", "##########"], 1, 0, "left wall"],
  [["##########", "#........#", "#.......z#", "#........#", "##########"], -1, 0, "right wall"],
  [["##########", "#........#", "#........#", "#...z....#", "##########"], 0, -1, "floor"],
  [["##########", "#...z....#", "#........#", "#........#", "##########"], 0, 1, "ceiling"],
]) {
  const { foes, run } = setup(rows, [500, 40]);
  let first = null;
  run(GAZER.shut + GAZER.open + GAZER.charge + 0.1, () => { first ??= foes.seeds[0] ?? null; });
  if (!first) { fail(`gazer on the ${on} never fired`); continue; }
  if (Math.sign(first.vx) !== dx || Math.sign(first.vy) !== dy) fail(`gazer on the ${on} fired the wrong way`);
  run(1.6);
  if (first.life > 0) fail(`gazer on the ${on}: its spark went on through rock`);
}
// coins: every stretch has some, none inside rock or thorns
STRETCHES.forEach((s, i) => {
  const L = parse(s.rows), c = coins(s.rows, L.exitY);
  if (c.length < 25) fail(`stretch ${i + 1} has only ${c.length} coins`);
  if (c.some((k) => L.grid.cells[Math.floor(k.y / TILE) * L.grid.w + Math.floor(k.x / TILE)])) fail(`stretch ${i + 1} has a coin in rock`);
});

if (problems) { console.error(`climb-foes-test: ${problems} problem(s)`); process.exit(1); }
console.log("climb-foes-test: beetle, bat, spitter, hopper, lurker, gust, ember, grub, ooze, nest, gazer, coins and shooing (for good) all behave");
