#!/bin/bash
# Installs the app on a fresh emulator, opens it, flies, presses back, and keeps pictures of each step.
mkdir -p shots; A=com.timmiranda.fullflaps; adb install -r "Full Flaps.apk" || exit 1; adb logcat -c; adb shell am start -W -n $A/.MainActivity; pic() { adb exec-out screencap -p > shots/$1.png; }
sleep 15; pic 1; sleep 60; pic 2; sleep 90; pic 3; adb shell input keyevent 4; sleep 12; pic 4; adb shell pidof $A && echo "still running"; adb shell dumpsys package $A | grep -m2 version; adb logcat -d | grep -i "FATAL\|chromium\|Capacitor" | tail -60 > shots/log.txt; exit 0
