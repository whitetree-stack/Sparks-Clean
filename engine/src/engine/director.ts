// Runs the ink story. Reads lines and tags from ink, turns them into rooms, characters, pictures, clips, music and
// text, waits while the player reads or chooses, then feeds the choice back to ink.
//
// Ink never waits on the clock, so everything up to the next choice is read in one go and then played line by line.
//
// The story can be redirected at any moment (load, back, restart). The loop that is playing is cancelled first and
// only then is ink moved, so two loops never touch the story at once.
//
// What the script can ask for (README.md has the same list with examples):
//   # room: kitchen            go to a place: assets/images/rooms/kitchen_<time>, else rooms/kitchen
//   # time: evening            the time of day, for the rooms' pictures
//   # with: pip, mo            who is here now (replaces whoever was); "# with: nobody"
//   # enter: mo   # exit: mo   someone arrives or leaves
//   # wear: pip raincoat       a change of outfit: sprites/pip_raincoat_<face>
//   # face: happy              the speaker's face on this line; "# face: mo sad" for someone else's
//   # look: left               which way the speaker faces (left, right, or auto: toward whoever speaks); "# look: mo right"
//   # picture: treasure_map    a full picture over the room (pictures/treasure_map); "# picture: none" takes it down;
//                              "# picture: rooms/attic" shows a room's picture that way, with nobody in it;
//                              "# picture: kite, map, none" shows the first of them that is made
//   # item: kite mo            an object, floating large beside someone (a cast id, optional) while the talk goes on
//                              (items/kite); several names show side by side; "# item: none" puts it away, and so do a
//                              change of room, a full picture, a choice and a minigame
//   # item: kite mo held       the same, but small, in Mo's open hand (config.ts: hands). The next "# item: kite" brings
//                              it up large in the middle (for a line nobody speaks), and then it fades off
//   # clip: fireworks          a video, once (assets/clips/story/fireworks), then back to the picture
//   # music: morning 3         music, with an optional fade in seconds; "# music: stop"
//   # ambience: rain           the same for background sound
//   # sound: thunder           a sound effect, once (assets/audio/sfx/thunder); "# sound: thunder 0.5" at half volume
//   # wait: 1.5                a pause before the line
//   # silent                   the line is a note for whoever reads the script; the player never sees it
//   # push: 10                 a slow push in on the picture, over this many seconds
//   # shake: 0.6               the scene shakes, from 0 (a tremble) to 1 (a quake)
//   # flash: gold              the screen flashes a colour (white if none); a strength from 0 to 1 may follow
//   # burst: gold pipwick      a ring of light and sparks: a colour, and where (left, middle, right, or someone there)
//   # sparkles: blue           sparkles drift down over the whole scene
//   # smoke: blue middle       a puff of coloured smoke, placed like a burst
//   # tunnel: 3                a fall down a tunnel of light, at full speed after 3 s; it lasts the line, and the next
//                              line bursts it white and fades it away
//   # unlock: map The old map  something for the Extras page: an id, then its title
//   # name: player What's your name?   ask the player for a name; it is kept in that ink variable
//   # game: book_catch         play a minigame (src/minigames/registry.ts); the story waits until it is done
//   # game: vine_blaster vines_cleared   ... and keep the result in that ink variable: true/false, or the stars won

import type { Story } from "inkjs";
import type { Config } from "../config";
import type { ClipLibrary } from "./clips";
import type { ClipPool, Playing } from "./clipPool";
import type { ChannelKind, MediaLibrary } from "./media";
import { cleanName } from "./names";
import type { Checkpoint, Member, Scene } from "./saves";
import type { Sound } from "./sound";
import { CANVAS, CLOSE_UP, ITEM_GIVEN, attend, calledByName, handSpot, itemSpot, picturePath, placeFor, spotsFor, spriteFor } from "./sprites.mjs";
import { voiceFile } from "./voices.mjs";

/** A change of music or ambience. An empty name means silence. */
interface Cue {
  name: string;
  fadeSeconds: number;
}

/** One thing a line does to what is on screen, in the order the tags were written. */
type Staging =
  | { do: "room" | "time" | "picture"; value: string }
  | { do: "with" | "enter" | "exit"; who: string[] }
  | { do: "wear"; who: string; outfit: string }
  | { do: "face"; who: string; face: string }
  | { do: "look"; who: string; look: "left" | "right" | "auto" }
  | { do: "item"; names: string[]; who: string; held: boolean };

/** Colours the effect tags know by name (src/ui/effects.ts draws them; tools/lib/story.mjs checks the script). */
export const EFFECT_COLOURS = ["white", "gold", "blue", "green", "red", "purple", "silver", "pink"];
const PLACES: Record<string, number> = { left: 0.25, middle: 0.5, centre: 0.5, center: 0.5, right: 0.75 };

/** A magic moment from a tag, before it is placed: where is left, middle, right or a cast id. */
interface EffectCue {
  kind: StageEffect["kind"];
  colour: string;
  where: string;
  strength: number;
}

/** A magic moment on screen. x and y are fractions of the picture; strength is 0 to 1. */
export interface StageEffect {
  kind: "shake" | "flash" | "burst" | "sparkles" | "smoke";
  colour: string;
  x: number;
  y: number;
  strength: number;
}

/** One line of the script: what to show and what to say. */
export interface Line {
  text: string;
  /** The knot the line is in. */
  knot?: string;
  staging: Staging[];
  /** "<folder>/<name>" under assets/clips. */
  clip?: string;
  /** Seconds to hold before the line. */
  wait?: number;
  push?: number;
  /** "# tunnel:": seconds to full speed. */
  tunnel?: number;
  /** Shakes, flashes, bursts, sparkles and smoke, as the line comes up. */
  effects?: EffectCue[];
  music?: Cue;
  ambience?: Cue;
  /** Sound effects, played as the line comes up. */
  sounds?: { name: string; volume: number }[];
  unlock?: { id: string; title: string };
  /** After this line, ask the player for a name. */
  ask?: Ask;
  /** After this line, play a minigame. */
  game?: GameAsk;
  silent?: boolean;
}

/** `# name: <variable> <question>`: the story stops and asks the player for a name. */
export interface Ask {
  /** The ink variable that holds the name. */
  variable: string;
  /** The question on the card. */
  prompt: string;
}

/** `# game: <id> [variable]`: the story stops for a minigame and keeps its result in the variable, if one is named. */
export interface GameAsk {
  id: string;
  variable: string;
}

/** What a minigame hands back to the story. */
export interface GameOutcome {
  cleared: boolean;
  stars: number;
}

/** What the name card is given: the question, and the name to start from. */
export interface NameRequest extends Ask {
  value: string;
}

/** One entry of the history: something said, or something the player chose. */
export interface Said {
  kind: "line" | "choice";
  text: string;
}

