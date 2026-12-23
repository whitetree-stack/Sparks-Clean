// What is on screen right now. The game writes here; the components draw
// whatever it says. Nothing in this file decides anything.

import type { GameOutcome, Placeholder, Said } from "../engine/director";
import { DEFAULT_SETTINGS, type Checkpoint, type SaveFile, type Settings } from "../engine/saves";
import type { Emotion } from "../minigames/rig/figure";

/** The pages that open beside the menu. */
export type Panel = "save" | "load" | "history" | "settings" | "extras";

export interface Actions {
  newGame(): void;
  continueGame(): void;
  pick(index: number): void;
  /** The minigame on the stage is finished. */
  gameDone(outcome: GameOutcome): void;
  /** Open or close the Minigames page from the title screen. */
  arcade(open: boolean): void;
  /** Open the dev page (from a playthrough, that ends as "Title screen" does), or close it, which leaves dev mode. */
  dev(open: boolean): void;
  /** From the dev page: play the story from here, keeping nothing. */
  jump(to: Checkpoint): void;
  /** From the dev page, before a minigame: from now on nothing is kept. */
  keepNothing(): Promise<void>;
  /** Give the name the story is asking for. */
  answer(name: string): void;
  skip(): void;
  /** Move on from the line on screen. */
  advance(): void;
  openMenu(): void;
  closeMenu(): void;
  /** Open a page, or close the open one with null. */
  openPanel(panel: Panel | null): void;
  save(slot: string): void;
  load(slot: string): void;
  back(): void;
  playAgain(): void;
  toTitle(): void;
  changeSettings(changed: Partial<Settings>): void;
  quit(): void;
}

