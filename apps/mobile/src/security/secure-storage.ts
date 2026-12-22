import AsyncStorage from "@react-native-async-storage/async-storage";
import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";

const KEYS = {
  REFRESH_TOKEN: "arclivo.mobile.refresh_token",
  DEVICE_KEY_ID: "arclivo.mobile.device_key_id",
  SCHOOL_CODE: "arclivo.mobile.school_code",
  SCHOOL_SUMMARY: "arclivo.mobile.selected_school_summary.v1",
  DRIVER_REPORT_DRAFT: "arclivo.mobile.driver_report_draft",
  PUSH_TOKEN: "arclivo.mobile.push_token",
} as const;

export interface PersistedSchoolSummary {
  schoolCode: string;
  schoolName: string;
  logoUrl: string | null;
  supportedLoginMethods: string[];
}

// In-memory store strictly scoped to non-native Vitest/SSR execution when SecureStore/AsyncStorage is unavailable.
const memoryFallback = new Map<string, string>();
let warnedAboutMemoryFallback = false;

export function isNativeSecureStoreAvailable(): boolean {
  const isWeb = typeof Platform !== "undefined" && Platform.OS === "web";
  return (
    !isWeb &&
    typeof SecureStore?.setItemAsync === "function" &&
    typeof SecureStore?.getItemAsync === "function" &&
    typeof SecureStore?.deleteItemAsync === "function"
  );
}

async function safeSet(key: string, value: string): Promise<void> {
  if (isNativeSecureStoreAvailable()) {
    try {
      await SecureStore.setItemAsync(key, value, {
        keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
      });
      return;
    } catch {
      if (typeof process !== "undefined" && process.env.NODE_ENV === "test") {
        memoryFallback.set(key, value);
        return;
      }
      throw new Error("OS secure storage failed to persist session credential.");
    }
  }
  if (!warnedAboutMemoryFallback && typeof process !== "undefined" && process.env.NODE_ENV !== "test") {
    warnedAboutMemoryFallback = true;
  }
  memoryFallback.set(key, value);
}

async function safeGet(key: string): Promise<string | null> {
  if (isNativeSecureStoreAvailable()) {
    try {
      const val = await SecureStore.getItemAsync(key);
      return val ?? memoryFallback.get(key) ?? null;
    } catch {
      return memoryFallback.get(key) ?? null;
    }
  }
  return memoryFallback.get(key) ?? null;
}

async function safeDelete(key: string): Promise<void> {
  memoryFallback.delete(key);
  if (isNativeSecureStoreAvailable()) {
    try {
      await SecureStore.deleteItemAsync(key);
    } catch {
      // Ignore delete failures on already cleared slots.
    }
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

export async function saveSelectedSchoolSummary(summary: PersistedSchoolSummary): Promise<void> {
  const serialized = JSON.stringify({
    schoolCode: summary.schoolCode.trim().toUpperCase(),
    schoolName: summary.schoolName.trim(),
    logoUrl: summary.logoUrl ?? null,
    supportedLoginMethods: Array.isArray(summary.supportedLoginMethods)
      ? summary.supportedLoginMethods
      : ["school-code", "email"],
  });
  await saveSelectedSchoolCode(summary.schoolCode);
  try {
    await AsyncStorage.setItem(KEYS.SCHOOL_SUMMARY, serialized);
  } catch {
    memoryFallback.set(KEYS.SCHOOL_SUMMARY, serialized);
  }
}

export async function readSelectedSchoolSummary(): Promise<PersistedSchoolSummary | null> {
  try {
    const raw = (await AsyncStorage.getItem(KEYS.SCHOOL_SUMMARY)) ?? memoryFallback.get(KEYS.SCHOOL_SUMMARY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PersistedSchoolSummary>;
    if (!parsed.schoolCode || !parsed.schoolName) return null;
    return {
      schoolCode: parsed.schoolCode,
      schoolName: parsed.schoolName,
      logoUrl: parsed.logoUrl ?? null,
      supportedLoginMethods: Array.isArray(parsed.supportedLoginMethods)
        ? parsed.supportedLoginMethods
        : ["school-code", "email"],
    };
  } catch {
    return null;
  }
}

export async function clearSelectedSchoolSummary(): Promise<void> {
  memoryFallback.delete(KEYS.SCHOOL_SUMMARY);
  await safeDelete(KEYS.SCHOOL_CODE);
  try {
    await AsyncStorage.removeItem(KEYS.SCHOOL_SUMMARY);
  } catch {
    // Ignore cleanup errors.
  }
}

export async function purgeAllSecureSessionSecrets(): Promise<void> {
  await Promise.all([clearRefreshTokenSecurely(), clearRegisteredPushToken(), clearDriverReportDraft()]);
}

export interface DriverReportDraft {
  schoolId: string;
  userId: string;
  tripId: string;
  savedAt: number;
  operation: { kind: string; [key: string]: string | number | boolean };
}

export async function readDriverReportDraft(): Promise<DriverReportDraft | null> {
  if (!isNativeSecureStoreAvailable()) return null;
  const raw = await safeGet(KEYS.DRIVER_REPORT_DRAFT);
  if (!raw) return null;
  try {
    const value = JSON.parse(raw) as DriverReportDraft;
    if (Date.now() - value.savedAt <= 24 * 60 * 60_000) return value;
  } catch {
    // A damaged draft cannot be submitted.
  }
  await clearDriverReportDraft();
  return null;
}

export async function saveDriverReportDraft(value: DriverReportDraft): Promise<void> {
  if (!isNativeSecureStoreAvailable()) throw new Error("Protected offline storage is unavailable.");
  await safeSet(KEYS.DRIVER_REPORT_DRAFT, JSON.stringify(value));
}

export function clearDriverReportDraft(): Promise<void> {
  return safeDelete(KEYS.DRIVER_REPORT_DRAFT);
}
