// Builds the Android game (an .apk to install on the Retroid Pocket Flip 2):
//
//   npm run apk                   web build, then put it in the app shell and sign it
//   npm run apk -- --skip-build   reuse the last web build (after changing nothing but the shell or the key)
//
// Writes release-apk/SparksOfTheBeacon.apk. Needs Java 17+ and, the first time, the internet:
//   - the app shell (engine/android, built by the "Android shell" GitHub workflow) is fetched from the newest
//     android-shell-* release with `gh`, or taken from SPARKS_SHELL=<path to an .apk>;
//   - apksig (Google's APK signer library) comes from Maven Central.
// The signing key is release-apk/sparks.p12 (or SPARKS_KEYSTORE), made on first use. Keep it: Android only installs
// an update over the game if it is signed with the same key. SPARKS_KEY_PASSWORD sets its password.

import { spawnSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { ROOT, compileStory, STORY_DIR, STORY_MAIN } from "./lib/story.mjs";

const OUT = join(ROOT, "release-apk");
const WEB = join(ROOT, "dist-android");
const APK = join(OUT, "SparksOfTheBeacon.apk");
const APKSIG = "https://repo1.maven.org/maven2/com/android/tools/build/apksig/2.3.0/apksig-2.3.0.jar";
const KEYSTORE = process.env.SPARKS_KEYSTORE ?? join(OUT, "sparks.p12");
const PASSWORD = process.env.SPARKS_KEY_PASSWORD ?? "sparks-of-the-beacon";
const REPO = "whitetree-stack/Sparks-Clean";
const skipBuild = process.argv.includes("--skip-build");
const onWindows = process.platform === "win32";

function run(command, args, opts = {}) {
  const r = spawnSync(command, args, { cwd: ROOT, stdio: opts.capture ? ["ignore", "pipe", "inherit"] : "inherit", shell: onWindows, encoding: opts.capture ? "buffer" : undefined });
  if (r.error?.code === "ENOENT") throw new Error(`"${command}" was not found. Is it installed?`);
  if (r.status !== 0) throw new Error(`${command} ${args.join(" ")} failed`);
  return r.stdout;
}

mkdirSync(OUT, { recursive: true });

// 1. The web build, with every asset beside it.
if (!skipBuild) {
  const { warnings } = compileStory(STORY_DIR, STORY_MAIN);
  for (const w of warnings) console.warn(`[ink] ${w}`);
  run("npx", ["vite", "build", "--base", "./", "--outDir", WEB, "--emptyOutDir"]);
}
if (!existsSync(join(WEB, "index.html"))) throw new Error("No web build yet: run without --skip-build.");

// 2. The app shell.
let shell = process.env.SPARKS_SHELL;
if (!shell) {
  shell = join(OUT, "shell.apk");
  if (!existsSync(shell)) {
    console.log("Fetching the app shell from the newest android-shell release...");
    const releases = JSON.parse(run("gh", ["api", `repos/${REPO}/releases?per_page=30`], { capture: true }).toString());
    const asset = releases.filter((r) => r.tag_name.startsWith("android-shell-")).flatMap((r) => r.assets).find((a) => a.name.endsWith(".apk"));
    if (!asset) throw new Error("No android-shell release yet: run the Android shell workflow on GitHub first.");
    writeFileSync(shell, run("gh", ["api", `repos/${REPO}/releases/assets/${asset.id}`, "-H", "Accept: application/octet-stream"], { capture: true }));
  }
}

// 3. The signer library and the key.
const jar = join(OUT, "apksig-2.3.0.jar");
if (!existsSync(jar)) {
  console.log("Fetching apksig...");
  const response = await fetch(APKSIG);
  if (!response.ok) throw new Error(`Cannot fetch apksig (${response.status})`);
  writeFileSync(jar, Buffer.from(await response.arrayBuffer()));
}
if (!existsSync(KEYSTORE)) {
  console.log(`Making a new signing key at ${KEYSTORE} (keep it safe: updates need the same key)`);
  run("keytool", ["-genkeypair", "-keystore", KEYSTORE, "-storetype", "PKCS12", "-storepass", PASSWORD, "-alias", "sparks",
    "-keyalg", "RSA", "-keysize", "2048", "-validity", "10000", "-dname", "CN=Sparks of the Beacon"]);
}

// 4. Pack and sign.
// apksig 2.3 looks at one of the JDK's own certificate classes, which newer Javas keep closed unless asked.
run("java", ["--add-exports", "java.base/sun.security.x509=ALL-UNNAMED", "-cp", jar, join(ROOT, "tools", "android", "Pack.java"), shell, WEB, APK, KEYSTORE, PASSWORD]);
console.log(`\n${APK} (${(statSync(APK).size / 1e6).toFixed(1)} MB)`);
