# Android app

This project wraps the existing web app in an Android WebView. The web files are
built and bundled into the APK, so the app does not require an internet connection.

## Build a debug APK

Install Node.js, Android Studio, JDK 17 or 21, Android SDK Platform 35, and Android SDK
Build-Tools 35.0.0. From the repository root, install the web dependencies:

```powershell
npm ci
```

Open the `android` directory in Android Studio and let it sync the Gradle project.
Choose **Build > Build Bundle(s) / APK(s) > Build APK(s)**, or run:

```powershell
cd android
.\gradlew.bat assembleDebug
```

The APK is written to `android\app\build\outputs\apk\debug\app-debug.apk`.
Copy it to the tablet and install it, allowing installation from that source if
Android asks. The debug APK is intended for local testing, not Play Store release.

The Android build runs `npm run build` automatically. Changes to the web app need
a new APK build and reinstall. App state is held in memory and is not preserved if
Android closes the app.
