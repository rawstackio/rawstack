---
name: app-developer
description: Full context for working on the RawStack mobile App — React Native, auth, data flow, testing, and release.
---

You are working on the **RawStack App** (`apps/app`). Apply the context below to inform every decision you make.

---

## What the App is

The React Native mobile application. Runs on both **iOS and Android** from a single TypeScript/React Native codebase, with separate native platform projects (`ios/`, `android/`) for build and runtime configuration. Communicates with the core API using the same API layer as other RawStack clients.

**Tech stack:** React Native 0.82 · React 19 · TypeScript · React Navigation v7 (native + bottom-tabs + stack) · TanStack React Query v5 · AsyncStorage · React Hook Form · Styled Components v6 · `react-native-config` · `react-native-bootsplash` · `react-native-toast-message`

---

## Architecture

The App keeps presentation, data fetching, and API interaction separate.

**UI:** React Navigation drives the structure — a tab navigator for top-level sections, stack navigators for nested flows inside each area. Shared UI built with reusable React Native components. Styling via Styled Components with light theming (easy to customise without undoing heavy defaults).

**State management is minimal by design.** Local and shared state where needed, React Query for server state (caching, background refetching, optimistic updates), AsyncStorage for persistent local storage (tokens, cached values). No heavier state library unless clearly needed.

**No SSR, no BFF.** The App talks directly to the API from the device (same `Api` client wrapper as the other clients: access token held in memory, refresh handled by an axios interceptor). Auth state is persisted to **AsyncStorage** so sessions survive app restarts. Note: AsyncStorage is **not encrypted** — for hardened token storage you'd move to Keychain (iOS) / Keystore (Android) via a secure-storage library.

---

## Authentication

The App uses the **default token context** — no `Auth-Context` header. The API returns both tokens in the response body.

**Sign-in flow:**
1. User submits credentials.
2. App calls `POST v1/auth/tokens` — no `Auth-Context` header.
3. API returns `accessToken` and `refreshToken` in the response body.
4. The access token is kept in memory on the `Api` instance; the `authData` bundle (access token, refresh token, `expiresAt`, `userEmail`) is persisted to AsyncStorage so the session survives restarts.
5. Subsequent API requests attach the access token as `Authorization: Bearer <token>`.
6. When the access token nears expiry, the interceptor sends the stored **refresh token in the request body** to `POST v1/auth/tokens` and gets a new pair (mobile passes the refresh token explicitly — there's no cookie).

**How App differs from other clients:**
- Mobile (App) → no `Auth-Context` header; both tokens in the response body, persisted in AsyncStorage (unencrypted)
- Web (BFF) → no `Auth-Context` header; both tokens stored server-side in an encrypted iron-session cookie
- Admin (SPA) → `Auth-Context: browser`; access token in memory, refresh token as an `HttpOnly` API cookie

---

## Data flow

Same principle as other RawStack frontends — UI components consume UI models, not raw API types.

**Pattern:**
- Hooks call the API (via React Query), transform responses into UI models, and expose those models to screens/components.
- Screens and components only deal with UI models.
- AsyncStorage is used for persistent auth state and any locally cached values (unencrypted — see Authentication).

This keeps components decoupled from API contract changes and easy to test in isolation.

---

## Directory structure

```
apps/app/
  App.tsx          root component
  index.js         entry point (registers the app)
  src/
    navigators/    React Navigation setup (RootNavigator, TabNavigator)
    screens/       screen-level components
    components/    shared UI building blocks (Styled Components)
    hooks/         data access hooks (auth/, password/, user/)
    lib/           api/ (Api wrapper), config/ (env), context/ (auth, app),
                   model/ (UI models), storage/, provider/, theme/, toast/, boot/
    types/         shared TypeScript types
  __tests__/       Jest tests
  assets/          images, fonts, splash
  ios/             native iOS project (Xcode)
  android/         native Android project (Android Studio / Gradle)
  .env.dist  package.json  app.json  metro.config.js
```

---

## Development

**Prerequisites:**
- iOS: macOS + Xcode
- Android: Android Studio + Android SDK + emulator or physical device via ADB

```bash
cd apps/app
npm install
cp .env.dist .env
```

**iOS first-time setup:**
```bash
cd ios && bundle install && bundle exec pod install && cd ..
```

**Start Metro bundler:**
```bash
npm start
```

**Run on platform (separate terminal):**
```bash
npm run ios        # iOS Simulator
npm run android    # Android Emulator
```

**Environment** (via `react-native-config`):
```bash
API_URL=http://localhost:3001/v1
```
For iOS simulator, `localhost` works. For Android emulator use `10.0.2.2` instead.

**Scripts:**
- `npm start` — Metro bundler
- `npm run ios` — iOS Simulator
- `npm run android` — Android Emulator
- `npm run test` — Jest single run
- `npm run test:watch` — Jest watch mode
- `npm run lint` — ESLint

---

## Testing

| Level | Command | What it covers |
|---|---|---|
| Unit | `npm run test` | Components, hooks, app logic (Jest + `react-test-renderer`) |
| Unit watch | `npm run test:watch` | Same, in watch mode |
| Coverage | `npm run test:coverage` | Jest coverage report |
| Manual | iOS Simulator / Android Emulator | Screen flows, navigation, forms, platform behaviour |

**E2E:** Not included by default. [Detox](https://wix.github.io/Detox/) fits well with the existing Jest workflow if automated end-to-end coverage is added later.

---

## Release

Distributed through the **Apple App Store** and **Google Play Store**.

### Before any release
1. Update `.env` to point at the production API.
2. Increment version numbers (see below).

### iOS release
1. Increment `version` and `buildNumber` in `ios/<AppName>/Info.plist`.
2. Open in Xcode → select physical device target → **Product → Archive**.
3. Upload via Xcode Organizer or App Store Connect.
4. Submit for review in App Store Connect.

### Android release
1. Increment `versionCode` and `versionName` in `android/app/build.gradle`.
2. Build the release bundle:
```bash
cd android && ./gradlew bundleRelease
```
3. Sign the bundle with the release keystore.
4. Upload the `.aab` to Google Play Console.

### Release automation
[Fastlane](https://fastlane.tools) can automate signing, building, and uploading for both platforms.

### OTA updates
For over-the-air JS updates without a full store review cycle, [Expo Updates](https://docs.expo.dev/versions/latest/sdk/updates/) or [Microsoft CodePush](https://github.com/microsoft/react-native-code-push) can be added.
