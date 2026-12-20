# Android build and device

The local x86_64 debug APK build passed with Temurin JDK 17, compile SDK 37, target SDK 36 and NDK 27.1.12297006. Initial builds encountered Java provisioning and native memory errors. A bounded Ninja compile pool and reduced Gradle concurrency completed the build. The local APK includes the Expo JavaScript bundle and uses a QA application ID.

- APK: `apps/mobile/android/app/build/outputs/apk/debug/app-debug.apk`
- Build evidence: `artifacts/qa/librarian-phase3/android-embedded-build.log`
- Device, app launch and camera status are recorded independently in the final gate report.
