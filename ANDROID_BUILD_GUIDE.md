# Janseba Medical Hall — Android APK Build & Update Guide

This project has been converted to a complete **Capacitor 7 Android project** located in the `/android` folder without removing or redesigning any existing feature.

> **Important Note About Building the APK:**
> This cloud environment does not have Java JDK, Android SDK, or Gradle installed, so the final `.apk` binary **could not be compiled here**. All Android source files, permissions, custom app icons, splash screens, hardware back-button handling, network/offline detection, and Debug/Release Gradle configurations are ready to build on your computer or in GitHub Actions.

---

## App Configuration

- **App Name:** Janseba Medical Hall (জনসেবা মেডিকেল হল)
- **Package ID:** `com.jansebamedical.hall` (`com.jansebamedical.hall.debug` for debug builds)
- **Web Bundle Directory:** `dist`
- **Minimum Android Version:** Android 6.0 (API 23)
- **Target / Compile SDK:** Android 15 (API 35)
- **Included Native Plugins:** `@capacitor/app`, `@capacitor/network`, `@capacitor/splash-screen`, `@capacitor/status-bar`
- **Permissions Configured:** Internet, Network State, Camera (paper scan), Media Images / Storage (gallery upload)

---

## 1. Connect the APK to Your Hosted Backend Server

Because **Janseba Medical Hall** stores patient records, scans, inventory, and sales on your Express backend (`server.ts` `/api/*`), you must set the deployed HTTPS URL of your backend **before** building the web assets for Android:

1. Copy `.env.example` to `.env` (or pass the variable directly in your shell).
2. Set `VITE_API_BASE_URL` to your deployed HTTPS server URL (without a trailing slash):

```bash
VITE_API_BASE_URL=https://YOUR-DEPLOYED-APP-URL
```

For example, when building from bash:

```bash
VITE_API_BASE_URL=https://YOUR-DEPLOYED-APP-URL npm run build:android:sync
```

> Do not leave `VITE_API_BASE_URL` empty when building the APK—otherwise API requests inside the Android WebView will look for `https://localhost/api/...` instead of your live server.

The server (`server.ts`) is already configured to accept CORS requests from Capacitor origins (`https://localhost` and `capacitor://localhost`).

---

## 2. Prerequisites on Your Computer

Install:
1. **Node.js** (v20 or v22 LTS)
2. **Android Studio** (latest stable, which includes JDK 17/21, Android SDK 35, and Gradle)

---

## 3. Build a Debug APK (Quick Install & Testing)

From the project root:

```bash
npm install
VITE_API_BASE_URL=https://YOUR-DEPLOYED-APP-URL npm run build:android:sync
```

### Option A: Using Android Studio (Recommended)
1. Open the Android project:
   ```bash
   npm run cap:android
   ```
2. Wait for Gradle Sync to finish.
3. Click **Build → Build Bundle(s) / APK(s) → Build APK(s)**.
4. Output APK location:
   ```
   android/app/build/outputs/apk/debug/app-debug.apk
   ```

### Option B: Using Command Line
```bash
cd android
./gradlew assembleDebug    # On Windows: gradlew.bat assembleDebug
```
Output: `android/app/build/outputs/apk/debug/app-debug.apk`

---

## 4. Build a Signed Release APK (Production)

1. **Generate a release keystore (one time only — keep it safe!):**
   ```bash
   keytool -genkey -v -keystore janseba-release.jks -keyalg RSA -keysize 2048 -validity 10000 -alias janseba
   ```
2. **Create `android/keystore.properties`** by copying `android/keystore.properties.example`:
   ```properties
   storeFile=/full/path/to/janseba-release.jks
   storePassword=YOUR_STORE_PASSWORD
   keyAlias=janseba
   keyPassword=YOUR_KEY_PASSWORD
   ```
   *(Or provide `JANSEBA_KEYSTORE_PATH`, `JANSEBA_KEYSTORE_PASSWORD`, `JANSEBA_KEY_ALIAS`, and `JANSEBA_KEY_PASSWORD` as environment variables. Never commit `.jks` or `keystore.properties`!)*

3. **Build the web bundle & sync Android:**
   ```bash
   VITE_API_BASE_URL=https://YOUR-DEPLOYED-APP-URL npm run build:android:sync
   ```

4. **Compile the Release APK:**
   ```bash
   cd android
   ./gradlew assembleRelease   # On Windows: gradlew.bat assembleRelease
   ```
   Output: `android/app/build/outputs/apk/release/app-release.apk`

---

## 5. Install the APK on Your Android Phone

1. Copy `app-debug.apk` or `app-release.apk` to your phone (USB cable, Google Drive, or WhatsApp).
2. Tap the APK file on your Android phone.
3. If prompted, enable **"Install unknown apps"** for your file manager/browser.
4. Tap **Install**, then **Open**.
5. Grant **Camera** and **Photos/Media** permission when prompted to scan clinical observations, test slips, or handwritten prescriptions.

---

## 6. How to Build Future APK Updates

1. Make your code changes to the web app.
2. Increment `versionCode` (e.g., `1` → `2`) and `versionName` (e.g., `"1.0.0"` → `"1.1.0"`) inside `android/app/build.gradle`.
3. Rebuild and sync:
   ```bash
   VITE_API_BASE_URL=https://YOUR-DEPLOYED-APP-URL npm run build:android:sync
   ```
4. Run `./gradlew assembleRelease` inside `android/` (or **Build → Build APK(s)** in Android Studio) using the **same keystore** so Android allows installing the update cleanly over the previous version.
