#!/usr/bin/env bash
# Build a sideloadable test APK from the exact same HTML as Cloudflare.
set -euo pipefail
SDK="${ANDROID_HOME:-${ANDROID_SDK_ROOT:?Set ANDROID_HOME to the Android SDK directory}}"
TOOLS="$SDK/build-tools/36.0.0"
PLATFORM="$SDK/platforms/android-36/android.jar"
OUT="$(pwd)/out"
mkdir -p "$OUT"
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
mkdir -p "$tmp"/{classes,dex,assets}
cp dist/index.html "$tmp/assets/"
"$TOOLS/aapt2" compile --dir android/res -o "$tmp/res.zip"
"$TOOLS/aapt2" link -I "$PLATFORM" --manifest android/AndroidManifest.xml --min-sdk-version 26 --target-sdk-version 36 --version-code "${VERSION_CODE:-4}" --version-name 0.3.1 -A "$tmp/assets" -o "$tmp/app.apk" "$tmp/res.zip"
if [[ -n "${ECJ_JAR:-}" ]]; then
  java -jar "$ECJ_JAR" -source 1.8 -target 1.8 -proc:none -bootclasspath "$PLATFORM:$TOOLS/core-lambda-stubs.jar" -d "$tmp/classes" android/Main.java
else
  javac -source 8 -target 8 -bootclasspath "$PLATFORM:$TOOLS/core-lambda-stubs.jar" -d "$tmp/classes" android/Main.java
fi
"$TOOLS/d8" --lib "$PLATFORM" --min-api 26 --output "$tmp/dex" "$tmp"/classes/app/tymline/planner/*.class
(cd "$tmp/dex" && zip -q "$tmp/app.apk" classes.dex)
"$TOOLS/zipalign" -f -p 4 "$tmp/app.apk" "$tmp/aligned.apk"
STORE="${TYMLINE_TEST_STORE:-$HOME/.android/tymline-test.jks}"
if [[ ! -f "$STORE" ]]; then
  mkdir -p "$(dirname "$STORE")"
  keytool -genkeypair -keystore "$STORE" -storepass android -keypass android -alias tymline-test -keyalg RSA -keysize 2048 -dname "CN=Tymline Test" -validity 3650
fi
"$TOOLS/apksigner" sign --ks "$STORE" --ks-key-alias tymline-test --ks-pass pass:android --out "$OUT/Tymline-v0.3.1.apk" "$tmp/aligned.apk"
"$TOOLS/apksigner" verify --verbose "$OUT/Tymline-v0.3.1.apk"
"$TOOLS/zipalign" -c -p 4 "$OUT/Tymline-v0.3.1.apk"
unzip -p "$OUT/Tymline-v0.3.1.apk" assets/index.html | cmp - dist/index.html
