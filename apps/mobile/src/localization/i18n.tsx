import React, { createContext, useContext, useMemo } from "react";
import { getLocales } from "expo-localization";
import {
  formatPortalCurrency,
  formatPortalDate,
  translatePortalText,
  type PortalLocale,
} from "@arclivo/portal-core";

export interface AppLocalizationValue {
  language: PortalLocale;
  deviceLocaleTag: string;
  t: (english: string) => string;
  formatCurrency: (amount: number, currencyCode?: string) => string;
  formatDate: (input: string | Date) => string;
}

const LocalizationContext = createContext<AppLocalizationValue>({
  language: "en",
  deviceLocaleTag: "en-IN",
  t: (english) => english,
  formatCurrency: (amount, code = "INR") => formatPortalCurrency(amount, code, "en"),
  formatDate: (input) => formatPortalDate(input, "en"),
});

export function detectDeviceLanguage(): PortalLocale {
  try {
    const locales = getLocales();
    const first = locales?.[0]?.languageCode?.toLowerCase();
    if (first === "hi") return "hi";
  } catch {
    // Non-native Vitest environment fallback
  }
  return "en";
}

export function resolveEffectiveLanguage(
  userSelected: PortalLocale | null,
  schoolDefault: PortalLocale | null | undefined,
): PortalLocale {
  if (userSelected === "en" || userSelected === "hi") return userSelected;
  if (schoolDefault === "en" || schoolDefault === "hi") return schoolDefault;
  return detectDeviceLanguage();
}

export function AppLocalizationProvider({
  children,
  userLanguage,
  schoolDefaultLanguage,
}: {
  children: React.ReactNode;
  userLanguage: PortalLocale | null;
  schoolDefaultLanguage?: PortalLocale | null;
}) {
  const language = resolveEffectiveLanguage(userLanguage, schoolDefaultLanguage);

  const value = useMemo<AppLocalizationValue>(
    () => ({
      language,
      deviceLocaleTag: language === "hi" ? "hi-IN" : "en-IN",
      t: (english) => translatePortalText(language, english),
      formatCurrency: (amount, code = "INR") => formatPortalCurrency(amount, code, language),
      formatDate: (input) => formatPortalDate(input, language),
    }),
    [language],
  );

  return <LocalizationContext.Provider value={value}>{children}</LocalizationContext.Provider>;
}

export function useAppLocale(): AppLocalizationValue {
  return useContext(LocalizationContext);
}
