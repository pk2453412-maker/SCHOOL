import { create } from "zustand";
import type { MobileBootstrapPayload, MobileWorkspaceRole } from "@arclivo/api-client";
import { getMobilePublicEnvironment } from "@/config/public-env";

export type MobileAuthState =
  | "initializing"
  | "school_selection_required"
  | "unauthenticated"
  | "verification_required"
  | "authenticating"
  | "authenticated"
  | "session_renewing"
  | "session_expired"
  | "session_revoked"
  | "temporarily_unavailable";

export interface SelectedSchoolSummary {
  schoolCode: string;
  schoolName: string;
  logoUrl: string | null;
  supportedLoginMethods: string[];
}

function getLockedBrandedSchoolSummary(): SelectedSchoolSummary | null {
  const env = getMobilePublicEnvironment();
  if (env.brandedApp && env.schoolCode && env.schoolName) {
    return {
      schoolCode: env.schoolCode,
      schoolName: env.schoolName,
      logoUrl: null,
      supportedLoginMethods: ["school-code", "email"],
    };
  }
  return null;
}

export interface AuthSessionState {
  // Kept strictly in volatile memory (never written to AsyncStorage).
  accessToken: string | null;
  expiresAt: string | null;
  absoluteExpiresAt: string | null;
  bootstrap: MobileBootstrapPayload | null;
  activeRole: MobileWorkspaceRole | null;
  selectedChildId: string | null;
  selectedSchool: SelectedSchoolSummary | null;
  biometricUnlocked: boolean;
  workspaceEpoch: number;
  authState: MobileAuthState;
  authNotice: string | null;

  setAuthState: (authState: MobileAuthState, notice?: string | null) => void;
  setAuthNotice: (notice: string | null) => void;
  setSelectedSchool: (school: SelectedSchoolSummary | null) => void;
  setAccessToken: (accessToken: string | null, expiresAt?: string | null, absoluteExpiresAt?: string | null) => void;
  setBootstrap: (payload: MobileBootstrapPayload | null) => void;
  setActiveRole: (role: MobileWorkspaceRole | null) => void;
  setSelectedChildId: (studentId: string | null) => void;
  setBiometricUnlocked: (unlocked: boolean) => void;
  bumpWorkspaceEpoch: () => void;
  expireSession: (reason?: "expired" | "revoked", notice?: string | null) => void;
  resetAll: (options?: { preserveSelectedSchool?: boolean }) => void;
}

