# Arclivo School Cloud Mobile App (`apps/mobile`)

Shared Expo Router React Native source serving Student, Parent, Teacher, Employee, School Admin, and Campus Operations staff across tenant schools. Development defaults to `com.arclivolabs.schoolcloud`; isolated white-label Android builds inject a school-specific package ID, name and branding assets.

## Quick Commands (run from repository root)
- TypeScript check: `node_modules/.bin/tsc -p apps/mobile/tsconfig.json --noEmit`
- Automated mobile tests: `node_modules/.bin/vitest run --config apps/mobile/vitest.config.ts`
- Validate Expo config: `cd apps/mobile && ../../node_modules/.bin/expo config --type public`
- Export Android JS bundle: `cd apps/mobile && ../../node_modules/.bin/expo export --platform android --output-dir dist/android`

See [mobile-architecture.md](../../docs/architecture/mobile-architecture.md), [mobile-security.md](../../docs/security/mobile-security.md), [mobile-development.md](../../docs/development/mobile-development.md), [android-build.md](../../docs/deployment/android-build.md), and [ios-build.md](../../docs/deployment/ios-build.md).
