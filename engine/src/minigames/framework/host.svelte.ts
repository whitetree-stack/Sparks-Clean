// The frame every minigame runs in. It owns the canvas loop and the flow between levels:
//
//   turn card ("Henry's turn!")  ->  play  ->  stars card  ->  next turn card ...  ->  done card  ->  back to the story
//                                         \->  "try again" card (a hint after two tries)
//
// Turns alternate between the brothers level by level, because both share one handheld. Each brother has his own
// easy mode, kept between sittings. Nothing ever blocks the story: a lost level is simply tried again, and the pause
// menu can skip the rest.

import { W, H } from "./draw";
import { Input } from "./input";
import { Sfx } from "./sfx";
import type { GameResult, Hud, Level, MinigameDef, Player } from "./types";
import type { Img } from "./draw";

export type Phase = "loading" | "turn" | "play" | "won" | "lost" | "done";

/** What the frame keeps between sittings: best stars per level, shards found, each brother's easy mode. */
export interface Records {
  stars(game: string): number[];
  setStars(game: string, level: number, stars: number): void;
  shards(game: string): number[];
  addShard(game: string, level: number): void;
  easy(player: Player): boolean;
  setEasy(player: Player, on: boolean): void;
}

export interface HostOptions {
  def: MinigameDef<unknown>;
  canvas: HTMLCanvasElement;
  /** A picture under assets/images by name, as a URL, or null. */
  imageUrl(name: string): string | null;
  records: Records;
  /** Where to start (the arcade can start anywhere); the story starts at 0. */
  from?: number;
  /** "story": the done card hands back to the story. "arcade": it goes back to the list. */
  mode: "story" | "arcade";
  /** Sound effects volume, 0 to 1. */
  volume(): number;
  /** A recorded sound by name (assets/audio/sfx; "voice/<name>" for assets/audio/voice), as a URL, or null. */
  soundUrl?(name: string): string | null;
  /** Voices volume, 0 to 1, for the spoken clips a game plays ("voice/<name>"). */
  voiceVolume?(): number;
  /** Hand the music to this game's track; null gives it back. `next`: change to another track of the game's own. */
  music?(name: string | null, next?: boolean): void;
  onDone(result: GameResult): void;
}

const MENU = ["Resume", "Try this level again", "Easy mode", "Skip"] as const;

export class Host {
  /** Everything the cards and the bar across the top show. */
  ui = $state({
    phase: "loading" as Phase,
    paused: false,
    menu: 0,
    title: "",
    level: 0,
    levels: 1,
    levelName: "",
    player: "tristan" as Player,
    easy: false,
    goal: "",
    controls: [] as [string, string][],
    hint: "",
    tries: 0,
    stars: 0,
    best: 0,
    totalStars: 0,
    shards: 0,
    doneText: "",
    hud: { hearts: 0, heartsMax: 0, progress: 0, goal: 0, icons: [], active: -1, note: "" } as Hud,
    error: "",
    /** The pause menu's lines, with the easy-mode line worded for its state and the last for the mode. */
    menuItems: [...MENU] as string[],
    pad: false,
  });

  readonly input = new Input();
  readonly sfx: Sfx;
  private ctx: CanvasRenderingContext2D;
  private art: unknown = null;
  current: Level | null = null;
  private first: Player = "tristan";
  private earned: number[] = [];
  private shardCount = 0;
  private skipped = false;
  private raf = 0;
  private last = 0;
  /** Seconds since the level ended, so its last moment plays out before the card. */
  private ending = 0;
  private alive = true;

  constructor(private o: HostOptions) {
    this.ctx = o.canvas.getContext("2d", { alpha: false })!;
    o.canvas.width = W;
    o.canvas.height = H;
    this.sfx = new Sfx(o.volume, (name) => o.soundUrl?.(name) ?? null, o.voiceVolume);
    this.sfx.preload(o.def.sounds ?? []);
    o.music?.(this.trackFor(o.from ?? 0));
    document.addEventListener("visibilitychange", this.onHidden);
    this.ui.title = o.def.title;
    this.ui.levels = this.count;
    this.ui.doneText = o.def.doneText;
    this.ui.level = o.from ?? 0;
    this.ui.menuItems = [...MENU.slice(0, 3), o.mode === "story" ? "Skip this game" : "Back to the list"];
    void this.boot();
    // Lets browser tests look inside: window.__minigame
    if (import.meta.env.DEV) (window as unknown as { __minigame: Host }).__minigame = this;
  }

