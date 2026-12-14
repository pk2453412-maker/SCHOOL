# Self-Hosted Android APK Build Machine Setup

## Purpose

Android APK compilation (Gradle + NDK/SDK + Hermes + `apksigner`) is CPU- and memory-intensive and MUST run in an isolated build container or dedicated worker host rather than on the primary Next.js + PostgreSQL VPS if RAM is below 32 GB.

## Verified Minimum Hardware Recommendation (Per Concurrent Build = 1)

- **vCPU:** 4+ cores
- **RAM:** 8 GB free / 16 GB total (`MOBILE_BUILD_CONCURRENCY=1`)
- **Free Disk:** 30 GB+ SSD (`storage/temporary-builds` + Gradle cache + `storage/app-artifacts`)
- **OS:** Ubuntu 24.04 LTS x86_64 (Docker container or dedicated Linux VM)

## Required Software Stack

- OpenJDK 17 (`JAVA_HOME`) with `keytool`
- Android Command-Line Tools & SDK (`ANDROID_SDK_ROOT`), Build-Tools `36.0.0` (`zipalign`, `apksigner`, `aapt`), Platform SDK corresponding to Expo SDK `55.x`
- Node.js 24 LTS + `pnpm@10.28.0`
- `bash`, `tar`, `openssl`, `sha256sum`
- Docker build image: `infrastructure/mobile-build/Dockerfile`

## Verification Preflight

Run `bash infrastructure/mobile-build/scripts/preflight.sh` and inspect `/admin/mobile-apps/settings` to confirm green status across JDK, Android SDK, disk quota, and worker isolation before enabling `MOBILE_RUN_ANDROID_BUILDS=true`.
