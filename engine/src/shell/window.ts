// The game's window: fullscreen and quitting. In the packaged app these go
// to Tauri; in a browser, fullscreen uses the browser's own and there is
// nothing to quit.

import { isTauri } from "@tauri-apps/api/core";
import { getCurrentWindow } from "@tauri-apps/api/window";

/** True when there is a window of our own to close. */
export const canQuit = isTauri();

export async function isFullscreen(): Promise<boolean> {
  if (isTauri()) return getCurrentWindow().isFullscreen();
  return document.fullscreenElement !== null;
}

/** Resolves to the state actually reached: some hosts refuse fullscreen. */
export async function setFullscreen(on: boolean): Promise<boolean> {
  try {
    if (isTauri()) await getCurrentWindow().setFullscreen(on);
    else if (on) await document.documentElement.requestFullscreen();
    else if (document.fullscreenElement) await document.exitFullscreen();
  } catch (error) {
    console.warn("[window] Fullscreen was refused:", error);
  }
  return isFullscreen();
}

export async function quit(): Promise<void> {
  if (isTauri()) await getCurrentWindow().close();
}
