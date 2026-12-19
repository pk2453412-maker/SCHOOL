import React from "react";
import { vi } from "vitest";

// Unit tests must never fall through to a developer server or live service.
// Tests that exercise HTTP behavior should replace this with an explicit mock.
vi.stubGlobal(
  "fetch",
  vi.fn(async (input: RequestInfo | URL) => {
    throw new Error(`Unexpected network request in mobile unit test: ${String(input)}`);
  }),
);

if (typeof (globalThis as { __DEV__?: boolean }).__DEV__ === "undefined") {
  (globalThis as { __DEV__?: boolean }).__DEV__ = false;
}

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

vi.mock("react-native-safe-area-context", () => ({
  SafeAreaView: ({ children, style }: { children?: React.ReactNode; style?: unknown }) =>
    React.createElement("div", { style: style as React.CSSProperties }, children),
}));

vi.mock("expo-local-authentication", () => ({
  hasHardwareAsync: vi.fn(async () => false),
  isEnrolledAsync: vi.fn(async () => false),
  authenticateAsync: vi.fn(async () => ({ success: false })),
}));

vi.mock("expo-linking", () => ({
  createURL: vi.fn((p: string) => p),
  openURL: vi.fn(async () => undefined),
  getInitialURL: vi.fn(async () => null),
  addEventListener: vi.fn(() => ({ remove: vi.fn() })),
}));

vi.mock("expo-file-system", () => ({
  Paths: { cache: "file:///tmp/cache", document: "file:///tmp/doc" },
  Directory: class Directory {
    exists = false;
    uri = "file:///tmp/cache";
    create() {}
    delete() {}
    list() {
      return [];
    }
  },
  File: class File {
    exists = false;
    uri = "file:///tmp/file";
    delete() {}
  },
}));

vi.mock("expo-sharing", () => ({
  isAvailableAsync: vi.fn(async () => false),
  shareAsync: vi.fn(async () => undefined),
}));

vi.mock("expo-camera", () => ({
  CameraView: "div",
  useCameraPermissions: () => [{ granted: false }, vi.fn(async () => ({ granted: false }))],
}));

vi.mock("expo-image-picker", () => ({}));
vi.mock("expo-document-picker", () => ({}));
vi.mock("expo-video", () => ({}));

vi.mock("expo-modules-core", () => ({}));

vi.mock("react-native", async () => await import("./mocks/react-native"));
vi.mock("react-native-svg", async () => await import("./mocks/react-native-svg"));
