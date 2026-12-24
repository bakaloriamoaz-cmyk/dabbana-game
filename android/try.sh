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
adb shell settings put secure immersive_mode_confirmations confirmed # no "Viewing full screen" note over the game
adb logcat -c
adb shell am start -W -n "$app/.MainActivity"
sleep 15
shot 1-menu
alive "the menu"

read -r w h < <(adb shell wm size | tail -1 | sed 's/.*: //; s/x/ /')
tap="input tap $((w / 2)) $((h / 2))"
# menu, get ready, three flaps; all in one go, before the bird falls down
adb shell "$tap; sleep 1; $tap; sleep 0.2; $tap; sleep 0.3; $tap; screencap -p /data/local/tmp/play.png"
adb pull /data/local/tmp/play.png screenshots/2-play.png
alive "playing"

# out to the home screen in the middle of a run, and in again: the run waits, paused
adb shell am force-stop "$app"
adb shell am start -W -n "$app/.MainActivity"
sleep 12
adb shell "$tap; sleep 1; $tap; input keyevent KEYCODE_HOME"
sleep 2
adb shell am start -W -n "$app/.MainActivity"
sleep 3
shot 3-again
alive "coming back"

# Back leads to the menu, and from there out of the app
adb shell input keyevent KEYCODE_BACK
sleep 2
shot 4-back
alive "Back"
adb shell input keyevent KEYCODE_BACK
sleep 3
shot 5-left
if adb shell dumpsys activity activities | grep -i resumedactivity | grep -q "$app"; then
  echo "Back in the menu does not leave the app"
  exit 1
fi

# the next style, chosen with the arrow (where it is on a 9:20 screen), is still there after closing the app
adb shell am start -W -n "$app/.MainActivity"
sleep 12
adb shell input tap $((w * 87 / 100)) $((h * 63 / 100))
sleep 5
adb shell am force-stop "$app"
adb shell am start -W -n "$app/.MainActivity"
sleep 12
shot 6-remembers
alive "the second start"

crashes=$(adb logcat -d -b crash)
if [[ $crashes == *"$app"* ]]; then
  echo "$crashes"
  exit 1
fi