/** Everything ink produces up to the next choice, or up to the next name it asks for or game it plays. */
interface Run {
  lines: Line[];
  choices: string[];
  /** Set when the run stopped to ask for a name. */
  ask?: Ask;
  /** Set when the run stopped for a minigame. */
  game?: GameAsk;
}

export interface Placeholder {
  title: string;
  detail: string;
  text: string;
}

/** A character as the story file describes them (story/cast.json). */
export interface CastEntry {
  name: string;
  colour?: string;
  /** How tall they stand next to the others: 1 is the usual height. */
  height?: number;
  /** Stands a little apart from the group, like a villain facing the heroes. */
  apart?: boolean;
  /** Outfits with no still sprites of their own, and the outfit whose sprites stand in: { "squire": "armor" }. */
  stills?: Record<string, string>;
  /** One of a pair who go about together (the brothers): they face the others before each other. */
  pair?: string;
  /** What others call them besides their name ("boys", "you two"), to tell whom a line is said to. */
  also?: string[];
}

/** One character on screen: their sprite picture, where they stand, and the outfit and face it shows. */
export interface SpriteCue {
  who: string; outfit: string; face: string; path: string; x: number; flip: boolean; top: number; height: number;
  /** Whom they are looking at (cast id), or null for nobody in particular. */
  at: string | null;
  /** The same still with the mouth open (<sprite>_talk), shown while the character speaks; absent when there is none. */
  talk?: string;
  /** A close-up (config.ts: closeRooms): drawn for the room's own light, and stepping forward as they come in. */
  close?: boolean;
  /** Stands in front of everyone else. */
  front?: boolean;
}

/** Objects shown to the player ("# item:"): their pictures, and where, as fractions of the picture (x, y: the middle). */
export interface ItemCue {
  /** The same as long as the same things are shown, whoever holds them. */
  key: string;
  paths: string[];
  x: number;
  y: number;
  width: number;
  height: number;
  /** The chest of whoever has them, where they come out of and go back to; null for nobody. */
  from: { x: number; y: number } | null;
  /** In this character's open hand, at true size; hangs: by a strap, behind the fingers. */
  held?: { who: string; hangs: boolean };
  /** Held out before it was shown large: it fades off instead of going back to anyone. */
  given: boolean;
}

/** What the director needs from the screen. */
export interface DirectorUI {
  subtitle(text: string, id?: string): void;
  /** Whether the player can move on from the line now. */
  waitingForAdvance(active: boolean): void;
  choices(labels: string[], onPick: (index: number) => void): void;
  /** Show the name card, or take it away with null. */
  ask(request: NameRequest | null, onAnswer: (name: string) => void): void;
  /** Play a minigame over the stage; onDone is called once, when it is finished. */
  minigame(id: string, onDone: (outcome: GameOutcome) => void): void;
  /** A card shown where a picture or clip is missing, or null to remove it. */
  placeholder(card: Placeholder | null): void;
  /**
   * Show a picture, or none. fadeMs: how long the change dissolves. dipMs: a change of scene instead; the old
   * picture fades to black and the new one fades up, dipMs in all.
   */
  image(path: string | null, fadeMs?: number, dipMs?: number): void;
  /** The characters over the picture, left to right; [] for none. top and height are fractions of the picture's height. */
  sprites(list: SpriteCue[]): void;
  /** The objects floating over the scene, or null for none. */
  items(cue: ItemCue | null): void;
  /** Load these sprite pictures ahead of need. */
  warmSprites(paths: string[]): void;
  /** Push slowly in on the picture now showing, over this many seconds. */
  push(seconds: number): void;
  /** A shake, flash, burst, sparkles or smoke. */
  effect(effect: StageEffect): void;
  /** The tunnel of light: start it, reaching full speed after this many seconds; 0 bursts it white and fades it. */
  tunnel(seconds: number): void;
  /** The place's own drifting life (config.ts: roomLife), or "" for none. */
  life(spec: string): void;
  toast(text: string): void;
  ended(onRestart: () => void): void;
  /** Take everything the story put on screen back off. */
  clear(): void;
  swapped(info: { state: string; clip: string; swapMs: number }): void;
  /** A film starts or ends: while one plays, the reading buttons are put away. */
  film(on: boolean): void;
}

/** Thrown through the playing loop to stop it. Never reaches the caller. */
const CANCELLED = Symbol("cancelled");

/** How many choices "back" can undo. */
const HISTORY = 20;

/** The folder a bare "# clip: name" is looked up in, under assets/clips. */
const CLIP_FOLDER = "story";

const emptyScene = (time: string): Scene => ({ room: "", time, picture: "", cast: [], wardrobe: {} });
const copyScene = (scene: Scene): Scene => ({ ...scene, cast: scene.cast.map((member) => ({ ...member })), wardrobe: { ...scene.wardrobe } });

export class Director {
  state: "playing" | "reading" | "idle" | "asking" | "gaming" | "ended" | "stopped" = "stopped";
  paused = false;

  /** Every line shown and choice made since the game was started or loaded, oldest first. */
  readonly said: Said[] = [];

  /** Clips played to the end at least once, in any playthrough: only these can be skipped. */
  seen = new Set<string>();
  /** Called when a clip is added to `seen`. */
  onSeen: () => void = () => {};
  /** Called each time the story reaches a choice: the moment to autosave. */
  onCheckpoint: (checkpoint: Checkpoint) => void = () => {};
  /** Called when the script unlocks something. May be called again for the same id. */
  onUnlock: (id: string, title: string) => void = () => {};
  /** Called if the story stops because of an error. */
  onError: (error: unknown) => void = (error) => console.error(error);
  /** The ink variables that hold a name the player chooses. */
  nameVariables: string[] = [];
  /** Called when the player has named someone. */
  onNamed: (variable: string, name: string) => void = () => {};

  private warned = new Set<string>();

  /** Choice points passed, oldest first. The last one is where a save returns to. */
  private history: Checkpoint[] = [];
  /** For each entry in `history`, how long `said` was when it was taken. */
  private marks: number[] = [];
  /** Taken when the last minigame ended, until the next choice. Saves use it; "Back to last choice" passes it by. */
  private afterGame: Checkpoint | null = null;
  /** The last line spoken; names the checkpoint in the save list. */
  private label = "";
  /** True when ink has just been put back on a choice that is already in `history`. */
  private atSavedChoice = false;

  private running = false;
  private cancel: () => void = () => {};
  private cancelled!: Promise<never>;
  /** What to do to the story once the cancelled loop has stopped. */
  private redirects: (() => void)[] = [];

  private skipNow: (() => void) | null = null;
  private advanceNow: (() => void) | null = null;

