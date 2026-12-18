import React from "react";
import { vi } from "vitest";

vi.mock("react-native-safe-area-context", () => ({
  SafeAreaView: ({ children, style }: { children?: React.ReactNode; style?: Record<string, unknown> }) =>
    React.createElement(
      "div",
      {
        style: {
          display: "flex",
          flexDirection: "column",
          flex: "1 1 0%",
          minHeight: "100vh",
          boxSizing: "border-box",
          ...(style && !Array.isArray(style) ? style : {}),
        },
      },
      children,
    ),
  useSafeAreaInsets: () => ({ top: 12, bottom: 16, left: 0, right: 0 }),
}));

vi.mock("expo-router", () => ({
  Redirect: ({ href }: { href: string }) =>
    React.createElement("div", { "data-testid": "redirect", "data-href": href }),
  useRouter: () => ({
    push: vi.fn(),
    replace: vi.fn(),
    back: vi.fn(),
    canGoBack: () => true,
  }),
  useLocalSearchParams: () => ({}),
  usePathname: () => "/",
}));

vi.mock("expo-local-authentication", () => ({
  hasHardwareAsync: vi.fn(async () => true),
  isEnrolledAsync: vi.fn(async () => true),
  supportedAuthenticationTypesAsync: vi.fn(async () => [1]),
  authenticateAsync: vi.fn(async () => ({ success: true })),
  AuthenticationType: { FINGERPRINT: 1, FACIAL_RECOGNITION: 2, IRIS: 3 },
}));

vi.mock("expo-file-system", () => ({
  File: class {},
  Paths: { cache: "file:///cache" },
  Directory: class {},
}));

vi.mock("expo-document-picker", () => ({
  getDocumentAsync: vi.fn(async () => ({ canceled: true, assets: [] })),
}));
vi.mock("expo-image-picker", () => ({
  requestCameraPermissionsAsync: vi.fn(async () => ({ granted: true })),
  launchCameraAsync: vi.fn(async () => ({ canceled: true, assets: [] })),
  launchImageLibraryAsync: vi.fn(async () => ({ canceled: true, assets: [] })),
}));
vi.mock("expo-camera", () => ({
  CameraView: () => null,
  useCameraPermissions: () => [{ granted: true }, vi.fn()],
}));
vi.mock("expo-video", () => ({
  useVideoPlayer: () => ({}),
  VideoView: () => null,
}));
vi.mock("expo-sharing", () => ({
  isAvailableAsync: vi.fn(async () => false),
  shareAsync: vi.fn(async () => undefined),
}));
vi.mock("expo-notifications", () => ({
  getPermissionsAsync: vi.fn(async () => ({ status: "granted" })),
  requestPermissionsAsync: vi.fn(async () => ({ status: "granted" })),
  getExpoPushTokenAsync: vi.fn(async () => ({ data: "ExponentPushToken[demo]" })),
}));
vi.mock("expo-web-browser", () => ({
  openAuthSessionAsync: vi.fn(async () => ({ type: "cancel" })),
  openBrowserAsync: vi.fn(async () => ({ type: "cancel" })),
}));
vi.mock("expo-linking", () => ({
  openURL: vi.fn(async () => true),
  createURL: (p: string) => p,
}));
vi.mock("@react-native-community/netinfo", () => ({
  default: {
    addEventListener: () => () => undefined,
    fetch: async () => ({ isConnected: true, isInternetReachable: true }),
  },
}));
