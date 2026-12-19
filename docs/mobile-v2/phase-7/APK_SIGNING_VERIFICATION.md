# APK Signing Verification

## Verification Tool & Result

- Tool: `C:\Users\i-Windows\AppData\Local\Android\Sdk\build-tools\36.0.0\apksigner.bat`
- Command: `apksigner.bat verify --verbose --print-certs app-release.apk`
- Result: **Verifies**

| Field | Value |
| --- | --- |
| APK Signature Scheme v1 (JAR) | `false` |
| APK Signature Scheme v2 | `true` |
| APK Signature Scheme v3 | `false` |
| APK Signature Scheme v4 | `false` |
| SourceStamp | `false` |
| Number of signers | `1` |
| Signer #1 DN | `CN=Android Debug, OU=Android, O=Unknown, L=Unknown, ST=Unknown, C=US` |
| Certificate SHA-256 | `fac61745dc0903786fb9ede62a962b399f7348f0bb6f899b8332667591033b9c` |
| Certificate SHA-1 | `5e8f16062ea3cd2c4a0d547876baa6f38cabf625` |
| Key algorithm / size | RSA 2048-bit |

## Production Signing Status

**NOT PRODUCTION-SIGNED.** This artifact is signed with the local `debug.keystore` strictly for local preview and emulator testing. Do **not** distribute it to schools or publish it as a production release.

[build.gradle](file:///C:/Users/i-Windows/Documents/BOT/apps/mobile/android/app/build.gradle) now reads env-var-driven release signing credentials (`ANDROID_KEYSTORE_PATH`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD`, or `MYAPP_UPLOAD_*` Gradle properties) and fails the build when `ARCLIVO_REQUIRE_RELEASE_SIGNING=true` without credentials.
