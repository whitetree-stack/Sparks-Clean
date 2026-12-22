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

function ask(action) {
  const answer = shell(`am broadcast -n ${LOCK}/.AdbReceiver -a ${action}`);
  const data = /data="([^"]*)"/.exec(answer)?.[1];
  if (!/result=0/.test(answer) || !data) throw new Error(data ?? answer);
  return data;
}
const tell = (action) => console.log(ask(action));

/** Two device settings Sparks Lock isn't allowed to change itself. The old values are kept on the device for "remove". */
const SETTINGS = {
  adb_allowed_connection_time: "0", // Android forgets a trusted computer after 7 days without use, and could not ask again while locked
  power_button_long_press: "1", // holding power offers "Power off" (on some devices it opens the Assistant)
};
function applySettings() {
  for (const [name, value] of Object.entries(SETTINGS)) {
    if (shell(`settings get global sparks_before_${name}`) === "null") shell(`settings put global sparks_before_${name} old:${shell(`settings get global ${name}`)}`);
    shell(`settings put global ${name} ${value}`);
  }
}
function restoreSettings() {
  for (const name of Object.keys(SETTINGS)) {
    const old = shell(`settings get global sparks_before_${name}`);
    if (old === "null") continue;
    shell(old === "old:null" ? `settings delete global ${name}` : `settings put global ${name} ${old.slice(4)}`);
    shell(`settings delete global sparks_before_${name}`);
  }
}

/**
 * Retroid's side bar: a strip over the right edge of every game that slides out a panel. It belongs to the system, so
 * the lock can't stop it. Its switch is private to its app and only the "Floating Icon" quick settings tile flips it, so
 * that tile is pressed. The tile doesn't answer while locked, so this comes before locking. The strip shows only over a
 * game; `is_show_floatingIcon` says whether it is showing right now.
 */
const TILE = "com.rp.gameassistant/com.ro.gameassistant.service.FloatingWindowTileService";
const pause = (seconds) => new Promise((done) => setTimeout(done, seconds * 1000));
async function pressTile() {
  shell(`cmd statusbar click-tile ${TILE}`);
  // On the Flip 2 the press only took effect once quick settings had been open.
  shell("cmd statusbar expand-settings");
  await pause(2);
  shell("cmd statusbar collapse");
  await pause(6);
}
async function hideSideBar(locked) {
  const showing = () => shell("settings get system is_show_floatingIcon");
  if (showing() === "null") return; // not a Retroid
  shell(`am start -n ${GAME}/.MainActivity`); // the game has to be in front
  await pause(6);
  if (!shell("dumpsys activity activities | grep -m1 topResumedActivity").includes(`${GAME}/`)) {
    return console.log("Side bar: not checked, because the game isn't in front. Open it and run lock again.");
  }
  if (showing() === "1" && !locked) {
    await pressTile();
    if (showing() === "0") shell("settings put global sparks_side_bar off");
  }
  console.log(showing() === "0" ? "Retroid's side bar is off." : `Retroid's side bar is STILL ON. ${locked ? "Its switch doesn't answer while locked: run unlock, then lock." : "Swipe down over the game and turn off \"Floating Icon\", then lock."}`);
}
async function restoreSideBar() {
  if (shell("settings get global sparks_side_bar") !== "off") return;
  await pressTile();
  shell("settings delete global sparks_side_bar");
}

/**
 * Waits for Android itself to say it is locked. Updating Sparks Lock ends lock mode while its rules stay on, and only its
 * Home screen starts that again, so Home is opened if need be (it goes on to the game).
 */
async function confirmLocked() {
  const locked = async () => {
    for (let i = 0; i < 8; i++) {
      if (shell("dumpsys activity activities | grep -m1 mLockTaskModeState").includes("=LOCKED")) return true;
      await pause(1);
    }
    return false;
  };
  if (await locked()) return;
  shell("am start -a android.intent.action.MAIN -c android.intent.category.HOME");
  if (!(await locked())) throw new Error("NOT LOCKED: the rules are on, but Android is not in lock mode. Press Home on the device and run lock again.");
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
      const locked = ask("STATUS").includes("locked=true");
      await hideSideBar(locked);
      if (locked) await confirmLocked();
      else {
        shell(`am start -n ${LOCK}/.HomeActivity`);
        console.log("Now choose a PIN on the device and press \"Lock to the game\".");
      }
    }
  } else if (command === "lock") {
    applySettings();
    await hideSideBar(ask("STATUS").includes("locked=true"));
    const answer = ask("LOCK");
    await confirmLocked();
    console.log(answer);
  } else if (command === "clock") {
    tell(`CLOCK --el ms ${Date.now() + 200}`); // the call takes about that long to arrive
    console.log(shell("date"));
  } else if (command === "unlock") tell("UNLOCK");
  else if (command === "remove") {
    tell("REMOVE");
    restoreSettings();
    await restoreSideBar();
    console.log(adb("uninstall", LOCK).text);
  } else throw new Error(`Unknown command "${command}": check, setup, lock, clock, unlock or remove.`);
} catch (e) {
  console.error(e.message);
  process.exit(1);
}
