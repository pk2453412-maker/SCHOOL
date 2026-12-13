#!/usr/bin/env bash
set -Eeuo pipefail

BUILD_ID="${1:?build id required}"
SCHOOL_ID="${2:?school id required}"
APPLICATION_ID="${3:?application id required}"
MASTER_ROOT="${MOBILE_MASTER_ROOT:-$(cd "$(dirname "$0")/../../.." && pwd)/apps/mobile}"
WORK_ROOT="${MOBILE_BUILD_WORK_ROOT:-/tmp/arclivo-mobile-builds}"
ARTIFACT_ROOT="${MOBILE_ARTIFACT_ROOT:-/workspace/storage/app-artifacts}"

if [[ -z "${ANDROID_SDK_ROOT:-}" || -z "${JAVA_HOME:-}" ]]; then
  echo "ANDROID_SDK_ROOT and JAVA_HOME are required" >&2
  exit 2
fi
if [[ ! -d "$ANDROID_SDK_ROOT" || ! -x "$JAVA_HOME/bin/java" ]]; then
  echo "Android SDK or compatible Java runtime is unavailable" >&2
  exit 2
fi
if [[ ! -d "$MASTER_ROOT" ]]; then
  echo "Approved master mobile source is unavailable" >&2
  exit 2
fi

uuid_pattern='^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
if ! [[ "$BUILD_ID" =~ $uuid_pattern && "$SCHOOL_ID" =~ $uuid_pattern && "$APPLICATION_ID" =~ $uuid_pattern ]]; then
  echo "Expected generated UUIDs for build, school, and application" >&2
  exit 2