  private async boot(): Promise<void> {
    const load = (name: string): Promise<Img | null> =>
      new Promise((resolve) => {
        const url = this.o.imageUrl(name);
        if (!url) return resolve(null);
        const img = new Image();
        img.onload = () => resolve(img);
        img.onerror = () => resolve(null);
        img.src = url;
      });
    try {
      this.art = await this.o.def.load(load);
    } catch (error) {
      this.ui.error = error instanceof Error ? error.message : String(error);
      return;
    }
    if (!this.alive) return;
    this.turn();
    this.last = performance.now();
    this.raf = requestAnimationFrame(this.frame);
  }

  dispose(): void {
    if (!this.alive) return;
    this.alive = false;
    cancelAnimationFrame(this.raf);
    document.removeEventListener("visibilitychange", this.onHidden);
    this.input.dispose();
    this.sfx.dispose();
    this.o.music?.(null);
  }

  /** The lid shut or another app in front: a level being played waits under the pause menu. */
  private onHidden = (): void => {
    if (!document.hidden || this.ui.phase !== "play" || this.ui.paused) return;
    this.ui.paused = true;
    this.ui.menu = 0;
  };

  // --- the flow --------------------------------------------------------------------------------------------------

  private playerFor(level: number): Player {
    const other: Player = this.first === "tristan" ? "henry" : "tristan";
    return (level - (this.o.from ?? 0)) % 2 === 0 ? this.first : other;
  }

  /** The game's track for a level: a list of tracks takes turns, one level each. */
  private trackFor(level: number): string {
    const music = this.o.def.music ?? "";
    return typeof music === "string" ? music : (music[level % music.length] ?? "");
  }

  /** Set up the level and show whose turn it is. */
  private turn(): void {
    const { def } = this.o;
    const level = this.ui.level;
    if (Array.isArray(def.music)) this.o.music?.(this.trackFor(level), true);
    this.ui.player = this.playerFor(level);
    this.ui.easy = this.o.records.easy(this.ui.player);
    this.ui.levelName = def.levelName(level);
    this.ui.goal = def.goal(level);
    this.ui.controls = def.controls(level);
    this.ui.hint = def.hint(level);
    this.ui.best = this.o.records.stars(def.id)[level] ?? 0;
    this.makeLevel();
    this.ui.phase = "turn";
  }

  /** Levels this sitting plays: the story may stop short of the game's full set, which the Minigames page keeps. */
  private get count(): number {
    const def = this.o.def;
    return this.o.mode === "story" ? Math.min(def.levels, def.storyLevels ?? def.levels) : def.levels;
  }

  private makeLevel(): void {
    this.current = this.o.def.level({
      art: this.art,
      level: this.ui.level,
      levels: this.count,
      easy: this.ui.easy,
      player: this.ui.player,
      sfx: this.sfx,
      cleared: this.ui.level,
    });
    this.ui.hud = { ...this.current.hud };
    this.ending = 0;
  }

  /** A: go from whatever card is up. */
  private confirm(): void {
    switch (this.ui.phase) {
      case "turn":
        this.sfx.pop();
        this.ui.phase = "play";
        return;
      case "lost":
        this.makeLevel();
        this.ui.phase = "turn";
        return;
      case "won":
        if (this.ui.level + 1 < this.count) {
          this.ui.level++;
          this.ui.tries = 0;
          this.turn();
        } else this.ui.phase = "done";
        return;
      case "done":
        this.finish();
        return;
    }
  }

  private finish(): void {
    const result: GameResult = {
      cleared: true,
      skipped: this.skipped,
      stars: this.earned.reduce((a, b) => a + b, 0),
      maxStars: this.count * 3,
      shards: this.shardCount,
    };
    this.dispose();
    this.o.onDone(result);
  }

  private toggleEasy(): void {
    this.ui.easy = !this.ui.easy;
    this.o.records.setEasy(this.ui.player, this.ui.easy);
    this.sfx.chime(this.ui.easy ? 2 : 0, { gain: 0.2 });
    this.makeLevel();
  }

  private swapPlayer(): void {
    this.first = this.first === "tristan" ? "henry" : "tristan";
    this.sfx.chime(3, { gain: 0.2 });
    this.turn();
  }

  private pauseMenu(input: Input): void {
    const n = this.ui.menuItems.length;
    if (input.pressed("down")) this.ui.menu = (this.ui.menu + 1) % n;
    if (input.pressed("up")) this.ui.menu = (this.ui.menu + n - 1) % n;
    if (input.pressed("start") || input.pressed("b")) return this.resume();
    if (input.pressed("a")) this.choose(this.ui.menu);
  }

