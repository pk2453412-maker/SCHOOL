# Mobile Release Readiness Checklist

## Pre-Release Verification Gates
- [ ] Register & verify unique ownership of `com.arclivolabs.schoolcloud` on Google Play Console and Apple App Store Connect.
- [ ] Provision production PostgreSQL migration `20270404000100_enterprise_mobile_platform` and verify RLS (`mobile-isolation.test.ts`).
- [ ] Configure real production domain (`EXPO_PUBLIC_API_BASE_URL`, `EXPO_PUBLIC_PORTAL_BASE_URL`) over HTTPS with valid TLS and publish `assetlinks.json` + `apple-app-site-association`.
- [ ] Configure FCM service credentials (Android) and APNs `.p8` key (iOS) on VPS/EAS and enable live push dispatch cleanly in `@arclivo/communication`.
- [ ] Configure production/sandbox payment gateway merchant credentials and complete policy compliance review (Play Payments & App Store guidelines for school fee billing).
- [ ] Create dedicated fictional Demo Review School account with zero real student/child PII for Play Store / App Store reviewers.
- [ ] Publish Privacy Policy URL, Support URL, Data Safety declarations, Content Rating, and documented school-reviewed Account Deletion procedure.
- [ ] Complete Android emulator + physical device test matrix and macOS/Xcode iOS Simulator + TestFlight device testing (small/mid-range Android screens, iOS dark mode, dynamic font scaling, slow 3G/offline mode).
- [ ] Set production `MobileAppVersionPolicy` (`minSupportedVersion`, `recommendedVersion`) via `/admin/mobile`.
