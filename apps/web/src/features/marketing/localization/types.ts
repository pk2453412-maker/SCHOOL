export type MarketingLocale = "en" | "hi";

export interface LocalizedText {
  en: string;
  hi: string;
}

export interface MarketingLocaleContextValue {
  locale: MarketingLocale;
  setLocale: (next: MarketingLocale) => void;
  toggleLocale: () => void;
  pick: (value: LocalizedText | string) => string;
  t: (key: keyof typeof import("./dictionaries").marketingUiDictionary) => string;
}
