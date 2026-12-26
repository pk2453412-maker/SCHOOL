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

  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (ready) return;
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
        // Continue with the initial language if storage is unavailable.
      } finally {
        setReady(true);
      }
    }, 0);
    return () => window.clearTimeout(timer);
  }, [ready]);

  useEffect(() => {
    if (!ready) return;
    document.documentElement.lang = locale;
    const root = document.querySelector(".marketing-theme");
    root?.setAttribute("data-marketing-locale", locale);
    root?.setAttribute("lang", locale);
    try {
      window.localStorage.setItem(STORAGE_KEY, locale);
      document.cookie = `${COOKIE_NAME}=${locale}; path=/; max-age=15552000; SameSite=Lax`;
    } catch {
      // Ignore browser environment limits
    }
  }, [locale, ready]);

  const setLocale = useCallback((next: MarketingLocale) => {
    setReady(true);
    setLocaleState(next);
  }, []);

  const toggleLocale = useCallback(() => {
    setReady(true);
    setLocaleState((prev) => (prev === "en" ? "hi" : "en"));
  }, []);

  const pick = useCallback(
    (value: LocalizedText | string): string => {
      if (typeof value === "string") return value;
      return locale === "hi" ? value.hi : value.en;
    },
    [locale],
  );

  const t = useCallback((key: MarketingUiKey): string => getUiString(key, locale), [locale]);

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
