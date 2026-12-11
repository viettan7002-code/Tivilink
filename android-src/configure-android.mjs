import fs from "fs";
import path from "path";

const root = process.cwd();
const javaTargetDir = path.join(
  root,
  "android/app/src/main/java/vn/tivilink/app"
);

fs.mkdirSync(javaTargetDir, { recursive: true });
fs.copyFileSync(
  path.join(root, "android-src/AdbBridgePlugin.java"),
  path.join(javaTargetDir, "AdbBridgePlugin.java")
);
fs.copyFileSync(
  path.join(root, "android-src/MainActivity.java"),
  path.join(javaTargetDir, "MainActivity.java")
);

// Add dev.mobile:dadb dependency to android/app/build.gradle
const appGradlePath = path.join(root, "android/app/build.gradle");
let appGradle = fs.readFileSync(appGradlePath, "utf8");
if (!appGradle.includes("dev.mobile:dadb")) {
  appGradle = appGradle.replace(
    /dependencies\s*\{/,
    "dependencies {\n    implementation 'dev.mobile:dadb:1.2.10'"
  );
  fs.writeFileSync(appGradlePath, appGradle, "utf8");
}

// Ensure required network and microphone permissions in AndroidManifest.xml
const manifestPath = path.join(root, "android/app/src/main/AndroidManifest.xml");
let manifest = fs.readFileSync(manifestPath, "utf8");

const permissions = [
  "android.permission.INTERNET",
  "android.permission.ACCESS_WIFI_STATE",
  "android.permission.ACCESS_NETWORK_STATE",
  "android.permission.RECORD_AUDIO",
  "android.permission.MODIFY_AUDIO_SETTINGS",
];

for (const perm of permissions) {
  if (!manifest.includes(perm)) {
    manifest = manifest.replace(
      "<application",
      `    <uses-permission android:name="${perm}" />\n\n    <application`
    );
  }
}

if (!manifest.includes("android:usesCleartextTraffic")) {
  manifest = manifest.replace(
    "<application",
    '<application\n        android:usesCleartextTraffic="true"'
  );
}

fs.writeFileSync(manifestPath, manifest, "utf8");
console.log("Configured Capacitor Android project with AdbBridgePlugin and permissions.");
