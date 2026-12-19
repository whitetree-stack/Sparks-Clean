// A speaker's colour deepened to an ink that reads on vellum: 58% of their colour, the rest dark brown (#1a0d05).
// Worked out here rather than with CSS color-mix(), which the Flip 2's WebView (Chrome 101) does not have.

/** The ink for a cast colour (#rgb or #rrggbb), or null to use the default (the coral ink). */
export function ink(colour: string | null | undefined): string | null {
  const m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(colour?.trim() ?? "");
  if (!m) return null;
  const hex = m[1].length === 3 ? [...m[1]].map((c) => c + c).join("") : m[1];
  const dark = [0x1a, 0x0d, 0x05];
  return "#" + [0, 1, 2].map((i) => Math.round(parseInt(hex.slice(i * 2, i * 2 + 2), 16) * 0.58 + dark[i] * 0.42).toString(16).padStart(2, "0")).join("");
}
