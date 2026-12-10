// Where the game's files come from. With storage.ts and window.ts, the only
// code that talks to Tauri; everything else asks this module for URLs.
//
// In a browser and in `tauri dev`, everything under assets/ is served by Vite.
// In a packaged app it sits in the resources folder next to the executable
// and is streamed through Tauri's asset protocol.

import { convertFileSrc, isTauri } from "@tauri-apps/api/core";
import { resolveResource, sep } from "@tauri-apps/api/path";

let packagedDir: string | null = null;
const inMemory = new Map<string, string>();

/** Call once before the first assetUrl(). */
export async function initAssets(): Promise<void> {
  if (isTauri() && import.meta.env.PROD) {
    packagedDir = await resolveResource("assets");
  }
}

/**
 * True when assets are served from a different origin than the page (the
 * packaged app). Video frames can then only be read, for save thumbnails, if
 * the video elements ask for them with CORS.
 */
export function assetsAreCrossOrigin(): boolean {
  return packagedDir !== null;
}

/** URL for a file under assets/, e.g. "clips/story/fireworks.webm". */
export function assetUrl(path: string): string {
  const held = inMemory.get(path);
  if (held) return held;
  if (packagedDir === null) return `${import.meta.env.BASE_URL}${encodeURI(path)}`;
  return convertFileSrc([packagedDir, ...path.split("/")].join(sep()));
}

/**
 * Read video files fully into memory before playing. Only for small web
 * playtests (build with VITE_CLIPS_IN_MEMORY=1), where the host may not
 * stream video.
 */
export async function loadIntoMemory(
  paths: string[],
  onProgress: (done: number, total: number) => void,
): Promise<void> {
  let done = 0;
  await Promise.all(
    paths.map(async (path) => {
      const response = await fetch(assetUrl(path));
      if (!response.ok) throw new Error(`Cannot fetch ${path} (${response.status})`);
      const type = path.toLowerCase().endsWith(".mp4") ? "video/mp4" : "video/webm";
      const blob = new Blob([await response.arrayBuffer()], { type });
      inMemory.set(path, URL.createObjectURL(blob));
      onProgress(++done, paths.length);
    }),
  );
}