export const view = $state({
  screen: "loading" as "loading" | "title" | "game",
  /** Progress text while the game gets ready. */
  loading: "Loading",
  /** Anything that stopped the game. */
  error: "",

  title: "",
  /** URL of a clip that loops, muted, in the title screen's panel. */
  titleClip: null as string | null,
  /** URL of a picture for that panel when there is no clip. */
  titleImage: null as string | null,
  /** URL of the game's name as lettered art, used on the title page instead of the typed name. */
  titleLogo: null as string | null,
  /** True when there is a window of our own to close. */
  canQuit: false,
  /** The autosave, if there is one to continue from. */
  autosave: null as SaveFile | null,

  // The story
  /** The line on screen: who says it (`who` is the character's id in story/cast.json, "" for narration or the player),
   *  its id, and whether it had been read before it came up. */
  line: null as { speaker: string; text: string; who?: string; id?: string; read?: boolean } | null,
  /** The characters: id, name and colour (story/cast.json). */
  cast: [] as { who: string; name: string; colour: string }[],
  /** True while the line on screen is still typing itself out. */
  revealing: false,
  /** Bumped to make the line on screen finish typing at once. */
  revealNow: 0,
  /** Auto mode: lines advance on their own after a pause to read them. */
  auto: false,
  /** Skip mode: lines already read go by quickly, up to the next unread line or choice. */
  skipping: false,
  /** The interface is hidden so the picture can be seen whole; any click or key brings it back. */
  hidden: false,
  /** A film is playing: the reading buttons are put away, so nothing sits over it. Start still opens the menu. */
  film: false,
  choices: [] as string[],
  /** The player's own name, for the tab above the choices; "" for no tab. */
  player: "",
  /** The name the story is asking for: the question, and the name to start from. */
  ask: null as { prompt: string; value: string } | null,
  /** The minigame the story is playing ("# game:"), by its id in src/minigames/registry.ts. */
  minigame: null as { id: string } | null,
  /** The Minigames page is open (from the title screen). */
  arcade: false,
  /**
   * The dev page ("jump anywhere", src/dev/): offered while the device is unlocked, open over the title screen, and on
   * from the first jump until the page is loaded again, when nothing is kept (src/shell/sandbox.ts).
   */
  dev: { offered: false, open: false, on: false },
  /** Any minigame has been reached, so the title screen offers the Minigames page. */
  hasGames: false,
  /** The names the characters go by right now, so a speaker can be told from their line. */
  names: [] as string[],
  placeholder: null as Placeholder | null,
  /** URL of the picture on screen. */
  image: null as string | null,
  /** URL of a silent video of the same room that loops over it (clips "rooms/<room>"), or null to keep the still. */
  imageLoop: null as string | null,
  /**
   * How the next picture change goes, in ms. A crossfade brings the new one up over the old, which stays whole
   * underneath until it is covered (outDelay). A change of scene dips to black (config.sceneFadeMs): the old one
   * fades out over the first half, the new one up over the second (delay).
   */
  imageFade: { out: 1, outDelay: 260, in: 260, delay: 0 },
  /** Black under the pictures (over any frozen video) while a change of scene dips to black. */
  imageDip: false,
  /** The characters' sprites over the picture: position and size as fractions of the picture. */
  sprites: [] as {
    key: string; src: string; talk: string; left: string; top: string; width: string; height: string; z: number;
    /** Drawn mirrored, to face left (every sprite is drawn facing right). */
    flip: boolean;
    who: string;
    /** Whom they look at (cast id), or null. */
    looksAt: string | null;
    /** The filter that tints the sprite to the light of its picture (tints), or "" for none. */
    tint: string;
    /** A close-up, which steps forward as it comes in. */
    close: boolean;
    /** Where they stand, as fractions of the picture: x across the middle of the feet, top and height down. */
    at: { x: number; top: number; height: number };
    /** Drawn as a figure (src/ui/figures.ts) in this outfit and feeling instead of the still picture; null for the still. */
    figure: { outfit: string; emotion: Emotion } | null;
    /** The shadows of the characters in front, drawn only on this one. */
    shadows: { key: string; src: string; left: string; top: string; width: string; height: string; flip: boolean }[];
  }[],
  /**
   * The objects on show ("# item:"), side by side: their middle and size as fractions of the picture. given: held out in
   * a hand first, so they fade off where they are instead of sinking back.
   */
  item: null as { key: string; srcs: string[]; held: { who: string; hangs: boolean } | null; given: boolean; x: number; y: number; width: number; height: number } | null,
  /** The chest of whoever has them: they rise out of there and sink back into it. */
  itemFrom: null as { x: number; y: number } | null,
  /** How sprites come and go: exactly as the picture does when it changes with them, otherwise one after the other. */
  spriteFade: { out: 1, outDelay: 200, in: 200, delay: 0 },
  /** Who is leaving the picture in this change, and the side they ease out by as they fade: -1 left, 1 right, 0 on the spot. */
  spriteLeaving: {} as Record<string, number>,
  /** The picture stays, so whoever stays glides to their new place rather than jumping: the wait before it, or null to jump. */
  spriteGlide: null as number | null,
  /**
   * The light of the last few pictures on the sprites: red, green and blue multipliers (see tintFor in sprites.mjs).
   * One filter per picture, so sprites fading out with the old room keep its light while the new ones take the new.
   */
  tints: [] as { id: string; url: string; rgb: number[] }[],
  /** Seconds of a slow push in on the picture ("# push:"), 0 for none. */
  imagePush: 0,
  ended: false,
  advanceable: false,
  toast: "",

  // Menus
  paused: false,
  panel: null as Panel | null,
  canGoBack: false,
  canSave: false,
  slots: [] as { slot: string; save: SaveFile | null; newer: boolean; foreign: "" | "game" }[],
  said: [] as Said[],
  unlocks: [] as { id: string; title: string; found: boolean }[],
  settings: { ...DEFAULT_SETTINGS } as Settings,
  /** Text of the debug display. */
  debug: "",
});

/** Length in milliseconds for an interface animation; none if the player asked for less motion. */
export function motion(ms: number): number {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : ms;
}

const share = (x: number) => Math.min(1, Math.max(0, x));

/**
 * Picture and sprite fades. The wait before a fade is part of its own animation (held, then faded), so the whole
 * thing runs on the compositor: Svelte's own delay is a timer on the page's thread, and the story's work at a change
 * of scene held it back by a third of a second, leaving the screen black and the sprites late.
 */
