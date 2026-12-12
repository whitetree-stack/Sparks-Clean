// What the minigames keep between sittings: best stars per level, light shards found, and each brother's easy mode.
// Held as one plain object so the game can save it with the rest of what it keeps (saves.ts: Persistent).

import type { Records } from "./host.svelte";
import type { Player } from "./types";

export interface MinigameMemory {
  stars: Record<string, number[]>;
  shards: Record<string, number[]>;
  easy: Partial<Record<Player, boolean>>;
  /** Games the story has reached, so they open on the Minigames page. */
  reached: string[];
}

export const emptyMemory = (): MinigameMemory => ({ stars: {}, shards: {}, easy: {}, reached: [] });

/** Check a stored copy, keeping whatever is sound. */
export function readMemory(stored: unknown): MinigameMemory {
  const m = emptyMemory();
  if (!stored || typeof stored !== "object") return m;
  const s = stored as Partial<MinigameMemory>;
  const lists = (from: unknown) =>
    Object.fromEntries(Object.entries(from && typeof from === "object" ? from : {}).filter(([, v]) => Array.isArray(v)).map(([k, v]) => [k, (v as unknown[]).map((n) => Number(n) || 0)]));
  m.stars = lists(s.stars);
  m.shards = lists(s.shards);
  if (s.easy && typeof s.easy === "object") for (const p of ["tristan", "henry"] as const) if (typeof s.easy[p] === "boolean") m.easy[p] = s.easy[p];
  if (Array.isArray(s.reached)) m.reached = s.reached.filter((id) => typeof id === "string");
  return m;
}

/** Records over a memory object; `changed` is called after every change, to save it. */
export function recordsOf(memory: MinigameMemory, changed: () => void): Records {
  return {
    stars: (game) => memory.stars[game] ?? [],
    setStars(game, level, stars) {
      const list = (memory.stars[game] ??= []);
      if ((list[level] ?? 0) >= stars) return;
      list[level] = stars;
      changed();
    },
    shards: (game) => memory.shards[game] ?? [],
    addShard(game, level) {
      const list = (memory.shards[game] ??= []);
      if (list.includes(level)) return;
      list.push(level);
      changed();
    },
    easy: (player) => memory.easy[player] ?? false,
    setEasy(player, on) {
      memory.easy[player] = on;
      changed();
    },
  };
}
