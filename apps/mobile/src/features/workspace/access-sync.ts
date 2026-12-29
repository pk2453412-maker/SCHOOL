import { MOBILE_ENDPOINTS, type MobileBootstrapPayload } from "@arclivo/api-client";
import { mobileApi } from "@/api/session-client";
import { clearPrivateMobileQueryCache } from "@/api/query-client";
import { purgeAllSafeOfflineCache } from "@/offline/safe-cache";
import { useAuthStore } from "@/stores/auth.store";
import { homeRouteForRole } from "./role-routes";
import { getFallbackRouteForUnauthenticated } from "@/navigation/route-policy";
import { clearRefreshTokenSecurely } from "@/security/secure-storage";

export function mobileAccessKey(b: MobileBootstrapPayload) {
  const c = b.capabilities;
  return JSON.stringify([
    b.school.id,
    b.branch.currentBranch?.id,
    c.policyVersion,
    c.planVersion,
    [...(b.workspaces.roleKeys ?? [])].sort(),
    [...b.workspaces.availableRoles].sort(),
    [...c.enabledFeatures].sort(),
    [...c.permissions].sort(),
    [...(c.scopedPermissions ?? [])].sort(),
    c.mobilePolicy,
  ]);
}

let running: Promise<boolean> | undefined;
export function refreshSchoolAccess(navigate: (path: string) => void) {
  if (running) return running;
  running = check(navigate).finally(() => {
    running = undefined;
  });
  return running;
}
async function check(navigate: (path: string) => void) {
  const start = useAuthStore.getState();
  const old = start.bootstrap;
  if (!old || !start.accessToken) return false;
  function current() {
    const state = useAuthStore.getState();
    return (
      !!state.accessToken &&
      state.workspaceEpoch === start.workspaceEpoch &&
      state.bootstrap === old
    );
  }
  try {
    const result = await mobileApi.get<MobileBootstrapPayload>(MOBILE_ENDPOINTS.me);
    if (!current() || result.school.id !== old.school.id || result.user.id !== old.user.id)
      return false;
    if (mobileAccessKey(old) === mobileAccessKey(result)) return true;
    await Promise.all([clearPrivateMobileQueryCache(), purgeAllSafeOfflineCache()]);
    if (!current()) return false;
    start.setBootstrap(result);
    start.bumpWorkspaceEpoch();
    navigate(homeRouteForRole(useAuthStore.getState().activeRole, result));
    return false;
  } catch (error) {
    const status = (error as { status?: number })?.status;
    if (current() && (status === 401 || status === 403)) {
      start.resetAll({ preserveSelectedSchool: true });
      await Promise.allSettled([
        clearRefreshTokenSecurely(),
        clearPrivateMobileQueryCache(),
        purgeAllSafeOfflineCache(),
      ]);
      navigate(getFallbackRouteForUnauthenticated());
    }
    return false;
  }
}
