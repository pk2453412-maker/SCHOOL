import { purgeHostelDrafts } from "@/features/hostel/hostel-offline";
import { Platform } from "react-native";
import {
  MOBILE_ENDPOINTS,
  type MobileAuthResponse,
  type MobileBootstrapPayload,
  type MobilePlatform,
} from "@arclivo/api-client";
import { getMobilePublicEnvironment } from "@/config/public-env";
import { clearPrivateMobileQueryCache } from "@/api/query-client";
import { mobileApi, runWithSessionTransitionLock } from "@/api/session-client";
import { purgeAllSafeOfflineCache } from "@/offline/safe-cache";
import {
  getOrCreateDeviceKeyId,
  purgeAllSecureSessionSecrets,
  readRegisteredPushToken,
  saveRefreshTokenSecurely,
  saveSelectedSchoolCode,
  saveSelectedSchoolSummary,
} from "@/security/secure-storage";
import { useAuthStore } from "@/stores/auth.store";
import { useOfflineQueueStore } from "@/stores/offline.store";
import { usePreferencesStore } from "@/stores/preferences.store";
import { clearStudentLocalWorkspaceData } from "@/features/student/student-storage";
import { getFallbackRouteForUnauthenticated } from "@/navigation/route-policy";

function currentPlatform(): MobilePlatform {
  return Platform.OS === "ios" ? "IOS" : "ANDROID";
}

export async function finalizeAuthenticatedSession(authResult: MobileAuthResponse): Promise<MobileBootstrapPayload> {
  return runWithSessionTransitionLock(async () => {
    if (!authResult.tokens) {
      throw new Error("Mobile login response did not include session tokens.");
    }

    await clearPrivateMobileQueryCache();

    const authStore = useAuthStore.getState();
    authStore.setAccessToken(
      authResult.tokens.accessToken,
      authResult.tokens.expiresAt,
      authResult.tokens.absoluteExpiresAt,
    );
    await saveRefreshTokenSecurely(authResult.tokens.refreshToken);

    const bootstrap = await mobileApi.get<MobileBootstrapPayload>(MOBILE_ENDPOINTS.me);
    const env = getMobilePublicEnvironment();
    if (
      env.brandedApp &&
      ((env.schoolId && bootstrap.school.id !== env.schoolId) ||
        (env.schoolCode && bootstrap.school.code.toUpperCase() !== env.schoolCode.toUpperCase()))
    ) {
      await performSecureLogout().catch(() => undefined);
      throw new Error("This account does not belong to the school authorized for this application.");
    }

    authStore.setBootstrap(bootstrap);
    await saveSelectedSchoolCode(bootstrap.school.code);
    await saveSelectedSchoolSummary({
      schoolCode: bootstrap.school.code,
      schoolName: bootstrap.school.name,
      logoUrl: authStore.selectedSchool?.logoUrl ?? null,
      supportedLoginMethods: authStore.selectedSchool?.supportedLoginMethods ?? ["school-code", "email"],
    });

    // Strict shared-device isolation (Sections 50 & 55): remove offline drafts belonging to any other user.
    useOfflineQueueStore.getState().purgeAllOtherUsersOperations(bootstrap.user.id);
    usePreferencesStore.getState().applySchoolPolicyDefaults(bootstrap.capabilities.mobilePolicy);

    // Best-effort device telemetry registration (non-blocking)
    try {
      const deviceKeyId = await getOrCreateDeviceKeyId();
      const { appVersion } = getMobilePublicEnvironment();
      await mobileApi.post(MOBILE_ENDPOINTS.registerDevice, {
        platform: currentPlatform(),
        deviceKeyId,
        deviceName: `${Platform.OS} Device`,
        appVersion,
        osVersion: String(Platform.Version ?? "unknown"),
      });
    } catch {
      // Device metadata sync failures must not block user login.
    }

    return bootstrap;
  });
}