  /** What the story has put on screen (saved with every checkpoint). */
  protected scene: Scene;
  /** The picture on screen, by name, or "" for none. */
  private image = "";
  /** The place and time of day that picture was drawn for. */
  private drawn = { room: "", time: "" };
  /** Who is speaking the current line (cast id, "" for narration), and which way each character last faced. */
  private speaking = "";
  private facing = new Map<string, { at: string | null; flip: boolean }>();
  /** Who spoke or walked in lately, newest last: whom the next speaker is most likely talking with (sprites.mjs: attend). */
  private heard: string[] = [];
  /** Whom the current line calls by name, and who walks in on it. */
  private named: string[] = [];
  private arrived: string[] = [];
  /** Where each character on screen stands (fractions of the picture), for effects aimed at them. */
  private spots = new Map<string, { x: number; y: number }>();
  /**
   * The objects on show and who has them ("# item:"). Not part of the saved scene: they are put away before every
   * choice, which is where saves are made.
   */
  private items = { names: [] as string[], who: "", held: false, given: false };
  /** The voice clip of the line waiting to be read on, to speak again after the pause menu. */
  private speakingLine = "";
  /** The tunnel of light is showing (it ends on the next line). */
  private tunnelOn = false;
  /** Set by stop(): the loop ends instead of playing on. */
  private halted = false;

  private playedMs = 0;
  private clockStarted: number | null = null;

  constructor(
    protected story: Story,
    private cast: Record<string, CastEntry>,
    private clips: ClipLibrary,
    private media: MediaLibrary,
    private pool: ClipPool,
    private sound: Sound,
    private ui: DirectorUI,
    private cfg: Config,
  ) {
    story.onError = (message) => console.warn(`[ink] ${message}`);
    this.scene = emptyScene(cfg.defaultTime);
    this.armCancel();
  }

  // --- controls ----------------------------------------------------------

  /** Begin a new game from the top of the script. */
  start(): void {
    void this.redirect(() => this.reset());
  }

  /** End the playthrough and clear the screen, for the return to the title screen. */
  stop(): Promise<void> {
    return this.redirect(() => {
      this.halted = true;
    });
  }

  /**
   * Continue from a saved checkpoint. Resolves to false if the script has changed too much for the save to fit; the
   * story then restarts from the scene the save was in, keeping its variables.
   */
  load(checkpoint: Checkpoint, playMs: number): Promise<boolean> {
    return this.redirect(() => {
      this.playedMs = playMs;
      this.history = [];
      this.marks = [];
      this.said.length = 0;
      if (checkpoint.label) this.said.push({ kind: "line", text: checkpoint.label });
      return this.restore(checkpoint, this.said.length);
    });
  }

  /** Where a save made now would return to: the last choice or minigame, whichever is later, or the start. */
  checkpoint(): Checkpoint | null {
    return this.afterGame ?? this.history[this.history.length - 1] ?? null;
  }

  canGoBack(): boolean {
    return this.history.length > (this.state === "idle" ? 1 : 0);
  }

  /** While choosing: return to the choice before this one. Otherwise: to the choice just made. */
  back(): void {
    if (!this.canGoBack()) return;
    void this.redirect(() => {
      if (this.state === "idle" && this.history.length > 1) {
        this.history.pop();
        this.marks.pop();
      }
      const target = this.history.pop();
      const mark = this.marks.pop() ?? 0;
      if (!target) return;
      this.said.length = Math.min(this.said.length, mark);
      this.restore(target, mark);
    });
  }

  /** Move on from the line on screen. */
  advance(): void {
    if (!this.paused) this.advanceNow?.();
  }

  /** Cut short a pause, or a clip that has been seen before. */
  skip(): void {
    if (!this.paused) this.skipNow?.();
  }

  /** Freeze or unfreeze the story, picture and sound, for the pause menu. */
  setPaused(paused: boolean): void {
    if (paused === this.paused) return;
    this.paused = paused;
    this.sound.setPaused(paused);
    if (paused) {
      this.stopClock();
      this.pool.pause();
    } else {
      if (this.running) this.startClock();
      this.pool.resume();
      // The line on screen is spoken again from its start (the pause cut it off).
      if (this.state === "reading" && this.label && this.speakingLine) this.sound.say(this.speakingLine);
    }
  }

  /** The names the characters go by, for telling a speaker from their line. */
  names(): string[] {
    return [...Object.values(this.cast).map((entry) => entry.name), ...this.nameVariables.map((variable) => this.nameOf(variable))].filter(Boolean);
  }

  nameOf(variable: string): string {
    if (!variable) return "";
    const value: unknown = this.story.variablesState[variable];
    return typeof value === "string" ? value : "";
  }

  /** Time played in this playthrough, in milliseconds. */
  get playMs(): number {
    const running = this.clockStarted === null ? 0 : performance.now() - this.clockStarted;
    return Math.round(this.playedMs + running);
  }

  // --- the loop ----------------------------------------------------------

  /** Stop whatever is playing, change the story with `apply`, and play on from there. */
  private redirect<T>(apply: () => T): Promise<T> {
    return new Promise<T>((resolve, reject) => {
      this.redirects.push(() => {
        try {
          resolve(apply());
        } catch (error) {
          reject(error);
        }
      });
      if (this.running) this.cancel();
      else void this.drive();
    });
  }

  /** Plays until the story ends, restarting from the new position after each redirect. */
  private async drive(): Promise<void> {
    this.running = true;
    for (;;) {
      this.stopClock(); // a redirect may set the play time
      this.armCancel();
      this.ui.clear();
      this.ui.sprites([]);
      this.sound.stopVoice();
      this.speakingLine = "";
      this.items = { names: [], who: "", held: false, given: false };
      this.tunnelOn = false;
      this.advanceNow = null;
      this.image = "";
      for (const apply of this.redirects.splice(0)) apply();
      if (this.halted) {
        this.halted = false;
        this.state = "stopped";
        break;
      }
      if (!this.paused) this.startClock();
      try {
        await this.play();
        break; // the story ended
      } catch (error) {
        if (error === CANCELLED) continue;
        this.onError(error);
        break;
      }
    }
    this.stopClock();
    this.running = false;
    // A redirect that arrived in the instant the story ended still counts.
    if (this.redirects.length > 0) void this.drive();
  }

  private armCancel(): void {
    this.cancelled = new Promise<never>((_, reject) => (this.cancel = () => reject(CANCELLED)));
    this.cancelled.catch(() => {});
  }

  /** Wait for something, but give up at once if the story is redirected. */
  private guard<T>(promise: Promise<T>): Promise<T> {
    return Promise.race([promise, this.cancelled]);
  }

