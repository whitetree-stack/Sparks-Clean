// Puts the pieces together and decides what each button and key does.
//
// The engine (src/engine) plays the story; the components (src/ui) draw the
// screen from `view`. This file sits between them: it starts and stops the
// story, saves and loads, applies settings, and keeps `view` up to date.

import { Story } from "inkjs";
import clipManifest from "virtual:clip-manifest";
import mediaManifest from "virtual:media-manifest";
import storyJson from "virtual:story";
import storyNames from "virtual:story-names";
import storyUnlocks from "virtual:story-unlocks";
import storyCast from "virtual:story-cast";
import { config } from "./config";
import { ClipLibrary } from "./engine/clips";
import { ClipPool } from "./engine/clipPool";
import { Director } from "./engine/director";
import { MediaLibrary } from "./engine/media";
import { AUTO_SLOT, KEPT_SLOT, QUICK_SLOT, SAVE_VERSION, SaveStore } from "./engine/saves";
import type { Checkpoint, SaveFile, Settings } from "./engine/saves";
import { audioOut } from "./engine/audioOut";
import { Sound } from "./engine/sound";
import { listenTo } from "./ui/talk";
import { readMemory, recordsOf, type MinigameMemory } from "./minigames/framework/records";
import { gameById } from "./minigames/registry";
import { Atlas } from "./dev/atlas";
import { assetsAreCrossOrigin, assetUrl, initAssets, loadIntoMemory } from "./shell/assets";
import { fromKeyboard, padKeyAction, watchGamepads, type PadAction } from "./shell/gamepad";
import { unlocked } from "./shell/device";
import { sandbox } from "./shell/sandbox";
import { storage } from "./shell/storage";
import { canQuit, isFullscreen, quit, setFullscreen } from "./shell/window";
import { StageUI } from "./ui/stage";
import { sceneThumbnail } from "./ui/thumbnail";
import { view, type Actions, type Panel } from "./ui/view.svelte";

/** "New game" keeps the game under way aside once it has been played this long (the opening film alone takes five minutes). */
const KEEP_AFTER_MS = 10 * 60_000;

/** What the minigames on the stage are given by the game. */
export interface MinigameHost {
  imageUrl(name: string): string | null;
  records(): ReturnType<typeof recordsOf>;
  memory(): MinigameMemory;
  save(): void;
  volume(): number;
  /** A sound effect file by name (assets/audio/sfx; "voice/<name>" for assets/audio/voice), as a URL, or null. */
  soundUrl(name: string): string | null;
  /** Voices volume, 0 to 1. */
  voiceVolume(): number;
  /** Settings > Touch buttons: the on-screen pad on a touch screen. */
  touchButtons(): boolean;
  /** The map of the whole story, for the dev page. */
  atlas(): Atlas;
  /** A minigame takes over the music with its own track (or keeps what plays, with ""); null hands it back; `next` changes to another of the game's tracks. */
  music(name: string | null, next?: boolean): void;
}

/** Show an error on screen instead of leaving a dead window. */
export function fail(error: unknown): void {
  console.error(error);
  view.error = error instanceof Error ? error.message : String(error);
}

/**
 * Whether to use WebM clips and Ogg sound when a file exists in two formats.
 * iPhones and iPads say they play WebM but stay silent on its Opus audio, so
 * they get MP4 and M4A whatever they claim.
 */
function prefersOpenFormats(): boolean {
  const claims = document.createElement("video").canPlayType('video/webm; codecs="vp9, opus"') !== "";
  const appleMobile =
    /iPhone|iPad|iPod/.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  return claims && !appleMobile;
}

/** Run `action` once things have been quiet for `ms`; `now()` runs one still waiting straight away. */
function debounce(action: () => Promise<void>, ms: number): (() => void) & { now(): Promise<void> } {
  let timer = 0;
  const run = () => {
    timer = 0;
    return action();
  };
  const later = () => {
    clearTimeout(timer);
    timer = window.setTimeout(run, ms);
  };
  return Object.assign(later, {
    async now() {
      if (!timer) return;
      clearTimeout(timer);
      await run();
    },
  });
}

