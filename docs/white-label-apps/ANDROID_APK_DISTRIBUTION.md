# Android APK distribution

`GET /api/v1/public/school-app/android/download` resolves the verified hostname, the school’s published pointer, and the matching build, package, certificate and artifact. It opens an immutable private file, streams SHA-256 verification and serves a full or single-range response with an artifact ETag. A mismatched If-Range validator receives the full current file. The APK is streamed into the response with bounded memory.

The artifact key is `app-artifacts/<schoolId>/android/<buildId>/school-app.apk`. The web and Android worker must see the same mounted `MOBILE_ARTIFACT_ROOT`. The folder is outside served website paths. Keep the web-facing service behind TLS and a trusted reverse proxy. Production policy must account for request limits, actual disk use, recovery of signing material, and current Android developer verification for the target regions and devices.

Android install guidance allows the normal system confirmation and links users to their school. It advises retaining Play Protect and reviewing security warnings. [Android developer verification](https://developer.android.com/developer-verification) · [Official distribution FAQ](https://developer.android.com/developer-verification/guides/faq)
