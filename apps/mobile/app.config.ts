import type { ConfigContext, ExpoConfig } from "expo/config";

const PORTAL_HOST = (() => {
  const raw = process.env.EXPO_PUBLIC_PORTAL_BASE_URL ?? "https://portal.school.arclivolabs.com";
  try {
    return new URL(raw).host;
  } catch {
    return "portal.school.arclivolabs.com";
  }
})();

export default ({ config }: ConfigContext): ExpoConfig => {
  const appEnv = process.env.EXPO_PUBLIC_APP_ENV ?? "development";
  const appName = process.env.EXPO_PUBLIC_APP_NAME ?? "Arclivo School Cloud";
  const easProjectId = process.env.EXPO_PUBLIC_EAS_PROJECT_ID || undefined;

  return {
    ...config,
    name: appName,
    slug: "arclivo-school-cloud",
    version: "1.0.0",
    orientation: "portrait",
    scheme: "arclivoschool",
    userInterfaceStyle: "automatic",
    icon: "./assets/icons/icon.png",
    newArchEnabled: true,
    splash: {
      image: "./assets/splash/splash.png",
      resizeMode: "contain",
      backgroundColor: "#4F46E5",
    },
    updates: {
      fallbackToCacheTimeout: 0,
      checkAutomatically: "ON_LOAD",
      ...(easProjectId ? { url: `https://u.expo.dev/${easProjectId}` } : {}),
    },
    runtimeVersion: {
      policy: "appVersion",
    },
    assetBundlePatterns: ["assets/**/*"],
    ios: {
      bundleIdentifier: "com.arclivolabs.schoolcloud",
      buildNumber: "1",
      supportsTablet: true,
      usesAppleSignIn: false,
      associatedDomains: [`applinks:${PORTAL_HOST}`],
      infoPlist: {
        NSCameraUsageDescription:
          "Arclivo School Cloud uses the camera to capture homework submissions, school documents, and scan library or campus QR/barcodes.",
        NSPhotoLibraryUsageDescription:
          "Arclivo School Cloud allows selecting specific photos from your library for homework submissions or profile updates.",
        NSFaceIDUsageDescription:
          "Optional Face ID protects local access to your signed-in school workspace on this device.",
        ITSAppUsesNonExemptEncryption: false,
      },
      config: {
        usesNonExemptEncryption: false,
      },
    },
    android: {
      package: "com.arclivolabs.schoolcloud",
      versionCode: 1,
      adaptiveIcon: {
        foregroundImage: "./assets/icons/adaptive-icon.png",
        backgroundColor: "#4F46E5",
      },
      permissions: [
        "android.permission.CAMERA",
        "android.permission.USE_BIOMETRIC",
        "android.permission.POST_NOTIFICATIONS",
      ],
      blockedPermissions: [
        "android.permission.ACCESS_FINE_LOCATION",
        "android.permission.ACCESS_COARSE_LOCATION",
        "android.permission.ACCESS_BACKGROUND_LOCATION",
        "android.permission.RECORD_AUDIO",
        "android.permission.READ_CONTACTS",
      ],
      intentFilters: [
        {
          action: "VIEW",
          autoVerify: true,
          data: [
            { scheme: "https", host: PORTAL_HOST, pathPrefix: "/assignments" },
            { scheme: "https", host: PORTAL_HOST, pathPrefix: "/results" },
            { scheme: "https", host: PORTAL_HOST, pathPrefix: "/payments" },
            { scheme: "https", host: PORTAL_HOST, pathPrefix: "/invite" },
            { scheme: "https", host: PORTAL_HOST, pathPrefix: "/meetings" },
            { scheme: "https", host: PORTAL_HOST, pathPrefix: "/mobile" },
          ],
          category: ["BROWSABLE", "DEFAULT"],
        },
      ],
    },
    plugins: [
      "expo-router",
      [
        "expo-splash-screen",
        {
          image: "./assets/splash/splash.png",
          imageWidth: 220,
          resizeMode: "contain",
          backgroundColor: "#4F46E5",
          dark: {
            backgroundColor: "#09090B",
          },
        },
      ],
      [
        "expo-camera",
        {
          cameraPermission:
            "Allow Arclivo School Cloud to access your camera for homework uploads and QR/barcode scanning.",
        },
      ],
      [
        "expo-image-picker",
        {
          photosPermission:
            "Allow Arclivo School Cloud to access selected photos when attaching homework or supporting files.",
        },
      ],
      [
        "expo-notifications",
        {
          icon: "./assets/icons/notification-icon.png",
          color: "#4F46E5",
        },
      ],
      [
        "expo-local-authentication",
        {
          faceIDPermission:
            "Optional biometric lock adds a quick local check before unlocking your signed-in session.",
        },
      ],
      "expo-secure-store",
      "expo-localization",
      "expo-web-browser",
      "expo-video",
    ],
    experiments: {
      typedRoutes: true,
    },
    extra: {
      appEnv,
      ...(easProjectId ? { eas: { projectId: easProjectId } } : {}),
    },
  };
};
