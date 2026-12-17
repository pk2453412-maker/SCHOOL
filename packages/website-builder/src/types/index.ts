import type { ComponentType } from "react";
import type { z } from "zod";

export type WebsiteRenderMode = "published" | "preview";

export interface WebsiteRenderContext {
  schoolId: string;
  websiteId: string;
  hostname: string;
  canonicalHostname: string;
  releaseId: string;
  locale: string;
  mode: WebsiteRenderMode;
}

export type HeaderVariant =
  | "classic"
  | "modern"
  | "academic"
  | "minimal"
  | "transparent"
  | "admission-focused"
  | "top-contact"
  | "split-nav"
  | "kindergarten"
  | "mega-menu";

export type FooterVariant =
  | "classic"
  | "modern"
  | "academic"
  | "contact"
  | "large-premium"
  | "admission-cta"
  | "social-focused"
  | "kindergarten"
  | "newsletter-ready"
  | "split-layout";

export type PageLayoutKey =
  | "standard"
  | "narrow"
  | "landing"
  | "sidebar"
  | "hero-first"
  | "grid"
  | "editorial";

export type AnimationPreset =
  | "none"
  | "fade"
  | "fade-up"
  | "fade-down"
  | "slide-left"
  | "slide-right"
  | "slide-in"
  | "scale"
  | "stagger"
  | "image-reveal"
  | "number-count";

export type WebsiteFontKey =
  | "system-sans"
  | "system-serif"
  | "inter"
  | "geist"
  | "source-sans"
  | "merriweather"
  | "plus-jakarta";

export type WebsiteTemplateKey =
  | "modern-premium"
  | "luxury-private"
  | "modern-global-academy"
  | "premium-institution"
  | "classic-academic"
  | "cbse-academic"
  | "icse-academic"
  | "heritage-school"
  | "creative-kindergarten"
  | "playful-preschool"
  | "little-learners"
  | "montessori-inspired"
  | "modern-minimal"
  | "bold-contemporary"
  | "science-technology"
  | "future-learning"
  | "residential-boarding"
  | "sports-academy"
  | "rural-community"
  | "multi-branch-group";

export type WebsiteTemplateCategory =
  | "premium"
  | "kindergarten"
  | "academic"
  | "modern"
  | "specialized";

export interface WebsiteTemplateVariation {
  key: string;
  name: string;
  description: string;
  primary: string;
  secondary: string;
  accent: string;
  background?: string;
  surface?: string;
  heading?: string;
  text?: string;
  headerBg?: string;
  headerText?: string;
  footerBg?: string;
  footerText?: string;
  headingFont?: WebsiteFontKey;
  bodyFont?: WebsiteFontKey;
}

export type WebsiteComponentLifecycleStatus = "DRAFT" | "ACTIVE" | "DEPRECATED" | "ARCHIVED";

export type WebsitePageKind = "HOME" | "STANDARD" | "SYSTEM";

export type WebsitePageType =
  | "home"
  | "about"
  | "academics"
  | "admissions"
  | "facilities"
  | "gallery"
  | "contact"
  | "principal-message"
  | "director-message"
  | "management"
  | "teachers"
  | "academics"
  | "curriculum"
  | "admissions"
  | "online-application"
  | "fee-structure"
  | "facilities"
  | "infrastructure"
  | "gallery"
  | "video-gallery"
  | "events"
  | "notices"
  | "achievements"
  | "calendar"
  | "downloads"
  | "mandatory-disclosure"
  | "careers"
  | "alumni"
  | "contact"
  | "privacy-policy"
  | "custom";

export type WebsiteComponentCategory =
  | "hero"
  | "about"
  | "academics"
  | "facilities"
  | "gallery"
  | "testimonials"
  | "admissions"
  | "contact"
  | "statistics"
  | "announcements"
  | "additional"
  | "content"
  | "community";

