import AsyncStorage from "@react-native-async-storage/async-storage";

/**
 * Controlled low-risk offline cache policy (Section 49).
 * Explicitly forbids persisting sensitive categories (auth secrets, payslips/salary,
 * fee ledgers, medical records, restricted guardian details, quiz answer keys, admin reports).
 */
export type SafeOfflineCacheCategory = "timetable_non_sensitive" | "school_notices_summary";

const FORBIDDEN_CATEGORIES = new Set([
  "auth_token",
  "refresh_token",
  "salary",
  "payslip",
  "fee_ledger",
  "medical",
  "guardian_restricted",
  "quiz_answers",
  "admin_report",
]);

const DEFAULT_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours max retention

interface CachedRecord<T> {
  userId: string;
  schoolId: string;
  category: SafeOfflineCacheCategory;
  storedAt: number;
  expiresAt: number;
  data: T;
}

const CACHE_PREFIX = "arclivo.safe_cache.v1:";
const fallbackStore = new Map<string, string>();

function makeKey(category: SafeOfflineCacheCategory, schoolId: string, userId: string): string {
  return `${CACHE_PREFIX}${schoolId}:${userId}:${category}`;
}

export async function writeSafeOfflineCache<T>(params: {
  category: string;
  schoolId: string;
  userId: string;
  data: T;
  ttlMs?: number;
}): Promise<boolean> {
  if (FORBIDDEN_CATEGORIES.has(params.category)) {
    throw new Error(`Security policy blocks offline persistence of "${params.category}".`);
  }
  if (params.category !== "timetable_non_sensitive" && params.category !== "school_notices_summary") {
    throw new Error(`Unsupported offline cache category: ${params.category}`);
  }
  const now = Date.now();
  const ttl = Math.min(params.ttlMs ?? DEFAULT_TTL_MS, 72 * 60 * 60 * 1000);
  const envelope: CachedRecord<T> = {
    userId: params.userId,
    schoolId: params.schoolId,
    category: params.category,
    storedAt: now,
    expiresAt: now + ttl,
    data: params.data,
  };
  const key = makeKey(params.category, params.schoolId, params.userId);
  const serialized = JSON.stringify(envelope);
  fallbackStore.set(key, serialized);
  try {
    await AsyncStorage.setItem(key, serialized);
  } catch {
    // Non-native fallback stays active in tests.
  }
  return true;
}

export async function readSafeOfflineCache<T>(params: {
  category: SafeOfflineCacheCategory;
  schoolId: string;
  userId: string;
}): Promise<{ data: T; storedAt: number } | null> {
  const key = makeKey(params.category, params.schoolId, params.userId);
  let raw: string | null = null;
  try {
    raw = (await AsyncStorage.getItem(key)) ?? fallbackStore.get(key) ?? null;
  } catch {
    raw = fallbackStore.get(key) ?? null;
  }
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as CachedRecord<T>;
    if (
      parsed.userId !== params.userId ||
      parsed.schoolId !== params.schoolId ||
      parsed.expiresAt < Date.now()
    ) {
      await clearSafeOfflineCacheKey(key);
      return null;
    }
    return { data: parsed.data, storedAt: parsed.storedAt };
  } catch {
    await clearSafeOfflineCacheKey(key);
    return null;
  }
}

async function clearSafeOfflineCacheKey(key: string): Promise<void> {
  fallbackStore.delete(key);
  try {
    await AsyncStorage.removeItem(key);
  } catch {
    // Ignore errors in non-native tests.
  }
}

export async function purgeAllSafeOfflineCache(): Promise<void> {
  for (const key of Array.from(fallbackStore.keys())) {
    if (key.startsWith(CACHE_PREFIX)) fallbackStore.delete(key);
  }
  try {
    const keys = await AsyncStorage.getAllKeys();
    const targets = keys.filter((k) => k.startsWith(CACHE_PREFIX));
    if (targets.length > 0) {
      await Promise.all(targets.map((key) => AsyncStorage.removeItem(key)));
    }
  } catch {
    // Ignore errors in non-native tests.
  }
}