  /** A line of the pause menu, picked with A or tapped. */
  choose(index: number): void {
    switch (index) {
      case 0:
        return this.resume();
      case 1:
        this.ui.paused = false;
        this.makeLevel();
        this.ui.phase = "turn";
        return;
      case 2:
        this.toggleEasy();
        this.ui.paused = false;
        this.ui.phase = "turn";
        return;
      case 3:
        this.skipped = true;
        this.ui.paused = false;
        return this.finish();
    }
  }

  private resume(): void {
    this.ui.paused = false;
    this.last = performance.now();
  }

  /** B on a card: back to the list from the arcade; in the story, the pause menu, whose last line skips the game. */
  private back(): void {
    if (this.o.mode === "arcade") {
      this.skipped = true;
      return this.finish();
    }
    this.ui.paused = true;
    this.ui.menu = 0;
    this.sfx.pop(0.15);
  }

  /** The cards' own buttons, for touch. */
  press(what: "a" | "b" | "x" | "y" | "start"): void {
    if (what === "b") return this.back();
    if (what === "start") {
      if (this.ui.paused) this.resume();
      else {
        this.ui.paused = true;
        this.ui.menu = 0;
      }
    } else if (what === "a") this.confirm();
    else if (what === "y" && this.ui.phase === "turn") this.toggleEasy();
    else if (what === "x" && this.ui.phase === "turn") this.swapPlayer();
    else if (what === "x" && this.ui.phase === "won") this.replay();
  }

  private replay(): void {
    this.makeLevel();
    this.ui.phase = "turn";
  }

  // --- the loop --------------------------------------------------------------------------------------------------

  private frame = (now: number): void => {
    if (!this.alive) return;
    this.raf = requestAnimationFrame(this.frame);
    const dt = Math.min(1 / 30, Math.max(0, (now - this.last) / 1000));
    this.last = now;
    const input = this.input;
    input.poll();
    this.ui.pad = input.padSeen;
    const level = this.current;
    if (!level) return;

    if (this.ui.paused) {
      this.pauseMenu(input);
      this.paint(level, 0);
      return;
    }
    if (input.pressed("start")) {
      this.ui.paused = true;
      this.ui.menu = 0;
      this.sfx.pop(0.15);
      this.paint(level, 0);
      return;
    }

    // B on any card steps back: to the list from the arcade, to the pause menu in the story (which can skip).
    if (this.ui.phase !== "play" && input.pressed("b")) {
      this.back();
      this.paint(level, dt * 0.5);
      return;
    }

    switch (this.ui.phase) {
      case "play":
        level.update(dt, input);
        this.ui.hud = { ...level.hud };
        if (level.state !== "playing") {
          this.ending += dt;
          if (this.ending > (level.state === "won" ? 1.1 : 0.9)) this.end(level);
        }
        break;
      case "turn":
        if (input.pressed("a")) this.confirm();
        else if (input.pressed("y")) this.toggleEasy();
        else if (input.pressed("x")) this.swapPlayer();
        break;
      case "won":
        if (input.pressed("a")) this.confirm();
        else if (input.pressed("x")) this.replay();
        break;
      case "lost":
      case "done":
        if (input.pressed("a")) this.confirm();
        break;
    }
    if (this.ui.phase !== "play" && this.ui.phase !== "turn") level.rest?.(dt);
    // Behind the cards the level keeps breathing (glows, drifting motes), it just doesn't take input.
    this.paint(level, this.ui.phase === "play" ? dt : dt * 0.5);
  };

  /** One frame, from black: any spot a game leaves bare would otherwise keep old frames and flash as glows pile up. */
  private paint(level: Level, dt: number): void {
    const g = this.ctx;
    g.save();
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalCompositeOperation = "source-over";
    g.globalAlpha = 1;
    g.fillStyle = "#000";
    g.fillRect(0, 0, W, H);
    g.restore();
    level.draw(g, dt);
  }

  private end(level: Level): void {
    const id = this.o.def.id;
    if (level.state === "won") {
      const stars = level.stars();
      this.ui.stars = stars;
      this.earned[this.ui.level] = Math.max(this.earned[this.ui.level] ?? 0, stars);
      this.o.records.setStars(id, this.ui.level, stars);
      this.ui.best = Math.max(this.ui.best, stars);
      if (level.shards > 0) {
        const had = this.o.records.shards(id).includes(this.ui.level);
        this.o.records.addShard(id, this.ui.level);
        if (!had) this.shardCount += level.shards;
      }
      this.ui.totalStars = this.earned.reduce((a, b) => a + b, 0);
      this.ui.shards = this.o.records.shards(id).length;
      this.sfx.fanfare();
      this.ui.phase = "won";
    } else {
      this.ui.tries++;
      this.sfx.oops();
      this.ui.phase = "lost";
    }
  }
}
