# Hype Setup, Security & Testing Guide

This guide walks through setting up **Firebase Spark (Free)**, **Cloudinary (Free)**, deploying **Firestore Security Rules & Indexes**, running in **Expo Go**, and verifying all features end-to-end.

---

## 1. Environment Variables (`.env`)

Hype reads configuration from the root `.env` file via `src/config/env.ts` using Expo's built-in `EXPO_PUBLIC_` inlining.

1. Open `./.env` at the root of the project (`HYPE/.env`).
2. Fill in the 7 public configuration keys:
   - `EXPO_PUBLIC_FIREBASE_API_KEY`
   - `EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN`
   - `EXPO_PUBLIC_FIREBASE_PROJECT_ID`
   - `EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID`
   - `EXPO_PUBLIC_FIREBASE_APP_ID`
   - `EXPO_PUBLIC_CLOUDINARY_CLOUD_NAME`
   - `EXPO_PUBLIC_CLOUDINARY_UPLOAD_PRESET`
3. Restart Metro whenever `.env` changes:
   ```bash
   npx expo start --clear
   ```

**Security Note:** Never add `CLOUDINARY_API_SECRET` or any private admin key to `.env` or source files.

---

## 2. Firebase Spark (FREE) Configuration

### Step 2.1: Create Project & Web App
1. Go to [Firebase Console](https://console.firebase.google.com/) and create a project on the **Spark (Free)** plan (do **not** upgrade to Blaze).
2. Under **Project Overview -> Add app**, choose **Web (`</>`)** to get your `firebaseConfig` values and paste them into `.env`.

### Step 2.2: Enable Authentication
1. Open **Build -> Authentication -> Get started**.
2. Go to **Sign-in method** -> Enable **Email/Password**.

### Step 2.3: Create Cloud Firestore
1. Open **Build -> Firestore Database -> Create database**.
2. Choose **Standard edition**, pick your nearest region, and start in **Production mode** (we will immediately deploy strict rules).

### Step 2.4: Deploy Firestore Security Rules & Indexes

#### Option A — Firebase CLI (Recommended)
```bash
npm install -g firebase-tools
firebase login
firebase init firestore   # point rules to firebase/firestore.rules and indexes to firebase/firestore.indexes.json
firebase deploy --only firestore:rules,firestore:indexes
```

#### Option B — Firebase Console (No CLI)
1. **Rules**: Copy the entire contents of `firebase/firestore.rules` into **Firestore Database -> Rules** and click **Publish**.
2. **Indexes**: Open **Firestore Database -> Indexes -> Composite** and add each index defined in `firebase/firestore.indexes.json`:
   - `posts`: `visibility` (Ascending), `createdAt` (Descending)
   - `posts`: `visibility` (Ascending), `likesCount` (Descending), `createdAt` (Descending)
   - `posts`: `visibility` (Ascending), `userId` (Ascending), `createdAt` (Descending)
   - `posts`: `userId` (Ascending), `createdAt` (Descending)
   - `notifications`: `receiverId` (Ascending), `createdAt` (Descending)

---

## 3. Cloudinary FREE Plan Setup (Restricted Unsigned Upload)

Because Hype uses no paid backend or Cloud Functions, image uploads use Cloudinary's **restricted unsigned upload preset** directly from the mobile app:

1. Sign up / log in at [Cloudinary](https://cloudinary.com/) (Free plan).
2. Copy your **Cloud Name** from the Dashboard and paste it into `EXPO_PUBLIC_CLOUDINARY_CLOUD_NAME` in `.env`.
3. Go to **Settings (gear icon) -> Upload -> Add upload preset**:
   - **Upload preset name**: e.g. `hype_unsigned_preset`
   - **Signing Mode**: **Unsigned**
   - **Folder**: `hype` (keeps uploads organized)
   - **Use filename / Unique filename**: Enabled
   - **Allowed formats**: `jpg, jpeg, png, webp, heic` (restricts non-image uploads)
   - **Max file size**: `5242880` bytes (5 MB)
   - **Incoming Transformation** (optional free quota saver): Limit width `1440`, Quality `auto:good`
4. Save the preset and paste its exact name into `EXPO_PUBLIC_CLOUDINARY_UPLOAD_PRESET` in `.env`.

### Bandwidth Optimization in Hype
- Before upload, `prepareAndValidateImage` (`src/services/cloudinaryService.ts`) resizes post photos to max width `1440px` (`640px` for avatars) and compresses to JPEG `0.82`.
- On display, `getOptimizedImageUrl` (`src/utils/cloudinary.ts`) injects `f_auto,q_auto:good,w_...` into Cloudinary delivery URLs so feeds, thumbnails, and avatars consume minimal free-tier bandwidth.

---

## 4. Security Design & Spark-Only Limitations

Under **Firebase Spark**, Cloud Functions are unavailable, so Hype enforces integrity using **atomic Firestore transactions/batches paired with strict `existsAfter` / `getAfter` Security Rules**:

- **Users (`users/{uid}`)**: Only the owner (`request.auth.uid == uid`) can create or edit `displayName`, `displayNameLower`, `photoURL`, and `bio`. Password fields are strictly forbidden.
- **Likes (`posts/{postId}/likes/{uid}`)**: Document ID is the authenticated `uid`, making duplicate likes impossible. Rules enforce atomically that creating `likes/{uid}` increments `posts/{postId}.likesCount` by exactly `+1` (`getAfter`), and deleting it decrements by `-1`.
- **Follows (`follows/{uid}/following/{targetUid}` & `follows/{targetUid}/followers/{uid}`)**: Rules enforce `existsAfter` cross-validation so forward and reverse follow records can only be written or deleted together by the authenticated follower (`uid != targetUid`).
- **Notifications (`notifications/{id}`)**: Users can only read notifications where `receiverId == request.auth.uid`. Senders can only create notifications with `senderId == request.auth.uid`, `isRead == false`, and a valid underlying like/comment/follow record.
- **Limitation (Comments Counter without Cloud Functions)**: Unlike `likes/{uid}` (whose deterministic doc ID is `uid`), `comments/{commentId}` uses random auto-generated IDs, so Firestore Security Rules on `posts/{postId}` cannot call `existsAfter` on an unknown `commentId` inside the parent rule. To mitigate this on Spark, rules restrict comment-related updates on `posts/{postId}` strictly to `commentsCount` changes of exact `±1` (`>= 0`) by authenticated viewers, paired with `getAfter` validation on the `comments` subcollection rule. If strict server-side counter reconciliation is needed in the future, moving comment counting into a Cloud Function trigger is the recommended upgrade.

---

## 5. Expo Go Compatibility & Native Builds

- **Expo Go**: Fully supported! All libraries used (`firebase`, `@react-native-async-storage/async-storage`, `@react-navigation/*`, `expo-image`, `expo-image-picker`, `expo-image-manipulator`, `expo-file-system`, `expo-haptics`, `react-native-svg`) work inside Expo Go on SDK 58.
- **Standalone / Production Builds**: When building an APK/AAB/IPA with EAS Build (`npx eas-cli@latest build`), `app.json` already defines the `expo-image-picker` and `expo-image` config plugins plus iOS/Android camera & photo permissions. No manual `ios/` or `android/` edits are needed.

---

## 6. End-to-End Verification Checklist

1. **Auth & AsyncStorage Persistence**:
   - Register User A (`Display Name`, `Email`, `Password`). Verify `users/{uid}` is created in Firestore with no password field.
   - Force-close Expo Go and reopen -> User A stays logged in automatically.
   - Sign out from Profile -> returns cleanly to Login screen.
2. **Multi-User Feed & Visibility**:
   - Create User B on a second device/simulator.
   - Publish a `Public` post from User A -> User B sees it immediately in **For You** and **Explore**.
   - Publish a `Followers` post from User A -> hidden from User B until User B taps **Follow** on User A's profile, then visible in **Following**.
3. **Real-Time Likes, Comments & Notifications**:
   - With both User A and User B open, User B likes and comments on User A's post -> User A sees updated counts live without refreshing, and receives real-time Notifications (red dot badge on bell tab).
   - Attempt to like twice -> toggles cleanly between Like/Unlike; duplicate `likes/{uid}` records are impossible.
4. **Profile & Cloudinary Uploads**:
   - Open **Edit Profile**, select an avatar, update bio, save -> avatar uploads to Cloudinary with progress and updates across feed/profile.
5. **Post Management**:
   - Tap `•••` on own post -> edit caption/visibility or delete post -> disappears immediately from feeds & profile.
6. **Local Demo Chat & Share**:
   - Tap **Share** on any post -> select a suggested friend, add a note, tap **Send** -> open **Messages** (chat icon in Home header) -> verify the shared post preview bubble opens `PostDetail` on tap, and confirm local messages send without creating Firestore records.
