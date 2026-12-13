# iOS Build Guide (`com.arclivolabs.schoolcloud`)

## Prerequisites (External)
- macOS workstation (or EAS Cloud iOS build runner with Apple Developer membership), Xcode matching Expo SDK 58 / React Native 0.88 requirements, CocoaPods, Apple Distribution Certificate, Provisioning Profiles (App Store & Ad Hoc/Development), and Push Notification key (APNs `.p8`).
- Because this build environment runs Windows, **no iOS `.ipa`, CocoaPods pod install, or Xcode simulator compilation has been executed or claimed**.

## Configured iOS Settings (`apps/mobile/app.config.ts`)
- Bundle identifier: `com.arclivolabs.schoolcloud` (`buildNumber: "1"`, `supportsTablet: true`).
- `associatedDomains`: `["applinks:portal.school.arclivolabs.com"]` (deploy `/.well-known/apple-app-site-association` on the portal domain before production launch).
- `infoPlist` minimum permission descriptions configured for Camera (`NSCameraUsageDescription`), Photo Picker (`NSPhotoLibraryUsageDescription`), and optional Face ID (`NSFaceIDUsageDescription`), with `ITSAppUsesNonExemptEncryption: false`.

## Build Profiles
- Development Simulator build (`eas.json`: `"ios": { "simulator": true }`).
- Production App Store / TestFlight build (`eas.json`: `"production"` profile -> requires Apple Developer account & App Store Connect record verification).
