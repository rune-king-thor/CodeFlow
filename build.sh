#!/usr/bin/env bash
# Build CodeFlow APK without Gradle: aapt2 + javac + d8 + zipalign + apksigner.
# Works locally and on GitHub Actions. No compiled APK or keystore is committed;
# a debug keystore is generated here if one does not already exist.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")" && pwd)"
SDK="${ANDROID_HOME:-${ANDROID_SDK_ROOT:-$HOME/workspace/tools/android-sdk}}"
BT="$SDK/build-tools/34.0.0"
ANDROID_JAR="$SDK/platforms/android-34/android.jar"
JAVA_BIN="${JAVA_HOME:+$JAVA_HOME/bin/}"
OUT="${OUT:-$ROOT/dist/CodeFlow.apk}"
BUILD="$ROOT/build"
mkdir -p "$BUILD" "$(dirname "$OUT")"

# 1. Generate launcher icons from icon.svg if res/ is not present
if [ ! -f "$ROOT/res/mipmap-xxxhdpi/ic_launcher.png" ]; then
  for spec in "mdpi 48" "hdpi 72" "xhdpi 96" "xxhdpi 144" "xxxhdpi 192"; do
    set -- $spec
    mkdir -p "$ROOT/res/mipmap-$1"
    rsvg-convert -w "$2" -h "$2" "$ROOT/icon.svg" -o "$ROOT/res/mipmap-$1/ic_launcher.png"
    cp "$ROOT/res/mipmap-$1/ic_launcher.png" "$ROOT/res/mipmap-$1/ic_launcher_round.png"
  done
fi

# 2. Compile resources and link manifest + assets
"$BT/aapt2" compile --dir "$ROOT/res" -o "$BUILD/res.zip"
"$BT/aapt2" link -o "$BUILD/unsigned.apk" -I "$ANDROID_JAR" \
  --manifest "$ROOT/AndroidManifest.xml" -A "$ROOT/assets" "$BUILD/res.zip"

# 3. Compile Java and dex it
mkdir -p "$BUILD/classes" "$BUILD/dex"
"${JAVA_BIN}javac" -source 17 -target 17 -cp "$ANDROID_JAR" -d "$BUILD/classes" \
  "$ROOT/src/app/codeflow/ide/MainActivity.java"
"$BT/d8" --lib "$ANDROID_JAR" --min-api 24 --output "$BUILD/dex" \
  $(find "$BUILD/classes" -name '*.class')

# 4. Add classes.dex to the APK, align, sign (debug key)
cd "$BUILD/dex" && zip -q "$BUILD/unsigned.apk" classes.dex
"$BT/zipalign" -f 4 "$BUILD/unsigned.apk" "$BUILD/aligned.apk"
if [ ! -f "$ROOT/debug.keystore" ]; then
  "${JAVA_BIN}keytool" -genkeypair -keystore "$ROOT/debug.keystore" \
    -storepass android -keypass android -alias androiddebugkey \
    -keyalg RSA -keysize 2048 -validity 10000 \
    -dname "CN=CodeFlow Debug,O=CodeFlow,C=IN"
fi
"$BT/apksigner" sign --ks "$ROOT/debug.keystore" --ks-pass pass:android \
  --key-pass pass:android --out "$OUT" "$BUILD/aligned.apk"
"$BT/apksigner" verify --verbose "$OUT"
"$BT/aapt2" dump badging "$OUT" | head -5
ls -lh "$OUT"