export type WebsiteDevicePreset =
  | "desktop"
  | "large-desktop"
  | "laptop"
  | "tablet-landscape"
  | "tablet"
  | "large-mobile"
  | "mobile"
  | "small-mobile"
  | "xs-mobile";
export type WebsiteBreakpointMode = "desktop" | "tablet" | "mobile";

export type EditorFieldType =
  | "text"
  | "long-text"
  | "rich-text"
  | "number"
  | "boolean"
  | "select"
  | "multi-select"
  | "radio"
  | "color"
  | "image"
  | "media-reference"
  | "link"
  | "icon"
  | "repeater"
  | "layout-preset"
  | "spacing-preset"
  | "alignment"
  | "border-radius"
  | "visibility"
  | "animation";

export interface EditorFieldOption {
  label: string;
  value: string;
}

export interface EditorFieldDefinition {
  name: string;
  label: string;
  type: EditorFieldType;
  description?: string;
  placeholder?: string;
  required?: boolean;
  readOnly?: boolean;
  defaultValue?: unknown;
  group?: string;
  options?: readonly EditorFieldOption[];
  validation?: {
    min?: number;
    max?: number;
    maxLength?: number;
    pattern?: string;
  };
  visibleWhen?: {
    field: string;
    equals: string | boolean | number;
  };
  itemFields?: readonly EditorFieldDefinition[];
}

export interface WebsiteMediaVariantUrls {
  thumb?: string;
  small?: string;
  medium?: string;
  large?: string;
  hero?: string;
}

export interface WebsiteResolvedMediaItem {
  assetId: string;
  url: string;
  alt: string;
  width?: number;
  height?: number;
  mimeType?: string;
  approvedForPublic?: boolean;
  variants?: WebsiteMediaVariantUrls;
}

export type WebsiteMediaMap = Record<string, WebsiteResolvedMediaItem>;

export interface WebsiteSectionResponsiveStyleOverride {
  spacing?: "compact" | "standard" | "comfortable" | "large";
  paddingPreset?: "none" | "compact" | "standard" | "large";
  alignment?: "left" | "center" | "right";
  columns?: 1 | 2 | 3 | 4;
  fontSizePreset?: "inherit" | "compact" | "standard" | "large";
  imagePlacement?: "left" | "right" | "top" | "background";
  hidden?: boolean;
}

export interface WebsiteSectionStyle {
  spacing?: "compact" | "standard" | "comfortable" | "large";
  paddingPreset?: "none" | "compact" | "standard" | "large";
  marginPreset?: "none" | "compact" | "standard" | "large";
  background?: "transparent" | "light" | "surface" | "primary" | "accent";
  backgroundColor?: string;
  textColor?: string;
  borderColor?: string;
  backgroundGradient?: "none" | "soft-surface" | "primary-fade" | "accent-glow";
  alignment?: "left" | "center" | "right";
  verticalAlign?: "top" | "center" | "bottom";
  containerWidth?: "narrow" | "standard" | "wide" | "full";
  columns?: 1 | 2 | 3 | 4;
  columnGap?: "compact" | "standard" | "wide";
  rowGap?: "compact" | "standard" | "wide";
  minHeight?: "auto" | "medium" | "tall";
  imagePlacement?: "left" | "right" | "top" | "background";
  borderRadius?: "inherit" | "none" | "small" | "medium" | "large";
  shadow?: "inherit" | "none" | "subtle" | "medium";
  fontFamily?: WebsiteFontKey;
  fontWeight?: "inherit" | "regular" | "medium" | "semibold" | "bold";
  fontSizePreset?: "inherit" | "compact" | "standard" | "large";
  lineHeightPreset?: "inherit" | "compact" | "standard" | "relaxed";
  animation?: AnimationPreset;
  animationDuration?: "fast" | "normal" | "slow";
  animationDelay?: "none" | "short" | "medium";
  hideOnMobile?: boolean;
  hideOnTablet?: boolean;
  hideOnDesktop?: boolean;
  anchorId?: string;
  layerName?: string;
  locked?: boolean;
  responsiveOverrides?: {
    desktop?: WebsiteSectionResponsiveStyleOverride;
    tablet?: WebsiteSectionResponsiveStyleOverride;
    mobile?: WebsiteSectionResponsiveStyleOverride;
  };
}

