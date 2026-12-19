/// <reference types="vite/client" />

declare module "virtual:clip-manifest" {
  /** Clip files found in assets/clips, keyed by folder. */
  const manifest: Record<string, string[]>;
  export default manifest;
}

declare module "virtual:story" {
  /** The story compiled to ink's JSON format. */
  const story: string;
  export default story;
}

declare module "virtual:media-manifest" {
  /** Sound and picture files found under assets/, as paths inside their own folder. */
  const manifest: { music: string[]; ambience: string[]; sfx: string[]; voice: string[]; images: string[] };
  export default manifest;
}

declare module "virtual:story-unlocks" {
  /** Everything the script can unlock, in script order. */
  const unlocks: { id: string; title: string }[];
  export default unlocks;
}

declare module "virtual:story-names" {
  /** Every name the script asks the player for: the ink variable and the question. */
  const names: { variable: string; prompt: string }[];
  export default names;
}

declare module "virtual:story-cast" {
  /** The characters, by id (story/cast.json). */
  const cast: Record<string, { name: string; colour?: string; height?: number }>;
  export default cast;
}

interface ImportMetaEnv {
  /** Set to 1 for a single-file web playtest: clips are read into memory before playing. */
  readonly VITE_CLIPS_IN_MEMORY?: string;
  /** Set to 1 by `npm run site`: the hosted web build for a TV browser (src/shell/site.ts). */
  readonly VITE_SITE?: string;
}
