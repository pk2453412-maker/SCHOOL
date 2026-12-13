# Mobile Application Architecture (`Arclivo School Cloud`)

## Single-Codebase Multi-Tenant Strategy
- **One mobile codebase** (`apps/mobile`, `com.arclivolabs.schoolcloud`) serves all schools, branches, academic sessions, and user roles across Android and iOS.
- **No per-school builds**: school identity, approved logo, validated `#RRGGBB` light/dark accent colors, default locale (`en` / `hi`), enabled feature flags, and mobile policies load dynamically after public school lookup (`POST /api/auth/discover`) and authenticated bootstrap (`GET /api/v1/mobile/me`).
- **Centralized PostgreSQL & Prisma Backend**: `apps/mobile` connects strictly via typed REST APIs under `/api/v1/mobile/*`, `/api/v1/school/self-service/*`, and existing authorized `/api/v1/school/*` endpoints on `apps/web` (`https://api.school.arclivolabs.com` configurable via `EXPO_PUBLIC_API_BASE_URL`). Never connects directly to PostgreSQL or Redis.

## Technology Stack
- **Mobile Framework**: React Native (`0.88.2`), Expo SDK `58`, Expo Router (`~58.1.0`), TypeScript strict mode (`tsconfig.json`).
- **Styling & Animation**: Phase 02 exact light (`#F8FAFC` / `#FFFFFF` / `#4F46E5`) & dark (`#09090B` / `#18181B` / `#818CF8`) semantic tokens in `apps/mobile/src/theme/ThemeProvider.tsx`, validated school accent overrides (`validateThemeAccentHex`), Lucide icons, and React Native Animated skeletons/transitions.
- **State & Caching**: TanStack Query (`mobileQueryClient`) for server state, Zustand (`useAuthStore`, `usePreferencesStore`, `useOfflineQueueStore`) for volatile auth & preference/draft queues, React Hook Form + Zod for client form validation.
- **Shared Monorepo Packages**: Reuses `@arclivo/api-client` (`MOBILE_ENDPOINTS`, envelopes, idempotency keys, semver comparisons) and `@arclivo/portal-core` (`MobileWorkspaceKind`, 5-tab navigation contracts, EN/HI dictionaries, `Intl` currency/date formatters) — kept completely free of `server-only`, `@prisma/client`, and Node-only dependencies (`@arclivo/utils` is intentionally NOT imported into the RN bundle).
