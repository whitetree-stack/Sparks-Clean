// Builds the game as a private website, to play in a browser on a TV (Edge on an Xbox, with its controller), and
// puts it on Cloudflare Pages (free):
//
//   npm run site                 build into release-site/ and check it
//   npm run site -- --deploy     build, then upload (the first time, `npx wrangler login` opens a browser to sign in)
//   npm run site -- --skip-build --deploy    upload the last build again
//   npm run site -- --itch       build for itch.io instead: release-site/itch.zip to upload as an HTML5 game
//                                (itch takes at most 1,000 files and 500 MB; its own page password keeps it private)
//
// release-site/
//     public/                  the game: index.html, the code, and every picture and sound from assets/
//     functions/_middleware.js the password in front of it (tools/site/_middleware.js)
//     project.txt              the Cloudflare project's name, made up once at random so the address can't be guessed
//
// The address is https://<project>.pages.dev. Set the password once (it is asked for, never written to a file):
//   cd release-site && npx wrangler pages secret put SITE_PASSWORD --project-name <project>
// Without one, anyone with the address can play. SPARKS_SITE_PROJECT=<name> picks the project name instead.

import { spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { ROOT, STORY_DIR, STORY_MAIN, compileStory } from "./lib/story.mjs";

const OUT = join(ROOT, "release-site");
const PUBLIC = join(OUT, "public");
const flags = new Set(process.argv.slice(2));
const itch = flags.has("--itch");
const onWindows = process.platform === "win32";

function run(command, args, { cwd = ROOT, env = {}, allowFail = false } = {}) {
  console.log(`\n> ${command} ${args.join(" ")}`);
  const result = spawnSync(command, args, { cwd, stdio: "inherit", env: { ...process.env, ...env }, shell: onWindows });
  if (result.error?.code === "ENOENT") throw new Error(`"${command}" was not found. Is it installed?`);
  if (result.status !== 0 && !allowFail) throw new Error(`${command} ${args.join(" ")} failed`);
  return result.status ?? 1;
}

mkdirSync(OUT, { recursive: true });

// 1. The web build, with every asset beside it.
if (!flags.has("--skip-build")) {
  const { warnings } = compileStory(STORY_DIR, STORY_MAIN);
  for (const warning of warnings) console.warn(`[ink] ${warning}`);
  // itch.io serves the game from a folder of its own, so every address must be relative there.
  run("npx", ["vite", "build", "--base", itch ? "./" : "/", "--outDir", PUBLIC, "--emptyOutDir"], { env: { VITE_SITE: "1" } });
  // Search engines are asked to stay away (the password function says so on every file too).
  writeFileSync(join(PUBLIC, "robots.txt"), "User-agent: *\nDisallow: /\n");
}
if (!existsSync(join(PUBLIC, "index.html"))) throw new Error("No build yet: run without --skip-build.");

// 2. The password.
rmSync(join(OUT, "functions"), { recursive: true, force: true });
mkdirSync(join(OUT, "functions"));
cpSync(join(ROOT, "tools", "site", "_middleware.js"), join(OUT, "functions", "_middleware.js"));

// 3. What Cloudflare allows: 20,000 files of up to 25 MiB each.
const files = [];
const walk = (dir) => {
  for (const entry of readdirSync(dir)) {
    const path = join(dir, entry);
    if (statSync(path).isDirectory()) walk(path);
    else files.push({ path, size: statSync(path).size });
  }
};
walk(PUBLIC);
const total = files.reduce((sum, file) => sum + file.size, 0);
const tooBig = files.filter((file) => file.size > 25 * 1024 * 1024);
console.log(`\nrelease-site/public: ${files.length} files, ${(total / 1024 / 1024).toFixed(1)} MB`);
if (itch) {
  if (files.length > 1000) throw new Error(`itch.io takes at most 1,000 files in an HTML5 game; this has ${files.length}.`);
  if (total > 500 * 1024 * 1024) throw new Error("itch.io takes at most 500 MB in an HTML5 game.");
} else {
  if (files.length > 20_000) throw new Error("Cloudflare Pages takes at most 20,000 files.");
  if (tooBig.length) throw new Error(`Over Cloudflare's 25 MiB a file: ${tooBig.map((file) => file.path).join(", ")}`);
}

// 4. A last look for anything that could identify you.
const clean = run("node", ["tools/privacy-check.mjs", PUBLIC], { allowFail: true }) === 0;
if (!clean) {
  console.log("\nThe privacy check above found something. Sort that out before uploading.");
  process.exit(1);
}

if (itch) {
  // Pictures and sound are compressed already; storing them is as small and much quicker.
  const zip = join(OUT, "itch.zip");
  rmSync(zip, { force: true });
  if (onWindows) run("powershell", ["-NoProfile", "-Command", `Compress-Archive -Path '${PUBLIC}\\*' -DestinationPath '${zip}'`]);
  else run("zip", ["-qr", "-1", zip, "."], { cwd: PUBLIC });
  console.log(`
Built release-site/itch.zip. On itch.io: Upload new project, Kind of project "HTML", upload the zip and tick
"This file will be played in the browser". Viewport 1920 x 1080, tick "Click to launch in fullscreen" and
"Fullscreen button". Under Visibility, choose Restricted and set a password.`);
  process.exit(0);
}

// 5. The project's name: random once, then kept.
const nameFile = join(OUT, "project.txt");
let project = process.env.SPARKS_SITE_PROJECT?.trim();
if (!project && existsSync(nameFile)) project = readFileSync(nameFile, "utf8").trim();
if (!project) {
  project = `sparks-${randomBytes(6).toString("hex")}`;
  writeFileSync(nameFile, `${project}\n`);
}

if (!flags.has("--deploy")) {
  console.log(`
Built. To put it online at https://${project}.pages.dev :
  npm run site -- --skip-build --deploy
To try it on this computer first:  npm run serve -- release-site/public`);
  process.exit(0);
}

// 6. Upload. The project is made the first time (an error saying it exists already is fine).
const wrangler = (...args) => ["--yes", "wrangler@4", ...args];
run("npx", wrangler("pages", "project", "create", project, "--production-branch", "main"), { cwd: OUT, allowFail: true });
run("npx", wrangler("pages", "deploy", "public", "--project-name", project, "--branch", "main", "--commit-dirty=true"), { cwd: OUT });
console.log(`
Online at https://${project}.pages.dev
If no password is set yet (anyone with the address can play until then):
  cd release-site
  npx wrangler pages secret put SITE_PASSWORD --project-name ${project}
then upload once more (npm run site -- --skip-build --deploy) so the password takes effect.`);
