#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
sdk="${ANDROID_HOME:-${ANDROID_SDK_ROOT:?Set ANDROID_HOME}}"
bt="$sdk/build-tools/35.0.0"
api="$sdk/platforms/android-35/android.jar"
mkdir -p out/classes out/dex
"$bt/aapt2" compile --dir res -o out/resources.zip
"$bt/aapt2" link -o out/base.apk -I "$api" --manifest AndroidManifest.xml -A assets out/resources.zip
javac --release 8 -classpath "$api" -d out/classes src/ru/valeria/leo/GameActivity.java
jar cf out/classes.jar -C out/classes .
"$bt/d8" --min-api 23 --lib "$api" --output out/dex out/classes.jar
cp out/base.apk out/unsigned.apk
(cd out/dex && zip -q -0 ../unsigned.apk classes.dex)
"$bt/zipalign" -f 4 out/unsigned.apk out/aligned.apk
key="${LEO_KEYSTORE:-out/family.p12}"
if [[ ! -f "$key" ]]; then
  keytool -genkeypair -keystore "$key" -storetype PKCS12 -storepass android -keypass android -alias leo -keyalg RSA -keysize 2048 -validity 10000 -dname "CN=Valeria and Leo"
fi
"$bt/apksigner" sign --ks "$key" --ks-pass pass:android --ks-key-alias leo --out out/Valeria-Leo.apk out/aligned.apk
"$bt/apksigner" verify --verbose out/Valeria-Leo.apk
