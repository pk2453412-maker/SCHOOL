"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  DEFAULT_SCHOOL_STUDIO_CONFIG,
  parsePersistedStudioConfig,
  sanitizeStudioHex,
  sanitizeStudioText,
  SCHOOL_STUDIO_STORAGE_KEY,
  STUDIO_PALETTES,
  type PersistedSchoolStudioConfig,
  type SchoolStudioConfig,
} from "../schemas/studio-config";
import { validateAndCreateLogoObjectUrl } from "../utilities/logo-validator";

export interface UseSchoolStudioResult {
  config: SchoolStudioConfig;
  logoStatus: {
    error: string | null;
    meta: { width: number; height: number; mime: string } | null;
  };
  updateConfig: (patch: Partial<PersistedSchoolStudioConfig>) => void;
  selectPalette: (paletteId: (typeof STUDIO_PALETTES)[number]["id"]) => void;
  uploadLogoFile: (file: File | null) => Promise<void>;
  clearLogo: () => void;
  resetStudio: () => void;
}

export function useSchoolStudioState(
  initialOverrides?: Partial<PersistedSchoolStudioConfig>,
): UseSchoolStudioResult {
  const defaultState: PersistedSchoolStudioConfig = {
    ...DEFAULT_SCHOOL_STUDIO_CONFIG,
    ...initialOverrides,
  };

  const [persisted, setPersisted] = useState<PersistedSchoolStudioConfig>(defaultState);
  const [logoPreviewUrl, setLogoPreviewUrl] = useState<string | undefined>(undefined);
  const [logoError, setLogoError] = useState<string | null>(null);
  const [logoMeta, setLogoMeta] = useState<{ width: number; height: number; mime: string } | null>(
    null,
  );
  const activeObjectUrlRef = useRef<string | undefined>(undefined);
  const hydratedRef = useRef(false);

  // Restore non-sensitive preferences from versioned storage (never persists uploaded blob URLs)
  useEffect(() => {
    if (hydratedRef.current) return;
    hydratedRef.current = true;
    const timer = window.setTimeout(() => {
      try {
        const saved = parsePersistedStudioConfig(
          window.localStorage.getItem(SCHOOL_STUDIO_STORAGE_KEY),
        );
        if (saved) {
          setPersisted((prev) => ({ ...prev, ...saved }));
        }
      } catch {
        // Ignore storage access errors
      }
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!hydratedRef.current) return;
    try {
      window.localStorage.setItem(SCHOOL_STUDIO_STORAGE_KEY, JSON.stringify(persisted));
    } catch {
      // Ignore storage quota or sandbox limits
    }
  }, [persisted]);

  useEffect(() => {
    return () => {
      if (activeObjectUrlRef.current) {
        URL.revokeObjectURL(activeObjectUrlRef.current);
        activeObjectUrlRef.current = undefined;
      }
    };
  }, []);

  const replaceObjectUrl = useCallback((nextUrl?: string) => {
    if (activeObjectUrlRef.current && activeObjectUrlRef.current !== nextUrl) {
      URL.revokeObjectURL(activeObjectUrlRef.current);
    }
    activeObjectUrlRef.current = nextUrl;
    setLogoPreviewUrl(nextUrl);
  }, []);

  const updateConfig = useCallback((patch: Partial<PersistedSchoolStudioConfig>) => {
    setPersisted((prev) => ({
      ...prev,
      ...patch,
      schoolName:
        patch.schoolName !== undefined
          ? sanitizeStudioText(patch.schoolName, 64) || prev.schoolName
          : prev.schoolName,
      shortName:
        patch.shortName !== undefined
          ? sanitizeStudioText(patch.shortName, 18) || prev.shortName
          : prev.shortName,
      tagline:
        patch.tagline !== undefined ? sanitizeStudioText(patch.tagline, 110) : prev.tagline,
      appName:
        patch.appName !== undefined
          ? sanitizeStudioText(patch.appName, 36) || prev.appName
          : prev.appName,
      primaryColor:
        patch.primaryColor !== undefined
          ? sanitizeStudioHex(patch.primaryColor, prev.primaryColor)
          : prev.primaryColor,
      secondaryColor:
        patch.secondaryColor !== undefined
          ? sanitizeStudioHex(patch.secondaryColor, prev.secondaryColor)
          : prev.secondaryColor,
      accentColor:
        patch.accentColor !== undefined
          ? sanitizeStudioHex(patch.accentColor, prev.accentColor)
          : prev.accentColor,
    }));
  }, []);

  const selectPalette = useCallback((paletteId: (typeof STUDIO_PALETTES)[number]["id"]) => {
    const found = STUDIO_PALETTES.find((item) => item.id === paletteId);
    if (!found) return;
    setPersisted((prev) => ({
      ...prev,
      paletteId: found.id,
      primaryColor: found.primaryColor,
      secondaryColor: found.secondaryColor,
      accentColor: found.accentColor,
    }));
  }, []);

  const uploadLogoFile = useCallback(
    async (file: File | null) => {
      if (!file) return;
      const result = await validateAndCreateLogoObjectUrl(file);
      if (!result.valid) {
        setLogoError(result.reason);
        return;
      }
      setLogoError(null);
      setLogoMeta({ width: result.width, height: result.height, mime: result.mime });
      replaceObjectUrl(result.objectUrl);
    },
    [replaceObjectUrl],
  );

  const clearLogo = useCallback(() => {
    setLogoError(null);
    setLogoMeta(null);
    replaceObjectUrl(undefined);
  }, [replaceObjectUrl]);

  const resetStudio = useCallback(() => {
    setPersisted(defaultState);
    setLogoError(null);
    setLogoMeta(null);
    replaceObjectUrl(undefined);
    try {
      window.localStorage.removeItem(SCHOOL_STUDIO_STORAGE_KEY);
    } catch {
      // Ignore storage error
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [replaceObjectUrl]);

  return {
    config: {
      ...persisted,
      logoPreviewUrl,
    },
    logoStatus: {
      error: logoError,
      meta: logoMeta,
    },
    updateConfig,
    selectPalette,
    uploadLogoFile,
    clearLogo,
    resetStudio,
  };
}
