import { vi } from "vitest";

const secureMem = new Map<string, string>();
const asyncMem = new Map<string, string>();

vi.mock("expo-secure-store", () => ({
  WHEN_UNLOCKED_THIS_DEVICE_ONLY: 1,
  setItemAsync: vi.fn(async (k: string, v: string) => {
    secureMem.set(k, v);
  }),
  getItemAsync: vi.fn(async (k: string) => secureMem.get(k) ?? null),
  deleteItemAsync: vi.fn(async (k: string) => {
    secureMem.delete(k);
  }),
}));

vi.mock("@react-native-async-storage/async-storage", () => ({
  default: {
    getItem: vi.fn(async (k: string) => asyncMem.get(k) ?? null),
    setItem: vi.fn(async (k: string, v: string) => {
      asyncMem.set(k, v);
    }),
    removeItem: vi.fn(async (k: string) => {
      asyncMem.delete(k);
    }),
    getAllKeys: vi.fn(async () => Array.from(asyncMem.keys())),
    multiRemove: vi.fn(async (keys: string[]) => {
      for (const k of keys) asyncMem.delete(k);
    }),
  },
}));

vi.mock("expo-constants", () => ({
  default: {
    expoConfig: {
      version: "1.0.0",
      extra: { appEnv: "development" },
    },
  },
}));

vi.mock("expo-localization", () => ({
  getLocales: vi.fn(() => [{ languageCode: "en" }]),
}));

vi.mock("react-native", () => ({
  Platform: { OS: "android", Version: "15" },
  useColorScheme: () => "light",
  StyleSheet: {
    create: <T,>(styles: T): T => styles,
    hairlineWidth: 1,
  },
}));
