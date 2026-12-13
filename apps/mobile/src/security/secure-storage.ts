import * as SecureStore from "expo-secure-store";

const KEYS = {
  REFRESH_TOKEN: "arclivo.mobile.refresh_token",
  DEVICE_KEY_ID: "arclivo.mobile.device_key_id",
  SCHOOL_CODE: "arclivo.mobile.school_code",
  PUSH_TOKEN: "arclivo.mobile.push_token",
} as const;

// In-memory store strictly scoped to non-native Vitest/SSR execution when SecureStore is unavailable.
const memoryFallback = new Map<string, string>();
let warnedAboutMemoryFallback = false;

function isNativeSecureStoreAvailable(): boolean {
  return (
    typeof SecureStore?.setItemAsync === "function" &&
    typeof SecureStore?.getItemAsync === "function" &&
    typeof SecureStore?.deleteItemAsync === "function" &&
    typeof process === "undefined"
  );
}

async function safeSet(key: string, value: string): Promise<void> {
  try {
    await SecureStore.setItemAsync(key, value, {
      keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
    });
  } catch {
    if (!isNativeSecureStoreAvailable()) {
      if (!warnedAboutMemoryFallback && typeof process !== "undefined" && process.env.NODE_ENV !== "test") {
        warnedAboutMemoryFallback = true;
      }
      memoryFallback.set(key, value);
      return;
    }
    throw new Error("OS secure storage failed to persist session credential.");
  }
}

async function safeGet(key: string): Promise<string | null> {
  try {
    const val = await SecureStore.getItemAsync(key);
    return val ?? memoryFallback.get(key) ?? null;
  } catch {
    if (!isNativeSecureStoreAvailable()) {
      return memoryFallback.get(key) ?? null;
    }
    return null;
  }
}

async function safeDelete(key: string): Promise<void> {
  memoryFallback.delete(key);
  try {
    await SecureStore.deleteItemAsync(key);
  } catch {
    // Ignore delete failures on already cleared slots.
  }
}

function generateDeviceKeyId(): string {
  const bytes = new Uint8Array(16);
  if (typeof globalThis.crypto?.getRandomValues === "function") {
    globalThis.crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i += 1) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
  return `dev_${hex}`;
}

export async function getOrCreateDeviceKeyId(): Promise<string> {
  const existing = await safeGet(KEYS.DEVICE_KEY_ID);
  if (existing && existing.length >= 16) {
    return existing;
  }
  const created = generateDeviceKeyId();
  await safeSet(KEYS.DEVICE_KEY_ID, created);
  return created;
}

export async function saveRefreshTokenSecurely(token: string): Promise<void> {
  if (!token || token.length < 16) {
    throw new Error("Invalid refresh token format.");
  }
  await safeSet(KEYS.REFRESH_TOKEN, token);
}

export async function readRefreshTokenSecurely(): Promise<string | null> {
  return safeGet(KEYS.REFRESH_TOKEN);
}

export async function clearRefreshTokenSecurely(): Promise<void> {
  await safeDelete(KEYS.REFRESH_TOKEN);
}

export async function saveRegisteredPushToken(token: string): Promise<void> {
  await safeSet(KEYS.PUSH_TOKEN, token);
}

export async function readRegisteredPushToken(): Promise<string | null> {
  return safeGet(KEYS.PUSH_TOKEN);
}

export async function clearRegisteredPushToken(): Promise<void> {
  await safeDelete(KEYS.PUSH_TOKEN);
}

export async function saveSelectedSchoolCode(schoolCode: string): Promise<void> {
  await safeSet(KEYS.SCHOOL_CODE, schoolCode.trim().toUpperCase());
}

export async function readSelectedSchoolCode(): Promise<string | null> {
  return safeGet(KEYS.SCHOOL_CODE);
}

export async function purgeAllSecureSessionSecrets(): Promise<void> {
  await Promise.all([clearRefreshTokenSecurely(), clearRegisteredPushToken()]);
}
