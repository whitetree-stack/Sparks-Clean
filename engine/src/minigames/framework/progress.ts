// How far a game's place has been brought back to life (its lantern, its thaw), from 0 to 1.

/**
 * The story's levels share one lantern: each lights its part of it, so it is full after the last. The extra levels on
 * the Minigames page light the whole of it, each by itself.
 */
export function restored(level: number, storyLevels: number, done: number): number {
  const part = Math.min(1, Math.max(0, done));
  return level < storyLevels ? (level + part) / storyLevels : part;
}
