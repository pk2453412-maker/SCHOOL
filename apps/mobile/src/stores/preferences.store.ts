import AsyncStorage from "@react-native-async-storage/async-storage";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import type { PortalLocale } from "@arclivo/portal-core";

export type ThemePreference = "system" | "light" | "dark";

export interface PreferencesState {
  themeMode: ThemePreference;
  language: PortalLocale | null;
  lowBandwidthMode: boolean;
  biometricLockEnabled: boolean;
  setThemeMode: (mode: ThemePreference) => void;
  setLanguage: (lang: PortalLocale | null) => void;
  setLowBandwidthMode: (enabled: boolean) => void;
  setBiometricLockEnabled: (enabled: boolean) => void;
  applySchoolPolicyDefaults: (policy: {
    lowBandwidthDefault?: boolean;
    biometricLockAllowed?: boolean;
  }) => void;
}

const memoryMap = new Map<string, string>();
const safePreferenceStorage = {
  getItem: async (name: string) => {
    try {
      return await AsyncStorage.getItem(name);
    } catch {
      return memoryMap.get(name) ?? null;
    }
  },
  setItem: async (name: string, value: string) => {
    memoryMap.set(name, value);
    try {
      await AsyncStorage.setItem(name, value);
    } catch {
      // Fallback in unit test runtime without native AsyncStorage.
    }
  },
  removeItem: async (name: string) => {
    memoryMap.delete(name);
    try {
      await AsyncStorage.removeItem(name);
    } catch {
      // Ignore in test runtime.
    }
  },
};

export const usePreferencesStore = create<PreferencesState>()(
  persist(
    (set) => ({
      themeMode: "system",
      language: null,
      lowBandwidthMode: false,
      biometricLockEnabled: false,
      setThemeMode: (themeMode) => set({ themeMode }),
      setLanguage: (language) => set({ language }),
      setLowBandwidthMode: (lowBandwidthMode) => set({ lowBandwidthMode }),
      setBiometricLockEnabled: (biometricLockEnabled) => set({ biometricLockEnabled }),
      applySchoolPolicyDefaults: (policy) =>
        set((state) => ({
          biometricLockEnabled: policy.biometricLockAllowed === false ? false : state.biometricLockEnabled,
          lowBandwidthMode: state.lowBandwidthMode || Boolean(policy.lowBandwidthDefault),
        })),
    }),
    {
      name: "arclivo.mobile.preferences.v1",
      storage: createJSONStorage(() => safePreferenceStorage),
    },
  ),
);
