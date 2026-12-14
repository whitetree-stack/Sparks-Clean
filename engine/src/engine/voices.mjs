// Which recorded voice clip belongs to a line of the script. Shared by the game (src/engine/director.ts), the
// minigames (Hold the Light's family shouts) and the voice sheet tool (tools/voice-sheet.mjs), so a clip made from
// the sheet is always found by the game.
//
// A clip is named <speaker>_<first 8 hex digits of the SHA-1 of the line>, where the line is exactly as ink prints
// it ("Pipwick: Oh dear heavens!", tags and comments left out) and the speaker is the cast id, or "narrator" for a
// line no character says. If the words of a line change, so does its name, and only that clip needs making again.

/** SHA-1 of a string's UTF-8 bytes, in hex. Written out here because crypto.subtle is missing outside https pages. */
export function sha1(text) {
  const bytes = new TextEncoder().encode(text);
  const words = new Uint32Array((((bytes.length + 8) >> 6) + 1) * 16);
  for (let i = 0; i < bytes.length; i++) words[i >> 2] |= bytes[i] << (24 - (i % 4) * 8);
  words[bytes.length >> 2] |= 0x80 << (24 - (bytes.length % 4) * 8);
  words[words.length - 1] = bytes.length * 8;
  let a = 0x67452301, b = 0xefcdab89, c = 0x98badcfe, d = 0x10325476, e = 0xc3d2e1f0;
  const w = new Uint32Array(80);
  for (let block = 0; block < words.length; block += 16) {
    for (let i = 0; i < 16; i++) w[i] = words[block + i];
    for (let i = 16; i < 80; i++) {
      const x = w[i - 3] ^ w[i - 8] ^ w[i - 14] ^ w[i - 16];
      w[i] = (x << 1) | (x >>> 31);
    }
    let [A, B, C, D, E] = [a, b, c, d, e];
    for (let i = 0; i < 80; i++) {
      const f = i < 20 ? (B & C) | (~B & D) : i < 40 ? B ^ C ^ D : i < 60 ? (B & C) | (B & D) | (C & D) : B ^ C ^ D;
      const k = i < 20 ? 0x5a827999 : i < 40 ? 0x6ed9eba1 : i < 60 ? 0x8f1bbcdc : 0xca62c1d6;
      const t = (((A << 5) | (A >>> 27)) + f + E + k + w[i]) >>> 0;
      E = D;
      D = C;
      C = (B << 30) | (B >>> 2);
      B = A;
      A = t;
    }
    a = (a + A) >>> 0;
    b = (b + B) >>> 0;
    c = (c + C) >>> 0;
    d = (d + D) >>> 0;
    e = (e + E) >>> 0;
  }
  return [a, b, c, d, e].map((n) => (n >>> 0).toString(16).padStart(8, "0")).join("");
}

/**
 * The clip's name (no extension) for a line, or "" for a line that is never voiced.
 * @param text    the line as ink prints it, trimmed
 * @param speaker the cast id of whoever says it, or "" for narration
 */
export function voiceFile(text, speaker) {
  if (!/[A-Za-z]/.test(text)) return "";
  if (UNVOICED.includes(speaker)) return "";
  return `${speaker || "narrator"}_${sha1(text).slice(0, 8)}`;
}

/** Cast ids whose lines have no clips. Everyone is voiced, Tristan and Henry included (Ryan, 2026-12-14). */
export const UNVOICED = [];