/**
 * Builds the game. `actions` can be handed to the interface straight away;
 * `boot()` then loads everything and brings up the title screen.
 */
export function createGame(): { actions: Actions; boot: () => Promise<void>; minigameHost: MinigameHost } {
  const store = new SaveStore(storage, config.title);
  const open = prefersOpenFormats();
  const clips = new ClipLibrary(clipManifest, open);
  const media = new MediaLibrary(mediaManifest, open);
  const sound = new Sound((kind, name) => {
    const path = media.sound(kind, name);
    return path && assetUrl(path);
  });
  listenTo(sound);

  // Made in boot(), once it is known where the files come from.
  let pool!: ClipPool;
  let ui!: StageUI;
  let director!: Director;
  /** Any clip at all: played muted inside the first tap so phones allow video with sound. */
  let anyClip = "";

  let settings: Settings = view.settings;
  const seen = new Set<string>();
  /** Line ids read at least once, across playthroughs: skip mode only skips these. */
  const read = new Set<string>();
  const unlocks: Record<string, string> = {};
  /** The name last given for each name the script asks for. */
  const names: Record<string, string> = {};
  /** Minigame stars, shards, easy mode and which games the story has reached. */
  let games: MinigameMemory = readMemory(null);

  // --- settings and what is kept across saves ----------------------------

  const writeSettings = debounce(() => store.writeSettings(settings).catch(reportSaveProblem), 300);
  const writePersistent = debounce(
    () => store.writePersistent({ seenClips: [...seen], unlocks, names, readLines: [...read], minigames: games }).catch(reportSaveProblem),
    1000,
  );

  let complained = false;
  /** Saving must never stop the game, but it must not fail in silence either. */
  function reportSaveProblem(error: unknown): void {
    console.error("[saves]", error);
    if (complained) return;
    complained = true;
    ui.toast(`Could not save: ${error instanceof Error ? error.message : String(error)}`);
  }

  function applySettings(): void {
    pool.setVolume(settings.clipVolume * config.clipVolume);
    sound.setVolume("music", settings.musicVolume);
    sound.setVolume("ambience", settings.ambienceVolume);
    sound.setVolume("effects", settings.effectsVolume);
    sound.setVolume("voice", settings.voiceVolume);
    view.settings = { ...settings };
  }

  function changeSettings(changed: Partial<Settings>): void {
    settings = { ...settings, ...changed };
    applySettings();
    writeSettings();
    if (changed.fullscreen !== undefined) {
      // The window may refuse; show what actually happened.
      void setFullscreen(changed.fullscreen).then(syncFullscreen);
    }
  }

  function syncFullscreen(actual: boolean): void {
    if (actual === settings.fullscreen) return;
    settings = { ...settings, fullscreen: actual };
    view.settings.fullscreen = actual;
  }

  /** Everything the script can unlock, found or not, in script order. */
  function unlockList(): { id: string; title: string; found: boolean }[] {
    const known = new Map(storyUnlocks.map(({ id, title }) => [id, title]));
    for (const [id, title] of Object.entries(unlocks)) if (!known.has(id)) known.set(id, title);
    return [...known].map(([id, title]) => ({ id, title, found: id in unlocks }));
  }

  // --- saving and loading ------------------------------------------------

  const saveFile = (checkpoint: Checkpoint): SaveFile => ({
    ...checkpoint,
    version: SAVE_VERSION,
    savedAt: new Date().toISOString(),
    playMs: director.playMs,
    thumbnail: pool.snapshot(),
    game: config.title,
  });

  /** A still scene has no video frame to show: draw its picture and sprites instead (ui/thumbnail.ts). */
  async function withThumbnail(save: SaveFile): Promise<SaveFile> {
    if (save.thumbnail) return save;
    // Let a change of sprites still waiting on its pictures reach the stage first (stage.ts: sprites).
    await ui.settled();
    await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
    return { ...save, thumbnail: await sceneThumbnail() };
  }

  // Serialize autosaves so an older checkpoint cannot overwrite a newer one
  // when asynchronous storage writes finish out of order.
  let autoWrites: Promise<void> = Promise.resolve();
  function queueAutosave(checkpoint: Checkpoint | null = director.checkpoint()): void {
    if (!checkpoint) return;
    const snapshot = saveFile(checkpoint);
    // The thumbnail is drawn before the write; Continue can use the save straight away.
    const pictured = withThumbnail(snapshot);
    autoWrites = autoWrites.catch(() => undefined).then(async () => {
      const save = await pictured;
      if (view.autosave?.savedAt === snapshot.savedAt) view.autosave = save; // still the newest
      await store.writeSlot(AUTO_SLOT, save);
    });
    void autoWrites.catch(reportSaveProblem);
    view.autosave = snapshot;
  }

  /** The save being written by hand, if any. */
  let saving: Promise<void> = Promise.resolve();
  function saveTo(slot: string): Promise<void> {
    return (saving = writeSave(slot));
  }

  async function writeSave(slot: string): Promise<void> {
    const checkpoint = director.checkpoint();
    if (!checkpoint) return;
    try {
      await store.writeSlot(slot, await withThumbnail(saveFile(checkpoint)));
      ui.toast(sandbox.on ? "Saved until you leave dev mode" : "Saved");
    } catch (error) {
      complained = false;
      reportSaveProblem(error);
    }
    if (view.panel === "save" || view.panel === "load") await refreshSlots();
  }

  async function refreshSlots(): Promise<void> {
    view.slots = await store.listSlots();
  }

  /** Carry on from a save. `announce` is for loads the player asked for by slot. */
  async function resume(save: SaveFile, announce: boolean): Promise<void> {
    const exact = await director.load(save, save.playMs);
    // Continue means "where I am now": after a load that is the loaded moment,
    // not whatever the autosave held from the play that was left behind.
    queueAutosave();
    if (!exact) ui.toast("The story has changed since this save, so its scene starts over.");
    else if (announce) ui.toast("Loaded");
  }

  // --- moving between the title screen and the game ----------------------

  /** Leave the title screen. Must be called straight from a click or tap. */
  function enter(begin: () => unknown): void {
    view.screen = "game";
    view.panel = null;
    view.paused = false;
    // With no clips at all there is nothing to unlock sound with, or to need it.
    (anyClip ? pool.unlock(anyClip) : Promise.resolve()).then(begin).catch(fail);
  }

  function openMenu(): void {
    if (view.screen !== "game" || view.paused) return;
    director.setPaused(true);
    view.canGoBack = director.canGoBack();
    view.canSave = director.checkpoint() !== null;
    view.paused = true;
  }

  function closeMenu(): void {
    if (!view.paused) return;
    view.paused = false;
    view.panel = null;
    director.setPaused(false);
  }

  function openPanel(panel: Panel | null): void {
    view.panel = panel;
    if (panel === "save" || panel === "load") void refreshSlots();
    if (panel === "history") {
      view.names = director.names();
      view.said = [...director.said];
    }
    if (panel === "extras") view.unlocks = unlockList();
  }

  async function toTitle(): Promise<void> {
    await director.stop();
    await pool.blank();
    director.setPaused(false);
    takenOver.length = 0;
    sound.play("ambience", "");
    sound.play("music", config.titleMusic);
    // Let a queued autosave land first, or "Continue" could be handed the
    // save from one choice ago (file storage writes are not instant).
    await autoWrites.catch(() => undefined);
    view.autosave = await store.readSlot(AUTO_SLOT);
    view.unlocks = unlockList();
    view.paused = false;
    view.panel = null;
    view.screen = "title";
    // In dev mode the dev page is the way in and out; the title screen would offer what isn't really there.
    view.dev.open = sandbox.on;
    void checkLock();
  }

  // --- the dev page ------------------------------------------------------

  let atlas: Atlas | null = null;

  /** Offer the dev page only while the device is unlocked. Locked again, dev mode ends at once and the real game is back. */
  async function checkLock(): Promise<boolean> {
    const open = await unlocked();
    view.dev.offered = open;
    if (!open && sandbox.on) location.reload();
    else if (!open) view.dev.open = false;
    return open;
  }

  /** From here until the page is loaded again nothing is written. What the real game still had to write goes first. */
  async function keepNothing(): Promise<void> {
    if (sandbox.on) return;
    await Promise.all([autoWrites.catch(() => undefined), saving, writeSettings.now(), writePersistent.now()]);
    sandbox.on = true;
    view.dev.on = true;
    for (const { setup, file } of clips.allFiles()) seen.add(`${setup}/${file.replace(/\.[^.]+$/, "")}`); // films can be skipped
  }

  const playerVariable = config.playerVariable;

  const actions: Actions = {
    newGame: () => enter(() => {
      void store.preserveNewer(AUTO_SLOT).catch(reportSaveProblem);
      // The new game takes over the autosave at its first choice. One barely begun is not worth losing the last kept for.
      const under = view.autosave;
      if (under && under.playMs >= KEEP_AFTER_MS) void store.writeSlot(KEPT_SLOT, under).catch(reportSaveProblem);
      director.start();
    }),
    continueGame: () => {
      const save = view.autosave;
      if (save) enter(() => resume(save, false));
    },
    pick: (index) => ui.pick(index),
    answer: (name) => ui.answer(name),
    skip: () => director.skip(),
    advance: () => advanceOrFinish(),
    openMenu,
    closeMenu,
    openPanel,
    save: (slot) => void saveTo(slot),
    load: (slot) => {
      // The list on screen already holds the save, so there is nothing to wait for.
      const save = view.slots.find((entry) => entry.slot === slot)?.save;
      if (!save) return;
      if (view.screen === "game") void resume(save, true).then(closeMenu, fail);
      else enter(() => resume(save, true));
    },
    back: () => {
      director.back();
      closeMenu();
    },
    playAgain: () => ui.playAgain(),
    toTitle: () => void toTitle().catch(fail),
    gameDone: (outcome) => ui.gameDone(outcome),
    dev: (open) => {
      // Everything a jump changed is in memory only, so loading the page again brings the real game back.
      if (!open) return sandbox.on ? location.reload() : void (view.dev.open = false);
      void (async () => {
        if (!(await checkLock())) return;
        if (view.screen === "game") await toTitle();
        view.dev.open = true;
      })().catch(fail);
    },
    keepNothing,
    jump: (to) => enter(async () => {
      view.dev.open = false;
      await keepNothing();
      await resume({ ...saveFile(to), playMs: 0 }, false);
    }),
    arcade: (open) => {
      if (open === view.arcade) return;
      view.arcade = open;
      gameMusic(open ? config.arcadeMusic : null);
    },
    changeSettings,
    // Closing the window must not cut off an autosave that is still being written.
    quit: () => void autoWrites.catch(() => undefined).then(() => quit()),
  };

  // --- music while a minigame or the Minigames page is up -----------------

  /** What each minigame (or the Minigames page) took over from, and what it set, newest last. */
  const takenOver: { before: { music: string; ambience: string }; set: { music: string; ambience: string } }[] = [];

  /**
   * A minigame's own track takes over the music and quiets the ambience; null gives back what played before. A
   * channel the story has changed in the meantime is left alone.
   */
  function gameMusic(name: string | null, next = false): void {
    if (next) {
      // The next level's track, crossfaded; one not in the game yet leaves the current one playing.
      const last = takenOver[takenOver.length - 1];
      if (!last || !name || name === "none" || !media.sound("music", name)) return;
      sound.play("music", name, 2);
      last.set.music = sound.current("music");
      return;
    }
    if (name === null) {
      const last = takenOver.pop();
      if (!last) return;
      for (const kind of ["music", "ambience"] as const) {
        if (sound.current(kind) === last.set[kind]) sound.play(kind, last.before[kind], 1);
      }
      return;
    }
    const before = { music: sound.current("music"), ambience: sound.current("ambience") };
    if (name) {
      sound.play("music", name === "none" ? "" : name, 1);
      sound.play("ambience", "", 1);
    }
    takenOver.push({ before, set: { music: sound.current("music"), ambience: sound.current("ambience") } });
  }

  // --- reading: finish the typing, auto mode, skip mode -------------------

  /** A click or key first finishes a line that is still typing; the next one moves on. */
  function advanceOrFinish(): void {
    if (view.revealing) view.revealNow++;
    else director.advance();
  }

  /** Auto mode waits long enough to read the line; skip mode passes read lines quickly. */
  function startReadingLoop(): void {
    let current: typeof view.line = null;
    let shownAt = 0;
    let typedAt = 0;
    setInterval(() => {
      const now = performance.now();
      if (view.line !== current) {
        current = view.line;
        shownAt = now;
      }
      if (view.revealing) typedAt = now;
      const playing = view.screen === "game" && !view.paused && !view.hidden && !view.ask;
      if (!playing) return;
      if (view.choices.length > 0 || view.ended) {
        view.skipping = false; // skip stops at a choice; auto just waits there
        return;
      }
      sound.quiet = view.skipping;
      if (!view.line || !view.advanceable) return;
      if (view.skipping) {
        if (!view.line.read) {
          view.skipping = false;
          ui.toast("New text");
          return;
        }
        if (view.revealing) view.revealNow++;
        else if (now - shownAt >= 60) director.advance();
        return;
      }
      if (view.auto && !view.revealing) {
        // A spoken line is heard to its end, then a short beat; an unspoken one (all of Logan's) waits long enough to read.
        if (sound.speaking()) return;
        const spoken = sound.voiceEndedAt > shownAt;
        const wait = spoken ? 700 * settings.autoSpeed : Math.max(2200, 1100 + 40 * view.line.text.length) * settings.autoSpeed;
        if (now - Math.max(spoken ? sound.voiceEndedAt : shownAt, typedAt) >= wait) director.advance();
      }
    }, 40);
  }

  // --- keys --------------------------------------------------------------

  /** Up and down arrows walk the buttons of whatever is in front. */
  function moveFocus(step: 1 | -1): void {
    const front =
      document.getElementById("menu") ?? document.getElementById("ended") ?? document.getElementById("choices");
    const buttons = [...(front?.querySelectorAll<HTMLElement>("button:not(:disabled), input[type=range]") ?? [])];
    if (buttons.length === 0) return;
    const at = buttons.indexOf(document.activeElement as HTMLElement);
    const next = at === -1 ? (step === 1 ? 0 : buttons.length - 1) : (at + step + buttons.length) % buttons.length;
    buttons[next].focus();
  }

  /**
   * The reading bar during a scene (Auto, Skip, Hide, Log, Menu, top right): up reaches it from the text, left and right
   * walk along it, down goes back to the text. False when the bar isn't what the direction should move (a choice, the
   * menu, the interface hidden), so the caller does its usual thing.
   */
  function readingBar(dir: "up" | "down" | "left" | "right"): boolean {
    if (view.screen !== "game" || view.paused || view.hidden || view.ended || document.getElementById("choices")) return false;
    const bar = [...document.querySelectorAll<HTMLElement>("#quick button, #menu-button")];
    const at = bar.indexOf(document.activeElement as HTMLElement);
    if (at === -1) {
      if (dir !== "up" || bar.length === 0) return false;
      bar[0].focus();
    } else if (dir === "down") bar[at].blur();
    else if (dir !== "up") bar[Math.min(bar.length - 1, Math.max(0, at + (dir === "right" ? 1 : -1)))].focus();
    return true;
  }

  /** What a gamepad button does: mostly the same as its keyboard key. */
  function onPad(action: PadAction): void {
    audioOut.wake();
    if (view.minigame || view.arcade || view.dev.open) return; // a minigame reads the pad itself, and so does the dev page
    const press = (key: string) => onKey(new KeyboardEvent("keydown", { key }));
    const focused = document.activeElement;
    const slider = focused instanceof HTMLInputElement && focused.type === "range" ? focused : null;
    const playing = view.screen === "game" && !view.paused;

    if (view.hidden && playing) return void (view.hidden = false);
    if ((action === "up" || action === "down" || action === "left" || action === "right") && readingBar(action)) return;
    switch (action) {
      case "up":
      case "down":
        return moveFocus(action === "down" ? 1 : -1);
      case "left":
      case "right": {
        const step = action === "right" ? 1 : -1;
        if (!slider) return moveFocus(step);
        slider.stepUp(step);
        slider.dispatchEvent(new Event("input", { bubbles: true }));
        return;
      }
      case "confirm":
        if (focused instanceof HTMLButtonElement && !focused.disabled && focused.closest("#menu, #choices, #ended, #quick, #menu-button")) return focused.click();
        if (playing && view.choices.length === 0 && !view.ended) {
          // A film seen before, or a pause, is cut short, as a tap on the screen does.
          return view.advanceable ? press("Enter") : director.skip();
        }
        return moveFocus(1); // nothing focused on a menu or at a choice: start at the first button
      case "back":
        if (view.panel || view.paused) press("Escape");
        return;
      case "menu":
        return press("Escape");
      case "auto":
        return press("a");
      case "hide":
        return press("h");
      case "history":
        return press("l");
      case "skip":
        return press("s");
      case "skipHoldStart":
      case "skipHoldEnd":
        if (playing) view.skipping = action === "skipHoldStart";
        if (playing) view.auto = false;
        return;
    }
  }

  async function quickLoad(): Promise<void> {
    const save = await store.readSlot(QUICK_SLOT);
    if (!save) return ui.toast("No quick save yet");
    await resume(save, true);
    closeMenu();
  }

  function onKey(event: KeyboardEvent): void {
    if (!fromKeyboard(event)) return; // the gamepad already sent this press
    const padKey = padKeyAction(event); // an Xbox controller that reaches the page only as keys
    if (padKey) {
      event.preventDefault(); // B would otherwise take the browser back a page
      if (!event.repeat || ["up", "down", "left", "right"].includes(padKey)) onPad(padKey);
      return;
    }
    if (view.minigame || view.arcade || view.dev.open) return; // a minigame reads the keys itself
    const typing = event.target instanceof HTMLInputElement;
    const onButton = event.target instanceof HTMLButtonElement;
    const playing = view.screen === "game" && !view.paused;
    const key = event.key;

    // While a name is being typed, letters, digits and the space bar are text.
    const writing = typing && (event.target as HTMLInputElement).type === "text";
    if (writing && !["Escape", "F5", "F9"].includes(key)) return;

    // With the interface hidden, any key just brings it back.
    if (view.hidden && playing) {
      event.preventDefault();
      view.hidden = false;
      return;
    }
    if (key === "Control" && playing && !event.repeat) {
      view.skipping = true; // held: skip read text until it is let go
      view.auto = false;
      return;
    }

    if (key === "ArrowDown" || key === "ArrowUp") {
      if (typing) return;
      event.preventDefault();
      if (!readingBar(key === "ArrowUp" ? "up" : "down")) moveFocus(key === "ArrowDown" ? 1 : -1);
    } else if ((key === "ArrowLeft" || key === "ArrowRight") && !typing && readingBar(key === "ArrowLeft" ? "left" : "right")) {
      event.preventDefault();
    } else if (key === "Escape") {
      if (view.panel) openPanel(null);
      else if (view.paused) closeMenu();
      else openMenu();
    } else if (key === "F5" && view.screen === "game") {
      event.preventDefault(); // otherwise the page reloads
      void saveTo(QUICK_SLOT);
    } else if (key === "F9" && view.screen === "game") {
      event.preventDefault();
      void quickLoad().catch(fail);
    } else if (key.toLowerCase() === "f" && !typing) {
      changeSettings({ fullscreen: !settings.fullscreen });
    } else if (key.toLowerCase() === "d" && !typing) {
      changeSettings({ debug: !settings.debug });
    } else if (playing && key.toLowerCase() === "a" && !typing) {
      view.auto = !view.auto;
      view.skipping = false;
      ui.toast(view.auto ? "Auto on" : "Auto off");
    } else if (playing && key.toLowerCase() === "s" && !typing) {
      view.skipping = !view.skipping;
      view.auto = false;
    } else if (playing && key.toLowerCase() === "h" && !typing) {
      view.hidden = true;
    } else if (playing && key.toLowerCase() === "l" && !typing) {
      openMenu();
      openPanel("history");
    } else if (playing && key >= "1" && key <= "9") {
      ui.pick(Number(key) - 1);
    } else if (playing && (key === " " || key === "Enter") && !onButton && !typing) {
      event.preventDefault();
      if (view.advanceable) advanceOrFinish();
      else if (key === " ") director.skip();
    }
  }

  // --- start-up ----------------------------------------------------------

  async function boot(): Promise<void> {
    view.title = config.title;
    view.canQuit = canQuit;
    await initAssets();

    pool = new ClipPool(document.getElementById("videos")!, {
      size: config.poolSize,
      audioFadeMs: config.audioFadeMs,
      joinLeadMs: 0,
      urlFor: (clip) => {
        const { setup, file } = clips.file(clip);
        return assetUrl(`clips/${setup}/${file}`);
      },
      crossOrigin: assetsAreCrossOrigin(), // lets save thumbnails be taken in the packaged app
    });
    ui = new StageUI(pool, () => [
      ["format", clips.format()],
      ["saves", storage.kind],
      ["sound", sound.describe()],
    ]);
    ui.roomLoop = (name) => {
      if (!clips.has(name)) return null;
      const { setup, file } = clips.file(name);
      return assetUrl(`clips/${setup}/${file}`);
    };

    const [stored, persistent, autosave] = await Promise.all([
      store.readSettings(),
      store.readPersistent(),
      store.readSlot(AUTO_SLOT),
    ]);
    for (const clip of persistent.seenClips) seen.add(clip);
    for (const id of persistent.readLines) read.add(id);
    Object.assign(unlocks, persistent.unlocks);
    Object.assign(names, persistent.names);
    games = readMemory(persistent.minigames);
    view.hasGames = games.reached.length > 0;
    ui.remembered = names;
    // A browser only goes fullscreen from a click, so there the setting starts off.
    settings = { ...stored, fullscreen: canQuit && stored.fullscreen };
    applySettings();
    if (settings.fullscreen) void setFullscreen(true).then(syncFullscreen);
    document.addEventListener("fullscreenchange", () => void isFullscreen().then(syncFullscreen));

    const story = new Story(storyJson);
    // Lets the script ask what earlier playthroughs unlocked:
    //   EXTERNAL unlocked(id)   ...   { unlocked("first_coffee"): ... }
    story.BindExternalFunction("unlocked", (id: string) => id in unlocks, true);
    // Lets the script ask whether a picture is in the game: EXTERNAL has_picture(name)
    story.BindExternalFunction("has_picture", (name: string) => media.image(name) !== null, true);
    director = new Director(story, storyCast, clips, media, pool, sound, ui, config);
    director.seen = seen;
    director.onSeen = writePersistent;
    director.onCheckpoint = (checkpoint) => queueAutosave(checkpoint);
    director.onUnlock = (id, title) => {
      if (id in unlocks) return;
      unlocks[id] = title;
      writePersistent();
      ui.toast(`Unlocked: ${title}`);
    };
    director.nameVariables = storyNames.map(({ variable }) => variable);
    director.onNamed = (variable, name) => {
      names[variable] = name;
      writePersistent();
    };
    ui.speakers = () => director.names();
    ui.cast = () => Object.entries(storyCast).map(([who, entry]) => ({ who, name: entry.name, colour: entry.colour ?? "" }));
    ui.readLine = (id) => {
      if (sandbox.on || read.has(id)) return true; // dev mode skips anything
      read.add(id);
      writePersistent();
      return false;
    };
    ui.player = () => director.nameOf(playerVariable);
    // A game the story reaches opens on the Minigames page.
    const reach = ui.minigame.bind(ui);
    ui.minigame = (id, onDone) => {
      if (!gameById(id)) {
        console.warn(`[story] "# game: ${id}" is not a minigame the game knows (src/minigames/registry.ts); skipped.`);
        return onDone({ cleared: true, stars: 0 });
      }
      if (!games.reached.includes(id)) {
        games.reached.push(id);
        view.hasGames = true;
        writePersistent();
      }
      reach(id, onDone);
    };
    director.onError = fail;
    // Lets browser tests look inside: window.__director
    if (import.meta.env.DEV) Object.assign(window, { __director: director, __view: view, __actions: actions });

    if (import.meta.env.VITE_CLIPS_IN_MEMORY) {
      const paths = clips.allFiles().map(({ setup, file }) => `clips/${setup}/${file}`);
      await loadIntoMemory(paths, (done, total) => {
        view.loading = `Loading clips ${done} of ${total}`;
      });
    }

    const any = clips.allFiles()[0];
    anyClip = any ? `${any.setup}/${any.file.replace(/\.[^.]+$/, "")}` : "";

    if (config.titleClip && clips.has(config.titleClip)) {
      const clip = clips.file(config.titleClip);
      view.titleClip = assetUrl(`clips/${clip.setup}/${clip.file}`);
    }
    const picture = config.titleImage && media.image(config.titleImage);
    view.titleImage = picture ? assetUrl(picture) : null;
    const logo = config.titleLogo && media.image(config.titleLogo);
    view.titleLogo = logo ? assetUrl(logo) : null;
    view.autosave = autosave;
    view.unlocks = unlockList();
    sound.play("music", config.titleMusic);
    window.addEventListener("keydown", onKey);
    watchGamepads(onPad);
    window.addEventListener("keyup", (event) => {
      if (event.key === "Control") view.skipping = false;
    });
    window.addEventListener("blur", () => {
      view.skipping = false; // a Ctrl held while the window lost focus never sends its keyup
    });
    // The lid shut or another app in front: the story waits under the pause menu (sound is held off by audioOut).
    document.addEventListener("visibilitychange", () => {
      if (document.hidden && view.screen === "game" && !view.minigame) openMenu();
      if (!document.hidden) void checkLock(); // back from Sparks Lock, perhaps
    });
    startReadingLoop();
    view.screen = "title";
    void checkLock();
  }

  /** What the minigames need from the game: pictures, a place to keep stars, and the effects volume. */
  const minigameHost = {
    imageUrl: (name: string) => {
      const path = media.image(name);
      return path ? assetUrl(path) : null;
    },
    records: () => recordsOf(games, writePersistent),
    memory: () => games,
    save: writePersistent,
    volume: () => settings.effectsVolume,
    soundUrl: (name: string) => {
      const path = name.startsWith("voice/") ? media.sound("voice", name.slice(6)) : media.sound("sfx", name);
      return path ? assetUrl(path) : null;
    },
    voiceVolume: () => settings.voiceVolume,
    touchButtons: () => settings.touchButtons,
    music: gameMusic,
    atlas: () => (atlas ??= new Atlas(storyJson, storyCast, media, storyNames.map(({ variable }) => variable), (id) => id in unlocks, config)),
  };

  return { actions, boot, minigameHost };
}