  /** Plays the story from where ink currently stands until it ends. */
  private async play(): Promise<void> {
    // After a load or a step back, what was on screen at that choice comes up again.
    this.render(true);
    for (;;) {
      // Kept for the case where a name is asked for right before a choice.
      const start = this.story.state.toJson();
      const run = this.readRun();
      this.sound.preload(run.lines.flatMap((line) => line.sounds?.map((s) => s.name) ?? []));
      this.state = "playing";
      await this.playLines(run.lines);

      if (run.game) {
        const outcome = await this.playGame(run.game);
        // Lines after the game may read its result, so it is set before ink words them.
        this.setResult(run.game, outcome);
        if (run.choices.length === 0) {
          // Whole chapters pass without a choice, so a finished minigame is a place to come back to as well.
          this.onCheckpoint((this.afterGame = this.snapshot(run.lines[run.lines.length - 1]?.knot ?? "")));
          continue;
        }
        this.story.state.LoadJson(start);
        this.setResult(run.game, outcome);
        run.choices = this.readRun(true).choices;
      }

      if (run.ask) {
        const name = await this.askName(run.ask);
        if (run.choices.length === 0) {
          this.setName(run.ask.variable, name);
          continue;
        }
        // The choices were worded before the name was known: read them again.
        this.story.state.LoadJson(start);
        this.setName(run.ask.variable, name);
        run.choices = this.readRun(true).choices;
      }

      if (run.choices.length === 0) {
        this.state = "ended";
        this.ui.subtitle("");
        this.ui.ended(() => this.start());
        return;
      }

      const picked = await this.idle(run.choices);
      this.said.push({ kind: "choice", text: run.choices[picked] });
      this.story.ChooseChoiceIndex(picked);
    }
  }

  // --- checkpoints -------------------------------------------------------

  private reset(): void {
    this.story.ResetState();
    this.scene = emptyScene(this.cfg.defaultTime);
    this.facing.clear();
    this.heard = this.named = this.arrived = [];
    this.label = "";
    this.playedMs = 0;
    this.history = [];
    this.marks = [];
    this.said.length = 0;
    this.atSavedChoice = false;
    this.sound.play("music", "");
    this.sound.play("ambience", "");
    this.commit("");
  }

  /** Remember the story as it stands now. */
  private snapshot(knot: string): Checkpoint {
    return {
      ink: this.story.state.toJson(),
      knot,
      label: this.label,
      music: this.sound.current("music"),
      ambience: this.sound.current("ambience"),
      scene: copyScene(this.scene),
    };
  }

  /** Make a choice point of where the story stands. */
  private commit(knot: string): Checkpoint {
    const checkpoint = this.snapshot(knot);
    this.afterGame = null;
    this.history.push(checkpoint);
    this.marks.push(this.said.length);
    if (this.history.length > HISTORY) {
      this.history.shift();
      this.marks.shift();
    }
    return checkpoint;
  }

  /**
   * Put the story back at a checkpoint and add it to `history`. False if it no longer fits the script.
   * @param mark how long `said` was when the checkpoint was taken
   */
  private restore(checkpoint: Checkpoint, mark: number): boolean {
    this.afterGame = null;
    this.label = checkpoint.label;
    // The line shown again beside the choice: everyone faces its speaker straight away, not from the next line.
    this.speaking = this.speakerOf(checkpoint.label);
    this.facing.clear();
    this.heard = this.speaking ? [this.speaking] : [];
    this.named = this.arrived = [];
    this.sound.play("music", checkpoint.music ?? "", 1);
    this.sound.play("ambience", checkpoint.ambience ?? "", 1);
    this.scene = copyScene({ ...emptyScene(this.cfg.defaultTime), ...checkpoint.scene });
    try {
      this.story.state.LoadJson(checkpoint.ink);
      this.probe();
      this.history.push(checkpoint);
      this.marks.push(mark);
      this.atSavedChoice = !this.story.canContinue;
      return true;
    } catch (error) {
      console.warn("[saves] This save no longer fits the script; restarting its scene.", error);
    }

    // The script changed under the save. Keep what the player earned (the variables) and start again from the top of
    // the scene they were in.
    const variables = savedVariables(checkpoint.ink);
    const startOver = () => {
      this.story.ResetState();
      for (const [name, value] of Object.entries(variables)) {
        try {
          this.story.variablesState[name] = value;
        } catch {
          // The variable has been removed from the script.
        }
      }
    };
    startOver();
    try {
      if (checkpoint.knot) this.story.ChoosePathString(checkpoint.knot);
    } catch {
      // The scene has been removed or renamed, and the failed jump leaves ink nowhere: from the very start, then.
      startOver();
      this.scene = emptyScene(this.cfg.defaultTime);
    }
    this.atSavedChoice = false;
    this.commit(checkpoint.knot);
    return false;
  }

  /** Read ahead down every path on offer. Throws if ink cannot follow one of them. */
  private probe(): void {
    const problems: string[] = [];
    const report = this.story.onError;
    this.story.onError = (message) => problems.push(message);
    try {
      this.peek(() => void this.readRun());
      for (let i = 0; i < this.story.currentChoices.length; i++) {
        this.peek(() => {
          this.story.ChooseChoiceIndex(i);
          this.readRun();
        });
      }
    } finally {
      this.story.onError = report;
    }
    const errors = problems.filter((message) => !/^warning/i.test(message));
    if (errors.length > 0) throw new Error(errors[0]);
  }

  /** Run `look` against the story, then put ink back exactly as it was. */
  private peek<T>(look: () => T): T {
    const saved = this.story.state.toJson();
    try {
      return look();
    } finally {
      this.story.state.LoadJson(saved);
    }
  }

  // --- reading ink -------------------------------------------------------

  /**
   * Advance ink to the next choice (or the end) and collect what it said.
   *
   * Reading stops early at a line that asks for a name, because ink words every later line the moment it is read,
   * and those lines may use the name.
   * @param pastAsks read straight through such lines instead
   */
  private readRun(pastAsks = false): Run {
    const lines: Line[] = [];
    let ask: Ask | undefined;
    let game: GameAsk | undefined;
    while (this.story.canContinue && !ask && !game) {
      const path = this.story.state.currentPathString ?? "";
      const text = (this.story.Continue() ?? "").trim();
      const line = this.readTags(text, this.story.currentTags ?? []);
      line.knot = knotOf(path);
      if (line.text || line.staging.length || Object.keys(line).length > 3) lines.push(line);
      if (!pastAsks) {
        ask = line.ask;
        game = line.game;
      }
    }
    const choices = this.story.canContinue ? [] : this.story.currentChoices.map((choice) => choice.text);
    return { lines, choices, ask, game };
  }

