#!/bin/bash
# Installs the app on a fresh emulator and plays the first minute of it, keeping a picture of each step.
mkdir -p shots; A=com.timmiranda.fullflaps; adb install -r "Full Flaps.apk" || exit 1; adb shell settings put secure immersive_mode_confirmations confirmed; adb shell settings put global hide_error_dialogs 1; adb shell wm size 480x1040; adb shell wm density 190; adb logcat -c
adb shell am start -W -n $A/.MainActivity; sleep 8; adb forward tcp:9333 localabstract:webview_devtools_remote_$(adb shell pidof $A | tr -d '\r')
timeout 700 node app/try.mjs 2>&1 | tee shots/result.txt; adb shell dumpsys package $A | grep -m2 version; adb logcat -d | grep -E "FATAL|AndroidRuntime|Capacitor|FullFlaps|ANR in|not responding|KEYCODE_BACK" | tail -60 > shots/log.txt; exit 0
