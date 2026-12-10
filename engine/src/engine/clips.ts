// Knows which clip files exist. A clip is named "<setup>/<name>". The setup is
// a folder under assets/clips, at any depth ("story"), and the
// name is the file name without its extension.

export class ClipLibrary {
  /** setup -> clip name -> file name */
  private setups = new Map<string, Map<string, string>>();

  /**
   * @param manifest   setup folder -> file names, from the build
   * @param preferWebm when a clip exists as both .webm and .mp4, which one to use
   */
  constructor(manifest: Record<string, string[]>, preferWebm: boolean) {
    for (const [setup, files] of Object.entries(manifest)) {
      const byName = new Map<string, string>();
      for (const file of files) {
        const name = file.replace(/\.[^.]+$/, "");
        const isWebm = /\.webm$/i.test(file);
        if (!byName.has(name) || isWebm === preferWebm) byName.set(name, file);
      }
      this.setups.set(setup, byName);
    }
  }

  has(clip: string): boolean {
    const [setup, name] = split(clip);
    return this.setups.get(setup)?.has(name) ?? false;
  }

  /** Every clip in the setup whose file name starts with idle_. */
  idles(setup: string): string[] {
    const names = [...(this.setups.get(setup)?.keys() ?? [])];
    return names.filter((name) => name.startsWith("idle_")).map((name) => `${setup}/${name}`);
  }

  /** Setup folder and file name for a clip, for building its URL. */
  file(clip: string): { setup: string; file: string } {
    const [setup, name] = split(clip);
    const file = this.setups.get(setup)?.get(name);
    if (!file) throw new Error(`No clip file for "${clip}"`);
    return { setup, file };
  }

  /** File extension of the clips in use, for the debug display. */
  format(): string {
    for (const byName of this.setups.values()) {
      for (const file of byName.values()) return file.split(".").pop() ?? "";
    }
    return "none";
  }

  /** Every file the library would play, as { setup, file } pairs. */
  allFiles(): { setup: string; file: string }[] {
    const out: { setup: string; file: string }[] = [];
    for (const [setup, byName] of this.setups) {
      for (const file of byName.values()) out.push({ setup, file });
    }
    return out;
  }
}

function split(clip: string): [string, string] {
  const slash = clip.lastIndexOf("/");
  return [clip.slice(0, slash), clip.slice(slash + 1)];
}
