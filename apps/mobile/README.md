# ALPHA TRADING — Mobile (Capacitor / Android)

Powered by Sasith.

This wraps the `@alpha/web` build in a native Android shell via Capacitor.

## Prerequisites
- Node 20+, pnpm 12+
- Android Studio (for the Android project / SDK)
- JDK 17

## Build the APK
```bash
# from repo root
pnpm install
pnpm --filter @alpha/web build      # builds apps/web/dist
pnpm --filter @alpha/mobile add:android   # first time only: generates android/
pnpm --filter @alpha/mobile sync
pnpm --filter @alpha/mobile build:apk     # produces android/app/build/outputs/apk/release
```

The debug APK: `pnpm --filter @alpha/mobile build:android`.

## Distribution
- The release APK is at `android/app/build/outputs/apk/release/app-release-unsigned.apk`.
- Sign it with your keystore, or use `./gradlew bundleRelease` for an `.aab` (Play Store).
- For installs outside the Play Store, host the signed `.apk` and let users sideload.

## API endpoint
The bundled web build calls the API at the same origin. For a native app you must
point the web build at your deployed API. Set `VITE_API_BASE` at build time (not yet
wired — see `apps/web/src/lib/api.ts`) or serve the API from the app via a local
embedded server. Documented as a known limitation.