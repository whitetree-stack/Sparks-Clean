// Talking mouths: whether the character speaking the line on screen has their mouth open right now. With a voice clip
// it follows the clip's loudness, so the mouth shuts in pauses and at the end; a line with no clip yet (Aunt Kayla's,
// until her voice is made) chatters while its words type out. Figures and still sprites both ask here.

import { view } from "./view.svelte";

/** What the sound tells us: the spoken clip's loudness (-1 when none is playing), and whether one is on its way. */
let voice: { loudness(): number; speaking(): boolean } | null = null;

/** Opens above `open`, shuts below `shut`, and holds each shape at least `hold` ms so it reads as a mouth, not a flicker. */
export const MOUTH = { open: 0.32, shut: 0.18, hold: 60 };

let isOpen = false, changedAt = 0, lineKey: unknown = null;

/** Called once by the game with its sound. */
export function listenTo(sound: { loudness(): number; speaking(): boolean }): void {
  voice = sound;
}

/** A talking rhythm for a line with no voice: about five syllables a second, unevenly. */
function chatter(now: number): boolean {
  const t = now / 1000;
  return Math.sin(t * 31) + Math.sin(t * 17.3 + 1.1) * 0.8 > 0.15;
}

/** Whether `who`'s mouth is open now. Only the speaker of the line on screen talks. */
export function mouthOpen(who: string, now = performance.now()): boolean {
  const line = view.line;
  if (!who || !line || line.who !== who || view.choices.length) return false;
  if (line !== lineKey) { lineKey = line; isOpen = false; changedAt = now; }
  const loud = voice ? voice.loudness() : -1;
  const want = loud >= 0 ? loud > (isOpen ? MOUTH.shut : MOUTH.open)
    : voice?.speaking() ? false
    : view.revealing && chatter(now);
  if (want !== isOpen && now - changedAt >= MOUTH.hold) { isOpen = want; changedAt = now; }
  return isOpen;
}
