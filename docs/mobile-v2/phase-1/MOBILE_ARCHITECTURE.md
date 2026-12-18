# Arclivo School Cloud — Mobile App 2.0 Architecture (Phase 1)

## Overview
`apps/mobile` is a single shared multi-tenant React Native (`0.88.2`) and Expo (`58.1.3`) TypeScript application using Expo Router (`58.1.0`) file-based navigation, TanStack Query (`5.108.7`) for server state, Zustand (`5.1.0`) for auth/preferences/offline queues, Zod (`4.6.7`) for boundary validation, and `@arclivo/api-client` + `@arclivo/portal-core` shared monorepo packages.

It supports:
- Master neutral school discovery app (`com.arclivolabs.schoolcloud` / Expo Go during development).
- Optional single-school white-label Android APK lock (`EXPO_PUBLIC_SCHOOL_ID` / `EXPO_PUBLIC_SCHOOL_CODE` via `src/config/public-env.ts`).
- Shared backend ERP APIs hosted in `apps/web` (`packages/auth`, `packages/permissions`, `packages/database`).

## Tech Stack & Compatibility
| Package | Installed Version | Purpose |
| --- | --- | --- |
| `expo` | `58.1.3` | Expo SDK 58 managed workflow runtime |
| `expo-router` | `58.1.0` | Typed file-based navigation stacks & role tabs |
| `react` / `react-native` | `19.3.0` / `0.88.2` | Core UI runtime (New Architecture compatible) |
| `expo-secure-store` | `58.0.4` | Encrypted OS storage for refresh credentials & device key ID |
| `@react-native-async-storage/async-storage` | `3.1.1` | Non-sensitive theme, language, and offline queue storage |
| `@react-native-community/netinfo` | `12.0.1` | Connectivity monitoring (`OfflineBanner` + sync triggers) |
| `@tanstack/react-query` | `5.108.7` | Server state caching, deduplication, focus refresh |
| `zustand` | `5.1.0` | Client auth state machine, preferences, offline drafts |
| `react-hook-form` + `zod` | `7.93.0` + `4.6.7` | Form & response boundary validation |
| `lucide-react-native` + `react-native-svg` | `0.468.0` + `15.16.0` | Unified outline iconography & vector charts |

### Expo Go vs. Custom Development Build vs. Release APK
- **Expo Go**: Compatible with all UI screens, Auth, Discovery, TanStack Query, SecureStore, Camera/Image/Document Picker, and LAN dev APIs (`http://192.168.x.x:3000`). Push remote notifications (`expo-notifications`) and full release splash/icon overrides require a Custom Development Build or EAS/standalone APK on SDK 58 Android.
- **Custom Development Build (`expo-dev-client` `58.0.23`)**: Required for testing remote FCM/APNs push tokens, native deep linking (`arclivoschool://`), and hardware keystore testing with `eas build --profile development`.
- **Standalone Release APK**: Excludes `__DEV__` diagnostics route (`/(shared)/dev-diagnostics` redirects to `/(shared)/settings`), rejects loopback/private HTTP URLs (`assertMobileApiConfigured`), and embeds school-specific package/branding when white-label flags are set.

## Directory Structure
```text
apps/mobile/
├── app/                         # 76 TSX files: 9 _layout.tsx + 67 entry/screen routes
│   ├── _layout.tsx              # Root providers, biometric lock, deep link validation, auth sync
│   ├── index.tsx                # Launch gate routing by persisted session/school
│   ├── (auth)/                  # School select, Login, Two-factor, Activation, Recovery
│   ├── (workspace)/             # Multi-role/school/branch switcher, maintenance, force-update
│   ├── (admin)/                 # School Admin, Principal, Vice Principal, HR, Accountant desks
│   ├── (student)/               # Student home, courses, homework, quizzes, results, calendar, campus
│   ├── (parent)/                # Guardian multi-child switch, academics, fees, PTM, transport/hostel
│   ├── (teacher)/               # Teacher periods, register attendance, homework, grading, marks
│   ├── (employee)/              # Staff check-in/out, leave, tasks, payslips, assets, documents
│   └── (shared)/                # Notifications, prefs, settings, security, scanner, offline queue, dev diagnostics
└── src/
    ├── api/                     # http-core.ts, session-client.ts, query-client.ts, client.ts
    ├── components/              # Compatibility bridges + domain widgets (attendance, media, update)
    ├── config/                  # public-env.ts & environment.ts validated URL & white-label loader
    ├── design-system/           # Unified UI foundation (tokens, themes, primitives, components, layouts)
    ├── features/                # school-discovery, role-routes, session-lifecycle, push-manager
    ├── localization/            # i18n.tsx wrapping @arclivo/portal-core Hindi/English dictionaries
    ├── navigation/              # guards.ts & route-policy.ts RBAC navigation protection
    ├── offline/                 # safe-cache.ts & sync-engine.ts idempotent draft queue
    ├── permissions/             # role-capabilities.ts role-to-module/action capability matrix
    ├── security/                # secure-storage, biometric-lock, deep-link, qr-validator
    ├── storage/                 # file-manager.ts & upload-queue.ts app-private temp doc cache
    ├── stores/                  # auth.store.ts, offline.store.ts, preferences.store.ts
    ├── theme/                   # Re-exports unified @/design-system ThemeProvider & tokens
    └── utils/                   # diagnostics.ts sanitized runtime checks
```

## Layer Separation
1. **Transport & API (`src/api/`)**: Single `mobileApi` client handles base URL validation, correlation IDs (`mob_*`), timeouts, `AbortSignal`, single-flight refresh rotation, bounded retries (`408`/`502`/`504`), and sanitized error classification (`offline`, `unreachable`, `timeout`, `unauthorized`, `revoked`, `forbidden`, `rate_limited`, `maintenance`, `server`).
2. **Auth State & Secure Storage (`src/stores/auth.store.ts`, `src/security/secure-storage.ts`)**: Access tokens live in memory only; refresh tokens & per-device key IDs stay in Expo SecureStore (`WHEN_UNLOCKED_THIS_DEVICE_ONLY`).
3. **Server State (`src/api/query-client.ts`)**: All TanStack Query keys include `schoolId` and/or `workspaceEpoch`; `clearPrivateMobileQueryCache()` clears `QueryClient` memory on logout, school switch, role switch, or session revocation.
4. **Authorization (`src/permissions/role-capabilities.ts`, `src/navigation/`)**: Client UI hides unauthorized tabs/actions using server bootstrap capabilities, while PostgreSQL/API route middleware enforces authoritative RBAC & tenant isolation on every endpoint.
