# White-Label School Application Architecture

## Architectural Overview
The white-label architecture enables generating school-specific Android application APKs and iPhone Progressive Web Apps (PWAs) from a single master React Native codebase without source duplication or multi-repository overhead.

```
                  ┌─────────────────────────────────────────┐
                  │    Master Mobile Codebase (@arclivo/mobile) │
                  └────────────────────┬────────────────────┘
                                       │
            ┌──────────────────────────┴──────────────────────────┐
            ▼                                                     ▼
┌─────────────────────────┐                             ┌─────────────────────────┐
│ Android APK Build System │                             │  iPhone PWA Generation  │
│  (Expo / Metro Export)  │                             │   (Web Manifest Server) │
└───────────┬─────────────┘                             └───────────┬─────────────┘
            │                                                     │
            ▼                                                     ▼
┌─────────────────────────┐                             ┌─────────────────────────┐
│ School-Specific APKs    │                             │ School-Specific PWAs    │
│ - com.arclivo.school.sps│                             │ - sps.arclivo.com       │
│ - com.arclivo.school.gvs│                             │ - gvs.arclivo.com       │
└─────────────────────────┘                             └─────────────────────────┘
```

## Branding Injection Hierarchy
1. **Build-Time Branding:** Injected during Metro/Expo export via environment variables (`EXPO_PUBLIC_APP_NAME`, `EXPO_PUBLIC_SCHOOL_ID`, package identifier). Affects Android application package ID, launcher icon, splash assets, and native app label.
2. **Runtime Branding:** Dynamically fetched from `/api/v1/schools/branding` on application startup. Updates school logo, brand primary/secondary colors, portal domain, and support contact information.

## School Identity Isolation
- Each school receives a distinct Android Package ID (e.g., `com.arclivo.school.sunrise`).
- Cross-school session data is strictly isolated in secure storage using school-keyed namespace storage keys (`@arclivo:session:<schoolId>`).
