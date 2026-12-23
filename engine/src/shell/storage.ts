// Where saves and settings are kept. In the packaged app they are files in
// the app's data folder; in a browser they go to the browser's own storage.
// Nothing else in the engine knows which.

import { isTauri } from "@tauri-apps/api/core";
import {
  BaseDirectory,
  exists,
  mkdir,
  readTextFile,
  remove,
  rename,
  writeTextFile,
} from "@tauri-apps/plugin-fs";
import { sandbox } from "./sandbox";

export interface Storage {
  /** The stored text, or null if there is none. */
  read(name: string): Promise<string | null>;
  write(name: string, text: string): Promise<void>;
  remove(name: string): Promise<void>;
  /** Shown in the debug display. */
  readonly kind: string;
}

const FOLDER = "saves";
const baseDir = BaseDirectory.AppData;

/** Files under <app data>/saves. */
const fileStorage: Storage = {
  kind: "files in the app data folder",

  async read(name) {
    const path = `${FOLDER}/${name}`;
    if (!(await exists(path, { baseDir }))) return null;
    return readTextFile(path, { baseDir });
  },

  // Written to a temporary file first, then renamed over the old one, so a
  // crash halfway through can never leave a half-written save.
  async write(name, text) {
    await mkdir(FOLDER, { baseDir, recursive: true });
    const temp = `${FOLDER}/${name}.tmp`;
    await writeTextFile(temp, text, { baseDir });
    await rename(temp, `${FOLDER}/${name}`, { oldPathBaseDir: baseDir, newPathBaseDir: baseDir });
  },

  async remove(name) {
    const path = `${FOLDER}/${name}`;
    if (await exists(path, { baseDir })) await remove(path, { baseDir });
  },
};

/**
 * The browser's localStorage, for `npm run dev` and web playtests. Some hosts
 * block it, so anything that fails falls back to memory for this visit.
 */
function browserStorage(): Storage {
  const memory = new Map<string, string>();
  const key = (name: string) => `engine/${name}`;
  let blocked = false;
  return {
    get kind() {
      return blocked ? "memory only (this page cannot store data)" : "this browser";
    },
    async read(name) {
      try {
        return localStorage.getItem(key(name)) ?? memory.get(name) ?? null;
      } catch {
        blocked = true;
        return memory.get(name) ?? null;
      }
    },
    async write(name, text) {
      memory.set(name, text);
      try {
        localStorage.setItem(key(name), text);
      } catch {
        blocked = true;
      }
    },
    async remove(name) {
      memory.delete(name);
      try {
        localStorage.removeItem(key(name));
      } catch {
        blocked = true;
      }
    },
  };
}

/** The real storage until the sandbox is on; from then on writes go to memory only (sandbox.ts). */
function guarded(real: Storage): Storage {
  /** What has been written since, null for removed. */
  const held = new Map<string, string | null>();
  return {
    get kind() {
      return sandbox.on ? "nowhere (dev mode)" : real.kind;
    },
    read: async (name) => (held.has(name) ? held.get(name)! : real.read(name)),
    async write(name, text) {
      if (sandbox.on) held.set(name, text);
      else await real.write(name, text);
    },
    async remove(name) {
      if (sandbox.on) held.set(name, null);
      else await real.remove(name);
    },
  };
}

export const storage: Storage = guarded(isTauri() ? fileStorage : browserStorage());
