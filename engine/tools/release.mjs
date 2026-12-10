// Builds the Windows game into a folder that is ready to upload:
//
//   release/windows/<Game Name>/
//       <Game Name>.exe
//       assets/                    clips, sound, stills
//       THIRD-PARTY-LICENSES.txt
//
//   npm run release                  build, assemble, check
//   npm run release -- --skip-build  reassemble from the last build (after changing only assets)
//
// Works on Windows (needs Rust and the Microsoft C++ Build Tools) and on
// Linux (needs Rust, clang, lld and cargo-xwin; it cross-compiles).
//
// The build keeps this computer's folders out of the program: without that,
// a Rust program carries paths such as C:\Users\<you>\.cargo\... inside it.

import { spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { ASSET_DIR, ROOT, compileStory } from "./lib/story.mjs";

const WINDOWS = "x86_64-pc-windows-msvc";
const onWindows = process.platform === "win32";
const flags = new Set(process.argv.slice(2));
const conf = JSON.parse(readFileSync(join(ROOT, "src-tauri", "tauri.conf.json"), "utf8"));
const name = conf.productName;

function run(command, args, env = {}) {
  console.log(`\n> ${command} ${args.join(" ")}`);
  const result = spawnSync(command, args, {
    cwd: ROOT,
    stdio: "inherit",
    env: { ...process.env, ...env },
    shell: onWindows, // npm and npx are .cmd files on Windows
  });
  if (result.error?.code === "ENOENT") throw new Error(`"${command}" was not found. Is it installed?`);
  return result.status ?? 1;
}

// 1. A script that does not compile should never reach a build.
compileStory();

// 2. The licence texts that travel with the game.
if (run("node", ["tools/licenses.mjs"]) !== 0) process.exit(1);

// 3. The program.
if (!flags.has("--skip-build")) {
  // Every folder that could name the person building is swapped for a plain
  // word wherever the compiler would otherwise write it into the program.
  const cargoHome = process.env.CARGO_HOME ?? join(homedir(), ".cargo");
  const remap = [
    [cargoHome, "cargo"],
    [process.env.RUSTUP_HOME ?? join(homedir(), ".rustup"), "rustup"],
    [ROOT, "game"],
    [homedir(), "home"],
  ].map(([from, to]) => `--remap-path-prefix=${from}=${to}`);
  const rustflags = [process.env.RUSTFLAGS, ...remap].filter(Boolean).join(" ");

  const cross = onWindows ? [] : ["--runner", "cargo-xwin", "--target", WINDOWS];
  const status = run("npx", ["tauri", "build", "--no-bundle", ...cross], { RUSTFLAGS: rustflags });
  if (status !== 0) {
    console.error("\nThe build failed; nothing was assembled. The first error above is the one to read.");
    process.exit(status);
  }
}

// 4. Put the folder together.
const built = [join(ROOT, "src-tauri", "target", WINDOWS, "release"), join(ROOT, "src-tauri", "target", "release")]
  .filter(existsSync)
  .flatMap((dir) => readdirSync(dir).filter((file) => file.endsWith(".exe")).map((file) => join(dir, file)))
  .sort((a, b) => statSync(b).mtimeMs - statSync(a).mtimeMs)[0]; // the newest, if both folders have one
if (!built) {
  console.error("No built program was found under src-tauri/target. Run without --skip-build.");
  process.exit(1);
}

const out = join(ROOT, "release", "windows", name);
rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
cpSync(built, join(out, `${name}.exe`));
cpSync(ASSET_DIR, join(out, "assets"), { recursive: true });
cpSync(join(ROOT, "THIRD-PARTY-LICENSES.txt"), join(out, "THIRD-PARTY-LICENSES.txt"));

const size = (path) => {
  const stat = statSync(path);
  return stat.isFile() ? stat.size : readdirSync(path).reduce((sum, entry) => sum + size(join(path, entry)), 0);
};
console.log(`\nAssembled release/windows/${name}/  (${(size(out) / 1024 / 1024).toFixed(1)} MB)`);

// 5. A last look for anything that could identify you.
const clean = run("node", ["tools/privacy-check.mjs", join("release", "windows")]) === 0;

console.log(`
To try it: open release/windows/${name}/ and run "${name}.exe".
To upload it to itch.io:
  butler push "release/windows/${name}" YOUR-ITCH-NAME/YOUR-GAME:windows --userversion ${conf.version}`);
if (!clean) {
  console.log("\nThe privacy check above found something. Sort that out before uploading.");
  process.exit(1);
}
