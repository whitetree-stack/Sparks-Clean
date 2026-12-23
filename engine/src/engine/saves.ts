// Save slots, settings and the "seen" record: what they contain and how they
// are read and written. Three kinds of data, kept apart on purpose:
//
//   slot-*.json      one position in one playthrough
//   settings.json    volume, text size: applies to the whole install
//   persistent.json  what the player has seen, shared by every save

import type { Storage } from "../shell/storage";

/** Bump when the shape of a save changes; a save from a newer version is left alone. */
export const SAVE_VERSION = 2;

/** A character on screen: who, in which outfit, with which face, and which way they look ("# look:"). */
export interface Member {
  who: string;
  outfit: string;
  face: string;
  /** Set by "# look:"; absent, they face the middle of the picture (sprites.mjs: mirrored). Added in save version 2. */
  look?: "left" | "right";
}

/** What the story has put on screen: the place, the time of day, a full picture if one is up, and who is there. */
export interface Scene {
  room: string;
  time: string;
  /** A full picture covering the room ("# picture:"), or "". */
  picture: string;
  cast: Member[];
  /** What each character last wore, so they come back in it. */
  wardrobe: Record<string, string>;
}

/** A point in the story the game can return to: a choice, the line after a minigame, or the very start. */
export interface Checkpoint {
  /** Ink's own record of the story: position, variables, what has been visited. */
  ink: string;
  /** The knot it belongs to. If the script has changed so much that `ink` no longer loads, the story restarts from this knot. */
  knot: string;
  /** The last line spoken before this point, shown in the slot list. */
  label: string;
  /** Tracks playing at this point, by name; "" for none. */
  music: string;
  ambience: string;
  scene: Scene;
}

export interface SaveFile extends Checkpoint {
  version: number;
  /** ISO date and time. */
  savedAt: string;
  /** Time played, in milliseconds. */
  playMs: number;
  /** Small JPEG data URL, or null if no picture could be taken. */
  thumbnail: string | null;
  /** The game the save belongs to (the title in src/config.ts when it was made). */
  game: string;
}

export interface Settings {
  /** Volume of the clips' own sound, 0 to 1. */
  clipVolume: number;
  musicVolume: number;
  ambienceVolume: number;
  /** Sound effects: the story's "# sound:" and the minigames' sounds. */
  effectsVolume: number;
  /** The voiced lines, in the story and the minigames. */
  voiceVolume: number;
  /** 1 is normal size. */
  subtitleScale: number;
  fullscreen: boolean;
  /** Show the debug display. */
  debug: boolean;
  /** Milliseconds per letter as a line types itself out; 0 shows it at once. */
  textSpeed: number;
  /** How long auto mode waits after a line, as a multiple of the normal wait. */
  autoSpeed: number;
  /** The minigames' on-screen pad on a touch screen. Off: the game is played with a controller. */
  touchButtons: boolean;
}

export interface Persistent {
  /** Clips played to the end at least once. Seen clips can be skipped. */
  seenClips: string[];
  /** What the script has unlocked, by id, with the title it gave. */
  unlocks: Record<string, string>;
  /** The name last given for each name the script asks for, offered again next time. */
  names: Record<string, string>;
  /** Line ids read at least once, in any playthrough. Skip mode only skips these. */
  readLines: string[];
  /** Minigame stars, shards and easy mode (src/minigames/framework/records.ts), checked when read. */
  minigames?: unknown;
}

export const AUTO_SLOT = "auto";
export const QUICK_SLOT = "quick";
/** The game that was under way when "New game" was last pressed, so a stray press can be undone from Load. */
export const KEPT_SLOT = "before-new-game";
export const MANUAL_SLOTS = ["1", "2", "3", "4", "5", "6"];

export const DEFAULT_SETTINGS: Settings = {
  clipVolume: 1,
  musicVolume: 0.7,
  ambienceVolume: 0.7,
  effectsVolume: 0.8,
  voiceVolume: 1,
  subtitleScale: 1,
  fullscreen: false,
  debug: import.meta.env.DEV,
  textSpeed: 22,
  autoSpeed: 1,
  touchButtons: false,
};

