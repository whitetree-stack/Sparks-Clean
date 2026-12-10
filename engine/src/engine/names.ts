// Names the player gives the characters.
//
// A name lives in an ink variable, so the script can write {variable} anywhere
// text is shown and every save carries it. The voices never say a name: the
// sound of a clip is fixed when it is made.

/** Longest name the card accepts. */
export const MAX_NAME = 20;

/**
 * Tidy what the player typed: no line breaks or control characters, single
 * spaces, and no colon, which is what separates a speaker from their line.
 * Returns "" if nothing usable is left.
 */
export function cleanName(typed: string): string {
  return [...typed.replace(/[\p{Cc}:]/gu, " ").replace(/\s+/g, " ").trim()].slice(0, MAX_NAME).join("").trim();
}

/**
 * "Pip: You're early." -> { speaker: "Pip", text: "You're early." }
 *
 * A name the player chose counts whatever it looks like. Otherwise a name is
 * one to three words starting with a capital, with no commas, so a sentence
 * that merely contains a colon is left whole.
 */
export function splitSpeaker(line: string, names: readonly string[] = []): { speaker: string; text: string } {
  for (const name of [...names].sort((a, b) => b.length - a.length)) {
    if (name && line.startsWith(`${name}: `)) return { speaker: name, text: line.slice(name.length + 2).trim() };
  }
  const said = line.match(/^(\p{Lu}[\p{L}\p{N}.'’-]*(?: [\p{L}\p{N}.'’-]+){0,2}):\s+(.+)$/su);
  return said ? { speaker: said[1], text: said[2] } : { speaker: "", text: line };
}
