# Octo Mobile · iOS & Android

## 1. The mobile app (no store, no installer, works over any network)

Open in iOS Safari or Android Chrome / Edge:

- `https://auth.octodesk.cn/mobile`

Sign in with the same Octo account as your desktop to read Done / Chat / Plan and send commands remotely — **no same-Wi-Fi requirement; 4G/5G works**. Compute and files stay on your computer.

- **iPhone / iPad**: open in Safari, tap Share → **Add to Home Screen** to run it as a standalone full-screen app.
- **Android**: open in Chrome / Edge and tap **Install Octo** (or *Add to Home Screen / Install app*).

## 2. Native `.apk` / `.ipa` build scaffold (Capacitor)

To compile store-ready Android APK or iOS IPA packages, run on a machine with the Android SDK (Android) or full Xcode (iOS):

```sh
cd mobile
npm install
npx cap add android   # generates the Android project (Android SDK required)
npx cap add ios       # generates the iOS project (full Xcode required)
npx cap sync
```
