#!/bin/bash
# Makes the Android test app. It opens the live game at fullflaps.app, so a new release reaches the app without reinstalling it.
set -e; cd "$(dirname "$0")/.."; rm -rf www android; mkdir www; cp app/offline.html www/index.html; cp app/offline.html www/; cp icons/icon-512.png www/icon.png
cat > capacitor.config.json <<J
{"appId":"com.timmiranda.fullflaps","appName":"Full Flaps","webDir":"www","backgroundColor":"#0d1417","server":{"url":"https://fullflaps.app","errorPath":"offline.html"}}
J
npx cap add android; cp app/MainActivity.java android/app/src/main/java/com/timmiranda/fullflaps/
R=android/app/src/main/res; sed -i 's/android:launchMode="singleTask"/android:launchMode="singleTask" android:screenOrientation="fullUser"/' android/app/src/main/AndroidManifest.xml; grep -q fullUser android/app/src/main/AndroidManifest.xml
sed -i "s/versionCode 1\b/versionCode ${N:-1}/;s/versionName \"1.0\"/versionName \"1.0.${N:-1}\"/" android/app/build.gradle
echo '<?xml version="1.0" encoding="utf-8"?><resources><color name="ic_launcher_background">#FF5A1F</color></resources>' > $R/values/ic_launcher_background.xml
# launcher icon: the aircraft sits inside Android's safe circle, sky and runway run to the edges
for x in mdpi:48 hdpi:72 xhdpi:96 xxhdpi:144 xxxhdpi:192; do d=$R/mipmap-${x%:*}; s=${x#*:}; f=$((s * 9 / 4)); i=$((f * 60 / 100)); convert icons/icon-512.png -set option:distort:viewport 854x854-171-171 -virtual-pixel edge -distort SRT 0 +repage -resize ${f}x${f} $d/ic_launcher_foreground.png; convert icons/icon-512.png -resize ${s}x${s} $d/ic_launcher.png; cp $d/ic_launcher.png $d/ic_launcher_round.png; done
find $R -name 'splash.png' | while read f; do g=$(identify -format '%wx%h' $f); h=$(identify -format '%[fx:min(w,h)*.28]' $f); convert -size $g xc:'#0d1417' \( icons/icon-512.png -resize ${h}x${h} \) -gravity center -composite $f; done
cd android; ./gradlew --no-daemon assembleDebug; cp app/build/outputs/apk/debug/app-debug.apk "../Full Flaps.apk"