export interface WebsiteNavigationItem {
  label: string;
  href: string;
  kind?: "internal" | "external" | "login" | "cta";
  enabled?: boolean;
  order?: number;
  openInNewTab?: boolean;
  badge?: string;
  children?: WebsiteNavigationItem[];
}

export interface WebsiteHeaderConfig {
  variant?: HeaderVariant;
  sticky?: boolean;
  showLogo?: boolean;
  showSchoolName?: boolean;
  showLoginLink?: boolean;
  loginLabel?: string;
  loginHref?: string;
  announcement?: string;
  admissionBadgeText?: string;
  topBarPhone?: string;
  topBarEmail?: string;
  topBarHours?: string;
  megaMenuHighlight?: string;
  logoAssetId?: string;
  callToAction?: {
    label: string;
    href: string;
  };
  secondaryCallToAction?: {
    label: string;
    href: string;
  };
}

export interface WebsiteFooterLinkColumn {
  title: string;
  links: WebsiteNavigationItem[];
}

export interface WebsiteFooterConfig {
  variant?: FooterVariant;
  description?: string;
  showAddress?: boolean;
  showContactDetails?: boolean;
  showOfficeHours?: boolean;
  showPlatformBranding?: boolean;
  address?: string;
  phone?: string;
  email?: string;
  officeHours?: string;
  privacyPolicyHref?: string;
  mandatoryDisclosureHref?: string;
  copyrightText?: string;
  admissionBannerTitle?: string;
  admissionBannerHref?: string;
  newsletterHeadline?: string;
  newsletterNotice?: string;
  socialHeadline?: string;
  links?: WebsiteNavigationItem[];
  socialLinks?: Array<{
    platform: "facebook" | "instagram" | "youtube" | "linkedin" | "x" | "website";
    label: string;
    href: string;
  }>;
  columns?: WebsiteFooterLinkColumn[];
}

export interface WebsiteNormalizedTheme {
  schemaVersion: 1;
  colors: {
    primary: string;
    secondary: string;
    accent: string;
    background: string;
    surface: string;
    heading: string;
    text: string;
    muted: string;
    border: string;
    buttonBg: string;
    buttonText: string;
    headerBg: string;
    headerText: string;
    footerBg: string;
    footerText: string;
  };
  typography: {
    headingFont: WebsiteFontKey;
    bodyFont: WebsiteFontKey;
    scale: "compact" | "standard" | "large";
    headingWeight: "semibold" | "bold" | "extrabold";
    bodyWeight: "regular" | "medium";
    letterSpacing: "tight" | "normal" | "wide";
    lineHeight: "compact" | "standard" | "relaxed";
  };
  layout: {
    maxWidth: "narrow" | "standard" | "wide";
    sectionSpacing: "compact" | "standard" | "comfortable" | "large";
    containerPadding: "compact" | "standard" | "wide";
    cardSpacing: "compact" | "standard" | "spacious";
    gridColumns: 2 | 3 | 4;
    borderRadius: "none" | "small" | "medium" | "large";
  };
  appearance: {
    buttonStyle: "solid" | "outline" | "soft";
    cardStyle: "plain" | "bordered" | "elevated";
    shadow: "none" | "subtle" | "medium";
    borderStyle: "none" | "subtle" | "strong";
    imageOverlay: "none" | "subtle" | "dark" | "gradient";
    backgroundPreset: "clean" | "tinted" | "band";
    animation: AnimationPreset;
  };
}

export type WebsiteCmsCollectionKey =
  | "notices"
  | "events"
  | "gallery-albums"
  | "facilities"
  | "academic-programs"
  | "staff-profiles"
  | "achievements"
  | "testimonials"
  | "downloads"
  | "job-openings";