export class SaveStore {
  /** @param game the game these saves belong to; a save of another game is never loaded or replaced */
  constructor(private storage: Storage, private game: string) {}

  async readSlot(slot: string): Promise<SaveFile | null> {
    return (await this.inspectSlot(slot)).save;
  }

  /**
   * Read a slot and say why it is unusable, if it is: `newer` (written by a newer version) or `foreign` (another
   * game's), so it is not mistaken for an empty slot and saved over.
   */
  async inspectSlot(slot: string): Promise<{ save: SaveFile | null; newer: boolean; foreign: "" | "game" }> {
    const save = await this.readJson<SaveFile>(`slot-${slot}.json`);
    if (!save) return { save: null, newer: false, foreign: "" };
    if (typeof save.version === "number" && save.version > SAVE_VERSION) return { save: null, newer: true, foreign: "" };
    if (save.game !== this.game) return { save: null, newer: false, foreign: "game" };
    if (typeof save.ink !== "string" || !save.scene) {
      console.warn(`[saves] Slot ${slot} cannot be read and was ignored.`);
      return { save: null, newer: false, foreign: "" };
    }
    return { save, newer: false, foreign: "" };
  }

  /**
   * Before a slot the game writes by itself (the autosave) is replaced: if it
   * holds a save from a newer version, keep a copy beside it first.
   */
  async preserveNewer(slot: string): Promise<void> {
    const text = await this.storage.read(`slot-${slot}.json`);
    if (text === null) return;
    let version: unknown;
    try { version = (JSON.parse(text) as { version?: unknown }).version; } catch { return; }
    if (typeof version === "number" && version > SAVE_VERSION) await this.storage.write(`slot-${slot}.newer-v${version}.json`, text);
    // The same care for a save this build will not load for another reason.
    else if ((await this.inspectSlot(slot)).foreign) await this.storage.write(`slot-${slot}.kept.json`, text);
  }

  writeSlot(slot: string, save: SaveFile): Promise<void> {
    return this.storage.write(`slot-${slot}.json`, JSON.stringify(save));
  }

  /** Every slot, in menu order, with null for the empty ones; `newer` and `foreign` mark one this build must not touch. */
  async listSlots(): Promise<{ slot: string; save: SaveFile | null; newer: boolean; foreign: "" | "game" }[]> {
    const slots = [AUTO_SLOT, KEPT_SLOT, QUICK_SLOT, ...MANUAL_SLOTS];
    return Promise.all(slots.map(async (slot) => ({ slot, ...(await this.inspectSlot(slot)) })));
  }

  async readSettings(): Promise<Settings> {
    return { ...DEFAULT_SETTINGS, ...(await this.readJson<Partial<Settings>>("settings.json")) };
  }

  writeSettings(settings: Settings): Promise<void> {
    return this.storage.write("settings.json", JSON.stringify(settings));
  }

  async readPersistent(): Promise<Persistent> {
    const stored = await this.readJson<Partial<Persistent>>("persistent.json");
    return {
      seenClips: Array.isArray(stored?.seenClips) ? stored.seenClips : [],
      unlocks: stored?.unlocks && typeof stored.unlocks === "object" ? stored.unlocks : {},
      names: stored?.names && typeof stored.names === "object" ? stored.names : {},
      readLines: Array.isArray(stored?.readLines) ? stored.readLines.filter((id) => typeof id === "string") : [],
      minigames: stored?.minigames ?? null,
    };
  }

  writePersistent(persistent: Persistent): Promise<void> {
    return this.storage.write("persistent.json", JSON.stringify(persistent));
  }

  /** Missing or damaged files read as null instead of stopping the game. */
  private async readJson<T>(name: string): Promise<T | null> {
    try {
      const text = await this.storage.read(name);
      return text === null ? null : (JSON.parse(text) as T);
    } catch (error) {
      console.warn(`[saves] Could not read ${name}:`, error);
      return null;
    }
  }
}
