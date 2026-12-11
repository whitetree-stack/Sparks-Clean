// Every minigame, by the id the story uses in "# game: <id>". Add a new game here and it can be called from the
// script and played from the Minigames page.

import { bookCatch } from "./games/bookCatch";
import type { MinigameDef } from "./framework/types";

export const GAMES: MinigameDef<unknown>[] = [bookCatch as MinigameDef<unknown>];

export function gameById(id: string): MinigameDef<unknown> | undefined {
  return GAMES.find((game) => game.id === id);
}
