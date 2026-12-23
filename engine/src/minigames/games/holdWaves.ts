// Hold the Light's waves: the story's night of four, then five more nights of four for the Minigames page (Endless
// comes after them). The boys build one light over a night, and each new night starts a new light with a few powers of
// their own choice, so every night is a fresh build against different critters.

export type Kind = "rat" | "bat" | "mite" | "slime" | "flapper" | "biter" | "zapper" | "imp" | "pumpkin" | "skitter" | "goo" | "mud" | "spirit" | "crab" | "nest" | "king" | "mantis";
export type Edge = "top" | "right" | "bottom" | "left";

export interface HoldWave {
  goal: string;
  /** How long to hold out. */
  secs: number;
  /** How far on the critters are: how many come, how tough they are, which kinds, how dark it is (0 to 5). */
  stage: number;
  /** Its place in its night, 0 to 3, and the powers he picks before a new night begins. */
  part: number;
  picks: number;
  /** What the banner says as it starts. */
  banner: string;
  /** How often each kind comes, instead of the stage's own mix. */
  kinds?: Partial<Record<Kind, number>>;
  /** That many times as many critters. */
  crowd?: number;
  /** When rings of critters close in, as parts of the wave (half way and near the end if left out), and of what. */
  rings?: number[];
  ringOf?: Kind;
  /** The big ones, in turn if there are several kinds: when they come, as parts of the wave. A nest, king or mantis is
   *  big by nature; any other kind comes twice its size. */
  giants?: { kind: Kind | Kind[]; at: number[] };
  /** The edges they come from; all of them (mostly the storm's, the top) if left out. */
  from?: Edge[];
  /** They come in bursts, with a rest between. */
  bursts?: boolean;
}

type Part = Omit<HoldWave, "part" | "picks" | "banner" | "goal"> & { goal?: string };

const HOW = "Your light shines by itself: just keep moving. Grab the motes the critters leave, and pick a new power each time the bar fills.";

const night = (name: string, picks: number, parts: Part[]): HoldWave[] =>
  parts.map((p, part) => ({
    ...p,
    part,
    picks: part ? 0 : picks,
    goal: `${name}${part ? "" : `: a new night and a new light! Pick ${picks} powers to start.`}${part ? "." : ""} ${p.goal} Hold on for ${p.secs} seconds.`,
    banner: part === 0 ? `${name}!` : part === 3 ? "The night's last wave!" : `${name}, wave ${part + 1}`,
  }));

export const WAVES: HoldWave[] = [90, 100, 110, 120].map((secs, i) => ({
  secs, stage: i, part: i, picks: 0, banner: i === 3 ? "Last wave! Hold the light!" : `Wave ${i + 1}`, goal: `Hold the light for ${secs} seconds! ${HOW}`,
  crowd: 0.85,
  ...(i === 3 ? { giants: { kind: "king" as const, at: [0.5] } } : {}),
}));

/** The story plays these; the Minigames page goes on to the rest. */
export const STORY_WAVES = WAVES.length;

WAVES.push(
  ...night("Night of Wings", 2, [
    { goal: "Everything flies tonight.", secs: 75, stage: 0, kinds: { bat: 3, flapper: 1 }, crowd: 1.1 },
    { goal: "They come down from the storm in one big flock.", secs: 80, stage: 1, kinds: { bat: 2, flapper: 2, spirit: 0.4 }, from: ["top"], crowd: 1.15 },
    { goal: "Ring after ring of bats!", secs: 85, stage: 2, kinds: { bat: 2, flapper: 2, mite: 1 }, rings: [0.2, 0.4, 0.6, 0.85], ringOf: "bat" },
    { goal: "A giant bat leads the flock.", secs: 95, stage: 3, kinds: { bat: 3, flapper: 3, zapper: 1, spirit: 1 }, giants: { kind: "bat", at: [0.3, 0.7] } },
  ]),
  ...night("Slime Night", 2, [
    { goal: "Hop, squish, hop! They stop before each jump, so that's when to run past.", secs: 80, stage: 0, kinds: { slime: 2, rat: 3 }, ringOf: "rat" },
    { goal: "They come from both sides. Some pull themselves together again!", secs: 85, stage: 2, kinds: { slime: 3, mite: 2, goo: 1 }, crowd: 1.1, from: ["left", "right"] },
    { goal: "Bush biters are slow and tough. Keep them at arm's length!", secs: 90, stage: 2, kinds: { slime: 2, biter: 2, goo: 1, mud: 1 }, ringOf: "slime" },
    { goal: "Here come the Slime Kings!", secs: 100, stage: 3, kinds: { slime: 4, goo: 1.5, mud: 1, rat: 2 }, ringOf: "slime", giants: { kind: "slime", at: [0.2, 0.5, 0.8] } },
  ]),
  ...night("The Great Rat Race", 3, [
    { goal: "So many little ones! Wide lights work best.", secs: 80, stage: 0, kinds: { rat: 4, mite: 1 }, crowd: 1.5 },
    { goal: "They run in packs. Catch your breath in between!", secs: 85, stage: 2, kinds: { rat: 3, mite: 2, skitter: 1 }, bursts: true, crowd: 1.9 },
    { goal: "Skitters crawl out of the nests until you pop them.", secs: 90, stage: 3, kinds: { rat: 3, mite: 2, skitter: 1 }, giants: { kind: "nest", at: [0.12, 0.5] }, from: ["left"], rings: [0.3, 0.55, 0.8], ringOf: "rat", crowd: 1.6 },
    { goal: "The Rat King wants your cheese.", secs: 100, stage: 3, kinds: { rat: 5, mite: 2, skitter: 1 }, crowd: 2.2, ringOf: "rat", giants: { kind: "rat", at: [0.25, 0.5, 0.75] } },
  ]),
  ...night("Thunder Night", 3, [
    { goal: "Zappers throw slow sparks. Get behind a tree!", secs: 85, stage: 1, kinds: { zapper: 0.5, bat: 3, rat: 2, pumpkin: 2 } },
    { goal: "Gust imps puff before they blow. Get out of the wind!", secs: 90, stage: 2, kinds: { imp: 1, flapper: 3, mite: 3 } },
    { goal: "Sparks and wind together, in bursts.", secs: 95, stage: 3, kinds: { zapper: 1, imp: 1, flapper: 3, crab: 1 }, bursts: true, crowd: 1.1 },
    { goal: "A giant zapper rides the storm.", secs: 105, stage: 4, kinds: { zapper: 1, imp: 1, bat: 3, flapper: 3 }, giants: { kind: "zapper", at: [0.35, 0.7] } },
  ]),
  ...night("The Longest Night", 5, [
    { goal: "Bedimurk has called them all back.", secs: 90, stage: 1, kinds: { rat: 2, bat: 2, pumpkin: 3, skitter: 1, slime: 1 }, crowd: 1.15 },
    { goal: "Rings and rushes. Save your flash for them!", secs: 100, stage: 3, bursts: true, crowd: 1.3, rings: [0.25, 0.5, 0.75] },
    { goal: "All the giants come out.", secs: 110, stage: 4, crowd: 1.2, giants: { kind: ["king", "biter", "mantis", "crab"], at: [0.15, 0.4, 0.6, 0.85] } },
    { goal: "It's almost morning. Hold the light one last time!", secs: 120, stage: 5, crowd: 1.4, rings: [0.2, 0.45, 0.7, 0.9], giants: { kind: ["mantis", "king"], at: [0.3, 0.7] } },
  ]),
);

/** The level after the last wave never ends. */
export const ENDLESS = WAVES.length;
