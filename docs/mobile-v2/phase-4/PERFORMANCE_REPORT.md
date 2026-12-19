# Performance Report — Phase 4

**Target:** Budget Android devices
**Focus Areas:** Startup, dashboard loading, timetable rendering, large lists, images, PDF memory, request deduplication, navigation

## Optimizations Implemented

### Request Management
- TanStack Query for server state with deduplication
- Single-flight token refresh prevents concurrent refresh storms
- Bounded retries (408/502/504 only)
- AbortSignal for request cancellation on unmount
- Query cache isolation via workspace epoch (prevents stale cross-session data)

### Image Optimization
- `useAuthorizedBinaryUri()` fetches images with Bearer token (no credentials in URLs)
- Blob → DataURL conversion for display
- Photo and logo images loaded on demand
- No unnecessary image preloading

### List Rendering
- `ListRow` components with `numberOfLines={1}` for truncation
- Flat scrolling lists (no nested scrolls)
- Skeleton placeholders during loading (`ListSkeleton`, `DashboardSkeleton`, `ProfileSkeleton`, `TimetableSkeleton`)
- Paginated/limited material display (slice(0, 12) for recent materials)

### PDF Memory
- Document viewer uses secure API paths (no token exposure in URLs)
- Blob-based document loading
- No PDF rendering library bundled in app (uses system document viewer)

### Navigation
- Expo Router file-based navigation (native performance)
- `router.replace()` for lesson navigation (no stack buildup)
- `router.push()` for forward navigation
- Shared routes for document viewer, notifications, requests, security

### Startup
- App bootstrap gate: env check → session restore → role routing
- Auth state machine prevents unnecessary re-authentication
- Session restoration from SecureStore (refresh token) + in-memory (access token)

## Dependencies (Minimal Set)

Production dependencies limited to Expo SDK, React Native, TanStack Query, Zustand, Zod, React Hook Form, Lucide icons, React Native SVG/Reanimated/Gesture Handler/Safe Area/Screens/Worklets.

No unnecessary heavy dependencies added.

## Performance Measurement

- TypeScript typecheck: passes
- Test suite: 16 tests, 540ms duration
- Bundle size: not measured (requires EAS build)
- Actual device performance: pending physical device access

## Known Considerations

- Large homework lists: filtered client-side after backend fetch (backend returns all, client filters)
- Large material lists: client-side search and filter
- Image loading: sequential, on-demand
- PDF memory: delegated to system viewer
