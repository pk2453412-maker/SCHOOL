import { Platform } from "react-native";

export type PlatformInstallMode = "ANDROID_NATIVE_APK" | "IPHONE_SAFARI_PWA" | "WEB_BROWSER";

export interface MobilePlatformCapabilities {
  installMode: PlatformInstallMode;
  isNativeAndroid: boolean;
  isIosWeb: boolean;
  camera: "NATIVE" | "WEB_MEDIA_STREAM";
  qrScanner: "NATIVE_CAMERA" | "MANUAL_OR_WEB_CAMERA";
  barcodeScanner: "NATIVE_CAMERA" | "MANUAL_OR_WEB_CAMERA";
  pdfDownload: "NATIVE_FILESYSTEM" | "BROWSER_DOWNLOAD";
  nativeShare: boolean;
  nativePrint: boolean;
  gpsLocation: "NATIVE" | "WEB_GEOLOCATION";
  backgroundGps: "SUPPORTED_WITH_PERMISSION" | "UNSUPPORTED_ON_WEB";
  pushNotifications: "EXPO_FCM" | "WEB_PUSH_LIMITED";
  offlineCache: "ASYNC_STORAGE_AND_SECURE_STORE" | "INDEXED_STORAGE_LIMITED";
  launcherBranding: "BUILD_TIME_APK_ICON" | "WEB_MANIFEST_APPLE_TOUCH_ICON";
}

export function detectMobilePlatformCapabilities(): MobilePlatformCapabilities {
  if (Platform.OS === "android") {
    return {
      installMode: "ANDROID_NATIVE_APK",
      isNativeAndroid: true,
      isIosWeb: false,
      camera: "NATIVE",
      qrScanner: "NATIVE_CAMERA",
      barcodeScanner: "NATIVE_CAMERA",
      pdfDownload: "NATIVE_FILESYSTEM",
      nativeShare: true,
      nativePrint: true,
      gpsLocation: "NATIVE",
      backgroundGps: "SUPPORTED_WITH_PERMISSION",
      pushNotifications: "EXPO_FCM",
      offlineCache: "ASYNC_STORAGE_AND_SECURE_STORE",
      launcherBranding: "BUILD_TIME_APK_ICON",
    };
  }

  const ua = typeof navigator !== "undefined" ? navigator.userAgent ?? "" : "";
  const isIosWeb = /iPhone|iPad|iPod/i.test(ua);

  return {
    installMode: isIosWeb ? "IPHONE_SAFARI_PWA" : "WEB_BROWSER",
    isNativeAndroid: false,
    isIosWeb,
    camera: "WEB_MEDIA_STREAM",
    qrScanner: "MANUAL_OR_WEB_CAMERA",
    barcodeScanner: "MANUAL_OR_WEB_CAMERA",
    pdfDownload: "BROWSER_DOWNLOAD",
    nativeShare: typeof navigator !== "undefined" && typeof (navigator as { share?: unknown }).share === "function",
    nativePrint: typeof window !== "undefined" && typeof window.print === "function",
    gpsLocation: "WEB_GEOLOCATION",
    backgroundGps: "UNSUPPORTED_ON_WEB",
    pushNotifications: "WEB_PUSH_LIMITED",
    offlineCache: "INDEXED_STORAGE_LIMITED",
    launcherBranding: "WEB_MANIFEST_APPLE_TOUCH_ICON",
  };
}
