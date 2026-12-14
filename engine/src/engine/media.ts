// Knows which music, ambience and image files exist. Each is named in the
// script by its path inside its own folder, without the extension:
//   # music: morning            assets/audio/music/morning.ogg
//   # ambience: rain            assets/audio/ambience/rain.ogg
//   # sound: thunder            assets/audio/sfx/thunder.ogg
//   a voiced line               assets/audio/voice/<speaker>_<hash>.ogg (src/engine/voices.mjs names it)
//   pictures (rooms, sprites, full pictures) by their name under assets/images

/** The two looping channels. */
export type ChannelKind = "music" | "ambience";
export type SoundKind = ChannelKind | "sfx" | "voice";

const FOLDER = { music: "audio/music", ambience: "audio/ambience", sfx: "audio/sfx", voice: "audio/voice", images: "images" } as const;

/** Formats every browser plays. Preferred on devices that are silent on Ogg and Opus. */
const UNIVERSAL = /\.(m4a|mp3|wav)$/i;

export class MediaLibrary {
  /** kind -> name -> path under assets/ */
  private files = new Map<string, Map<string, string>>();

  /**
   * @param manifest   file paths inside each folder, from the build
   * @param preferOpen when a sound exists in two formats, pick the Ogg/Opus one
   */
  constructor(
    manifest: { music: string[]; ambience: string[]; sfx?: string[]; voice?: string[]; images: string[] },
    preferOpen: boolean,
  ) {
    for (const kind of ["music", "ambience", "sfx", "voice", "images"] as const) {
      const byName = new Map<string, string>();
      for (const file of manifest[kind] ?? []) {
        const name = file.replace(/\.[^.]+$/, "");
        const had = byName.get(name);
        if (kind === "images") {
          // A real picture always beats its placeholder drawing (.svg), whichever the build lists first.
          if (!had || had.endsWith(".svg")) byName.set(name, `${FOLDER[kind]}/${file}`);
          continue;
        }
        const open = !UNIVERSAL.test(file);
        if (!had || open === preferOpen) byName.set(name, `${FOLDER[kind]}/${file}`);
      }
      this.files.set(kind, byName);
    }
  }

  /** Path under assets/ for a music or ambience track, a sound effect or a voiced line, or null if there is no such file. */
  sound(kind: SoundKind, name: string): string | null {
    return this.files.get(kind)?.get(name) ?? null;
  }

  image(name: string): string | null {
    return this.files.get("images")?.get(name) ?? null;
  }

  /** The paths of every picture whose name starts with `prefix` ("sprites/pip_everyday_"). */
  imagesStarting(prefix: string): string[] {
    return [...(this.files.get("images") ?? [])].filter(([name]) => name.startsWith(prefix)).map(([, path]) => path);
  }
}
