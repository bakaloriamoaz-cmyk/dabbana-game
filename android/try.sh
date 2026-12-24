#!/usr/bin/env bash
# Plays the .apk on the connected phone or emulator: bash android/try.sh <file.apk>
# Fails if the app crashes or closes by itself; the pictures and the log go to ./screenshots.
set -euo pipefail

app=com.dabbana.flyinggame
mkdir -p screenshots
shot() { adb exec-out screencap -p > "screenshots/$1.png"; }
alive() {
  adb shell pidof "$app" > /dev/null || { echo "The app is not running ($1), see log.txt"; exit 1; }
}

trap 'adb logcat -d > screenshots/log.txt' EXIT
adb install -r "$1"
adb logcat -c
adb shell am start -W -n "$app/.MainActivity"
sleep 15
shot 1-menu
alive "menu"

read -r w h < <(adb shell wm size | tail -1 | sed 's/.*: //; s/x/ /')
tap() { adb shell input tap $((w / 2)) $((h / 2)); }
tap # start
sleep 1
tap # first flap
sleep 0.3
for _ in 1 2 3; do tap; done
shot 2-play
adb shell input keyevent KEYCODE_BACK
sleep 1
shot 3-back
alive "after Back"

# out to the home screen and in again
adb shell input keyevent KEYCODE_HOME
sleep 2
adb shell am start -W -n "$app/.MainActivity"
sleep 3
shot 4-again
alive "after coming back"

crashes=$(adb logcat -d -b crash)
if [[ $crashes == *"$app"* ]]; then
  echo "$crashes"
  exit 1
fi
