// Cuckoo Chaos's hours: the story's five, then 25 more for the Minigames page. The first three of those are only
// quicker; the rest each bring a trick (choirs of cuckoos, mirrored doors, doors that open in turn round the clock,
// squirrels that peek twice), alone at first and then together.

export interface Hour {
  name: string;
  goal: string;
  /** 4: the right doors (the face buttons). 8: the left ones too (the d-pad). */
  doors: 4 | 8;
  /** Squirrels to shoo. */
  shoo: number;
  /** Seconds between doors opening, and how long a squirrel waits before he throws his acorn. */
  gap: [number, number];
  stay: number;
  /** Chance that a door holds the cuckoo, that two open at once, and that a squirrel peeks first. */
  cuckoo: number;
  pair: number;
  peek: number;
  /** Chance that three open at once. */
  triple?: number;
  /** Chance that a squirrel turns up in the middle of a choir of cuckoos. */
  choir?: number;
  /** How many times a peeker peeks before he comes out (1 if left out). */
  peeks?: number;
  /** Which doors open: in turn round the clock, left and right by turns, or the same door on both sides. Any if left out. */
  order?: "round" | "sides" | "mirror";
  /** Only the left doors are used (`doors` is 8). */
  leftOnly?: boolean;
}

export const HOURS: Hour[] = [
  { name: "First Knock", goal: "Flash each squirrel with its door's button.", doors: 4, shoo: 8, gap: [1.3, 1.9], stay: 2.3, cuckoo: 0, pair: 0, peek: 0 },
  { name: "Cuckoo!", goal: "The clock's cuckoo pops out too. Leave the bird alone!", doors: 4, shoo: 10, gap: [1.1, 1.7], stay: 2.1, cuckoo: 0.28, pair: 0, peek: 0 },
  { name: "Two at Once", goal: "Sometimes two doors open together.", doors: 4, shoo: 12, gap: [1.05, 1.6], stay: 1.9, cuckoo: 0.22, pair: 0.3, peek: 0 },
  { name: "Eight Doors", goal: "The left doors open too: they go with the d-pad.", doors: 8, shoo: 12, gap: [1.05, 1.55], stay: 2.1, cuckoo: 0.2, pair: 0.12, peek: 0 },
  { name: "Peekaboo", goal: "Some squirrels peek out, duck, and pop up at another door.", doors: 8, shoo: 14, gap: [0.95, 1.45], stay: 1.9, cuckoo: 0.25, pair: 0.2, peek: 0.35 },
];

/** The story plays these; the Minigames page goes on to the rest. */
export const STORY_HOURS = HOURS.length;

