# Android Version

This build runs on Android in Chrome, Edge, Samsung Internet, and other modern browsers.

## Run From This Computer

1. Make sure the phone and computer are on the same Wi-Fi network.
2. From this folder, run:

   ```powershell
   node tools/serve-android.js
   ```

3. Open the printed `Phone:` URL on your Android phone.

The Android entry point is `android.html`. It uses larger touch controls, a phone-focused layout, and the same synthesized music and sound effects as the desktop version.

## Install-Like Browser Use

For easiest full-screen play, open `android.html` in Chrome on Android, then use the browser menu and choose **Add to Home screen** or **Install app** when available.

Local Wi-Fi URLs usually run as a normal browser page. For full PWA install prompts and offline caching, host the folder on HTTPS.

## APK Note

This computer does not currently have Java, Gradle, or the Android SDK configured, so a local APK build is not available from this workspace yet. The files are ready to wrap with a Trusted Web Activity, Capacitor, or PWABuilder once Android build tooling is installed.
