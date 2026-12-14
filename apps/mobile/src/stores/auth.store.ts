import { create } from "zustand";
import type { MobileBootstrapPayload, MobileWorkspaceRole } from "@arclivo/api-client";
import { getMobilePublicEnvironment } from "@/config/public-env";

export interface SelectedSchoolSummary {
  schoolCode: string;
  schoolName: string;
  logoUrl: string | null;
  supportedLoginMethods: string[];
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

  setSelectedSchool: (school: SelectedSchoolSummary | null) => void;
  setAccessToken: (accessToken: string | null, expiresAt?: string | null, absoluteExpiresAt?: string | null) => void;
  setBootstrap: (payload: MobileBootstrapPayload | null) => void;
  setActiveRole: (role: MobileWorkspaceRole | null) => void;
  setSelectedChildId: (studentId: string | null) => void;
  setBiometricUnlocked: (unlocked: boolean) => void;
  bumpWorkspaceEpoch: () => void;
  resetAll: () => void;
}

export const useAuthStore = create<AuthSessionState>((set) => ({
  accessToken: null,
  expiresAt: null,
  absoluteExpiresAt: null,
  bootstrap: null,
  activeRole: null,
  selectedChildId: null,
  selectedSchool: null,
  biometricUnlocked: true,
  workspaceEpoch: 1,

  setSelectedSchool: (selectedSchool) =>
    set((state) => {
      const env = getMobilePublicEnvironment();
      if (env.brandedApp && env.schoolCode) {
        if (!selectedSchool || selectedSchool.schoolCode.toUpperCase() !== env.schoolCode.toUpperCase()) {
          return state;
        }
      }
      return { selectedSchool };
    }),

  setAccessToken: (accessToken, expiresAt = null, absoluteExpiresAt = null) =>
    set({ accessToken, expiresAt, absoluteExpiresAt }),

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

      return {
        bootstrap,
        activeRole: nextRole,
        selectedChildId: nextChildId,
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

  resetAll: () =>
    set((state) => {
      const env = getMobilePublicEnvironment();
      const lockedSchool =
        env.brandedApp && env.schoolCode && env.schoolName
          ? {
              schoolCode: env.schoolCode,
              schoolName: env.schoolName,
              logoUrl: null,
              supportedLoginMethods: ["school-code", "email"],
            }
          : null;
      return {
        accessToken: null,
        expiresAt: null,
        absoluteExpiresAt: null,
        bootstrap: null,
        activeRole: null,
        selectedChildId: null,
        selectedSchool: lockedSchool,
        biometricUnlocked: false,
        workspaceEpoch: state.workspaceEpoch + 1,
      };
    }),
}));
