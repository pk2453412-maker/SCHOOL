"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { getUiString, type MarketingUiKey } from "./dictionaries";
import type { LocalizedText, MarketingLocale, MarketingLocaleContextValue } from "./types";

const STORAGE_KEY = "arclivo.marketing.locale.v1";
const COOKIE_NAME = "arclivo_marketing_locale";

const MarketingLocaleContext = createContext<MarketingLocaleContextValue | null>(null);

function normalizeLocale(raw: string | null | undefined): MarketingLocale | null {
  if (raw === "hi") return "hi";
  if (raw === "en") return "en";
  return null;
}

export function MarketingLocaleProvider({
  initialLocale = "en",
  children,
}: {
  initialLocale?: MarketingLocale;
  children?: ReactNode;
}) {
  const [locale, setLocaleState] = useState<MarketingLocale>(initialLocale);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        const params = new URLSearchParams(window.location.search);
        const fromQuery = normalizeLocale(params.get("lang"));
        const fromStorage = normalizeLocale(window.localStorage.getItem(STORAGE_KEY));
        const resolved = fromQuery ?? fromStorage;
        if (resolved) {
          setLocaleState((prev) => (resolved !== prev ? resolved : prev));
        }
      } catch {
        // Ignore storage access restrictions
      }
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, locale);
      document.cookie = `${COOKIE_NAME}=${locale}; path=/; max-age=15552000; SameSite=Lax`;
      document.documentElement.lang = locale;
      const root = document.querySelector(".marketing-theme");
      if (root instanceof HTMLElement) {
        root.setAttribute("data-marketing-locale", locale);
        root.setAttribute("lang", locale);
      }
    } catch {
      // Ignore browser environment limits
    }
  }, [locale]);

  const setLocale = useCallback((next: MarketingLocale) => {
    setLocaleState(next);
  }, []);

  const toggleLocale = useCallback(() => {
    setLocaleState((prev) => (prev === "en" ? "hi" : "en"));
  }, []);

  const pick = useCallback(
    (value: LocalizedText | string): string => {
      if (typeof value === "string") return value;
      return locale === "hi" ? value.hi : value.en;
    },
    [locale],
  );

  const t = useCallback(
    (key: MarketingUiKey): string => getUiString(key, locale),
    [locale],
  );

  const contextValue = useMemo<MarketingLocaleContextValue>(
    () => ({
      locale,
      setLocale,
      toggleLocale,
      pick,
      t,
    }),
    [locale, setLocale, toggleLocale, pick, t],
  );

  return (
    <MarketingLocaleContext.Provider value={contextValue}>
      {children}
    </MarketingLocaleContext.Provider>
  );
}

export function useMarketingLocale(): MarketingLocaleContextValue {
  const ctx = useContext(MarketingLocaleContext);
  if (ctx) return ctx;

  return {
    locale: "en",
    setLocale: () => {},
    toggleLocale: () => {},
    pick: (value) => (typeof value === "string" ? value : value.en),
    t: (key) => getUiString(key, "en"),
  };
}
