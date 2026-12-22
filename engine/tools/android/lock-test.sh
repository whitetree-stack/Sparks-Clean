#!/usr/bin/env bash
# Tries Sparks Lock on an emulator (run by .github/workflows/android-lock.yml; the emulator is wiped each time):
#   lock-test.sh <debug game shell.apk> <debug lock.apk> <folder for screenshots> <escape | grown-ups>
# The two halves run side by side on GitHub: "escape" tries to leave the game, "grown-ups" the panel, PIN and removal.
# NOT for the real device: it locks, restarts, guesses PINs and removes the lock.
set -u
cd "$(dirname "$0")/../../.." || exit 2 # paths are from the repository's root
flip() { SPARKS_LOCK=$LOCK_APK node engine/tools/flip-lock.mjs "$@" 2>&1; }
GAME_APK=$1 LOCK_APK=$2 SHOTS=$3 PART=$4
GAME=com.whitetree.sparks LOCK=com.whitetree.sparks.lock
fails=0
mkdir -p "$SHOTS"
[ "$(adb shell getprop ro.kernel.qemu | tr -d '\r')$(adb shell getprop ro.boot.qemu | tr -d '\r')" ] || { echo "Not an emulator"; exit 2; }

top() { adb shell dumpsys activity activities | grep -m1 -E 'topResumedActivity|ResumedActivity' | tr -d '\r'; }
mode() { adb shell dumpsys activity activities | grep -m1 mLockTaskModeState | tr -d '\r '; }
screen() { adb shell rm -f /sdcard/ui.xml; adb shell uiautomator dump /sdcard/ui.xml >/dev/null 2>&1; adb shell cat /sdcard/ui.xml | grep -o 'text="[^"]*"' | grep -v '""' | tr '\n' ' '; }
# how often the stand-in game has started, from the page itself (a web page's text can take a few tries to show up)
starts() { local n i; for i in 1 2 3 4 5 6; do n=$(screen | grep -o 'Start number [0-9]*' | grep -o '[0-9]*$'); [ "$n" ] && break; sleep 2; done; echo "${n:-0}"; }
created() { adb logcat -b events -d | grep -E 'wm_(create_activity|relaunch\w*|restart_activity|destroy_activity|finish_activity)' | grep sparks | cut -c1-200; }
shot() { adb exec-out screencap -p > "$SHOTS/$1.png"; }
say() { adb shell am broadcast -n $LOCK/.AdbReceiver "$@" | tr -d '\r' | grep -o 'result=.*'; }
restart() { adb reboot; sleep 5; adb wait-for-device; until [ "$(adb shell getprop sys.boot_completed | tr -d '\r')" = 1 ]; do sleep 2; done; sleep 30; }
# check <what> <text> <pattern>; checknot is its opposite
check() { if grep -qE "$3" <<<"$2"; then echo "ok    $1"; else echo "FAIL  $1: $2"; fails=$((fails + 1)); fi; }
checknot() { if grep -qE "$3" <<<"$2"; then echo "FAIL  $1: $2"; fails=$((fails + 1)); else echo "ok    $1"; fi; }
# tap <text on a button>
tap() {
  adb shell uiautomator dump /sdcard/ui.xml >/dev/null 2>&1
  local b; b=$(adb shell cat /sdcard/ui.xml | grep -o "text=\"$1\"[^>]*bounds=\"[^\"]*\"" | head -1 | grep -o '\[[0-9,]*\]\[[0-9,]*\]' | tr '[],' '   ')
  set -- $b; [ $# = 4 ] && adb shell input tap $((($1 + $3) / 2)) $((($2 + $4) / 2)); sleep 2
}
type_pin() { local i; for ((i = 0; i < ${#1}; i++)); do tap "${1:i:1}"; done; tap OK; }

# The slow emulator's own launcher often "isn't responding" right after it starts, and that box would sit over our screens.
adb shell settings put global hide_error_dialogs 1; tap Wait
adb install "$GAME_APK"; adb install "$LOCK_APK"
adb shell svc wifi enable; sleep 5
adb shell settings put secure immersive_mode_confirmations confirmed # Android's one-time "viewing full screen" tip
LAUNCHER=$(adb shell cmd package resolve-activity --brief -c android.intent.category.HOME -a android.intent.action.MAIN | tail -1 | tr -d '\r')
checknot "installing does not take the home screen" "$LAUNCHER" "$LOCK"
check "refuses to lock before setup" "$(say -a LOCK --es pin 2468)" "result=1.*device owner"
check "the computer's check" "$(flip check)" "no factory reset needed"
check "device owner without a reset" "$(flip setup)" "choose a PIN"

echo "--- choosing a PIN and locking on the device"
sleep 3; shot 1-setup; echo "      $(screen)"
tap "Lock to the game"; type_pin 2468; shot 2-choose-pin; echo "      $(screen)"; type_pin 2468; sleep 16; shot 3-locked # just after power-on the lock waits 9 seconds
check "the game is on" "$(top)" "$GAME/"
check "locked" "$(mode)" "=LOCKED"
check "Wi-Fi is off" "$(adb shell dumpsys wifi | grep -m1 'Wi-Fi is')" "disabled"

if [ "$PART" = escape ]; then
echo "--- trying to get out"
echo "      starts so far: $(starts)"; created
for p in com.android.settings/.Settings com.android.chrome/com.google.android.apps.chrome.Main; do
  adb shell am start -n $p >/dev/null 2>&1; sleep 2; check "$p does not open" "$(top)" "$GAME/|$LOCK/"
done
adb shell am start -a android.intent.action.VIEW -d https://example.com >/dev/null 2>&1; sleep 2; check "a web page does not open" "$(top)" "$GAME/|$LOCK/"
adb shell cmd statusbar expand-notifications; adb shell cmd statusbar expand-settings; sleep 2; shot 4-shade
checknot "no quick settings" "$(screen)" "Internet|Bluetooth|Airplane"
adb shell cmd statusbar collapse; adb shell input keyevent APP_SWITCH; sleep 2; check "no recent apps" "$(top)" "$GAME/|$LOCK/"
adb shell input swipe 1200 2 1200 700 200; sleep 1; checknot "no shade from a swipe" "$(screen)" "Internet|Bluetooth|Airplane"
adb shell svc wifi enable; sleep 6; check "Wi-Fi goes back off" "$(adb shell dumpsys wifi | grep -m1 'Wi-Fi is')" "disabled"
adb shell input keyevent --longpress POWER; sleep 3; shot 5-power; check "power menu still there" "$(screen)" "Power off|Restart"
adb shell input keyevent BACK; sleep 2

echo "--- sleep, crash, restart"
adb shell input keyevent SLEEP; sleep 3; adb shell input keyevent WAKEUP; sleep 3; check "wakes in the game" "$(top)" "$GAME/"
adb shell am crash $GAME; sleep 6; check "a crash restarts the game" "$(top)" "$GAME/"; check "still locked" "$(mode)" "=LOCKED"
sleep 8; saved=$(starts)
restart; check "starts into the game" "$(top)" "$GAME/"; check "locked after a restart" "$(mode)" "=LOCKED"; shot 6-restarted
now=$(starts); check "saves survive a restart, and the game starts just once ($saved, then $now)" "$((now == saved + 1 && saved > 0))" 1; created | tail -6; saved=$now
adb install -r "$GAME_APK"; sleep 6; check "the game can be updated while locked" "$(top)" "$GAME/|$LOCK/"
now=$(starts); check "saves survive an update ($saved, then $now)" "$((now > saved && saved > 0))" 1
adb shell pm disable-user --user 0 $GAME; sleep 5; adb shell input keyevent WAKEUP; shot 7-no-game; check "waits while the game can't start" "$(top)" "$LOCK/"
adb shell pm enable $GAME; sleep 10; check "opens the game by itself once it can" "$(top)" "$GAME/"
for i in 1 2 3 4 5; do screen | grep -q "try again" && break; adb shell am crash $GAME; sleep 4; done; shot 7-stopped
check "a game that keeps stopping gets a pause" "$(screen)" "The game stopped"
adb shell input keyevent HOME; sleep 9; check "Home on that screen still leads back to the game" "$(top)" "$GAME/"
for i in 1 2 3 4 5; do screen | grep -q "try again" && break; adb shell am crash $GAME; sleep 4; done
tap "Keep playing"; sleep 3; check "and so does its button" "$(top)" "$GAME/"
adb shell dumpsys battery unplug; adb shell dumpsys battery set level 14; sleep 2; shot 7-battery; adb shell dumpsys battery reset

fi
if [ "$PART" = grown-ups ]; then
echo "--- the panel and the PIN"
[[ "$(top)" == *$GAME/* ]] || { adb shell input keyevent HOME; sleep 4; }
adb shell input keyevent HOME; sleep 3; shot 8-panel
check "Home opens the panel" "$(screen)" "Keep playing"
before=$(adb shell settings get system screen_brightness); tap "Brightness[^\"]*"; adb shell input keyevent DPAD_RIGHT; adb shell input keyevent DPAD_RIGHT; sleep 1
after=$(adb shell settings get system screen_brightness); checknot "brightness moves ($before to $after)" "$before" "^$after$"
adb shell input gamepad keyevent BUTTON_B; sleep 4; check "B goes back to the game" "$(top)" "$GAME/"
adb shell input keyevent HOME; sleep 3; adb shell input keycombination -t 3600 BUTTON_L1 BUTTON_R1; sleep 2; shot 9-pin
check "L1 + R1 asks for the PIN" "$(screen)" "type the PIN"
type_pin 1111; check "a wrong PIN is refused" "$(screen)" "Try again"
type_pin 2468; shot 10-grown-ups; check "the PIN lets a grown-up in" "$(screen)" "Unlock the device"
bt() { adb shell settings get global bluetooth_on | tr -d '\r'; }
echo "      Bluetooth at first: $(bt)"; [ "$(bt)" = 1 ] || { tap "Turn Bluetooth on"; sleep 6; }
check "Bluetooth is on" "$(bt)" "^1$"; tap "Turn Bluetooth off"; sleep 6
check "Bluetooth switches off behind the PIN" "$(bt) $(adb shell dumpsys bluetooth_manager | grep -m1 'state:' | tr -d '\r')" "^0 .*OFF"; check "and offers to switch on" "$(screen)" "Turn Bluetooth on"; shot 10-bluetooth-off
tap "Turn Bluetooth on"; sleep 6; check "and it switches back on" "$(bt)" "^1$"; check "still locked" "$(mode)" "=LOCKED"
tap "Unlock the device"; sleep 5; shot 11-unlocked
check "unlocked" "$(mode)" "=NONE"; check "Settings opens" "$(top)" "com.android.settings"
check "Wi-Fi is back" "$(adb shell dumpsys wifi | grep -m1 'Wi-Fi is')" "enabled"
adb shell input keyevent HOME; sleep 3; check "the old home screen is back" "$(top)" "${LAUNCHER%%/*}"
adb shell am start -n $GAME/.MainActivity >/dev/null; sleep 5; saved=$(starts)
checknot "no app is still frozen" "$(adb shell dumpsys package | grep -E 'suspended=true')" "suspended=true"
checknot "no restriction is left" "$(adb shell dumpsys device_policy | grep -A12 -i userRestrictions)" "no_safe_boot|no_config_wifi"

echo "--- lock again, wrong PINs, unlock and remove over adb"
check "locks again over adb" "$(flip lock)" "locked=true"; sleep 6; check "back in the game" "$(top)" "$GAME/"
check "locking twice is fine" "$(say -a LOCK)" "locked=true"; sleep 3; check "and leaves the game in front" "$(top)" "$GAME/"
adb install -r "$LOCK_APK"; sleep 3; echo "      after updating the lock: $(mode)"
check "locks again after the lock is updated" "$(flip lock)" "locked=true"; sleep 6; check "really locked" "$(mode)" "=LOCKED"; check "and back in the game" "$(top)" "$GAME/"
say -a CLOCK --el ms 1800000000000 >/dev/null; check "the clock can be set while locked" "$(adb shell date +%s)" "^18000000"
flip clock >/dev/null; now=$(adb shell date +%s | tr -d '\r'); check "and set right from the computer" "$((now - $(date +%s)))" "^-?[0-3]$"
check "unlocks over adb" "$(flip unlock)" "locked=false"; sleep 3; check "unlocked" "$(mode)" "=NONE"
say -a LOCK; sleep 5; check "removes and uninstalls over adb" "$(flip remove | tr '\n' ' ')" "owner=false locked=false.*Success"; sleep 3
check "its two settings are as before" "$(adb shell settings get global power_button_long_press) $(adb shell settings list global | grep -c sparks_before)" "^null 0"
restart; check "a normal device after a restart" "$(top)" "${LAUNCHER%%/*}"; check "the game is still there" "$(adb shell pm path $GAME)" "package:"
adb shell input keyevent WAKEUP; adb shell wm dismiss-keyguard; adb shell am start -n $GAME/.MainActivity >/dev/null; sleep 8; now=$(starts); check "so are its saves ($saved, then $now)" "$((now > saved && saved > 0))" 1
shot 12-normal
fi

echo; echo "$fails failed"; [ $fails = 0 ]