export interface WebsiteCmsDataSourceConfig {
  type: "cms";
  collection: WebsiteCmsCollectionKey;
  filter?: {
    category?: string;
    featured?: boolean;
    branchId?: string;
  };
  sort?: "newest" | "oldest" | "order" | "upcoming";
  limit?: number;
  mode?: "replace" | "append";
}

export interface WebsiteCmsCollectionRecord {
  id: string;
  slug?: string;
  title: string;
  subtitle?: string;
  badge?: string;
  category?: string;
  dateLabel?: string;
  summary?: string;
  description?: string;
  quote?: string;
  author?: string;
  role?: string;
  location?: string;
  imageAssetId?: string;
  href?: string;
  fileMeta?: string;
  featured?: boolean;
  branchId?: string;
  sortOrder?: number;
  publishedAt?: string;
  eventStartAt?: string;
}

export type WebsiteCmsCollectionsData = Partial<
  Record<WebsiteCmsCollectionKey, readonly WebsiteCmsCollectionRecord[]>
>;

export interface WebsiteSectionConfig<TProps = Record<string, unknown>> {
  id: string;
  component?: string;
  componentId?: string;
  version?: number;
  enabled?: boolean;
  order?: number;
  config?: TProps;
  props?: TProps;
  style?: WebsiteSectionStyle;
  mediaReferences?: string[];
  dataSource?: WebsiteCmsDataSourceConfig;
}

export interface WebsitePageSnapshot {
  id: string;
  slug: string;
  title: string;
  kind: WebsitePageKind;
  pageType?: WebsitePageType;
  layout: PageLayoutKey;
  content: {
    version: 1;
    sections: WebsiteSectionConfig[];
  };
  seoTitle: string | null;
  seoDescription: string | null;
  seoImageAssetId?: string | null;
}

export interface WebsiteSchoolPublicInfo {
  schoolName: string;
  tagline?: string;
  logoAssetId?: string | null;
  faviconAssetId?: string | null;
  email?: string | null;
  phone?: string | null;
  address?: string | null;
  officeHours?: string | null;
  portalLoginHref?: string;
}

export interface WebsiteSectionRenderProps<TConfig = Record<string, unknown>> {
  sectionId: string;
  componentKey: string;
  version: number;
  config: TConfig;
  style: Required<Pick<WebsiteSectionStyle, "spacing" | "background" | "alignment" | "containerWidth" | "animation">> &
    WebsiteSectionStyle;
  theme: WebsiteNormalizedTheme;
  media: WebsiteMediaMap;
  school: WebsiteSchoolPublicInfo;
  mode: WebsiteRenderMode;
  activeBreakpoint?: WebsiteBreakpointMode;
}

export interface WebsiteComponentDefinition<TConfig = Record<string, unknown>> {
  key: string;
  version: number;
  category: WebsiteComponentCategory;
  displayName: string;
  description: string;
  configSchema: z.ZodType<TConfig>;
  defaultConfig: TConfig;
  supportedVariants: readonly string[];
  supportedResponsive: {
    mobile: string;
    tablet: string;
    desktop: string;
  };
  previewMetadata: {
    summary: string;
    recommendedFor: readonly string[];
  };
  editorFields: readonly EditorFieldDefinition[];
  mediaRequirements: {
    requiredImages: number;
    optionalImages: number;
    aspectHint?: string;
  };
  accessibilityRequirements: readonly string[];
  isPremium?: boolean;
  tags?: readonly string[];
  supportedWebsiteTypes?: readonly string[];
  lifecycleStatus?: WebsiteComponentLifecycleStatus;
  thumbnailPath?: string;
  supportedDesignSettings?: readonly string[];
}

export type WebsiteSectionReactComponent<TConfig = Record<string, unknown>> = ComponentType<
  WebsiteSectionRenderProps<TConfig>
>;

export interface WebsiteDiagnostic {
  code: string;
  message: string;
  severity: "info" | "warning" | "error";
  sectionId?: string;
  componentKey?: string;
}
