# 07 — Role Navigation & Platform Capability Matrix

## Navigation Matrix
- Source of truth: `apps/mobile/src/features/workspace/role-registry.ts` (`TARGET_12_ROLE_REGISTRY`).
- Guarded via `apps/mobile/src/navigation/guards.ts` (`WorkspaceRouteGuard`) and `apps/mobile/src/navigation/route-policy.ts` (`isRouteAuthorizedForSession`).
- Every role spec defines at most 5 bottom tabs, permission- and module-filtered quick actions, Hindi & English display labels, target phase, and separated `My Workspace` employee self-service.

## Platform Capability Matrix (`platform-capabilities.ts`)
| Capability | Android Native APK | iPhone Safari PWA |
| --- | --- | --- |
| School Launcher Identity | Build-time APK icon/name/package | Web Manifest + Apple Touch Icon |
| Camera / QR / Barcode | Native `expo-camera` | Web Media Stream / manual code fallback |
| PDF Download / Share | Native filesystem + sharing | Browser download / Web Share where supported |
| Background GPS (Driver) | Supported with runtime permission | Unsupported on iOS Safari PWA |
| Push Notifications | Expo / FCM | Limited Web Push |
| Offline Cache | AsyncStorage + SecureStore | Limited browser storage |
| Printing | Native print adapter | Browser `window.print()` |
