# Android build and installation

The x86_64 QA APK built successfully with JDK 17 and an embedded Expo bundle. It is available at `apps/mobile/android/app/build/outputs/apk/debug/app-debug.apk`. Android tooling verified the Sunrise Public School label, QA package `com.arclivo.school.sunrise.qa`, target SDK 36 and the camera permission.

Initial Gradle attempts hit Java provisioning and native memory limits. A bounded Windows Ninja compile pool and lower Gradle concurrency completed the build. The initial installation command returned `device offline`. The existing and an independent read-only AVD were both offline during the checks. See the final report for any later device evidence.