fi
if [[ "$WORK_ROOT" != /* || "$ARTIFACT_ROOT" != /* || "$(realpath -m "$WORK_ROOT")" == / || "$(realpath -m "$ARTIFACT_ROOT")" == / ]]; then
  echo "Configure dedicated absolute workspace and APK storage directories" >&2
  exit 2
fi
umask 027
mkdir -p "$WORK_ROOT" "$ARTIFACT_ROOT"
WORK_ROOT="$(realpath "$WORK_ROOT")"
WORKSPACE="$(mktemp -d "$WORK_ROOT/build-$BUILD_ID-XXXXXXXX")"
trap '[[ "$WORKSPACE" == "$WORK_ROOT"/build-"$BUILD_ID"-* ]] && rm -rf -- "$WORKSPACE"' EXIT

MASTER_REPO="$(cd "$MASTER_ROOT/../.." && pwd)"
# Use the monorepo lockfile and workspace dependencies on the same approved source tree.
# Credentials, previous builds and local workspace state stay out of the isolated copy.
if [[ -n "${MOBILE_BUILD_SOURCE_REVISION:-}" ]]; then
  [[ "$MOBILE_BUILD_SOURCE_REVISION" =~ ^[0-9a-f]{40}$ && "$MOBILE_BUILD_SOURCE_REVISION" == "${MOBILE_MASTER_SOURCE_REVISION:-}" ]] || exit 2
  git -C "$MASTER_REPO" archive "$MOBILE_BUILD_SOURCE_REVISION" package.json pnpm-lock.yaml pnpm-workspace.yaml tsconfig.base.json apps/mobile packages | tar -C "$WORKSPACE" -xf -
else
  tar -C "$MASTER_REPO" --exclude=node_modules --exclude=.next --exclude=android --exclude=.env \
    -cf - package.json pnpm-lock.yaml pnpm-workspace.yaml tsconfig.base.json apps/mobile packages | tar -C "$WORKSPACE" -xf -
fi
cd "$WORKSPACE"

BRAND_SOURCE="${MOBILE_BRANDING_ROOT:?MOBILE_BRANDING_ROOT required}/$APPLICATION_ID"
mkdir -p apps/mobile/assets/build
for brand_file in icon adaptive-icon splash notification-icon; do
  [[ -s "$BRAND_SOURCE/$brand_file.png" ]] || { echo "Approved school branding assets are missing" >&2; exit 2; }
  install -m 0440 "$BRAND_SOURCE/$brand_file.png" "apps/mobile/assets/build/$brand_file.png"
done

: "${EXPO_PUBLIC_APP_NAME:?EXPO_PUBLIC_APP_NAME required}"
: "${EXPO_PUBLIC_ANDROID_PACKAGE:?EXPO_PUBLIC_ANDROID_PACKAGE required}"
: "${EXPO_PUBLIC_APP_VERSION:?EXPO_PUBLIC_APP_VERSION required}"
: "${EXPO_PUBLIC_APP_VERSION_CODE:?EXPO_PUBLIC_APP_VERSION_CODE required}"
: "${EXPO_PUBLIC_PRIMARY_COLOR:?EXPO_PUBLIC_PRIMARY_COLOR required}"
: "${EXPO_PUBLIC_API_BASE_URL:?EXPO_PUBLIC_API_BASE_URL required}"
: "${EXPO_PUBLIC_SCHOOL_ID:?EXPO_PUBLIC_SCHOOL_ID required}"

pnpm install --filter @arclivo/mobile... --frozen-lockfile
pnpm --filter @arclivo/mobile exec expo prebuild --platform android --no-install
cd apps/mobile/android
./gradlew assembleRelease

APK="$(find app/build/outputs/apk/release -type f -name '*.apk' | head -n 1)"
if [[ -z "$APK" || ! -f "$APK" ]]; then
  echo "Expo/Gradle completed without creating an APK" >&2
  exit 1
fi
BUILD_TOOLS="$ANDROID_SDK_ROOT/build-tools/36.0.0"
if [[ ! -x "$BUILD_TOOLS/apksigner" || ! -x "$BUILD_TOOLS/aapt" ]]; then
  echo "Android signature and package verification tools are unavailable" >&2
  exit 2
fi
ANDROID_KEYSTORE_PATH="${MOBILE_SIGNING_ROOT:?MOBILE_SIGNING_ROOT required}/$APPLICATION_ID/release.keystore"
if [[ -z "${ANDROID_KEYSTORE_PASSWORD:-}" || -z "${ANDROID_KEY_ALIAS:-}" || -z "${ANDROID_KEY_PASSWORD:-}" ]]; then
  echo "Approved signing keystore and restricted passwords are required" >&2
  exit 2
fi
if [[ ! -f "$ANDROID_KEYSTORE_PATH" ]]; then
  echo "Configured signing keystore is unavailable" >&2
  exit 2
fi
"$BUILD_TOOLS/zipalign" -f 4 "$APK" "$WORKSPACE/app-release-aligned.apk"
"$BUILD_TOOLS/apksigner" sign \
  --ks "$ANDROID_KEYSTORE_PATH" \
  --ks-pass "env:ANDROID_KEYSTORE_PASSWORD" \
  --key-pass "env:ANDROID_KEY_PASSWORD" \
  --ks-key-alias "$ANDROID_KEY_ALIAS" \
  --out "$WORKSPACE/app-release-signed.apk" \
  "$WORKSPACE/app-release-aligned.apk"
APK="$WORKSPACE/app-release-signed.apk"
"$BUILD_TOOLS/apksigner" verify --verbose "$APK"
"$BUILD_TOOLS/aapt" dump badging "$APK" >"$WORKSPACE/apk-badging.txt"
grep -F "package: name='$EXPO_PUBLIC_ANDROID_PACKAGE' versionCode='$EXPO_PUBLIC_APP_VERSION_CODE' versionName='$EXPO_PUBLIC_APP_VERSION'" "$WORKSPACE/apk-badging.txt"

CHECKSUM="$(sha256sum "$APK" | awk '{print $1}')"
FINGERPRINT="$("$JAVA_HOME/bin/keytool" -exportcert -rfc -alias "$ANDROID_KEY_ALIAS" -keystore "$ANDROID_KEYSTORE_PATH" -storepass:env ANDROID_KEYSTORE_PASSWORD |
  openssl x509 -noout -fingerprint -sha256 | sed 's/^SHA256 Fingerprint=//')"
TARGET="$ARTIFACT_ROOT/$SCHOOL_ID/android/$BUILD_ID"
SCHOOL_ARTIFACT_QUOTA="${MOBILE_ARTIFACT_SCHOOL_QUOTA_BYTES:-2147483648}"
MOBILE_ARTIFACT_MAX_BYTES="${MOBILE_ARTIFACT_MAX_BYTES:-268435456}"
[[ "$SCHOOL_ARTIFACT_QUOTA" =~ ^[0-9]{1,12}$ && "$MOBILE_ARTIFACT_MAX_BYTES" =~ ^[0-9]{1,12}$ ]] || exit 2
mkdir -p "$ARTIFACT_ROOT/$SCHOOL_ID"
APK_BYTES="$(stat -c %s "$APK")"
SCHOOL_BYTES="$(du -sb "$ARTIFACT_ROOT/$SCHOOL_ID" | cut -f1)"
if (( APK_BYTES > MOBILE_ARTIFACT_MAX_BYTES || SCHOOL_BYTES + APK_BYTES > SCHOOL_ARTIFACT_QUOTA )); then
  echo "APK distribution storage quota exceeded" >&2
  exit 1
fi
mkdir -p "$TARGET"
if [[ -e "$TARGET/school-app.apk" ]]; then
  echo "An immutable APK already exists for this build" >&2
  exit 1
fi
install -m 0440 "$APK" "$TARGET/school-app.apk"
cat >"$TARGET/artifact-metadata.json" <<EOF
{"schoolId":"$SCHOOL_ID","applicationId":"$APPLICATION_ID","buildId":"$BUILD_ID","androidPackage":"$EXPO_PUBLIC_ANDROID_PACKAGE","version":"$EXPO_PUBLIC_APP_VERSION","versionCode":$EXPO_PUBLIC_APP_VERSION_CODE,"sha256":"$CHECKSUM","certificateFingerprint":"$FINGERPRINT"}
EOF
echo "$TARGET/school-app.apk"
