import { svelte } from "@sveltejs/vite-plugin-svelte";
import { defineConfig, type Plugin } from "vite";
import { resolve } from "node:path";
import process from "node:process";
import { ASSET_DIR, CLIP_DIR, STORY_DIR, STORY_MAIN, compileStory, listClipFiles, listMedia, readCast, scanStory } from "./tools/lib/story.mjs";

const host = process.env.TAURI_DEV_HOST;

/**
 * A module whose content is computed at build time from a folder, and
 * recomputed (with a page reload) when anything in that folder changes while
 * `npm run dev` is running.
 */
function folderModule(id: string, folder: string, content: () => string): Plugin {
  const resolved = "\0" + id;
  return {
    name: id,
    resolveId: (source) => (source === id ? resolved : undefined),
    load: (source) => (source === resolved ? `export default ${content()};` : undefined),
    configureServer(server) {
      const refresh = (file: string) => {
        if (!resolve(file).startsWith(folder)) return;
        const mod = server.moduleGraph.getModuleById(resolved);
        if (mod) server.moduleGraph.invalidateModule(mod);
        server.ws.send({ type: "full-reload" });
      };
      server.watcher.add(folder);
      for (const event of ["add", "unlink", "change"] as const) server.watcher.on(event, refresh);
    },
  };
}

/**
 * `virtual:story`: the story for this build (and anything it INCLUDEs)
 * compiled to the JSON the ink runtime reads. Mistakes in the script show as
 * an error with the line number.
 */
const inkStory = (dir: string, main: string) =>
  folderModule("virtual:story", dir, () => {
    const { json, warnings } = compileStory(dir, main);
    for (const warning of warnings) console.warn(`[ink] ${warning}`);
    return JSON.stringify(json);
  });

/**
 * `virtual:clip-manifest`: { "story": ["fireworks.webm", ...] } for
 * every folder under assets/clips, at any depth. The browser cannot list a
 * folder, so the listing is baked in here.
 */
const clipManifest = () =>
  folderModule("virtual:clip-manifest", CLIP_DIR, () => JSON.stringify(listClipFiles()));

/**
 * `virtual:media-manifest`: the music, ambience and image files under assets/.
 */
const mediaManifest = () =>
  folderModule("virtual:media-manifest", ASSET_DIR, () => JSON.stringify(listMedia()));

/**
 * `virtual:story-unlocks`: everything the script can unlock, in script order,
 * so the Extras page can show what is still to be found.
 */
const storyUnlocks = (dir: string, main: string) =>
  folderModule("virtual:story-unlocks", dir, () => {
    const found = new Map<string, string>();
    for (const { id, title } of scanStory(dir, main).unlocks) if (!found.has(id)) found.set(id, title);
    return JSON.stringify([...found].map(([id, title]) => ({ id, title })));
  });

/**
 * `virtual:story-names`: every name the script asks the player for, so the
 * game knows which ink variables hold a name.
 */
const storyNames = (dir: string, main: string) =>
  folderModule("virtual:story-names", dir, () => {
    const found = new Map<string, string>();
    for (const { variable, prompt } of scanStory(dir, main).names) if (!found.has(variable)) found.set(variable, prompt);
    return JSON.stringify([...found].map(([variable, prompt]) => ({ variable, prompt })));
  });

/** `virtual:story-cast`: the characters (story/cast.json): their names, colours and heights. */
const storyCast = (dir: string) =>
  folderModule("virtual:story-cast", dir, () => JSON.stringify(readCast()));

export default defineConfig(() => {
  const [dir, main] = [STORY_DIR, STORY_MAIN];
  return {
  plugins: [svelte(), clipManifest(), mediaManifest(), inkStory(dir, main), storyUnlocks(dir, main), storyNames(dir, main), storyCast(dir)],

  // `assets/` is served as-is in development, so a clip is at /clips/<folder>/<file>
  // and a music track at /audio/music/<file>.
  publicDir: "assets",

  build: {
    // The Retroid Pocket Flip 2's WebView is Chrome 101 and cannot be updated: JS and CSS are lowered to suit it
    // (CSS nesting is flattened, for one). Features with no lowering are avoided in the code: see CHANGE_LOG.md.
    target: "chrome101",
    cssTarget: "chrome101",
    // A packaged Tauri app loads clips from its resources folder instead (see
    // tauri.conf.json), so they must not be copied into the bundle that gets
    // inlined into the executable.
    copyPublicDir: !process.env.TAURI_ENV_PLATFORM && !process.env.MINIGAMES_PAGE && !process.env.FIGURE_PAGE && !process.env.HTL_LAB_PAGE,
    // `npm run build:minigames` / `build:figures` / `build:htl-lab`: only that preview page, for the web (its pictures are copied by hand).
    rollupOptions: process.env.MINIGAMES_PAGE ? { input: { minigames: resolve(import.meta.dirname, "minigames.html") } }
      : process.env.FIGURE_PAGE ? { input: { figures: resolve(import.meta.dirname, "figure-preview.html") } }
      : process.env.HTL_LAB_PAGE ? { input: { lab: resolve(import.meta.dirname, "htl-lab.html") } } : undefined,
    // Single-file web playtests carry the font inside the page.
    assetsInlineLimit: process.env.VITE_CLIPS_IN_MEMORY ? 200_000 : 4096,
  },

  // Options below are the stock Tauri template settings.
  clearScreen: false,
  server: {
    port: 1420,
    strictPort: true,
    host: host || false,
    hmr: host ? { protocol: "ws", host, port: 1421 } : undefined,
    watch: { ignored: ["**/src-tauri/**"] },
  },
};
});
