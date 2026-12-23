// Every minigame, by the id the story uses in "# game: <id>". Add a new game here and it can be called from the
// script and played from the Minigames page.

import { bookCatch } from "./games/bookCatch";
import { climb } from "./games/climb";
import { crystalSong } from "./games/crystalSong";
import { cuckooChaos } from "./games/cuckooChaos";
import { gearFit } from "./games/gearFit";
import { holdLight } from "./games/holdLight";
import { lightBounce } from "./games/lightBounce";
import { runeMatch } from "./games/runeMatch";
import { skybridge } from "./games/skybridge";
import { vineBlaster } from "./games/vineBlaster";
import type { MinigameDef } from "./framework/types";

export const GAMES: MinigameDef<unknown>[] = [bookCatch as MinigameDef<unknown>, runeMatch as MinigameDef<unknown>, climb as MinigameDef<unknown>, vineBlaster as MinigameDef<unknown>, crystalSong as MinigameDef<unknown>, lightBounce as MinigameDef<unknown>, gearFit as MinigameDef<unknown>, cuckooChaos as MinigameDef<unknown>, skybridge as MinigameDef<unknown>, holdLight as MinigameDef<unknown>];

export function gameById(id: string): MinigameDef<unknown> | undefined {
  return GAMES.find((game) => game.id === id);
}
