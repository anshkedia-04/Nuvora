# Nuvora Mobile (Expo / React Native)

Full mobile conversion of **Nuvora** built with **Expo SDK 58**, **React Native**, and **TypeScript**, sharing the exact same Express + MongoDB + Groq AI backend as the web app.

## Running & Testing with Expo Go

1. Install **Expo Go** on your phone (iOS App Store or Android Play Store).
2. From the `mobile/` folder (or repo root using `npm run dev:mobile`):
   ```bash
   cd mobile
   npx expo start
   ```
3. Scan the QR code with:
   - **Android**: Expo Go app
   - **iOS**: Camera app (opens in Expo Go)

> If your phone is on a different Wi-Fi network than your computer, run:
> ```bash
> npx expo start --tunnel
> ```

## Backend API Configuration

`mobile/.env` defaults to your live Render API so Expo Go works immediately on any phone:
```env
EXPO_PUBLIC_API_URL=https://nuvora-api-hq25.onrender.com/api
```

To point to a **local** backend instead, replace it with your computer's LAN IP (not `localhost`):
```env
EXPO_PUBLIC_API_URL=http://192.168.1.X:5000/api
```

## Rebuilding the Offline TipTap Editor Bundle

The rich-text editor inside `react-native-webview` is bundled from the exact same `@tiptap` packages as `client/` into `src/components/editor/editorHtml.ts` (zero CDN dependencies, works offline inside Expo Go).

To regenerate it after editing `mobile/scripts/tiptap-bridge-entry.js`:
```bash
npm run build:mobile-editor
```

## Demo Credentials
- **Password**: `AjaiaDemo123!`
- **Owner**: `ansh@ajaia.demo`
- **Editor**: `priya@ajaia.demo`
- **Viewer**: `rahul@ajaia.demo`
