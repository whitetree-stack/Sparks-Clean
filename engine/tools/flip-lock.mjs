// Locks the Retroid Pocket Flip 2 to the game, over USB (the app is engine/android-lock; see "Locking the Flip 2" in the README):
//
//   npm run flip-lock -- check     look only: is the device ready to be locked? Changes nothing.
//   npm run flip-lock -- setup     install Sparks Lock and make it the device owner. Then choose a PIN on the device.
//   npm run flip-lock -- lock      lock again after an unlock (the PIN stays)
//   npm run flip-lock -- unlock    everything back as it was; Sparks Lock stays ready
//   npm run flip-lock -- remove    unlock, give up the device owner role and uninstall Sparks Lock
//
// The app comes from release-apk/SparksLock.apk (SPARKS_LOCK=<path> for another). Needs adb and USB debugging.

import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { ROOT } from "./lib/story.mjs";

const GAME = "com.whitetree.sparks";
const LOCK = "com.whitetree.sparks.lock";
const APK = process.env.SPARKS_LOCK ?? join(ROOT, "release-apk", "SparksLock.apk");
const command = process.argv[2] ?? "check";

function adb(...args) {
  const r = spawnSync("adb", args, { encoding: "utf8" });
  if (r.error?.code === "ENOENT") throw new Error("adb was not found. Is it installed and on the PATH?");
  return { ok: r.status === 0, text: `${r.stdout}${r.stderr}`.trim() };
}
const shell = (line) => adb("shell", line).text;

function tell(action) {
  const answer = shell(`am broadcast -n ${LOCK}/.AdbReceiver -a ${action}`);
  const data = /data="([^"]*)"/.exec(answer)?.[1];
  if (!/result=0/.test(answer) || !data) throw new Error(data ?? answer);
  console.log(data);
}

/** What stands in the way of the lock, in words. */
function problems() {
  const found = [];
  const owner = /Device Owner:[\s\S]*?package=(\S+)/.exec(shell("dumpsys device_policy"))?.[1];
  if (owner === LOCK) return found;
  if (owner) found.push(`Another app already manages this device: ${owner}.`);
  const accounts = [...shell("dumpsys account").matchAll(/Account \{name=.*?, type=([^}]+)\}/g)].map((m) => m[1]);
  if (accounts.length) found.push(`Signed-in accounts (${[...new Set(accounts)].join(", ")}): remove them in Settings > Passwords & accounts, then run this again. Android refuses the lock while there are any.`);
  const users = shell("pm list users").match(/UserInfo\{/g)?.length ?? 1;
  if (users > 1) found.push(`${users} users on the device: remove the others in Settings > System > Multiple users.`);
  if (!shell(`pm path ${GAME}`).includes("package:")) found.push("The game is not installed.");
  return found;
}

const devices = adb("devices").text.split("\n").slice(1).filter((l) => l.trim());
if (devices.length !== 1 || !devices[0].endsWith("device")) {
  console.error(devices.length ? `Expected one ready device, found:\n${devices.join("\n")}` : "No device. Plug the Flip 2 in and turn USB debugging on.");
  process.exit(1);
}

try {
  if (command === "check" || command === "setup") {
    const prop = (name) => shell(`getprop ${name}`);
    console.log(`${prop("ro.product.model")}, Android ${prop("ro.build.version.release")} (${prop("ro.build.display.id")})`);
    const found = problems();
    for (const p of found) console.log(`- ${p}`);
    if (!found.length) console.log("Ready: no factory reset needed.");
    if (command === "setup") {
      if (found.length) process.exit(1);
      if (!existsSync(APK)) throw new Error(`No ${APK}`);
      const install = adb("install", "-r", APK);
      if (!install.ok) throw new Error(install.text);
      if (!shell("dumpsys device_policy").includes(`package=${LOCK}`)) {
        const made = shell(`dpm set-device-owner ${LOCK}/.AdminReceiver`);
        if (!made.startsWith("Success")) throw new Error(made);
      }
      // Android forgets a trusted computer after 7 days without use, and could not ask again while locked.
      shell("settings put global adb_allowed_connection_time 0");
      shell(`am start -n ${LOCK}/.HomeActivity`);
      console.log("Now choose a PIN on the device and press \"Lock to the game\".");
    }
  } else if (command === "lock") tell("LOCK");
  else if (command === "unlock") tell("UNLOCK");
  else if (command === "remove") {
    tell("REMOVE");
    shell("settings delete global adb_allowed_connection_time");
    console.log(adb("uninstall", LOCK).text);
  } else throw new Error(`Unknown command "${command}": check, setup, lock, unlock or remove.`);
} catch (e) {
  console.error(e.message);
  process.exit(1);
}