  protected readTags(text: string, tags: string[]): Line {
    const line: Line = { text, staging: [] };
    const people = (value: string) => value.split(/[,\s]+/).map((w) => w.toLowerCase()).filter((w) => w && w !== "and" && w !== "nobody");
    for (const tag of tags) {
      const colon = tag.indexOf(":");
      const key = (colon === -1 ? tag : tag.slice(0, colon)).trim().toLowerCase();
      const value = colon === -1 ? "" : tag.slice(colon + 1).trim();
      switch (key) {
        case "room":
        case "time":
        case "picture":
          line.staging.push({ do: key, value: value.toLowerCase() });
          break;
        case "with":
        case "enter":
        case "exit":
          line.staging.push({ do: key, who: people(value) });
          break;
        case "wear": {
          const [who, outfit] = value.toLowerCase().split(/\s+/);
          if (who && outfit) line.staging.push({ do: "wear", who, outfit });
          break;
        }
        case "face": {
          // "happy": the speaker's. "mo sad": someone else's.
          const words = value.toLowerCase().split(/\s+/).filter(Boolean);
          if (words.length === 1) line.staging.push({ do: "face", who: "", face: words[0] });
          else if (words.length >= 2) line.staging.push({ do: "face", who: words[0], face: words[1] });
          break;
        }
        case "look": {
          // "left": the speaker. "mo right": someone else. "auto": back to facing the middle.
          const words = value.toLowerCase().split(/\s+/).filter(Boolean);
          const [who, look] = words.length === 1 ? ["", words[0]] : words;
          if (look === "left" || look === "right" || look === "auto") line.staging.push({ do: "look", who, look });
          else this.warnOnce(`look ${value}`, `"# look: ${value}" should end in left, right or auto.`);
          break;
        }
        case "item": {
          // "goggles tristan": things and, if the word is in the cast, who has them.
          const words = value.toLowerCase().split(/[,\s]+/).filter((w) => w && w !== "none");
          // A last "held" puts them in that person's open hand.
          const held = words[words.length - 1] === "held" && !!words.pop();
          line.staging.push({ do: "item", names: words.filter((w) => !(w in this.cast)), who: words.find((w) => w in this.cast) ?? "", held });
          break;
        }
        case "clip":
          line.clip = value.includes("/") ? value : `${CLIP_FOLDER}/${value}`;
          break;
        case "push":
          line.push = Number(value) || 12;
          break;
        case "tunnel":
          line.tunnel = Number(value) || 3;
          break;
        case "shake":
        case "flash":
        case "burst":
        case "sparkles":
        case "smoke":
          (line.effects ??= []).push(this.readEffect(key, value));
          break;
        case "wait":
          line.wait = Number(value) || 0;
          break;
        case "silent":
          line.silent = true;
          break;
        case "music":
        case "ambience":
          line[key] = readCue(value);
          break;
        case "sound": {
          const [name, volume] = value.split(/\s+/);
          if (name) (line.sounds ??= []).push({ name, volume: volume === undefined ? 1 : Math.max(0, Math.min(1, Number(volume) || 0)) });
          else this.warnOnce("sound", `"# sound:" needs the name of a sound effect.`);
          break;
        }
        case "unlock": {
          const [, id, title] = value.match(/^(\S+)\s*(.*)$/) ?? [];
          if (id) line.unlock = { id, title: title || id };
          break;
        }
        case "name": {
          const [, variable, prompt] = value.match(/^(\S+)\s*(.*)$/) ?? [];
          if (variable) line.ask = { variable, prompt: prompt || "What's your name?" };
          break;
        }
        case "game": {
          const [id, variable = ""] = value.split(/\s+/);
          if (id) line.game = { id: id.toLowerCase(), variable };
          else this.warnOnce("game", `"# game:" needs the name of a minigame.`);
          break;
        }
        default:
          this.warnOnce(key, `The tag "# ${tag}" is not one the engine knows and was ignored.`);
      }
    }
    return line;
  }

  /** "# burst: gold pipwick 0.8": a colour, a place or someone there, and a strength, each optional, in any order. */
  private readEffect(kind: EffectCue["kind"], value: string): EffectCue {
    const effect: EffectCue = { kind, colour: "white", where: "middle", strength: kind === "shake" ? 0.6 : 0.7 };
    for (const word of value.toLowerCase().split(/\s+/).filter(Boolean)) {
      if (/^\d*\.?\d+$/.test(word)) effect.strength = Math.max(0, Math.min(1, Number(word)));
      else if (EFFECT_COLOURS.includes(word)) effect.colour = word;
      else if (word in PLACES || word in this.cast) effect.where = word;
      else this.warnOnce(`${kind} ${word}`, `"# ${kind}: ${value}": "${word}" is not a colour (${EFFECT_COLOURS.join(", ")}), a place (left, middle, right) or someone in story/cast.json.`);
    }
    return effect;
  }

  /** Put a tag's effect on screen: at a place, or over the chest of the character named, if they are there. */
  private playEffect(cue: EffectCue, stood: Map<string, { x: number; y: number }>): void {
    const spot = this.spots.get(cue.where) ?? stood.get(cue.where);
    const x = spot?.x ?? PLACES[cue.where] ?? 0.5;
    const y = spot?.y ?? 0.5;
    this.ui.effect({ kind: cue.kind, colour: cue.colour, x, y, strength: cue.strength });
  }

  private warnOnce(key: string, message: string): void {
    if (this.warned.has(key)) return;
    this.warned.add(key);
    console.warn(`[story] ${message}`);
  }

  // --- playing -----------------------------------------------------------

  private async playLines(lines: Line[]): Promise<void> {
    for (const [index, line] of lines.entries()) {
      // The next lines' voices load while this one is read.
      this.sound.preloadVoices(lines.slice(index, index + 3).map((next) => this.voiceOf(next)));
      this.ui.warmSprites(lines.slice(index, index + 4).flatMap((next) => next.staging.flatMap((step) => (step.do === "item" ? step.names : [])))
        .flatMap((name) => this.media.image(`items/${name}`) ?? []));
      if (line.wait) await this.hold(line.wait * 1000);
      this.cue("music", line.music);
      this.cue("ambience", line.ambience);
      for (const effect of line.sounds ?? []) this.sound.effect(effect.name, effect.volume);
      if (line.unlock) this.onUnlock(line.unlock.id, line.unlock.title);

      // The tunnel lasts its own line; the next one bursts it and fades it over the new scene.
      if (this.tunnelOn) {
        this.ui.tunnel(0);
        this.tunnelOn = false;
      }
      if (line.tunnel) {
        this.ui.tunnel(line.tunnel);
        this.tunnelOn = true;
      }

      const shown = line.silent ? "" : line.text;
      // Someone leaving on this line can still be the source of its effect ("# exit: pip # burst: gold pip").
      const stood = this.spots;
      const dipMs = this.stage(line);
      if (shown) {
        this.label = line.text;
        this.said.push({ kind: "line", text: line.text });
      }

      if (line.clip && this.clips.has(line.clip)) {
        await this.playClip(line.clip, shown);
        continue;
      }
      if (line.clip) this.ui.placeholder({ title: "Missing clip", detail: `assets/clips/${line.clip}`, text: "" });

      if (line.push) this.ui.push(line.push);
      if (dipMs) {
        // The words wait for the new picture to come up out of black.
        this.ui.subtitle("");
        await this.hold(dipMs / 2);
      }
      for (const effect of line.effects ?? []) this.playEffect(effect, stood);
      this.ui.subtitle(shown, lineId(line));
      if (shown) {
        this.speakingLine = this.voiceOf(line);
        this.sound.say(this.speakingLine);
        await this.waitForAdvance();
        this.speakingLine = "";
        this.sound.stopVoice();
      } else if (line.effects?.length && !line.staging.length) await this.hold(500); // a beat to see it
      else if (line.staging.length || line.clip) await this.hold(700); // a beat to see the change
      if (line.clip) this.ui.placeholder(null);
    }
  }

