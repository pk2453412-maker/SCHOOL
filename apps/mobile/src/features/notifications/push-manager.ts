import { Platform } from "react-native";
import type * as NotificationsTypes from "expo-notifications";
import { MOBILE_ENDPOINTS } from "@arclivo/api-client";
import { getMobilePublicEnvironment } from "@/config/public-env";
import { mobileApi } from "@/api/session-client";
import {
  clearRegisteredPushToken,
  getOrCreateDeviceKeyId,
  readRegisteredPushToken,
  saveRegisteredPushToken,
} from "@/security/secure-storage";
import { useAuthStore } from "@/stores/auth.store";

let handlerConfigured = false;

async function loadNotificationsModule(): Promise<typeof NotificationsTypes | null> {
  try {
    // Lazy dynamic import avoids crashing Expo Router startup if native ExpoApplication/Notifications
    // modules are absent in Expo Go or web/non-native runtimes.
    const mod = await import("expo-notifications");
    if (!handlerConfigured && typeof mod?.setNotificationHandler === "function") {
      handlerConfigured = true;
      mod.setNotificationHandler({
        handleNotification: async () => ({
          shouldShowAlert: true,
          shouldShowBanner: true,
          shouldShowList: true,
          shouldPlaySound: false,
          shouldSetBadge: true,
        }),
      });
    }
    return mod;
  } catch {
    return null;
  }
}

export async function registerDeviceForPushNotifications(): Promise<{
  registered: boolean;
  message: string;
}> {
  const auth = useAuthStore.getState();
  if (!auth.accessToken || !auth.bootstrap) {
    return {
      registered: false,
      message: "Sign in before registering push notifications.",
    };
  }
  if (!auth.bootstrap.capabilities.mobilePolicy.pushNotificationsEnabled) {
    return {
      registered: false,
      message: "Push notifications are disabled by your school mobile policy.",
    };
  }

  try {
    const Notifications = await loadNotificationsModule();
    if (!Notifications) {
      return {
        registered: false,
        message:
          "Native push notifications require an Expo development/release build (unavailable in this runtime).",
      };
    }

    const existing = await Notifications.getPermissionsAsync();
    let finalStatus = existing.status;
    if (finalStatus !== "granted") {
      const requested = await Notifications.requestPermissionsAsync();
      finalStatus = requested.status;
    }

    if (finalStatus !== "granted") {
      return {
        registered: false,
        message: "Notification permission was denied. You can enable it later in device settings.",
      };
    }

    if (Platform.OS === "android") {
      await Notifications.setNotificationChannelAsync("school-alerts", {
        name: "School Alerts",
        importance: Notifications.AndroidImportance.DEFAULT,
      });
    }

    const env = getMobilePublicEnvironment();
    let token: string | null = null;
    try {
      const expoToken = await Notifications.getExpoPushTokenAsync(
        env.easProjectId ? { projectId: env.easProjectId } : undefined,
      );
      token = expoToken.data;
    } catch {
      const deviceToken = await Notifications.getDevicePushTokenAsync().catch(() => null);
      if (deviceToken && typeof deviceToken.data === "string") {
        token = deviceToken.data;
      }
    }

    if (!token) {
      return {
        registered: false,
        message:
          "Push permissions granted, but a native Expo/FCM/APNs token requires a configured development or release build with EAS project ID.",
      };
    }

    const deviceKeyId = await getOrCreateDeviceKeyId();
    const provider = token.startsWith("ExponentPushToken")
      ? "EXPO_PUSH"
      : Platform.OS === "ios"
        ? "APNS"
        : "FCM";

    await mobileApi.post(MOBILE_ENDPOINTS.registerPush, {
      platform: Platform.OS === "ios" ? "IOS" : "ANDROID",
      provider,
      deviceToken: token,
      deviceKeyId,
      deviceName: `${Platform.OS} Device`,
      appVersion: env.appVersion,
      osVersion: String(Platform.Version ?? "unknown"),
    });

    await saveRegisteredPushToken(token);
    return {
      registered: true,
      message: `Push delivery active (${provider}). Sensitive details remain shielded from lock screens.`,
    };
  } catch (err) {
    return {
      registered: false,
      message: err instanceof Error ? err.message : "Could not complete push registration.",
    };
  }
}

export async function unregisterDevicePushNotifications(): Promise<void> {
  const token = await readRegisteredPushToken().catch(() => null);
  const deviceKeyId = await getOrCreateDeviceKeyId().catch(() => undefined);
  if (token || deviceKeyId) {
    await mobileApi
      .post(MOBILE_ENDPOINTS.unregisterPush, {
        ...(token ? { deviceToken: token } : {}),
        ...(deviceKeyId ? { deviceKeyId } : {}),
      })
      .catch(() => null);
  }
  await clearRegisteredPushToken();
}
