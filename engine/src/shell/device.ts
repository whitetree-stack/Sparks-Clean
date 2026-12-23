// Whether this is a grown-up's device right now. On the Flip 2 the game runs inside Sparks Lock (engine/android-lock),
// and the dev page must not exist for the boys: it shows only while Android says the lock is off.

/** The address the Android app serves the game from (MainActivity.java). */
const APP = "appassets.androidplatform.net";

/**
 * True only when the Android app answers that the lock is off, or in `npm run dev`. Anything else counts as locked: an
 * older app that doesn't know the question, a failed answer, the web builds.
 */
export async function unlocked(): Promise<boolean> {
  if (import.meta.env.DEV) return true;
  if (location.host !== APP) return false;
  try {
    const answer = (await (await fetch("/device.json", { cache: "no-store" })).json()) as { locked?: unknown };
    return answer.locked === false;
  } catch {
    return false;
  }
}
