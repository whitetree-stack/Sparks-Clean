// Locks the Retroid Pocket Flip 2 to the game, over USB (the app is engine/android-lock; see "Locking the Flip 2" in the README):
//
//   npm run flip-lock -- check     look only: is the device ready to be locked? Changes nothing.
//   npm run flip-lock -- setup     install Sparks Lock and make it the device owner. Then choose a PIN on the device.
//   npm run flip-lock -- lock      lock again after an unlock (the PIN stays)
//   npm run flip-lock -- clock     set the device's clock from this computer's (Settings is closed while locked)
//   npm run flip-lock -- unlock    everything back as it was; Sparks Lock stays ready
//   npm run flip-lock -- remove    unlock, give up the device owner role and uninstall Sparks Lock
//
// The app is SparksLock.apk beside this file or in release-apk/ (made by npm run apk -- --lock), or SPARKS_LOCK=<path>.
// This file needs nothing else from the project, so the two can be copied to any computer with Node and adb.

import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const GAME = "com.whitetree.sparks";
const LOCK = "com.whitetree.sparks.lock";
const HERE = dirname(fileURLToPath(import.meta.url));
const APK = process.env.SPARKS_LOCK ?? [join(HERE, "SparksLock.apk"), join(HERE, "..", "release-apk", "SparksLock.apk")].find(existsSync);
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

/** Device settings Sparks Lock isn't allowed to change itself. The old values are kept on the device for "remove". */
const SETTINGS = [
  ["global", "adb_allowed_connection_time", "0"], // Android forgets a trusted computer after 7 days without use, and could not ask again while locked
  ["global", "power_button_long_press", "1"], // holding power offers "Power off" (on some devices it opens the Assistant)
  // Retroid's side bar, a strip over the right edge of every app. It belongs to the system, so the lock can't stop it,
  // and its app also looks after the controls, so it is switched off rather than hidden.
  ["system", "is_show_floatingIcon", "0"],
];
function applySettings() {
  for (const [table, name, value] of SETTINGS) {
    const now = shell(`settings get ${table} ${name}`);
    if (table === "system" && now === "null") continue; // not a Retroid
    if (shell(`settings get global sparks_before_${name}`) === "null") shell(`settings put global sparks_before_${name} old:${now}`);
    shell(`settings put ${table} ${name} ${value}`);
  }
}
function restoreSettings() {
  for (const [table, name] of SETTINGS) {
    const old = shell(`settings get global sparks_before_${name}`);
    if (old === "null") continue;
    shell(old === "old:null" ? `settings delete ${table} ${name}` : `settings put ${table} ${name} ${old.slice(4)}`);
    shell(`settings delete global sparks_before_${name}`);
  }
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

try {
  // Other programs on the computer can look like an emulator to adb ("emulator-5554 offline"), so only ready ones count.
  const listed = adb("devices").text.split("\n").slice(1).map((l) => l.trim()).filter(Boolean);
  const ready = listed.filter((l) => /\sdevice$/.test(l)).map((l) => l.split(/\s+/)[0]);
  const serial = process.env.ANDROID_SERIAL ?? (ready.length === 1 ? ready[0] : null);
  if (!serial || !ready.includes(serial)) {
    throw new Error(listed.length ? `Expected one ready device (or set ANDROID_SERIAL), found:\n${listed.join("\n")}` : "No device. Plug the Flip 2 in and turn USB debugging on.");
  }
  process.env.ANDROID_SERIAL = serial; // every adb call below goes to this one
  if (command === "check" || command === "setup") {
    const prop = (name) => shell(`getprop ${name}`);
    console.log(`${prop("ro.product.model")}, Android ${prop("ro.build.version.release")} (${prop("ro.build.display.id")})`);
    const found = problems();
    for (const p of found) console.log(`- ${p}`);
    if (!found.length) console.log("Ready: no factory reset needed.");
    if (command === "setup") {
      if (found.length) process.exit(1);
      if (!APK || !existsSync(APK)) throw new Error("No SparksLock.apk: run `npm run apk -- --lock` first.");
      const install = adb("install", "-r", APK);
      if (!install.ok) throw new Error(install.text);
      if (!shell("dumpsys device_policy").includes(`package=${LOCK}`)) {
        const made = shell(`dpm set-device-owner ${LOCK}/.AdminReceiver`);
        if (!made.startsWith("Success")) throw new Error(made);
      }
      applySettings();
      shell(`am start -n ${LOCK}/.HomeActivity`);
      console.log("Now choose a PIN on the device and press \"Lock to the game\".");
    }
  } else if (command === "lock") {
    applySettings();
    tell("LOCK");
  } else if (command === "clock") {
    tell(`CLOCK --el ms ${Date.now() + 200}`); // the call takes about that long to arrive
    console.log(shell("date"));
  } else if (command === "unlock") tell("UNLOCK");
  else if (command === "remove") {
    tell("REMOVE");
    restoreSettings();
    console.log(adb("uninstall", LOCK).text);
  } else throw new Error(`Unknown command "${command}": check, setup, lock, clock, unlock or remove.`);
} catch (e) {
  console.error(e.message);
  process.exit(1);
}
