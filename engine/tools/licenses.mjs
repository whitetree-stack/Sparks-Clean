// Writes THIRD-PARTY-LICENSES.txt: the licence texts of everything that is
// built into the game. The fonts and most of the libraries ask that their
// licence travels with any copy of the program, so this file ships beside it.
//
//   npm run licenses
//
// Covers the two fonts, the JavaScript libraries that end up in the game, and
// every Rust crate the Windows program is built from. The Rust part needs
// cargo (it comes with Rust); without it that part is skipped with a note.

import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { ROOT } from "./lib/story.mjs";

const OUT = join(ROOT, "THIRD-PARTY-LICENSES.txt");
const LICENCE_FILE = /^(licen[sc]e|copying|notice|ofl)/i;
const WINDOWS = "x86_64-pc-windows-msvc";

/** Everything found, as { name, version, licence, texts: string[] }. */
const parts = [];

/** The licence texts found in a folder, longest name last so LICENSE comes before LICENSE-APACHE. */
function textsIn(folder) {
  if (!existsSync(folder)) return [];
  return readdirSync(folder)
    .filter((file) => LICENCE_FILE.test(file))
    .sort()
    .map((file) => readFileSync(join(folder, file), "utf8").replace(/\r\n/g, "\n").trim())
    .filter(Boolean);
}

// --- fonts and JavaScript libraries --------------------------------------

// What `npm run build` puts into the game: the fonts imported in src/main.ts
// and the "dependencies" in package.json. Build tools are not shipped.
const pkg = JSON.parse(readFileSync(join(ROOT, "package.json"), "utf8"));
const fonts = [...readFileSync(join(ROOT, "src", "main.ts"), "utf8").matchAll(/import "(@fontsource[^"/]*\/[^"/]+)/g)].map(
  (match) => match[1],
);
for (const name of new Set([...fonts, ...Object.keys(pkg.dependencies ?? {})])) {
  const folder = join(ROOT, "node_modules", ...name.split("/"));
  if (!existsSync(folder)) {
    console.warn(`Skipped ${name}: not installed. Run "npm install" first.`);
    continue;
  }
  const info = JSON.parse(readFileSync(join(folder, "package.json"), "utf8"));
  parts.push({ name, version: info.version, licence: info.license ?? "see text", texts: textsIn(folder) });
}

// --- Rust crates ----------------------------------------------------------

const metadata = spawnSync(
  "cargo",
  ["metadata", "--format-version", "1", "--filter-platform", WINDOWS, "--manifest-path", join(ROOT, "src-tauri", "Cargo.toml")],
  { encoding: "utf8", maxBuffer: 256 * 1024 * 1024 },
);
if (metadata.status === 0) {
  const { packages, workspace_members: ours } = JSON.parse(metadata.stdout);
  for (const crate of packages) {
    if (ours.includes(crate.id)) continue; // the game itself
    parts.push({
      name: crate.name,
      version: crate.version,
      licence: crate.license ?? "see text",
      texts: textsIn(dirname(crate.manifest_path)),
    });
  }
} else {
  console.warn("Rust crates were left out: cargo was not found or could not read the project.");
}

// --- write it out ---------------------------------------------------------

// Hundreds of crates share a handful of licence texts, so each distinct text
// is printed once, after the list of who uses it.
const byText = new Map(); // hash -> { text, users: string[] }
const noText = [];
for (const part of parts) {
  const label = `${part.name} ${part.version} (${part.licence})`;
  if (part.texts.length === 0) noText.push(label);
  for (const text of part.texts) {
    const key = createHash("sha256").update(text.replace(/\s+/g, " ")).digest("hex");
    if (!byText.has(key)) byText.set(key, { text, users: [] });
    byText.get(key).users.push(label);
  }
}

const rule = "=".repeat(78);
const out = [
  "THIRD-PARTY LICENCES",
  "",
  "This game is built with the fonts and open-source software listed below.",
  "Each is used under its own licence, reproduced here.",
  "",
];
const groups = [...byText.values()].sort((a, b) => b.users.length - a.users.length);
for (const { text, users } of groups) {
  out.push(rule, "Used by:", ...users.sort().map((user) => `  ${user}`), rule, "", text, "", "");
}
if (noText.length > 0) {
  out.push(rule, "These name their licence but include no text of it in their package:", ...noText.sort().map((n) => `  ${n}`), "");
}
writeFileSync(OUT, out.join("\n"));

console.log(`THIRD-PARTY-LICENSES.txt: ${parts.length} component(s), ${groups.length} distinct licence text(s).`);
if (noText.length > 0) console.log(`${noText.length} component(s) had no licence text in their package; they are listed by name.`);