HOURS.push(
  { name: "Busy Hour", goal: "Quicker squirrels, and more of them.", doors: 8, shoo: 16, gap: [0.85, 1.25], stay: 1.65, cuckoo: 0.25, pair: 0.3, peek: 0.3 },
  { name: "Chime Storm", goal: "The cuckoo is singing a lot tonight. Careful!", doors: 8, shoo: 18, gap: [0.75, 1.15], stay: 1.5, cuckoo: 0.35, pair: 0.35, peek: 0.35 },
  { name: "Midnight Rush", goal: "Every door at once, nearly. Quick eyes!", doors: 8, shoo: 20, gap: [0.65, 1.05], stay: 1.35, cuckoo: 0.3, pair: 0.45, peek: 0.4 },
  // one trick at a time
  { name: "Left Side Only", goal: "The right doors are shut tonight. It's all on the d-pad!", doors: 8, shoo: 14, gap: [1, 1.45], stay: 1.9, cuckoo: 0.2, pair: 0.2, peek: 0, leftOnly: true },
  { name: "Round the Clock", goal: "The doors open in turn, round and round like a clock's hand.", doors: 4, shoo: 18, gap: [0.75, 0.95], stay: 1.6, cuckoo: 0.18, pair: 0, peek: 0, order: "round" },
  { name: "The Choir", goal: "The cuckoos sing together, and a squirrel hides among them. Find him!", doors: 8, shoo: 12, gap: [1.6, 2.1], stay: 2.1, cuckoo: 0, pair: 0, peek: 0, choir: 0.75 },
  { name: "Mirror, Mirror", goal: "The same door opens on both sides, left and right.", doors: 8, shoo: 18, gap: [1.45, 1.95], stay: 2.1, cuckoo: 0.12, pair: 0.8, peek: 0, order: "mirror" },
  { name: "Left, Right, Left", goal: "First a left door, then a right one, then a left one again.", doors: 8, shoo: 20, gap: [0.8, 1.05], stay: 1.65, cuckoo: 0.15, pair: 0, peek: 0, order: "sides" },
  { name: "Peek and Peek Again", goal: "These squirrels peek out twice before they come. Catch one peeking!", doors: 4, shoo: 12, gap: [1.5, 2], stay: 1.7, cuckoo: 0.1, pair: 0, peek: 0.85, peeks: 2 },
  { name: "Three's a Crowd", goal: "Three doors at once! Take them one by one.", doors: 4, shoo: 18, gap: [1.9, 2.4], stay: 2.5, cuckoo: 0.1, pair: 0.3, peek: 0, triple: 0.6 },
  // two tricks together
  { name: "Tick Tock Peek", goal: "Round the clock they go, and some only peek.", doors: 4, shoo: 18, gap: [0.95, 1.25], stay: 1.5, cuckoo: 0.18, pair: 0, peek: 0.4, order: "round" },
  { name: "Choir Practice", goal: "Bigger choirs, and squirrels in between.", doors: 8, shoo: 16, gap: [1.25, 1.65], stay: 1.8, cuckoo: 0.1, pair: 0.2, peek: 0, choir: 0.45 },
  { name: "Twin Clocks", goal: "Both sides together, and some of them only peek.", doors: 8, shoo: 20, gap: [1.35, 1.75], stay: 1.9, cuckoo: 0.15, pair: 0.7, peek: 0.25, order: "mirror" },
  { name: "Cuckoo Crossing", goal: "Left, right, left, with a lot of birds in the way.", doors: 8, shoo: 18, gap: [0.75, 1], stay: 1.6, cuckoo: 0.4, pair: 0, peek: 0, order: "sides" },
  { name: "Left Side Rush", goal: "The d-pad doors again. They're faster this time!", doors: 8, shoo: 18, gap: [0.75, 1.1], stay: 1.5, cuckoo: 0.25, pair: 0.3, peek: 0.2, leftOnly: true },
  { name: "Whisker Watch", goal: "Nearly all of them peek first. Watch where they duck!", doors: 8, shoo: 16, gap: [1.1, 1.5], stay: 1.4, cuckoo: 0.2, pair: 0.15, peek: 0.8, peeks: 2 },
  { name: "Full House", goal: "Threes and twos, on both sides of the clock.", doors: 8, shoo: 24, gap: [1.7, 2.1], stay: 2.2, cuckoo: 0.12, pair: 0.4, peek: 0, triple: 0.5 },
  // the clock's last hours
  { name: "The Fast Hand", goal: "Round the clock, as quick as the second hand!", doors: 8, shoo: 26, gap: [0.6, 0.75], stay: 1.4, cuckoo: 0.2, pair: 0, peek: 0, order: "round" },
  { name: "The Grand Choir", goal: "Every cuckoo in the clock is singing. Where's the squirrel?", doors: 8, shoo: 14, gap: [1.55, 1.95], stay: 1.9, cuckoo: 0, pair: 0, peek: 0, choir: 0.9 },
  { name: "Birds of a Feather", goal: "The birds come out in pairs now, and so do the squirrels.", doors: 8, shoo: 22, gap: [1.1, 1.45], stay: 1.6, cuckoo: 0.3, pair: 0.75, peek: 0.1 },
  { name: "Hide and Seek", goal: "Peeks and pairs, birds and doors. Keep your eyes moving.", doors: 8, shoo: 20, gap: [1, 1.35], stay: 1.4, cuckoo: 0.25, pair: 0.3, peek: 0.5, peeks: 2 },
  { name: "Double Time", goal: "Both sides at once, again and again!", doors: 8, shoo: 26, gap: [1.1, 1.4], stay: 1.65, cuckoo: 0.12, pair: 0.85, peek: 0, order: "mirror" },
  { name: "Acorn Avalanche", goal: "Here come all of them. Don't stop!", doors: 8, shoo: 30, gap: [0.75, 1.05], stay: 1.5, cuckoo: 0.1, pair: 0.35, peek: 0.1 },
  { name: "Eleven O'Clock", goal: "Threes, choirs and peekers. Nearly midnight!", doors: 8, shoo: 24, gap: [1.3, 1.7], stay: 1.7, cuckoo: 0.15, pair: 0.3, peek: 0.3, triple: 0.25, choir: 0.2 },
  { name: "The Last Stroke", goal: "It's midnight! Every trick they know, all at once.", doors: 8, shoo: 32, gap: [1, 1.4], stay: 1.5, cuckoo: 0.2, pair: 0.4, peek: 0.35, triple: 0.2, choir: 0.15, peeks: 2 },
);
