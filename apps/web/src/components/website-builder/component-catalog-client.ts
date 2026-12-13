import {
  buildComponentThumbnailDataUri,
  footerRegistry,
  headerRegistry,
  websiteComponentRegistry,
  type WebsiteComponentLifecycleStatus,
} from "@arclivo/website-builder";

export interface ComponentCatalogItemView {
  key: string;
  version: number;
  kind: "section" | "header" | "footer";
  category: string;
  displayName: string;
  description: string;
  defaultConfig: Record<string, unknown>;
  supportedVariants: readonly string[];
  supportedResponsive: { mobile: string; tablet: string; desktop: string };
  previewMetadata: { summary: string; recommendedFor: readonly string[] };
  editorFields: readonly unknown[];
  mediaRequirements: { requiredImages: number; optionalImages: number; aspectHint?: string };
  accessibilityRequirements: readonly string[];
  tags: readonly string[];
  supportedWebsiteTypes: readonly string[];
  lifecycleStatus: WebsiteComponentLifecycleStatus;
  entitlementTier: "standard" | "premium";
  isPremium: boolean;
  displayOrder: number;
  thumbnailDataUri: string;
}

export function buildStaticClientComponentCatalog(): ComponentCatalogItemView[] {
  const headers: ComponentCatalogItemView[] = headerRegistry.map((h, idx) => ({
    key: h.componentKey,
    version: h.version,
    kind: "header",
    category: "headers",
    displayName: h.displayName,
    description: h.description,
    defaultConfig: { variant: h.key, showLogo: true, showSchoolName: true, showLoginLink: true },
    supportedVariants: [h.key],
    supportedResponsive: {
      mobile: "Hamburger drawer toggle",
      tablet: "Compact horizontal navigation",
      desktop: "Full primary header navigation",
    },
    previewMetadata: { summary: h.description, recommendedFor: [...h.tags] },
    editorFields: h.editorFields,
    mediaRequirements: { requiredImages: 0, optionalImages: 1, aspectHint: "logo" },
    accessibilityRequirements: ["Semantic banner/navigation landmarks", "Keyboard Esc/Tab drawer support"],
    tags: h.tags,
    supportedWebsiteTypes: ["k12", "kindergarten", "academic", "boarding"],
    lifecycleStatus: h.lifecycleStatus,
    entitlementTier: h.isPremium ? "premium" : "standard",
    isPremium: Boolean(h.isPremium),
    displayOrder: idx,
    thumbnailDataUri: buildComponentThumbnailDataUri({ componentKey: h.componentKey, category: "header" }),
  }));

  const footers: ComponentCatalogItemView[] = footerRegistry.map((f, idx) => ({
    key: f.componentKey,
    version: f.version,
    kind: "footer",
    category: "footers",
    displayName: f.displayName,
    description: f.description,
    defaultConfig: { variant: f.key, showAddress: true, showContactDetails: true, showPlatformBranding: true },
    supportedVariants: [f.key],
    supportedResponsive: {
      mobile: "Stacked footer regions",
      tablet: "2-column grouped links",
      desktop: "Multi-column architectural footer",
    },
    previewMetadata: { summary: f.description, recommendedFor: [...f.tags] },
    editorFields: f.editorFields,
    mediaRequirements: { requiredImages: 0, optionalImages: 1, aspectHint: "logo" },
    accessibilityRequirements: ["Semantic contentinfo footer landmark", "High contrast text on dark surfaces"],
    tags: f.tags,
    supportedWebsiteTypes: ["k12", "kindergarten", "academic", "boarding"],
    lifecycleStatus: f.lifecycleStatus,
    entitlementTier: f.isPremium ? "premium" : "standard",
    isPremium: Boolean(f.isPremium),
    displayOrder: 100 + idx,
    thumbnailDataUri: buildComponentThumbnailDataUri({ componentKey: f.componentKey, category: "footer" }),
  }));

  const sections: ComponentCatalogItemView[] = websiteComponentRegistry.map((def, idx) => ({
    key: def.key,
    version: def.version,
    kind: "section",
    category: def.category,
    displayName: def.displayName,
    description: def.description,
    defaultConfig: def.defaultConfig as Record<string, unknown>,
    supportedVariants: def.supportedVariants,
    supportedResponsive: def.supportedResponsive,
    previewMetadata: def.previewMetadata,
    editorFields: def.editorFields,
    mediaRequirements: def.mediaRequirements,
    accessibilityRequirements: def.accessibilityRequirements,
    tags: def.tags ?? [def.category],
    supportedWebsiteTypes: def.supportedWebsiteTypes ?? ["all"],
    lifecycleStatus: def.lifecycleStatus ?? "ACTIVE",
    entitlementTier: def.isPremium ? "premium" : "standard",
    isPremium: Boolean(def.isPremium),
    displayOrder: 200 + idx,
    thumbnailDataUri: buildComponentThumbnailDataUri({ componentKey: def.key, category: def.category }),
  }));

  return [...headers, ...footers, ...sections];
}
