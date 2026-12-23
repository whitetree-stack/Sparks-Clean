// What a minigame is, to the frame that runs it (host.svelte.ts). A game only plays one level at a time; the frame
// does the rest: whose turn it is, easy mode, retry and hints, stars, shards, pausing, and handing the result back to
// the story.

import type { Img } from "./draw";
import type { Input } from "./input";
import type { Sfx } from "./sfx";

export type Player = "tristan" | "henry";

export const PLAYERS: Record<Player, { name: string; colour: string }> = {
  tristan: { name: "Tristan", colour: "#b20000" },
  henry: { name: "Henry", colour: "#2f7fc4" },
};

/** The bar across the top while a level plays. Games change it as they go; the frame draws it. */
export interface Hud {
  hearts: number;
  heartsMax: number;
  /** How far through the level's goal, e.g. 3 of 8 runes. */
  progress: number;
  goal: number;
  /** Pictures beside the count, such as the rune to catch. */
  icons: string[];
  /** Which of `icons` is in use now (two books: the one held). -1 for none. */
  active: number;
  /** A short reminder under the count ("L1 / R1: swap books"). */
  note: string;
}

export interface LevelContext<Art> {
  art: Art;
  /** 0-based. */
  level: number;
  levels: number;
  easy: boolean;
  player: Player;
  sfx: Sfx;
  /** Levels before this one, taken as done, for things that grow as the game goes (the Lantern lighting). */
  cleared: number;
}

export interface Level {
  hud: Hud;
  /** "won" or "lost" ends the level; the frame lets it play on a moment so the last move can be seen. */
  state: "playing" | "won" | "lost";
  /** Light shards picked up in this try. */
  shards: number;
  update(dt: number, input: Input): void;
  /** Behind the end cards, where `update` has stopped: let the last bursts and fireworks finish. */
  rest?(dt: number): void;
  /** Also called behind the cards, with dt 0 while paused. */
  draw(ctx: CanvasRenderingContext2D, dt: number): void;
  /** 1 to 3, once won. */
  stars(): number;
}

export interface MinigameDef<Art = unknown> {
  id: string;
  title: string;
  /** The region and guardian, for the arcade list. */
  place: string;
  levels: number;
  /** How many of the levels the story plays, from the first; the Minigames page offers them all. Default: all. */
  storyLevels?: number;
  /** "Shelf 2", "Stretch 4", "Wave 1". */
  levelName(level: number): string;
  /** What this level asks, said on the turn card. */
  goal(level: number): string;
  /** Said after two tries at the same level. */
  hint(level: number): string;
  /** How to play, in button words, on the turn card. */
  controls(level: number): [button: string, does: string][];
  /** Said when every level is done. */
  doneText: string;
  /**
   * The on-screen pad for touch screens: the usual stick and buttons, the four face buttons in a diamond (with R1), or
   * the stick with the diamond.
   */
  touchPad?: "stick" | "faces" | "stickFaces";
  /**
   * The game's own music, by its name under assets/audio/music; "none" for quiet. Without one, what was playing carries
   * on. A list takes turns, a new track each level (Ryan found one track for six stretches of The Climb grating); a
   * track not in the game yet is passed over.
   */
  music?: string | string[];
  /** Recorded sounds the game plays (assets/audio/sfx), loaded before the first level. */
  sounds?: string[];
  /** Load the pictures; `image(name)` gives a picture under assets/images, or null if it is missing. */
  load(image: (name: string) => Promise<Img | null>): Promise<Art>;
  level(context: LevelContext<Art>): Level;
}

/** What a game hands back to the story. */
export interface GameResult {
  /** Always true: a level that goes wrong is tried again, so the story never blocks. */
  cleared: boolean;
  /** The player skipped the rest from the pause menu. */
  skipped: boolean;
  /** Stars won across the levels played. */
  stars: number;
  /** The most there were to win. */
  maxStars: number;
  shards: number;
}
