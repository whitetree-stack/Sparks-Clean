// Vine Blaster's waves: the story's five, then 25 more for the Minigames page, which bring back the same vines in new
// company: packs, pincers from both sides, storms of spores, thick old guards and bigger Bramble Hearts.

export type Side = "left" | "right" | "top";

export interface WaveSpec {
  name: string;
  goal: string;
  /** How many of each vine. */
  vine?: number;
  tendril?: number;
  spitter?: number;
  old?: number;
  heart?: number;
  /** How fast they creep (px/s), how often new ones come (s), and how many there can be at once. */
  creep: number;
  every: number;
  at: number;
  /** How many come in together (1 if left out). */
  pack?: number;
  /** Where they come from, taken in turn, one for each pack; anywhere if left out. */
  from?: Side[];
  /** A pack splits up, one from each of the sides. */
  spread?: boolean;
  /** Seconds between a spitter's spores (3.6 if left out). */
  spit?: number;
  /** The chance that a withered pod leaves a power-up (0.3 if left out). */
  gifts?: number;
  /** Seconds between Gloom Motes, on average (21 if left out). */
  motes?: number;
}

export const WAVES: WaveSpec[] = [
  { name: "Wave 1", goal: "Vines are creeping in! Keep them away from the Beacon.", vine: 6, creep: 26, every: 3.4, at: 2 },
  { name: "Wave 2", goal: "Some vines spit spores at the Beacon. Shoot the spores down!", vine: 6, spitter: 3, creep: 30, every: 3, at: 3 },
  { name: "Wave 3", goal: "Quick little tendrils now, and more spitters.", vine: 5, tendril: 5, spitter: 3, creep: 34, every: 2.5, at: 3 },
  { name: "Wave 4", goal: "A thick old vine is coming. Hold A to charge a big shot!", vine: 6, tendril: 4, spitter: 2, old: 2, creep: 38, every: 2.3, at: 4 },
  { name: "The Bramble Heart", goal: "The Bramble Heart! Hit its three great vines while their pods are open.", tendril: 7, heart: 3, creep: 40, every: 3.2, at: 5 },
];

/** The story plays these; the Minigames page goes on to the rest. */
export const STORY_WAVES = WAVES.length;

WAVES.push(
  // one idea at a time
  { name: "Tickle Tendrils", goal: "Little tendrils come in threes. They're quick, but one shot sends each one off!", tendril: 15, creep: 34, every: 4.2, at: 6, pack: 3 },
  { name: "Left, Right, Left", goal: "They take turns: first one side, then the other. Swing the ring across!", vine: 12, creep: 46, every: 2.3, at: 4, from: ["left", "right"] },
  { name: "Spore Shower", goal: "Spitters everywhere! Pop the spores first, then their pods.", spitter: 9, creep: 40, every: 3, at: 3, gifts: 0.5 },
  { name: "From the Stars", goal: "Everything drops out of the sky tonight. Aim high!", vine: 7, tendril: 6, creep: 50, every: 2.2, at: 4, from: ["top"] },
  { name: "Old Grumblers", goal: "Thick old vines, one after another. Hold A, let go, and hold it again.", old: 5, tendril: 4, creep: 62, every: 3.6, at: 3 },
  { name: "The Young Heart", goal: "Another Bramble Heart, and it brought friends. Wait for the gold rings!", heart: 3, vine: 4, creep: 31, every: 3.4, at: 5, gifts: 0.5 },
  // two ideas together
  { name: "Pincer", goal: "A pair at a time, one from each side. Which one is closer?", vine: 16, creep: 62, every: 4.2, at: 4, pack: 2, from: ["left", "right"], spread: true },
  { name: "Gloomy Night", goal: "Gloom Motes drift all over the sky. Shoot round them!", vine: 9, tendril: 6, creep: 56, every: 2.1, at: 4, motes: 7 },
  { name: "Gift Garden", goal: "Pods full of presents. Shoot them down before they float away!", vine: 16, tendril: 6, creep: 64, every: 1.7, at: 6, gifts: 0.8 },
  { name: "Guard and Spitters", goal: "Old vines hold the front while the spitters lob from behind.", old: 3, spitter: 6, creep: 48, every: 2.8, at: 4 },
  { name: "Tendril Rush", goal: "Five at once! Hold R2 and sweep.", tendril: 25, creep: 56, every: 5, at: 8, pack: 5 },
  { name: "The Twin Hearts", goal: "Two great hearts and a sky full of spores.", heart: 2, spitter: 6, creep: 33, every: 3.6, at: 4 },
  // trickier
  { name: "West Wind", goal: "Four from the left, thick and fast. Then four from the right!", vine: 10, tendril: 8, creep: 70, every: 1.7, at: 6, from: ["left", "left", "left", "left", "right", "right", "right", "right"] },
  { name: "Quick Spitters", goal: "These ones hardly stop for breath. Save your Beacon Flare for the worst of it.", spitter: 9, vine: 3, creep: 42, every: 3, at: 3, spit: 2.7, gifts: 0.45 },
  { name: "The Old Guard", goal: "Two old vines at a time, one from each side. Charge up early!", old: 8, creep: 84, every: 6, at: 4, pack: 2, from: ["left", "right"], spread: true },
  { name: "Starfall", goal: "From the sky, then the sides, then the sky again. Old vines hide among the quick ones.", tendril: 15, old: 3, creep: 54, every: 2.8, at: 6, pack: 2, from: ["top", "left", "top", "right"] },
  { name: "Thorny Medley", goal: "Some of everything, and no two the same.", vine: 7, tendril: 6, spitter: 4, old: 2, creep: 62, every: 2, at: 6 },
  { name: "The Hungry Heart", goal: "Four great vines this time. Keep a big shot ready for the gold rings.", heart: 4, tendril: 6, creep: 30, every: 3.4, at: 6 },
  // the last nights
  { name: "Both Sides Now", goal: "In from both sides at once, and some of them spit!", vine: 12, spitter: 6, creep: 60, every: 3.8, at: 6, pack: 3, from: ["left", "right"], spread: true },
  { name: "Midnight Motes", goal: "Dark, and full of Gloom. Careful where you shoot!", vine: 8, tendril: 8, spitter: 4, creep: 62, every: 1.9, at: 6, motes: 6, gifts: 0.45 },
  { name: "The Big Squeeze", goal: "Left, right and above, all together!", vine: 21, creep: 76, every: 4.2, at: 7, pack: 3, from: ["left", "top", "right"], spread: true },
  { name: "Grandfather Vines", goal: "The oldest vines in the wood. Tendrils hide between them.", old: 7, tendril: 10, creep: 84, every: 2.5, at: 6 },
  { name: "Tendril Storm", goal: "The biggest swarm of all. Keep the Beacon Flare for when you need it!", tendril: 36, creep: 60, every: 4.6, at: 10, pack: 6, gifts: 0.15 },
  { name: "The Long Night", goal: "One long, long wave. Stay calm, and hold on until morning.", vine: 12, tendril: 10, spitter: 6, old: 4, creep: 62, every: 2, at: 6, gifts: 0.35 },
  { name: "Heart of Hearts", goal: "The great Bramble Heart, with everything it has left. Free the Beacon for good!", heart: 5, tendril: 6, spitter: 3, old: 1, creep: 33, every: 3.4, at: 6, gifts: 0.4 },
);
