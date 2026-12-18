# Mobile Performance & Bundle Measurement Report (Phase 2)

## Measured Bundle & Dependency Metrics
- **Metro / Hermes Android Export (`expo export --platform android --clear`)**:
  - Modules bundled: `3200` (`expo-router/entry.js`)
  - Bundling duration (cold cache): `20,230 ms`
  - Hermes bytecode artifact (`entry-c8631e70b35b355da7441338e7285e73.hbc`): **`6,394,334` bytes** (`6.4 MB`)
  - Zero third-party heavy UI libraries (Paper/NativeBase/RN Elements) added; built on thin React Native `StyleSheet` primitives + `lucide-react-native` + `react-native-svg` already present in SDK 58.

## Structural & Runtime Performance Improvements Implemented
1. **Virtualization & Paginated Directories (`app/(admin)/people.tsx`)**:
   - Uses `FlatList` (`PAGE_SIZE = 20`, debounced `250ms` search) with light `PersonRow` dividers (`StyleSheet.hairlineWidth`) instead of rendering every directory record inside separate `View` + border/shadow card wrappers.
2. **Startup & Splash Gate (`app/index.tsx`)**:
   - Removed artificial delays, marketing splash banners, and multi-card render blocking; routes immediately once Zustand persistence (`hasHydrated`) and environment validation settle.
3. **Server State Deduplication & Low-Bandwidth Support**:
   - Single-flight token refresh lock prevents redundant parallel `/refresh` cascades.
   - `TanStack Query` request deduplication avoids double fetches across tabs.
   - `lowBandwidthMode` in `usePreferencesStore` prevents automatic video stream preloading (`app/(student)/courses/[id].tsx`).
4. **Reduced Rerendering & Skeleton Architecture**:
   - Replaced blocking spinners with lightweight shape skeletons (`DashboardSkeleton`, `ListSkeleton`, `ProfileSkeleton`, `TimetableSkeleton`), keeping cached screens responsive on pull-to-refresh.
   - Reduced-motion hook (`useReducedMotion`) respects OS accessibility settings.

## Measurement Honest Scope
- Automated Hermes bundle export (`6,394,334` bytes, `3200` modules) and Chrome render timings (`< 250ms` HTML paint per screen) are directly measured.
- Physical budget-Android FPS/frame-drop profiling remains **PENDING** on-device inspection (see `PHYSICAL_DEVICE_CHECKLIST.md`).
