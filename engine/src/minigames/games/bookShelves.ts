// Book Catch's shelves: the story's five, then 25 more for the Minigames page. Each of those brings a new way for the
// runes to fall (twins, coins that turn over, springs, feathers, quick ones among slow ones), alone at first and then
// together with the ink and the wind.

export interface ShelfSpec {
  goal: string;
  /** How many different runes fall. */
  kinds: number;
  /** How fast they fall (px/s) and how often (s). Easy mode slows both. */
  fall: number;
  every: number;
  /** Runes to catch, and after how many the book wants a new one (0: never). */
  need: number;
  retarget: number;
  /** The share of the runes that are ink. */
  ink: number;
  gusts: boolean;
  /** Seconds between gusts, at least and at most (3.5 to 6 if left out). */
  gustEvery?: [number, number];
  /** Chance that a matching rune brings a twin, close enough to clap on both. */
  twins?: number;
  /** Chance that another rune falls beside each one, to draw the eye. */
  crowd?: number;
  /** They swing from side to side this many times as wide. */
  sway?: number;
  /** Some fall quicker and some slower, by up to this share. */
  mix?: number;
  /** They turn over like coins, edge-on for a moment. */
  coins?: boolean;
  /** They bounce up off the ledge once before they're lost. */
  springs?: boolean;
  /** Share of the runes that match (about half if left out). */
  match?: number;
}

export const SHELVES: ShelfSpec[] = [
  { goal: "Clap the book shut on the runes that match the disc below it.", kinds: 3, fall: 140, every: 1.7, need: 6, retarget: 0, ink: 0, gusts: false },
  { goal: "The book wants a new rune as you go. The small discs show what comes next.", kinds: 4, fall: 160, every: 1.45, need: 8, retarget: 4, ink: 0, gusts: false },
  { goal: "Ink is dripping from the high shelves! Don't catch it, or the pages stick shut.", kinds: 4, fall: 165, every: 1.35, need: 10, retarget: 4, ink: 0.18, gusts: false },
  { goal: "More runes, and faster. Keep an eye on the disc.", kinds: 6, fall: 190, every: 1.15, need: 10, retarget: 3, ink: 0.12, gusts: false },
  { goal: "A wind is blowing through the library! Runes, ink and gusts.", kinds: 8, fall: 180, every: 1.2, need: 12, retarget: 3, ink: 0.16, gusts: true },
];

/** The story plays these; the Minigames page goes on to the rest. */
export const STORY_SHELVES = SHELVES.length;

SHELVES.push(
  // one new way to fall at a time
  { goal: "Twin runes! Get right under the middle and catch both with one clap.", kinds: 4, fall: 160, every: 1.6, need: 14, retarget: 5, ink: 0, gusts: false, twins: 0.8 },
  { goal: "Springy runes! They bounce off the ledge once, so you get a second try.", kinds: 5, fall: 235, every: 1.15, need: 12, retarget: 4, ink: 0, gusts: false, springs: true },
  { goal: "These runes turn over like coins. Wait until you can read them.", kinds: 4, fall: 160, every: 1.35, need: 12, retarget: 4, ink: 0, gusts: false, coins: true },
  { goal: "Light as feathers! They swing from side to side all the way down.", kinds: 4, fall: 150, every: 1.45, need: 12, retarget: 4, ink: 0, gusts: false, sway: 4 },
  { goal: "Some are quick and some are slow. Which one lands first?", kinds: 5, fall: 165, every: 1.4, need: 12, retarget: 4, ink: 0, gusts: false, mix: 0.35 },
  { goal: "Rune harvest! Nearly all of them match. Clap, clap, clap!", kinds: 3, fall: 185, every: 1.3, need: 20, retarget: 7, ink: 0, gusts: false, match: 0.8 },
  { goal: "Every rune has company. Only one of them is yours.", kinds: 6, fall: 165, every: 1.5, need: 12, retarget: 3, ink: 0, gusts: false, crowd: 0.9 },
  { goal: "An inkpot has tipped over! Dodge the drips.", kinds: 4, fall: 175, every: 1.05, need: 12, retarget: 4, ink: 0.36, gusts: false },
  { goal: "Gust after gust! Watch which way the wind takes them.", kinds: 5, fall: 165, every: 1.3, need: 12, retarget: 4, ink: 0, gusts: true, gustEvery: [1.5, 3] },
  // two at a time
  { goal: "Twins and ink. Mind what you clap on!", kinds: 4, fall: 170, every: 1.35, need: 16, retarget: 4, ink: 0.22, gusts: false, twins: 0.6 },
  { goal: "The disc changes every two catches. Read ahead!", kinds: 6, fall: 170, every: 1.25, need: 14, retarget: 2, ink: 0, gusts: false },
  { goal: "Feathers in the wind.", kinds: 5, fall: 155, every: 1.35, need: 14, retarget: 4, ink: 0, gusts: true, sway: 3 },
  { goal: "Quick springs! They hit the ledge hard and jump high.", kinds: 6, fall: 290, every: 1, need: 16, retarget: 4, ink: 0.1, gusts: false, springs: true },
  { goal: "Coins of every kind, and they don't come alone.", kinds: 6, fall: 165, every: 1.45, need: 14, retarget: 4, ink: 0, gusts: false, coins: true, crowd: 0.5 },
  { goal: "Another harvest, with twins in it. How fast can you fill the shelf?", kinds: 4, fall: 190, every: 1.3, need: 26, retarget: 7, ink: 0, gusts: false, match: 0.75, twins: 0.4 },
  { goal: "Quick ones, slow ones and a lot of ink.", kinds: 5, fall: 175, every: 1.2, need: 14, retarget: 3, ink: 0.26, gusts: false, mix: 0.35 },
  { goal: "All eight runes, two by two.", kinds: 8, fall: 175, every: 1.35, need: 15, retarget: 3, ink: 0.08, gusts: false, crowd: 0.8 },
  // the high shelves
  { goal: "Springs in a storm!", kinds: 6, fall: 250, every: 1.05, need: 16, retarget: 4, ink: 0.12, gusts: true, springs: true },
  { goal: "Twin feathers, swinging side by side.", kinds: 5, fall: 165, every: 1.4, need: 18, retarget: 3, ink: 0.1, gusts: false, sway: 3, twins: 0.6 },
  { goal: "Coins in the wind. Read them while you can!", kinds: 6, fall: 170, every: 1.25, need: 15, retarget: 3, ink: 0.12, gusts: true, coins: true },
  { goal: "Two catches, then a new rune. And here comes the ink.", kinds: 8, fall: 175, every: 1.25, need: 16, retarget: 2, ink: 0.2, gusts: false, mix: 0.2 },
  { goal: "The biggest harvest of all!", kinds: 4, fall: 195, every: 1.3, need: 34, retarget: 9, ink: 0.06, gusts: false, match: 0.75, twins: 0.5 },
  { goal: "The wind won't stop, and nobody falls alone.", kinds: 7, fall: 175, every: 1.35, need: 16, retarget: 3, ink: 0.1, gusts: true, gustEvery: [1.5, 3.5], crowd: 0.6 },
  { goal: "Coins, feathers and ink from the very top shelf.", kinds: 7, fall: 175, every: 1.25, need: 16, retarget: 3, ink: 0.18, gusts: false, coins: true, sway: 2.5, mix: 0.2 },
  { goal: "The last shelf! Everything the library has, all at once.", kinds: 8, fall: 195, every: 1.1, need: 24, retarget: 4, ink: 0.15, gusts: true, twins: 0.3, crowd: 0.25, sway: 1.8, mix: 0.2 },
);
