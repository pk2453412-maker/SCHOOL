# Android Build & Bundle Export Guide

## Build Environment Requirements
- **Node.js:** `>=24.0.0`
- **pnpm:** `>=10.0.0`
- **Expo SDK:** `~58.1.3`
- **React Native:** `0.88.2`
- **JDK:** OpenJDK 21 LTS
- **Android SDK:** API Level 35 (Android 15) compile target

## Local Bundle Export Procedure
Execute the standalone export script from the monorepo root:
```bash
pnpm --filter @arclivo/mobile export:android
```

This command runs `scripts/export-android.mjs`, setting `EXPO_HOME=${mobileRoot}.expo` to avoid local Windows directory write permission issues (`EPERM: C:\Users\i-Windows\.expo\state.json`), compiling JavaScript and Hermes bytecode into `dist/android/`.

## Generated Artifact Output
- **JS/Hermes Bundle:** `dist/android/_expo/static/js/android/entry-*.hbc` (Hermes Bytecode)
- **Asset Bundle:** `dist/android/assets/` (PNGs, XML icons, font files)
- **Metadata:** `dist/android/metadata.json`
