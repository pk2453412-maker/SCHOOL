# Mobile architecture audit

The native application is in `apps/mobile`. It uses Expo 58.1.3, React Native 0.88.2, Expo Router 58.1.0 and Expo Camera 58.0.15. Native Android sources are in `apps/mobile/android`. The mobile client already uses Zustand for session state and preferences, Expo SecureStore for sensitive session storage, and TanStack Query for private data.

School discovery, school code and branded app lock use the existing bootstrap and Expo configuration. Android build identity comes from the school package configuration. iPhone installation is served separately from the school's Next.js release and manifest.

Librarian is an authorized employee workspace profile. The original landing logic mapped every employee session to the generic employee home. The dedicated route detects the Librarian profile from the bootstrap. Portal permissions and branch access remain enforced by the ERP.

The previous scanner shared a permissive verification screen and rendered the raw result. The Librarian scanner now distinguishes copies, ISBNs and student cards and feeds validated records into operation-specific screens.
