# Convert PYCODE AI to an Android APK

This workspace does not include Java, Gradle, or the Android SDK, so a compiled `.apk` binary cannot be generated directly inside this container. The project is already a complete, installable PWA and includes ready-to-use packaging configs (`twa-manifest.json` and `capacitor.config.ts`).

> **Important:** PYCODE AI runs its AI chat, PDF summarization, and image generation through secure server-side `/api/*` endpoints. Always wrap your **published HTTPS URL** so your API keys never enter the APK.

## Before You Package
1. **Publish the app** to a live HTTPS URL (you can use your deployed Share/Publish URL or a custom domain such as `https://app.pycodeaisolutions.co.in`).
2. **Update Firebase Authorized Domains**: In Firebase Console → Authentication → Settings → Authorized domains, add the exact hostname of your published app so Google Sign-In works inside Android.
3. If you use a custom domain, replace `ais-pre-x2dfmcpaqieujeyuja45qo-801921680928.asia-southeast1.run.app` in `twa-manifest.json` and `capacitor.config.ts` with your domain.

---

## Option 1: Fastest — PWABuilder (No Android Studio Needed, ~2 Minutes)
1. Open [https://www.pwabuilder.com](https://www.pwabuilder.com).
2. Paste your published HTTPS URL and click **Start**.
3. Wait for the PWA report card to verify your manifest and icons, then click **Package For Stores**.
4. Choose **Android** and configure:
   - **Package ID:** `in.co.pycodeaisolutions.pycodeai`
   - **App name:** `PYCODE AI`
   - **Launcher name:** `PYCODE AI`
   - **Version:** `1.0.0` (version code `1`)
   - **Signing key:** New (save the downloaded keystore file safely for future updates)
5. Download the ZIP. Inside you will get:
   - **`app-release-signed.apk`** — install directly on Android devices
   - **`app-release-bundle.aab`** — upload to Google Play Console
   - **`assetlinks.json`** — copy to `public/.well-known/assetlinks.json`, rebuild, and redeploy to hide the browser URL bar inside the app

---

## Option 2: Bubblewrap CLI (Trusted Web Activity)
Requires **Node.js 18+**, **JDK 17**, and the **Android SDK** on your computer.

```bash
npm install -g @bubblewrap/cli
bubblewrap build --manifest=twa-manifest.json
```

If you want to regenerate interactively against your live domain:
```bash
bubblewrap init --manifest=https://YOUR_DOMAIN/manifest.webmanifest
bubblewrap build
```

This outputs `app-release-signed.apk` and `app-release-bundle.aab`. To remove the browser address bar, add the SHA-256 fingerprint of your signing key to `public/.well-known/assetlinks.json` and redeploy.

---

## Option 3: Capacitor + Android Studio
Requires **Android Studio** on your computer.

```bash
npm install @capacitor/core @capacitor/cli @capacitor/android
npx cap add android
npx cap sync android
npx cap open android
```

In Android Studio:
1. Wait for Gradle sync to finish.
2. Go to **Build → Build Bundle(s) / APK(s) → Build APK(s)** (or **Generate Signed Bundle / APK** for release).
3. Your APK will be created under `android/app/build/outputs/apk/`.

Because `capacitor.config.ts` sets `server.url` to your hosted HTTPS app, all `/api/*` requests continue going through your secure backend.
