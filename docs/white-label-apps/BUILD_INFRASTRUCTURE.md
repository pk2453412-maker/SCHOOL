# White-Label Build Infrastructure & Measured Preflight

## Measured Host Environment Preflight (`runAndroidBuildPreflight`)

Captured via `runAndroidBuildPreflight()` on the current Windows development host (`2026-12-14T06:01:16Z`):

| Resource / Tool | Measured Status | Detail |
|---|---|---|
| Operating System | Available | `win32` (`10.0.26300`) |
| Logical CPUs | Available | `14` vCPU |
| System Memory | Constrained | `15,843 MiB` total / `798 MiB` free at idle probe |
| Free Disk Space | Available | `205,418 MiB` free |
| Node.js | Available | `v26.13.1` (`C:\Program Files\nodejs\node.exe`) |
| Java (`java` / `javac` / `keytool`) | Unavailable | Not installed (`JAVA_HOME` unset) |
| Android SDK (`ANDROID_SDK_ROOT`) | Unavailable | Not configured |
| Gradle / `adb` / `apksigner` | Unavailable | Not installed on `PATH` |
| Docker | Unavailable | Not installed on host |

**Preflight Verdict:** `androidBuildReady: false`, `signingReady: false` on the current development workstation.

## Target Production Build Runner Specification

Deploy the BullMQ `arclivo-mobile-app-builds` worker using `infrastructure/mobile-build/Dockerfile` on a dedicated Linux build runner or high-memory container (`>= 4 vCPU`, `>= 8 GiB` free RAM, `>= 30 GiB` SSD, OpenJDK 17, Android SDK `36.0.0`, `MOBILE_BUILD_CONCURRENCY=1`) with isolated volumes for `MOBILE_BUILD_WORK_ROOT`, `MOBILE_ARTIFACT_ROOT`, and `0400`-restricted `MOBILE_SIGNING_ROOT`.

See also: [Build Machine Setup](../../infrastructure/mobile-build/documentation/BUILD_MACHINE_SETUP.md).