  /** Apply a line's staging to the scene and draw it. Returns the length of the dip to black, or 0. */
  protected stage(line: Line): number {
    const speaker = this.speakerOf(line.text);
    // The speaker is heard once their line is over, so on it `heard` still ends with whoever they are answering.
    if (this.speaking) this.hear(this.speaking);
    this.speaking = speaker;
    this.named = speaker ? this.calledIn(line.text, speaker) : [];
    this.arrived = [];
    // Everyone turns to whoever speaks, even on a line with no staging.
    if (line.staging.length === 0) return this.scene.cast.some((m) => m.who === speaker) ? this.render(false) : 0;
    for (const step of line.staging) {
      switch (step.do) {
        case "room":
          // Somewhere else: nobody is there until the script says who. A full picture comes down.
          if (step.value !== this.scene.room) this.scene.cast = [];
          this.items = { names: [], who: "", held: false, given: false };
          this.scene.room = step.value;
          this.scene.picture = "";
          break;
        case "time":
          this.scene.time = step.value;
          break;
        case "picture":
          this.scene.picture = this.firstMade(step.value);
          if (this.scene.picture) this.items = { names: [], who: "", held: false, given: false };
          break;
        case "with":
          this.scene.cast = step.who.filter((who) => this.known(who)).map((who) => this.member(who));
          break;
        case "enter":
          for (const who of step.who) {
            if (!this.known(who) || this.scene.cast.some((m) => m.who === who)) continue;
            this.scene.cast.push(this.member(who));
            this.arrived.push(who);
            if (who !== speaker) this.hear(who);
          }
          break;
        case "exit":
          this.scene.cast = this.scene.cast.filter((m) => !step.who.includes(m.who));
          break;
        case "wear":
          if (this.known(step.who)) this.scene.wardrobe[step.who] = step.outfit;
          for (const m of this.scene.cast) if (m.who === step.who) m.outfit = step.outfit;
          break;
        case "item":
          this.items = {
            names: step.names, who: step.who, held: step.held,
            given: step.held || (this.items.given && step.names.join() === this.items.names.join()),
          };
          break;
        case "face": {
          const who = step.who || speaker;
          if (!who) this.warnOnce(`face ${line.text}`, `"# face: ${step.face}" is on a line nobody speaks; write "# face: <who> ${step.face}".`);
          for (const m of this.scene.cast) if (m.who === who) m.face = step.face;
          break;
        }
        case "look": {
          const who = step.who || speaker;
          if (!who) this.warnOnce(`look ${line.text}`, `"# look: ${step.look}" is on a line nobody speaks; write "# look: <who> ${step.look}".`);
          for (const m of this.scene.cast) {
            if (m.who !== who) continue;
            if (step.look === "auto") delete m.look;
            else m.look = step.look;
          }
          break;
        }
      }
    }
    return this.render(false);
  }

  /** Remember who spoke or walked in last, once each. */
  private hear(who: string): void {
    this.heard = [...this.heard.filter((w) => w !== who), who];
  }

  private member(who: string): Member {
    const was = this.scene.cast.find((m) => m.who === who);
    return was ? { ...was } : { who, outfit: this.scene.wardrobe[who] ?? this.cfg.defaultOutfit, face: this.cfg.defaultFace };
  }

  private known(who: string): boolean {
    if (who in this.cast) return true;
    this.warnOnce(`who ${who}`, `"${who}" is not in story/cast.json and was not shown.`);
    return false;
  }

  /** The name of a line's voice clip (assets/audio/voice; tools/voice-sheet.mjs lists them all), or "" for none. */
  private voiceOf(line: Line): string {
    return line.silent || !line.text ? "" : voiceFile(line.text, this.speakerOf(line.text));
  }

  /** The cast id of the character speaking a line ("Pip: Hello" -> "pip"), or "". */
  private speakerOf(text: string): string {
    const colon = text.indexOf(": ");
    if (colon < 1) return "";
    const name = text.slice(0, colon);
    return Object.keys(this.cast).find((who) => this.cast[who].name === name) ?? "";
  }

  /** Whom a line calls by name. What a pair is called together ("boys") means nothing between the two of them. */
  private calledIn(text: string, speaker: string): string[] {
    const { pair } = this.cast[speaker];
    return calledByName(text.slice(text.indexOf(": ") + 2),
      Object.entries(this.cast).map(([who, c]) => ({ who, name: c.name, also: pair && c.pair === pair ? [] : c.also })));
  }

  private made = (name: string): boolean => this.media.image(name) !== null;

