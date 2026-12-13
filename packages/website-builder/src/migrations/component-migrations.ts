import type { WebsiteSectionConfig } from "../types";

export interface NormalizedSectionEnvelope {
  id: string;
  componentKey: string;
  version: number;
  enabled: boolean;
  order: number;
  props: Record<string, unknown>;
  migratedFrom?: string;
}

const LEGACY_KEY_MAP: Record<string, string> = {
  hero: "hero.full-width",
  text: "rich-text",
  feature_grid: "facilities-grid",
  image_banner: "campus-highlights",
  call_to_action: "admission-cta",
  notice: "announcements",
  gallery: "gallery-grid",
  contact_card: "contact",
};

export function migrateSectionEnvelope(section: WebsiteSectionConfig): NormalizedSectionEnvelope {
  const rawKey = section.component ?? section.componentId ?? "rich-text";
  const mappedKey = LEGACY_KEY_MAP[rawKey] ?? rawKey;
  const rawProps = { ...(section.props ?? section.config ?? {}) };
  const version = section.version ?? 1;

  // Deterministic normalization from legacy field aliases (hero title/ctaLabel/ctaHref -> heading/primaryLabel/primaryHref)
  if (typeof rawProps.title === "string" && typeof rawProps.heading !== "string") {
    rawProps.heading = rawProps.title;
    delete rawProps.title;
  }
  if (mappedKey.startsWith("hero.")) {
    if (typeof rawProps.ctaLabel === "string" && typeof rawProps.primaryLabel !== "string") {
      rawProps.primaryLabel = rawProps.ctaLabel;
      delete rawProps.ctaLabel;
    }
    if (typeof rawProps.ctaHref === "string" && typeof rawProps.primaryHref !== "string") {
      rawProps.primaryHref = rawProps.ctaHref;
      delete rawProps.ctaHref;
    }
  }

  // Upgrade hero.split-image@1 legacy primaryButton -> primaryLabel/primaryHref while keeping primaryButton readable
  if (mappedKey === "hero.split-image" && version === 1 && rawProps.primaryButton && typeof rawProps.primaryButton === "object") {
    const btn = rawProps.primaryButton as Record<string, unknown>;
    if (typeof btn.label === "string" && typeof rawProps.primaryLabel !== "string") {
      rawProps.primaryLabel = btn.label;
    }
    if (typeof btn.href === "string" && typeof rawProps.primaryHref !== "string") {
      rawProps.primaryHref = btn.href;
    }
  }

  return {
    id: section.id,
    componentKey: mappedKey,
    version,
    enabled: section.enabled !== false,
    order: section.order ?? 0,
    props: rawProps,
    ...(mappedKey !== rawKey ? { migratedFrom: `${rawKey}@${version}` } : {}),
  };
}
