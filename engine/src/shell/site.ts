// The hosted web build (`npm run site`), played in a browser on a TV: Edge on an Xbox, with the Xbox controller.
// Nothing here runs in the packaged app, the Android app or `npm run dev`.
//
//   - Asks Edge for the controller as a gamepad, not as a mouse pointer.
//   - Keeps B (which Edge on an Xbox treats as the browser's Back) from leaving the game: a spare history entry
//     takes the Back, and a page that is being left asks first.
//   - Goes fullscreen on the first press that a browser allows it on, so the address bar is out of the picture.
//   - Asks the browser to keep the saves (localStorage) even when it is short of space.

import { padConnected } from "./gamepad";

/** True in the hosted build. */
export const isSite = Boolean(import.meta.env.VITE_SITE);

/** Edge on an Xbox says so in its user agent. */
export const onXbox = /\bXbox\b/i.test(navigator.userAgent);

const GUARD = { sparksGuard: true };

export function startSite(): void {
  if (!isSite) return;

  // Old Edge on the Xbox drove a mouse pointer with the controller unless the page asked for the gamepad; newer
  // versions ignore this, harmlessly.
  if ("gamepadInputEmulation" in navigator) {
    try {
      (navigator as Navigator & { gamepadInputEmulation: string }).gamepadInputEmulation = "gamepad";
    } catch {
      /* read-only in some versions */
    }
  }

  // Back (B on an Xbox) first steps back onto the spare entry and stays on the page; it is put back at once. A
  // browser only honours an entry made during a press, so it is (re)made on presses too.
  let guarded = false;
  const guard = () => {
    if (guarded) return;
    history.pushState(GUARD, "");
    guarded = true;
  };
  window.addEventListener("popstate", () => {
    guarded = false;
    guard();
  });

  // If Back still gets through, the browser asks before leaving (it only may once the page has been pressed).
  window.addEventListener("beforeunload", (event) => {
    event.preventDefault();
    event.returnValue = "";
  });

  // Fullscreen needs a press the browser counts as the player's: a key, click or tap. A gamepad button may not
  // count, so it is tried again on every press until it takes.
  const fullscreen = () => {
    if (document.fullscreenElement || !document.fullscreenEnabled) return;
    document.documentElement.requestFullscreen({ navigationUI: "hide" }).catch(() => {
      /* not allowed from this press; the next may be */
    });
  };

  const onPress = () => {
    guard();
    fullscreen();
  };
  window.addEventListener("keydown", onPress, { capture: true });
  window.addEventListener("pointerdown", onPress, { capture: true });
  // A controller seen through the Gamepad API: try on its presses as well (each new press, not every frame held).
  let wasDown = false;
  const poll = () => {
    let down = false;
    if (padConnected()) for (const pad of navigator.getGamepads()) if (pad?.buttons.some((b) => b.pressed)) down = true;
    if (down && !wasDown) onPress();
    wasDown = down;
    requestAnimationFrame(poll);
  };
  requestAnimationFrame(poll);

  // Saves live in this browser's storage; ask it to keep them through a clear-out.
  void navigator.storage?.persist?.().catch(() => false);

  if (onXbox) document.documentElement.classList.add("xbox");
}
