#!/usr/bin/env bash
set -Eeuo pipefail

# Provision an isolated per-school PKCS12 signing keystore without storing secrets in PostgreSQL or Git.
APPLICATION_ID="${1:?application uuid required}"
ANDROID_PACKAGE="${2:?android package identifier required}"
SCHOOL_NAME="${3:-Arclivo School}"
SIGNING_ROOT="${MOBILE_SIGNING_ROOT:-/srv/arclivo-school/signing-keys}"

uuid_pattern='^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$'
if ! [[ "$APPLICATION_ID" =~ $uuid_pattern ]]; then
  echo "Invalid application UUID" >&2
  exit 2
fi
if ! [[ "$ANDROID_PACKAGE" =~ ^com\.arclivolabs\.school\.[a-z][a-z0-9]{1,50}$ ]]; then
  echo "Invalid Android package identifier" >&2
  exit 2
fi
if ! command -v keytool >/dev/null 2>&1 || ! command -v openssl >/dev/null 2>&1; then
  echo "Java keytool and openssl are required" >&2
  exit 2
fi
if [[ -z "${ANDROID_KEYSTORE_PASSWORD:-}" || -z "${ANDROID_KEY_ALIAS:-}" || -z "${ANDROID_KEY_PASSWORD:-}" ]]; then
  echo "ANDROID_KEYSTORE_PASSWORD, ANDROID_KEY_ALIAS, and ANDROID_KEY_PASSWORD env vars are required" >&2
  exit 2
fi

umask 077
TARGET_DIR="$SIGNING_ROOT/$APPLICATION_ID"
KEYSTORE_PATH="$TARGET_DIR/release.keystore"
mkdir -p "$TARGET_DIR"

if [[ -f "$KEYSTORE_PATH" ]]; then
  echo "Keystore already exists at $KEYSTORE_PATH; refusing silent overwrite to protect APK update lineage." >&2
  exit 1
fi

SAFE_CN="$(printf '%s' "$SCHOOL_NAME" | tr -cd 'a-zA-Z0-9 ._-' | cut -c1-80)"
keytool -genkeypair -v \
  -storetype PKCS12 \
  -keystore "$KEYSTORE_PATH" \
  -alias "$ANDROID_KEY_ALIAS" \
  -keyalg RSA \
  -keysize 4096 \
  -validity 9125 \
  -storepass:env ANDROID_KEYSTORE_PASSWORD \
  -keypass:env ANDROID_KEY_PASSWORD \
  -dname "CN=${SAFE_CN:-Arclivo School}, OU=${ANDROID_PACKAGE}, O=Arclivo School Cloud, C=IN"

chmod 0400 "$KEYSTORE_PATH"
FINGERPRINT="$(keytool -exportcert -rfc -alias "$ANDROID_KEY_ALIAS" -keystore "$KEYSTORE_PATH" -storepass:env ANDROID_KEYSTORE_PASSWORD |
  openssl x509 -noout -fingerprint -sha256 | sed 's/^SHA256 Fingerprint=//')"

echo "KEYSTORE_PATH=$KEYSTORE_PATH"
echo "SHA256_FINGERPRINT=$FINGERPRINT"
