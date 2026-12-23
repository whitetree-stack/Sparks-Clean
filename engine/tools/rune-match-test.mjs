// Checks Rune Match: that the rules do what they say, and that every wall can be won in its swaps. A simple player (the
// same one that gives the hints) plays each wall many times with fresh runes. Run from engine/.
import { BURST, Board, COLUMN, PAGE, PRISM, ROW, bestMove, countStep, isRune, play, remaining, seeded } from "../src/minigames/games/runeMatchBoard.ts";
import { STORY_WALLS, WALLS } from "../src/minigames/games/runeMatchLevels.ts";

let bad = 0;
const fail = (why) => { bad++; console.error(`  ${why}`); };
const check = (name, ok) => { if (!ok) fail(name); };

// --- the rules ---
/** A board set out by hand: digits are runes, r c b p the stones, P a page, # bare wall. */
function lay(rows, seed = 1) {
  const b = new Board(rows.map((r) => r.replace(/[^#]/g, ".")), 6, seeded(seed));
  const kinds = { r: ROW, c: COLUMN, b: BURST, p: PRISM, P: PAGE };
  rows.join("").split("").forEach((ch, i) => { if (ch !== "#") b.tiles[i].kind = kinds[ch] ?? Number(ch); });
  return b;
}
const kindAt = (b, i) => b.tiles[i]?.kind;

let b = lay(["0012", "1303", "2345"]);
check("three in a line should clear", play(b, 6, 2)?.cleared.length === 3);
b = lay(["0012", "1343", "2345"]);
check("a swap that lines nothing up should do nothing", play(b, 2, 3) === null && kindAt(b, 2) === 1);
b = lay(["00102", "12034", "23451"]);
play(b, 7, 2);
check("four across should leave a row arrow where the player moved", kindAt(b, 2) === ROW);
b = lay(["012", "034", "105", "043"]);
play(b, 6, 7);
check("four down should leave a column arrow", kindAt(b, 6) === COLUMN);
b = lay(["00100", "12034", "23451"]);
play(b, 7, 2);
check("five in a line should leave a prism", kindAt(b, 2) === PRISM);
b = lay(["00123", "12045", "34051", "45012"]);
b.tiles[2].kind = 3; b.tiles[3].kind = 0;
play(b, 3, 2);
check("an L should leave a burst", kindAt(b, 2) === BURST);
b = lay(["r1234", "23451", "34512"]);
check("a row arrow should clear its row", play(b, 0, 1)?.cleared.length === 5);
b = lay(["1234", "2b45", "3451", "4512"]);
check("a burst should clear the nine around it", play(b, 5, 6)?.cleared.length === 9);
b = lay(["p123", "2314", "3121"]);
check("a prism should clear the kind it is swapped with", play(b, 0, 1)?.cleared.length === 5 && !b.tiles.some((t) => t?.kind === 1));
b = lay(["r23", "c45", "513"]);
check("one arrow should set off another", b.tap(0)?.cleared.length === 3 && b.tiles[3]?.kind === COLUMN);
b = lay(["rc3", "245", "513"]);
check("two arrows together should clear a cross", play(b, 0, 1)?.cleared.length === 5);
b = lay(["pp3", "245", "513"]);
check("two prisms should clear the wall", play(b, 0, 1)?.cleared.length === 9);
b = lay(["P23", "145", "513"]);
b.tiles[3] = b.tiles[6] = null;
b.fall();
check("a page should fall to the bottom and come off", b.takePages().length === 1 && b.tiles[6] === null);
b = lay(["1#3", "2#5", "3#4", "415"]);
b.tiles[10] = null;
b.fall();
check("the part of a column under bare wall should fill itself", isRune(kindAt(b, 10)) && b.tiles[1] === null);

// --- the walls ---
function game(wall, moves, seed) {
  const board = new Board(wall.rows, wall.kinds, seeded(seed));
  const left = { runes: { ...wall.runes }, ink: board.ink.reduce((a, n) => a + n, 0), pages: board.tiles.filter((t) => t?.kind === PAGE).length };
  for (let used = 0; used < moves; used++) {
    let move = bestMove(board, left);
    if (!move) { board.deal(); move = bestMove(board, left); }
    if (!move) return false;
    for (let step = play(board, ...move); step; step = board.match()) {
      countStep(left, step);
      board.fall();
      for (let pages; (pages = board.takePages()).length; board.fall()) left.pages -= pages.length;
      if (board.tiles.some((t, i) => !t && !board.wall[i])) { fail(`${wall.name}: a gap was left on the wall`); return false; }
    }
    if (remaining(left) <= 0) return true;
  }
  return false;
}
const GAMES = 60;
WALLS.forEach((wall, n) => {
  if (wall.rows.some((r) => r.length !== wall.rows[0].length)) fail(`${wall.name}: rows of different lengths`);
  const fresh = new Board(wall.rows, wall.kinds, seeded(n));
  if (fresh.match() || !fresh.moves().length) fail(`${wall.name}: starts matched, or with nothing to swap`);
  if (Object.entries(wall.runes).some(([kind, count]) => Number(kind) >= wall.kinds || !count)) fail(`${wall.name}: asks for a rune that isn't on the wall`);
  let won = 0;
  for (let i = 0; i < GAMES; i++) if (game(wall, wall.moves, 9000 + n * 100 + i)) won++;
  const need = n < STORY_WALLS ? 0.9 : 0.7;
  if (won / GAMES < need) fail(`${wall.name}: won only ${won} of ${GAMES}`);
  if (process.argv.includes("--list")) console.log(`  ${String(n + 1).padStart(2)} ${wall.name.padEnd(26)} ${wall.moves} swaps, won ${won} of ${GAMES}`);
});
if (bad) { console.error(`rune-match-test: ${bad} problem(s)`); process.exit(1); }
console.log(`rune-match-test: the rules hold, and all ${WALLS.length} walls can be won in their swaps`);