  /** Whether a still ("sprites/kayla_everyday_neutral") has a looking-down picture fit to use (config.ts: lookDown). */
  private looksDown(sprite: string): boolean {
    return this.cfg.lookDown.includes(sprite.replace(/^.*\//, "")) && this.made(`${sprite}_down`);
  }

  /** Whether a sprite file may come on stage at all, so ones switched off in config.ts are never loaded. */
  private usable(path: string): boolean {
    const name = path.replace(/^.*\//, "").replace(/\.[a-z0-9]+$/i, "");
    if (name.endsWith("_talk") && !this.cfg.talkingMouths) return false;
    const still = name.replace(/_talk$/, "");
    return !still.endsWith("_down") || this.cfg.lookDown.includes(still.slice(0, -"_down".length));
  }

  /** The first picture in "kite, map, none" that is in the game; "none" is no picture. With none of them made, the first, so its card shows. */
  private firstMade(value: string): string {
    const names = value.split(",").map((name) => name.trim()).filter(Boolean);
    const pick = names.find((name) => name === "none" || this.made(picturePath(name))) ?? names[0] ?? "none";
    return pick === "none" ? "" : pick;
  }

  /**
   * Draw the scene: its picture, then its characters. Returns the length of the dip to black when the place, the
   * time of day or the full picture changed, else 0.
   * @param first the first picture after a start, a load or a step back: it simply comes up
   */
  protected render(first: boolean): number {
    const { room, time, picture, cast } = this.scene;
    const name = picture ? picturePath(picture) : room ? [`rooms/${room}_${time}`, `rooms/${room}`].find(this.made) ?? `rooms/${room}` : "";
    const path = name ? this.media.image(name) : null;
    let dipMs = 0;
    if (name !== this.image) {
      // Another place or another time of day is a new scene and dips to black; a full picture going up or coming
      // down over the same place only dissolves.
      const moved = room !== this.drawn.room || time !== this.drawn.time;
      dipMs = first || !this.image || !path || !moved ? 0 : this.cfg.sceneFadeMs;
      this.image = name;
      this.drawn = { room, time };
      this.ui.image(path, dipMs ? undefined : this.cfg.shotDissolveMs, dipMs || undefined);
      this.ui.placeholder(name && !path ? { title: "Missing picture", detail: `assets/images/${name}`, text: "" } : null);
      this.ui.life(picture || !room ? "" : this.cfg.roomLife[`${room}_${time}`] ?? this.cfg.roomLife[room] ?? "");
    }
    // A full picture has nobody in front of it.
    const shown = picture ? [] : cast;
    const scale = this.cfg.roomScale[room] ?? 1;
    const floor = this.cfg.spriteFloor - (1 - scale) * this.cfg.spriteRise;
    const near = this.cfg.closeRooms[room];
    const sizeOf = (who: string) => (near?.size ?? this.cfg.spriteSize * scale) * (this.cast[who]?.height ?? 1);
    const nearest = (who: string) => (near ? this.cfg.closeInFront[who] : undefined);
    // Whoever stands in front of the others has a place of their own, and takes no room in the row.
    const row = shown.filter((member) => !nearest(member.who));
    const places = spotsFor(row.map((member) => ({ size: sizeOf(member.who), apart: this.cast[member.who]?.apart })), undefined, near?.span);
    const spots = shown.map((member) => row.includes(member) ? places[row.indexOf(member)] : row.length ? nearest(member.who)!.x : 0.5);
    const defaults = { outfit: this.cfg.defaultOutfit, face: this.cfg.defaultFace };
    // Listeners face whoever is speaking; the speaker faces whoever they are talking with (sprites.mjs: attend).
    const looks = attend(shown.map((member, i) => ({ who: member.who, x: spots[i], look: member.look, pair: this.cast[member.who]?.pair, before: this.facing.get(member.who) })),
      { speaking: this.speaking, named: this.named, heard: this.heard, arrived: this.arrived });
    this.facing = new Map(shown.map((member, i) => [member.who, looks[i]]));
    const heightOf = (who: string) => this.cast[who]?.height ?? 1;
    const stillsOf = (member: { who: string; outfit: string }) => this.cast[member.who]?.stills?.[member.outfit] ?? member.outfit;
    const list = shown.flatMap((member, i) => {
      let sprite = spriteFor(member.who, stillsOf(member), member.face, this.made, defaults);
      // Facing someone shorter, a still lowers its eyes (<sprite>_down), as the figures do.
      const { at, flip } = looks[i];
      if (sprite && at && heightOf(at) < this.cfg.lookDownBelow * heightOf(member.who) && this.looksDown(sprite)) sprite = `${sprite}_down`;
      const file = sprite ? this.media.image(sprite) : null;
      const talk = sprite && this.cfg.talkingMouths ? this.media.image(`${sprite}_talk`) ?? undefined : undefined;
      if (!file) {
        this.warnOnce(`sprite ${member.who} ${member.outfit}`, `No sprite for ${member.who} in "${member.outfit}" (assets/images/sprites/${member.who}_${member.outfit}_${defaults.face}); not shown.`);
        return [];
      }
      const cue = { who: member.who, outfit: member.outfit, face: member.face, path: file, talk, x: spots[i], at };
      if (!near) return [{ ...cue, flip, ...placeFor(sizeOf(member.who), floor) }];
      const own = nearest(member.who);
      const drawn = this.cfg.closeUpOutfits.some((outfit) => sprite!.includes(`/${member.who}_${outfit}_`)) ? CLOSE_UP.figure : undefined;
      return [{ ...cue, flip: member.look === "left", close: true, front: !!own, ...placeFor(own?.size ?? sizeOf(member.who), own?.floor ?? near.floor, drawn) }];
    });
    // The other faces of everyone here (even behind a full picture) are loaded ahead, so a change has nothing to wait for.
    this.ui.warmSprites(cast.flatMap((member) => this.media.imagesStarting(`sprites/${member.who}_${stillsOf(member)}_`)).filter((path) => this.usable(path)));
    this.ui.sprites(list);
    // Where each character's chest is, for effects aimed at them ("# burst: gold pipwick").
    this.spots = new Map(list.map((s) => [s.who, { x: s.x, y: s.top + s.height * 0.4 }]));
    this.showItems(list);
    return dipMs;
  }

  /** Float the objects on show ("# item:") beside whoever has them, clear of everyone's face. */
  private showItems(list: SpriteCue[]): void {
    const { names, who } = this.items;
    const paths = names.flatMap((name) => {
      const path = this.media.image(`items/${name}`);
      if (!path) this.warnOnce(`item ${name}`, `No picture for the item "${name}" (assets/images/items/${name}); not shown.`);
      return path ?? [];
    });
    if (!paths.length) return this.ui.items(null);
    const from = this.spots.get(who) ?? null, holder = list.find((s) => s.who === who);
    const { given } = this.items, key = paths.join("|");
    if (this.items.held && holder) {
      const still = holder.path.replace(/^.*\//, "").replace(/\.[a-z0-9]+$/i, ""), hand = this.cfg.hands[still];
      if (hand) {
        const hold = this.cfg.holds[names[0]] ?? this.cfg.holds.default, spot = handSpot(holder, hand, hold);
        return this.ui.items({ key, paths, from: { x: spot.x, y: spot.y }, held: { who, hangs: !!hold.hangs }, given, ...spot });
      }
      this.warnOnce(`hand ${still}`, `"${still}" has no open hand to hold the ${names.join(", ")} (src/config.ts: hands); it floats instead.`);
    }
    if (given) return this.ui.items({ key, paths, from, given, ...ITEM_GIVEN });
    const people = list.map((s) => ({ x: s.x, top: s.top + (s.height * CANVAS.top) / CANVAS.height, size: s.height }));
    this.ui.items({ key, paths, from, given: false, ...itemSpot(from?.x ?? null, holder ? (holder.flip ? "left" : "right") : null, people, paths.length) });
  }

  private putItemsAway(): void {
    this.items = { names: [], who: "", held: false, given: false };
    this.ui.items(null);
  }

  /** A video, once: it covers the picture, the line is shown over it, and the picture is there again when it ends. */
  private async playClip(clip: string, shown: string): Promise<void> {
    const playing = await this.guard(this.pool.show(clip, "dissolve", this.cfg.dissolveMs));
    this.ui.image(null);
    this.ui.sprites([]);
    this.putItemsAway();
    this.ui.placeholder(null);
    if (this.paused) this.pool.pause();
    this.ui.swapped({ state: this.state, clip, swapMs: playing.swapMs });
    this.ui.film(true);
    this.ui.subtitle(shown, clip);
    if (shown) this.sound.say(voiceFile(shown, this.speakerOf(shown)));
    const skipped = await this.untilDoneOrSkipped(playing, this.seen.has(clip));
    if (!skipped && !this.seen.has(clip)) {
      this.seen.add(clip);
      this.onSeen();
    }
    // Back to the scene as it stands.
    this.ui.film(false);
    this.image = "";
    this.render(true);
    await this.guard(this.pool.blank());
  }

  /** Wait at the choices. Returns the index of the one picked. */
  private async idle(choices: string[]): Promise<number> {
    this.state = "idle";
    this.putItemsAway();
    const knot = knotOf(this.story.currentChoices[0]?.sourcePath);
    if (this.atSavedChoice) this.atSavedChoice = false;
    else this.onCheckpoint(this.commit(knot));

    // The line being answered stays up beside the choices.
    this.ui.subtitle(this.label);
    return this.guard(new Promise<number>((resolve) => {
      let chosen = false;
      this.ui.choices(choices, (index) => {
        if (chosen || this.paused) return;
        chosen = true;
        this.ui.choices([], () => {});
        resolve(index);
      });
    }));
  }

  private async askName(ask: Ask): Promise<string> {
    this.state = "asking";
    this.ui.subtitle("");
    return this.guard(new Promise<string>((resolve) => {
      let done = false;
      this.ui.ask({ ...ask, value: this.nameOf(ask.variable) }, (typed) => {
        const clean = cleanName(typed);
        if (done || !clean || this.paused) return;
        done = true;
        this.ui.ask(null, () => {});
        resolve(clean);
      });
    }));
  }

  private async playGame(game: GameAsk): Promise<GameOutcome> {
    this.state = "gaming";
    this.putItemsAway();
    this.ui.subtitle("");
    return this.guard(new Promise<GameOutcome>((resolve) => {
      let done = false;
      this.ui.minigame(game.id, (outcome) => {
        if (done) return;
        done = true;
        resolve(outcome);
      });
    }));
  }

  /** Keep a minigame's result: a true/false variable gets whether it was cleared, a number the stars won. */
  protected setResult(game: GameAsk, outcome: GameOutcome): void {
    if (!game.variable) return;
    const was: unknown = this.story.variablesState[game.variable];
    try {
      this.story.variablesState[game.variable] = typeof was === "number" ? outcome.stars : outcome.cleared;
    } catch {
      this.warnOnce(`game ${game.variable}`, `"# game: ${game.id} ${game.variable}" has nowhere to keep the result: add "VAR ${game.variable} = false" to the script.`);
    }
  }

  protected setName(variable: string, name: string): void {
    try {
      this.story.variablesState[variable] = name;
    } catch {
      this.warnOnce(`name ${variable}`, `"# name: ${variable}" has nowhere to keep the name: add "VAR ${variable} = \\"\\"" to the script.`);
    }
    this.onNamed(variable, name);
  }

  private async waitForAdvance(): Promise<void> {
    this.state = "reading";
    this.ui.waitingForAdvance(true);
    try {
      await this.guard(new Promise<void>((resolve) => {
        this.advanceNow = resolve;
      }));
    } finally {
      this.advanceNow = null;
      this.ui.waitingForAdvance(false);
      this.state = "playing";
    }
  }

  private cue(kind: ChannelKind, cue: Cue | undefined): void {
    if (cue) this.sound.play(kind, cue.name, cue.fadeSeconds);
  }

  /** Resolves to true if the player skipped, false if the clip ran to its end. */
  private async untilDoneOrSkipped(playing: Playing, canSkip: boolean): Promise<boolean> {
    let skipped = false;
    const skip = new Promise<void>((resolve) => {
      this.skipNow = canSkip
        ? () => {
            skipped = true;
            resolve();
          }
        : null;
    });
    try {
      await this.guard(Promise.race([playing.done, skip]));
    } finally {
      this.skipNow = null;
    }
    return skipped;
  }

  /** Wait a while. The time stands still while paused, and a skip ends it early. */
  private async hold(ms: number): Promise<void> {
    const tick = 50;
    let skipped = false;
    this.skipNow = () => (skipped = true);
    try {
      for (let left = ms; left > 0 && !skipped; ) {
        await this.guard(sleep(tick));
        if (!this.paused) left -= tick;
      }
    } finally {
      this.skipNow = null;
    }
  }

  private startClock(): void {
    if (this.clockStarted === null) this.clockStarted = performance.now();
  }

  private stopClock(): void {
    if (this.clockStarted === null) return;
    this.playedMs += performance.now() - this.clockStarted;
    this.clockStarted = null;
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** "morning" / "morning 3" / "stop" / "stop 4": a track name, then optionally the fade in seconds. */
function readCue(value: string): Cue {
  const [, name, seconds] = value.match(/^(.*?)(?:\s+(\d+(?:\.\d+)?))?$/) ?? [];
  return {
    name: !name || name.toLowerCase() === "stop" ? "" : name,
    fadeSeconds: seconds === undefined ? 1.5 : Number(seconds),
  };
}

/** "garden_talk.0.8" -> "garden_talk": the knot a line or choice belongs to. */
function knotOf(path: string | null | undefined): string {
  return path?.split(".")[0] ?? "";
}

/** A line's id for "read before": its knot and its words. */
function lineId(line: Line): string {
  return `${line.knot ?? ""}|${line.text}`;
}

/** The story's variables as a save holds them, for carrying into a script that has changed. */
function savedVariables(ink: string): Record<string, string | number | boolean> {
  const out: Record<string, string | number | boolean> = {};
  try {
    const state = JSON.parse(ink) as { variablesState?: Record<string, unknown> };
    for (const [name, value] of Object.entries(state.variablesState ?? {})) {
      if (typeof value === "number" || typeof value === "boolean") out[name] = value;
      // Ink writes a string as "^text".
      else if (typeof value === "string" && value.startsWith("^")) out[name] = value.slice(1);
    }
  } catch {
    // Not a save this version can read: nothing is carried over.
  }
  return out;
}