export const useAuthStore = create<AuthSessionState>((set) => ({
  accessToken: null,
  expiresAt: null,
  absoluteExpiresAt: null,
  bootstrap: null,
  activeRole: null,
  selectedChildId: null,
  selectedSchool: getLockedBrandedSchoolSummary(),
  biometricUnlocked: true,
  workspaceEpoch: 1,
  authState: "initializing",
  authNotice: null,

  setAuthState: (authState, authNotice) =>
    set((state) => ({
      authState,
      ...(authNotice !== undefined ? { authNotice } : {}),
    })),

  setAuthNotice: (authNotice) => set({ authNotice }),

  setSelectedSchool: (selectedSchool) =>
    set((state) => {
      const env = getMobilePublicEnvironment();
      if (env.brandedApp && env.schoolCode) {
        if (!selectedSchool || selectedSchool.schoolCode.toUpperCase() !== env.schoolCode.toUpperCase()) {
          return state;
        }
      }
      const nextAuthState: MobileAuthState =
        state.accessToken && state.bootstrap
          ? "authenticated"
          : selectedSchool
            ? state.authState === "session_expired" || state.authState === "session_revoked"
              ? state.authState
              : "unauthenticated"
            : "school_selection_required";
      return {
        selectedSchool,
        authState: nextAuthState,
        ...(selectedSchool?.schoolCode !== state.selectedSchool?.schoolCode ? { authNotice: null } : {}),
      };
    }),

  setAccessToken: (accessToken, expiresAt = null, absoluteExpiresAt = null) =>
    set((state) => ({
      accessToken,
      expiresAt,
      absoluteExpiresAt,
      authState: accessToken
        ? state.bootstrap
          ? "authenticated"
          : "authenticating"
        : state.selectedSchool
          ? "unauthenticated"
          : "school_selection_required",
    })),

  setBootstrap: (bootstrap) =>
    set((state) => {
      const env = getMobilePublicEnvironment();
      if (
        bootstrap &&
        env.brandedApp &&
        ((env.schoolId && bootstrap.school.id !== env.schoolId) ||
          (env.schoolCode && bootstrap.school.code.toUpperCase() !== env.schoolCode.toUpperCase()))
      ) {
        return state;
      }
      const roles = bootstrap?.workspaces.availableRoles ?? [];
      const currentRoleValid = state.activeRole && roles.includes(state.activeRole);
      const nextRole = currentRoleValid ? state.activeRole : roles[0] ?? null;

      const children = bootstrap?.workspaces.identities.children ?? [];
      const currentChildValid =
        state.selectedChildId && children.some((c) => c.id === state.selectedChildId);
      const nextChildId = currentChildValid
        ? state.selectedChildId
        : children[0]?.id ?? null;

      const syncedSchool: SelectedSchoolSummary | null = bootstrap
        ? {
            schoolCode: bootstrap.school.code,
            schoolName: bootstrap.school.name,
            logoUrl: state.selectedSchool?.logoUrl ?? null,
            supportedLoginMethods: state.selectedSchool?.supportedLoginMethods ?? ["school-code", "email"],
          }
        : state.selectedSchool;

      return {
        bootstrap,
        activeRole: nextRole,
        selectedChildId: nextChildId,
        selectedSchool: syncedSchool,
        authState: bootstrap
          ? "authenticated"
          : syncedSchool
            ? "unauthenticated"
            : "school_selection_required",
        ...(bootstrap ? { authNotice: null } : {}),
      };
    }),

  setActiveRole: (activeRole) =>
    set((state) => {
      const allowed = state.bootstrap?.workspaces.availableRoles ?? [];
      if (activeRole && !allowed.includes(activeRole)) {
        return state;
      }
      return {
        activeRole,
        workspaceEpoch: state.workspaceEpoch + 1,
      };
    }),

  setSelectedChildId: (selectedChildId) =>
    set((state) => {
      const children = state.bootstrap?.workspaces.identities.children ?? [];
      if (selectedChildId && !children.some((c) => c.id === selectedChildId)) {
        return state;
      }
      return {
        selectedChildId,
        workspaceEpoch: state.workspaceEpoch + 1,
      };
    }),

  setBiometricUnlocked: (biometricUnlocked) => set({ biometricUnlocked }),

  bumpWorkspaceEpoch: () =>
    set((state) => ({ workspaceEpoch: state.workspaceEpoch + 1 })),

  expireSession: (reason = "expired", notice) =>
    set((state) => {
      const preservedSchool = getLockedBrandedSchoolSummary() ?? state.selectedSchool;
      return {
        accessToken: null,
        expiresAt: null,
        absoluteExpiresAt: null,
        bootstrap: null,
        activeRole: null,
        selectedChildId: null,
        selectedSchool: preservedSchool,
        biometricUnlocked: false,
        workspaceEpoch: state.workspaceEpoch + 1,
        authState: reason === "revoked" ? "session_revoked" : "session_expired",
        authNotice:
          notice ??
          (reason === "revoked"
            ? "This session was signed out or revoked. Sign in again."
            : "Session expired. Sign in again."),
      };
    }),

  resetAll: (options) =>
    set((state) => {
      const lockedSchool = getLockedBrandedSchoolSummary();
      const preservedSchool =
        options?.preserveSelectedSchool ? (lockedSchool ?? state.selectedSchool) : lockedSchool;
      return {
        accessToken: null,
        expiresAt: null,
        absoluteExpiresAt: null,
        bootstrap: null,
        activeRole: null,
        selectedChildId: null,
        selectedSchool: preservedSchool,
        biometricUnlocked: false,
        workspaceEpoch: state.workspaceEpoch + 1,
        authState: preservedSchool ? "unauthenticated" : "school_selection_required",
        authNotice: null,
      };
    }),
}));