export async function performWorkspaceSwitch(params: {
  schoolId?: string;
  branchId?: string | null;
  academicSessionId?: string;
}): Promise<MobileBootstrapPayload> {
  const env = getMobilePublicEnvironment();
  if (env.brandedApp && params.schoolId && env.schoolId && params.schoolId !== env.schoolId) {
    throw new Error("School switching is disabled in a school-locked application.");
  }

  return runWithSessionTransitionLock(async () => {
    await clearPrivateMobileQueryCache();

    if (params.schoolId) {
      const switched = await mobileApi.post<{
        tokens?: { accessToken: string; refreshToken: string; expiresAt: string; absoluteExpiresAt: string };
        accessToken?: string;
        refreshToken?: string;
        expiresAt?: string;
        absoluteExpiresAt?: string;
      }>(MOBILE_ENDPOINTS.switchSchool, { schoolId: params.schoolId });
      const tok = switched.tokens ?? (switched.accessToken ? {
        accessToken: switched.accessToken,
        refreshToken: switched.refreshToken ?? "",
        expiresAt: switched.expiresAt ?? new Date(Date.now() + 900_000).toISOString(),
        absoluteExpiresAt: switched.absoluteExpiresAt ?? new Date(Date.now() + 86_400_000).toISOString(),
      } : null);
      if (tok) {
        useAuthStore.getState().setAccessToken(tok.accessToken, tok.expiresAt, tok.absoluteExpiresAt);
        if (tok.refreshToken) await saveRefreshTokenSecurely(tok.refreshToken);
      }
    } else if (params.branchId !== undefined) {
      const switched = await mobileApi.post<{
        tokens?: { accessToken: string; refreshToken: string; expiresAt: string; absoluteExpiresAt: string };
        accessToken?: string;
        refreshToken?: string;
        expiresAt?: string;
        absoluteExpiresAt?: string;
      }>(MOBILE_ENDPOINTS.switchBranch, { branchId: params.branchId });
      const tok = switched.tokens ?? (switched.accessToken ? {
        accessToken: switched.accessToken,
        refreshToken: switched.refreshToken ?? "",
        expiresAt: switched.expiresAt ?? new Date(Date.now() + 900_000).toISOString(),
        absoluteExpiresAt: switched.absoluteExpiresAt ?? new Date(Date.now() + 86_400_000).toISOString(),
      } : null);
      if (tok) {
        useAuthStore.getState().setAccessToken(tok.accessToken, tok.expiresAt, tok.absoluteExpiresAt);
        if (tok.refreshToken) await saveRefreshTokenSecurely(tok.refreshToken);
      }
    } else if (params.academicSessionId) {
      await mobileApi.post(MOBILE_ENDPOINTS.switchSession, {
        academicSessionId: params.academicSessionId,
      });
    }

    useAuthStore.getState().bumpWorkspaceEpoch();
    const bootstrap = await mobileApi.get<MobileBootstrapPayload>(MOBILE_ENDPOINTS.me);
    useAuthStore.getState().setBootstrap(bootstrap);
    await saveSelectedSchoolSummary({
      schoolCode: bootstrap.school.code,
      schoolName: bootstrap.school.name,
      logoUrl: null,
      supportedLoginMethods: ["school-code", "email"],
    });
    useOfflineQueueStore.getState().purgeAllOtherUsersOperations(bootstrap.user.id);
    return bootstrap;
  });
}

export async function performSecureLogout(options?: {
  allDevices?: boolean;
  preserveSelectedSchool?: boolean;
  clearSchoolSelection?: boolean;
  clearTemporaryFiles?: () => Promise<void>;
  onNavigate?: (fallback: string) => void;
}): Promise<void> {
  const deviceKeyId = await getOrCreateDeviceKeyId().catch(() => undefined);
  const pushToken = await readRegisteredPushToken().catch(() => null);

  if (pushToken || deviceKeyId) {
    await mobileApi
      .post(MOBILE_ENDPOINTS.unregisterPush, {
        ...(pushToken ? { deviceToken: pushToken } : {}),
        ...(deviceKeyId ? { deviceKeyId } : {}),
      })
      .catch(() => null);
  }

  await mobileApi
    .post(MOBILE_ENDPOINTS.logout, {
      allDevices: Boolean(options?.allDevices),
      ...(deviceKeyId ? { deviceKeyId } : {}),
    })
    .catch(() => null);

  useAuthStore.getState().resetAll({
    preserveSelectedSchool:
      options?.preserveSelectedSchool ?? !options?.clearSchoolSelection,
  });
  await Promise.all([
    clearPrivateMobileQueryCache(),
    purgeAllSecureSessionSecrets(),
    purgeHostelDrafts(),
    purgeAllSafeOfflineCache(),
    clearStudentLocalWorkspaceData(),
    options?.clearTemporaryFiles ? options.clearTemporaryFiles() : Promise.resolve(),
  ]);
  useOfflineQueueStore.getState().purgeAllOperations();
  options?.onNavigate?.(getFallbackRouteForUnauthenticated());
}
