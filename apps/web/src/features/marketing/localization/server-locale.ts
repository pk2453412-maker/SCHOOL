import type { Metadata } from "next";
import type { MarketingLocale } from "./types";

export function buildLocalizedMarketingMetadata(input: {
  path: string;
  title: string;
  description: string;
  titleHi?: string;
  descriptionHi?: string;
  hasHindiTranslation?: boolean;
}): Metadata {
  const cleanPath = input.path === "/" ? "/" : input.path.replace(/\/+$/, "");
  const languages: Record<string, string> | undefined = input.hasHindiTranslation
    ? {
        "en-IN": cleanPath,
        "hi-IN": cleanPath === "/" ? "/?lang=hi" : `${cleanPath}?lang=hi`,
        "x-default": cleanPath,
      }
    : undefined;

  return {
    title: input.title,
    description: input.description,
    alternates: {
      canonical: cleanPath,
      ...(languages ? { languages } : {}),
    },
    openGraph: {
      title: input.title,
      description: input.description,
      url: cleanPath,
      type: "website",
      locale: "en_IN",
      alternateLocale: input.hasHindiTranslation ? ["hi_IN"] : undefined,
    },
  };
}

export function resolveMetadataLocale(value?: string | null): MarketingLocale {
  return value === "hi" ? "hi" : "en";
}