export function fadeIn(_node: Element, { delay = 0, duration = 260, step = false }: { delay?: number; duration?: number; step?: boolean } = {}) {
  // Stepping forward: a slower fade, from a little further back (a close-up coming through the door).
  if (step && motion(1)) return stepIn(delay, 900);
  const total = delay + duration;
  // Never quite 0 while waiting, so the browser paints it (and is ready) before it shows.
  return { duration: Math.max(1, total), css: (t: number) => `opacity: ${Math.max(0.002, share((t * total - delay) / Math.max(1, duration)))}` };
}

function stepIn(delay: number, duration: number) {
  const total = delay + duration;
  return {
    duration: total,
    css: (t: number) => {
      const p = share((t * total - delay) / duration), near = 1 - Math.pow(1 - p, 3);
      return `opacity: ${Math.max(0.002, share(p * 2.2))}; transform-origin: 50% 45%; transform: translateY(${(1 - near) * 2}%) scale(${0.9 + 0.1 * near})`;
    },
  };
}

/** Ease in and out, for someone walking off. */
const easeInOut = (p: number) => (p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2);

/**
 * A sprite going: as fadeOut, and if the character is leaving (slide -1 or 1), it eases out toward that side of
 * the frame by `distance` picture widths while it fades (--cqw: a hundredth of the sprite layer's width, App.svelte).
 */
export function spriteOut(
  _node: Element,
  { delay = 0, duration = 260, slide = 0, distance = 0.35, flip = false }: { delay?: number; duration?: number; slide?: number; distance?: number; flip?: boolean } = {},
) {
  const total = delay + duration;
  // Walking off, they turn the way they go (sprites are drawn facing right); fading in place, they keep their facing.
  const turn = (slide ? slide < 0 : flip) ? " scaleX(-1)" : "";
  return {
    duration: Math.max(1, total),
    css: (_t: number, u: number) => {
      const done = share((u * total - delay) / Math.max(1, duration));
      return `opacity: ${1 - done}` + (slide ? `; transform: translateX(calc(${slide * distance * 100 * easeInOut(done)} * var(--cqw)))${turn}` : "");
    },
  };
}

/** An object that was held out and shown large goes: it swells a little more as it fades. */
export function itemOff(_node: Element, { duration }: { duration: number }) {
  const still = !motion(1);
  return { duration, css: (t: number, u: number) => `${still ? "" : `transform: scale(${1 + 0.14 * u});`} opacity: ${share(t)}` };
}

/** Out: whole for the delay, then fades away (u runs 0 to 1 as the outro plays). */
export function fadeOut(_node: Element, { delay = 0, duration = 260 }: { delay?: number; duration?: number } = {}) {
  const total = delay + duration;
  return { duration: Math.max(1, total), css: (_t: number, u: number) => `opacity: ${1 - share((u * total - delay) / Math.max(1, duration))}` };
}

/**
 * An object on show ("# item:") rising from whoever has it, growing as it comes, or (as an out transition, which plays
 * it backwards) sinking back. With nobody to come from, it floats down from above. `at`: the middle of its place, in
 * fractions of the picture; it moves in hundredths of the sprite layer (--cqw, --cqh).
 */
export function itemMove(_node: Element, { at, from, duration }: { at: { x: number; y: number }; from: { x: number; y: number } | null; duration: number }) {
  const dx = from ? (from.x - at.x) * 100 : 0, dy = from ? (from.y - at.y) * 100 : -12, small = from ? 0.25 : 0.8;
  const still = !motion(1);
  return {
    duration,
    css: (t: number) => {
      const near = 1 - Math.pow(1 - t, 3), away = 1 - near;
      const move = still ? "" : `transform: translate(calc(${dx * away} * var(--cqw)), calc(${dy * away} * var(--cqh))) scale(${small + (1 - small) * near});`;
      return `${move} opacity: ${share(t * 1.8)}`;
    },
  };
}
