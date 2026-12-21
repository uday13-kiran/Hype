# Hype — Cross-Platform Social Media App (Free-Tier Architecture)

Hype is a modern, minimal social media application for **Android and iOS** built with **React Native, Expo (SDK 58), TypeScript, React Navigation, Firebase Spark (Free), and Cloudinary (Free)**.

---

## Architecture & Cost Guarantees (100% Free Tier)

| Layer | Service | Cost Tier | Notes |
| --- | --- | --- | --- |
| Mobile Client | React Native + Expo + TypeScript | Free / OSS | Runs directly in **Expo Go** on Android & iOS |
| Navigation | React Navigation (`native-stack`, `bottom-tabs`) | Free / OSS | Custom forest-green tab bar & smooth transitions |
| Auth & Persistence | Firebase Authentication + `AsyncStorage` | Spark (Free) | Session persists across app restarts via `getReactNativePersistence` |
| Database & Real-Time | Cloud Firestore | Spark (Free) | Root collections, `onSnapshot` live updates, cursor pagination |
| Image Storage & CDN | Cloudinary (`unsigned` preset + `f_auto,q_auto`) | Free Plan | Local compression via `expo-image-manipulator` + URL optimization |
| Chat & Share | Local React Context (`DummyChatContext`) | Free / Local | Explicitly temporary local preview UI (no backend writes) |

**Never used:** Firebase Blaze, Cloud Functions, Firebase Storage, paid APIs, or client-side Cloudinary API secrets.

---

## Quick Start

### 1. Install Dependencies
```bash
npm install
```

### 2. Add Your API Keys to `.env`
A dedicated `.env` file exists at the project root (`./.env`), alongside `.env.example`.
Open `.env` and paste your Firebase Web App credentials and Cloudinary unsigned preset details:

```env
EXPO_PUBLIC_FIREBASE_API_KEY=...
EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN=...
EXPO_PUBLIC_FIREBASE_PROJECT_ID=...
EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=...
EXPO_PUBLIC_FIREBASE_APP_ID=...

EXPO_PUBLIC_CLOUDINARY_CLOUD_NAME=...
EXPO_PUBLIC_CLOUDINARY_UPLOAD_PRESET=...
```

> Environment variables are read statically in [src/config/env.ts](src/config/env.ts). Never commit `.env` (already listed in `.gitignore`).

### 3. Configure Firebase & Cloudinary
Follow the complete step-by-step instructions in [docs/SETUP_GUIDE.md](docs/SETUP_GUIDE.md) to:
1. Enable Firebase Email/Password Authentication.
2. Create Cloud Firestore and deploy [firebase/firestore.rules](firebase/firestore.rules) & [firebase/firestore.indexes.json](firebase/firestore.indexes.json).
3. Create a restricted Cloudinary **Unsigned Upload Preset**.

### 4. Run the App
```bash
npx expo start --clear
```
Scan the QR code with **Expo Go** on Android or iOS, or launch on an emulator/simulator (`npm run android` / `npm run ios`).

---

## Project Structure

```text
HYPE/
├── .env                         # Paste your local Firebase & Cloudinary keys here (gitignored)
├── .env.example                 # Template documenting required EXPO_PUBLIC_* variables
├── App.tsx                      # Root providers & navigation entrypoint
├── app.json                     # Expo config & image-picker permissions/plugins
├── docs/
│   └── SETUP_GUIDE.md           # Full Firebase, Cloudinary, Security & Testing guide
├── firebase/
│   ├── firestore.rules          # Restrictive Firestore Security Rules (Spark-compatible)
│   └── firestore.indexes.json   # Composite indexes for feeds & notifications
└── src/
    ├── components/              # Avatar, HypeLogo, PostCard, ShareSheet, PostOptionsSheet, StateViews
    ├── config/                  # env.ts (reads .env), firebase.ts (Auth + AsyncStorage + Firestore)
    ├── context/                 # AuthContext, NotificationsContext, DummyChatContext, ToastContext
    ├── navigation/              # RootNavigator, MainTabNavigator (custom bottom bar)
    ├── screens/                 # Auth, Home, Explore, CreatePost, Notifications, Profile, PostDetail, Chat
    ├── services/                # authService, userService, postService, followService, notificationService, cloudinaryService
    ├── theme/                   # Warm cream & dark forest-green design tokens
    ├── types/                   # TypeScript interfaces and navigation param lists
    └── utils/                   # Cloudinary delivery URL optimizer, formatters, friendly error mapping
```

---

## Verification Commands

```bash
npx tsc --noEmit
npx expo lint
npx expo-doctor
```
