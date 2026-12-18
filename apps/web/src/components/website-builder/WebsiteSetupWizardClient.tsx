"use client";

import "@arclivo/website-builder/styles.css";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Expand,
  Eye,
  FileText,
  ImagePlus,
  LayoutTemplate,
  Monitor,
  Paintbrush,
  Rocket,
  Save,
  Search,
  Smartphone,
  Sparkles,
  Tablet,
  X,
} from "lucide-react";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  InlineAlert,
  Input,
  Label,
  NativeSelect,
} from "@arclivo/ui";
import {
  ResponsivePreviewViewport,
  WebsiteRenderer,
  applyVariationToTheme,
  auditThemeContrast,
  auditWebsiteDocumentQuality,
  buildTemplatePagesForWebsite,
  getWebsiteTemplate,
  normalizeWebsiteTheme,
  releaseSnapshotSchema,
  websiteTemplateRegistry,
  type ReleaseSnapshot,
  type WebsiteFontKey,
  type WebsiteTemplateDefinition,
  type WebsiteTemplateKey,
} from "@arclivo/website-builder";

const WIZARD_STEPS = [
  { id: 1, title: "School Identity", short: "Identity" },
  { id: 2, title: "Choose Template", short: "Template" },
  { id: 3, title: "Branding", short: "Branding" },
  { id: 4, title: "Website Pages", short: "Pages" },
  { id: 5, title: "School Content", short: "Content" },
  { id: 6, title: "Preview", short: "Preview" },
  { id: 7, title: "Finish", short: "Finish" },
] as const;

const ACADEMIC_LEVEL_OPTIONS = [
  "Pre-Primary / Kindergarten",
  "Primary (Grades 1–5)",
  "Middle (Grades 6–8)",
  "Secondary (Grades 9–10)",
  "Senior Secondary (Grades 11–12)",
  "Boarding / Residential",
  "International / IB",
];

const STANDARD_PAGES = [
  { key: "home", label: "Home", slug: "/", description: "Hero showcase, highlights, and key school overview.", required: true },
  { key: "about", label: "About", slug: "/about", description: "School story, mission, vision, and leadership ethos.", required: false },
  { key: "principal-message", label: "Principal's Message", slug: "/principal-message", description: "Welcome letter and vision from your Principal.", required: false },
  { key: "academics", label: "Academics", slug: "/academics", description: "Academic wings, curriculum highlights, and learning model.", required: false },
  { key: "admissions", label: "Admissions", slug: "/admissions", description: "Admissions process steps, eligibility, and FAQs.", required: false },
  { key: "faculty", label: "Faculty", slug: "/faculty", description: "Educator directory and department leadership highlights.", required: false },
  { key: "facilities", label: "Facilities", slug: "/facilities", description: "Labs, library, sports grounds, transport, and campus safety.", required: false },
  { key: "gallery", label: "Gallery", slug: "/gallery", description: "Campus photo albums and student showcase.", required: false },
  { key: "news", label: "News", slug: "/news", description: "Official school circulars, notices, and announcements.", required: false },
  { key: "events", label: "Events", slug: "/events", description: "Upcoming academic milestones and school celebrations.", required: false },
  { key: "contact", label: "Contact", slug: "/contact", description: "Address, phone numbers, email, and visiting hours.", required: false },
  { key: "downloads", label: "Downloads", slug: "/downloads", description: "Approved prospectus brochures and academic calendars.", required: false },
  { key: "school-app", label: "School App", slug: "/school-app", description: "Android and iPhone school companion app guide.", required: false },
] as const;

const FONT_OPTIONS: Array<{ value: WebsiteFontKey; label: string }> = [
  { value: "geist", label: "Geist (Modern Clean)" },
  { value: "inter", label: "Inter (Readable UI)" },
  { value: "plus-jakarta", label: "Plus Jakarta Sans (Friendly)" },
  { value: "merriweather", label: "Merriweather (Academic Serif)" },
  { value: "source-sans", label: "Source Sans 3 (Editorial)" },
  { value: "system-sans", label: "System Sans" },
  { value: "system-serif", label: "Classic Serif" },
];

const TEMPLATE_CATEGORIES = [
  { key: "all", label: "All" },
  { key: "premium", label: "Premium" },
  { key: "academic", label: "Traditional Academic" },
  { key: "kindergarten", label: "Kindergarten" },
  { key: "modern", label: "Modern" },
  { key: "specialized", label: "Specialized" },
] as const;

export interface SetupWizardContextProps {
  basePath: "/portal/website" | "/website";
  initialStep?: number;
  hasExistingWebsite: boolean;
  existingTemplateKey: string | null;
  entitlements: {
    maxPages: number | null;
    premiumTemplatesEnabled: boolean;
    readOnlyDueToBilling: boolean;
  };
  prefill: {
    schoolName: string;
    tagline: string;
    address: string;
    phone: string;
    email: string;
    description: string;
    officeHours: string;
    logoAssetId: string | null;
    faviconAssetId: string | null;
  };
  mediaOptions: Array<{
    assetId: string;
    filename: string;
    category: string;
    approvedForPublic: boolean;
    url: string;
  }>;
  savedWizardState: Record<string, unknown> | null;
}

export function WebsiteSetupWizardClient(props: SetupWizardContextProps) {
  const saved = (props.savedWizardState ?? {}) as Record<string, unknown>;
  const initialTemplateKey =
    (typeof saved.templateKey === "string" && getWebsiteTemplate(saved.templateKey)?.key) ||
    (props.existingTemplateKey && getWebsiteTemplate(props.existingTemplateKey)?.key) ||
    websiteTemplateRegistry[0]!.key;
  const initialTpl = getWebsiteTemplate(initialTemplateKey) ?? websiteTemplateRegistry[0]!;

  const [step, setStep] = useState<number>(() => {
    if (props.initialStep && props.initialStep >= 1 && props.initialStep <= 7) {
      return props.initialStep;
    }
    const s = Number(saved.currentStep ?? 1);
    return Number.isInteger(s) && s >= 1 && s <= 7 ? s : 1;
  });

  // Step 1 — Identity
  const [schoolName, setSchoolName] = useState(
    typeof saved.schoolName === "string" ? saved.schoolName : props.prefill.schoolName,
  );
  const [tagline, setTagline] = useState(
    typeof saved.tagline === "string" ? saved.tagline : props.prefill.tagline,
  );
  const [address, setAddress] = useState(
    typeof saved.address === "string" ? saved.address : props.prefill.address,
  );
  const [phone, setPhone] = useState(
    typeof saved.phone === "string" ? saved.phone : props.prefill.phone,
  );
  const [email, setEmail] = useState(
    typeof saved.email === "string" ? saved.email : props.prefill.email,
  );
  const [description, setDescription] = useState(
    typeof saved.description === "string" ? saved.description : props.prefill.description,
  );
  const [academicLevels, setAcademicLevels] = useState<string[]>(() =>
    Array.isArray(saved.academicLevels)
      ? saved.academicLevels.map(String)
      : ["Primary (Grades 1–5)", "Middle (Grades 6–8)", "Secondary (Grades 9–10)"],
  );

  // Step 2 — Template
  const [templateKey, setTemplateKey] = useState<WebsiteTemplateKey>(initialTpl.key);
  const [variationKey, setVariationKey] = useState<string | null>(
    typeof saved.variationKey === "string" ? saved.variationKey : null,
  );
  const [tplSearch, setTplSearch] = useState("");
  const [tplCategory, setTplCategory] = useState<string>("all");
  const [tplViewport, setTplViewport] = useState<"desktop" | "tablet" | "mobile">("desktop");
  const [fullPreviewModalOpen, setFullPreviewModalOpen] = useState(false);

  // Step 3 — Branding
  const [primaryColor, setPrimaryColor] = useState(
    typeof saved.primaryColor === "string" ? saved.primaryColor : initialTpl.theme.colors.primary,
  );
  const [secondaryColor, setSecondaryColor] = useState(
    typeof saved.secondaryColor === "string"
      ? saved.secondaryColor
      : (initialTpl.theme.colors.secondary ?? "#FFFFFF"),
  );
  const [accentColor, setAccentColor] = useState(
    typeof saved.accentColor === "string" ? saved.accentColor : initialTpl.theme.colors.accent,
  );
  const [headingFont, setHeadingFont] = useState<WebsiteFontKey>(
    (typeof saved.headingFont === "string"
      ? saved.headingFont
      : initialTpl.theme.typography?.headingFont ?? initialTpl.theme.fonts?.headingFont ?? "geist") as WebsiteFontKey,
  );
  const [bodyFont, setBodyFont] = useState<WebsiteFontKey>(
    (typeof saved.bodyFont === "string"
      ? saved.bodyFont
      : initialTpl.theme.typography?.bodyFont ?? initialTpl.theme.fonts?.bodyFont ?? "inter") as WebsiteFontKey,
  );
  const [buttonStyle, setButtonStyle] = useState<"solid" | "outline" | "soft">(
    (typeof saved.buttonStyle === "string"
      ? saved.buttonStyle
      : initialTpl.theme.appearance?.buttonStyle ?? "solid") as "solid" | "outline" | "soft",
  );
  const [logoAssetId, setLogoAssetId] = useState<string | null>(
    typeof saved.logoAssetId === "string" ? saved.logoAssetId : props.prefill.logoAssetId,
  );
  const [faviconAssetId, setFaviconAssetId] = useState<string | null>(
    typeof saved.faviconAssetId === "string" ? saved.faviconAssetId : props.prefill.faviconAssetId,
  );

  // Step 4 — Pages
  const [selectedPageKeys, setSelectedPageKeys] = useState<string[]>(() => {
    if (Array.isArray(saved.selectedPageKeys) && saved.selectedPageKeys.length > 0) {
      return Array.from(new Set(["home", ...saved.selectedPageKeys.map(String)]));
    }
    const defaults = [
      "home",
      "about",
      "principal-message",
      "academics",
      "admissions",
      "faculty",
      "facilities",
      "gallery",
      "news",
      "events",
      "contact",
      "downloads",
      "school-app",
    ];
    return props.entitlements.maxPages
      ? defaults.slice(0, Math.max(1, props.entitlements.maxPages))
      : defaults;
  });

  // Step 5 — Content
  const [heroImageAssetId, setHeroImageAssetId] = useState<string | null>(
    typeof saved.heroImageAssetId === "string" ? saved.heroImageAssetId : null,
  );
  const [principalName, setPrincipalName] = useState(
    typeof saved.principalName === "string" ? saved.principalName : "",
  );
  const [principalMessage, setPrincipalMessage] = useState(
    typeof saved.principalMessage === "string" ? saved.principalMessage : "",
  );
  const [facilitiesSummary, setFacilitiesSummary] = useState(
    typeof saved.facilitiesSummary === "string" ? saved.facilitiesSummary : "",
  );
  const [facultySummary, setFacultySummary] = useState(
    typeof saved.facultySummary === "string" ? saved.facultySummary : "",
  );
  const [admissionSummary, setAdmissionSummary] = useState(
    typeof saved.admissionSummary === "string" ? saved.admissionSummary : "",
  );
  const [officeHours, setOfficeHours] = useState(
    typeof saved.officeHours === "string" ? saved.officeHours : props.prefill.officeHours,
  );

  // Step 6 & 7
  const [previewViewport, setPreviewViewport] = useState<"desktop" | "tablet" | "mobile">("desktop");
  const [previewPageSlug, setPreviewPageSlug] = useState("");
  const [overwriteExistingPages, setOverwriteExistingPages] = useState(!props.hasExistingWebsite);

  const [mediaList, setMediaList] = useState(props.mediaOptions);
  const [uploadingField, setUploadingField] = useState<string | null>(null);
  const [savingDraft, setSavingDraft] = useState(false);
  const [saveNotice, setSaveNotice] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [completedResult, setCompletedResult] = useState<{
    websiteId: string;
    createdCount: number;
    updatedCount: number;
    totalSelectedPages: number;
  } | null>(null);

  const activeTemplate = useMemo(
    () => getWebsiteTemplate(templateKey) ?? websiteTemplateRegistry[0]!,
    [templateKey],
  );

  const filteredTemplates = useMemo(() => {
    const q = tplSearch.trim().toLowerCase();
    return websiteTemplateRegistry.filter((tpl) => {
      if (tplCategory !== "all" && tpl.category !== tplCategory) return false;
      if (!q) return true;
      return `${tpl.name} ${tpl.description} ${tpl.category} ${tpl.key}`.toLowerCase().includes(q);
    });
  }, [tplSearch, tplCategory]);

  const brandingTheme = useMemo(() => {
    const chosenVar = variationKey
      ? activeTemplate.variations?.find((v) => v.key === variationKey)
      : undefined;
    const baseTheme = chosenVar
      ? applyVariationToTheme(activeTemplate.theme, chosenVar)
      : activeTemplate.theme;
    return normalizeWebsiteTheme({
      ...baseTheme,
      colors: {
        ...baseTheme.colors,
        primary: primaryColor,
        secondary: secondaryColor,
        accent: accentColor,
      },
      typography: {
        ...(baseTheme.typography ?? baseTheme.fonts ?? {}),
        headingFont,
        bodyFont,
      },
      appearance: {
        ...baseTheme.appearance,
        buttonStyle,
      },
    });
  }, [activeTemplate, variationKey, primaryColor, secondaryColor, accentColor, headingFont, bodyFont, buttonStyle]);

  const contrastAudit = useMemo(() => auditThemeContrast(brandingTheme), [brandingTheme]);

  const previewSnapshot: ReleaseSnapshot = useMemo(() => {
    const mediaMap: ReleaseSnapshot["media"] = {};
    for (const item of mediaList) {
      mediaMap[item.assetId] = {
        assetId: item.assetId,
        url: item.url,
        alt: item.filename,
        approvedForPublic: true,
      };
    }

    const basePages = buildTemplatePagesForWebsite(
      activeTemplate.key,
      schoolName || "Your School",
    );
    const chosenSet = new Set(["home", ...selectedPageKeys]);
    const pageDefs = STANDARD_PAGES.filter((p) => chosenSet.has(p.key));

    const pages = pageDefs.map((def, idx) => {
      const slugNorm = def.slug === "/" ? "" : def.slug.replace(/^\//, "");
      const matched = basePages.find((bp) => bp.slug === slugNorm);
      const rawSections = matched
        ? matched.sections.map((sec) => {
            const p = { ...((sec.props ?? sec.config ?? {}) as Record<string, unknown>) };
            if (def.key === "home" && (sec.component ?? "").startsWith("hero.")) {
              p.eyebrow = schoolName || "School Name";
              if (tagline) p.description = tagline;
              if (heroImageAssetId) p.imageAssetId = heroImageAssetId;
            }
            if ((sec.component ?? "").startsWith("about") && description) {
              p.body = description;
            }
            return { ...sec, props: p, config: p };
          })
        : [
            {
              id: `00000000-0000-4000-8000-0000000002${String(idx).padStart(2, "0")}`,
              component: def.key === "school-app" ? "school-app-download" : "rich-text",
              componentId: def.key === "school-app" ? "school-app-download" : "rich-text",
              version: 1,
              enabled: true,
              order: 0,
              props:
                def.key === "school-app"
                  ? {
                      heading: `Download the ${schoolName || "School"} App`,
                      description: "Stay connected on Android and iPhone.",
                      showApplicationLogo: true,
                      showQrCode: true,
                      showInstructions: true,
                      showAndroid: true,
                      showIphone: true,
                    }
                  : {
                      heading: def.label,
                      body:
                        def.key === "principal-message" && principalMessage
                          ? principalMessage
                          : `${schoolName || "Our school"} ${def.label} overview.`,
                    },
            },
          ];

      return {
        id: `00000000-0000-4000-8000-0000000001${String(idx).padStart(2, "0")}`,
        slug: slugNorm,
        title: def.key === "home" ? schoolName || "Home" : def.label,
        kind: def.key === "home" ? ("HOME" as const) : ("STANDARD" as const),
        pageType: (matched?.pageType ?? "custom") as ReleaseSnapshot["pages"][number]["pageType"],
        layout: (matched?.layout ?? "standard") as ReleaseSnapshot["pages"][number]["layout"],
        content: { version: 1 as const, sections: rawSections as never[] },
        seoTitle: `${def.label} — ${schoolName || "School"}`,
        seoDescription: description ? description.slice(0, 155) : `${def.label} page`,
      };
    });

    const nav = pageDefs.slice(0, 7).map((def, idx) => ({
      label: def.label,
      href: def.slug,
      kind: def.key === "admissions" ? ("cta" as const) : ("internal" as const),
      enabled: true,
      order: idx,
    }));

    const candidate = {
      schemaVersion: 1 as const,
      website: {
        id: "00000000-0000-4000-8000-000000000001",
        name: schoolName || "School Website",
        defaultLocale: "en",
        templateKey: activeTemplate.key,
        templateVersion: activeTemplate.version,
      },
      school: {
        schoolName: schoolName || "Your School",
        tagline: tagline || undefined,
        logoAssetId,
        faviconAssetId,
        email: email || null,
        phone: phone || null,
        address: address || null,
        officeHours: officeHours || null,
        portalLoginHref: "/login",
      },
      theme: {
        schemaVersion: 1 as const,
        colors: brandingTheme.colors,
        fonts: brandingTheme.typography,
        layout: brandingTheme.layout,
        appearance: brandingTheme.appearance,
      },
      header: {
        variant: activeTemplate.headerVariant,
        config: {
          ...activeTemplate.headerConfig,
          variant: activeTemplate.headerVariant,
          logoAssetId,
          announcement: tagline || undefined,
        },
      },
      footer: {
        variant: activeTemplate.footerVariant,
        config: {
          ...activeTemplate.footerConfig,
          variant: activeTemplate.footerVariant,
          description: tagline || description.slice(0, 180) || undefined,
          email: email || undefined,
          phone: phone || undefined,
          address: address || undefined,
          copyrightText: `© ${new Date().getFullYear()} ${schoolName || "School"}`,
        },
      },
      navigation: nav,
      pages,
      media: mediaMap,
    };
    const parsed = releaseSnapshotSchema.safeParse(candidate);
    return parsed.success ? parsed.data : (candidate as ReleaseSnapshot);
  }, [
    mediaList,
    activeTemplate,
    schoolName,
    tagline,
    description,
    address,
    phone,
    email,
    officeHours,
    logoAssetId,
    faviconAssetId,
    heroImageAssetId,
    principalMessage,
    selectedPageKeys,
    brandingTheme,
  ]);

  const previewQualityReport = useMemo(
    () => auditWebsiteDocumentQuality({ snapshot: previewSnapshot }),
    [previewSnapshot],
  );

  const missingContentWarnings = useMemo(() => {
    const warnings: Array<{ message: string; step: number }> = [];
    if (!schoolName.trim()) warnings.push({ message: "School name is missing.", step: 1 });
    if (!email.trim() && !phone.trim()) {
      warnings.push({ message: "Add a contact email or phone number so parents can reach your school.", step: 1 });
    }
    if (!address.trim()) warnings.push({ message: "Campus address is empty.", step: 1 });
    if (!logoAssetId) warnings.push({ message: "No school logo selected yet (you can upload one now or later).", step: 3 });
    if (!contrastAudit.passed) {
      warnings.push({ message: "Selected brand colors have low WCAG AA contrast on text or buttons.", step: 3 });
    }
    if (!description.trim()) warnings.push({ message: "School introduction copy is blank.", step: 5 });
    return warnings;
  }, [schoolName, email, phone, address, logoAssetId, contrastAudit.passed, description]);

  function selectTemplate(tpl: WebsiteTemplateDefinition, varKey: string | null = null) {
    setTemplateKey(tpl.key);
    setVariationKey(varKey);
    const chosenVar = varKey ? tpl.variations?.find((v) => v.key === varKey) : undefined;
    const eff = chosenVar ? applyVariationToTheme(tpl.theme, chosenVar) : tpl.theme;
    setPrimaryColor(eff.colors.primary);
    setSecondaryColor(eff.colors.secondary ?? "#FFFFFF");
    setAccentColor(eff.colors.accent);
    setHeadingFont((eff.typography?.headingFont ?? eff.fonts?.headingFont ?? "geist") as WebsiteFontKey);
    setBodyFont((eff.typography?.bodyFont ?? eff.fonts?.bodyFont ?? "inter") as WebsiteFontKey);
    setButtonStyle((eff.appearance?.buttonStyle ?? "solid") as "solid" | "outline" | "soft");
  }

  async function handleQuickImageUpload(
    file: File | undefined,
    target: "logo" | "favicon" | "hero",
  ) {
    if (!file) return;
    setUploadingField(target);
    setErrorMsg(null);
    try {
      const form = new FormData();
      form.set("file", file);
      form.set("category", target === "hero" ? "banners" : "branding");
      form.set("altText", `${schoolName || "School"} ${target}`);
      form.set("consentStatus", "NOT_REQUIRED");
      form.set("approvedForPublic", "true");
      const res = await fetch("/api/v1/school/website/media", { method: "POST", body: form });
      const json = (await res.json().catch(() => ({}))) as {
        data?: { assetId: string; filename: string; publicUrl: string | null };
        error?: { message?: string };
      };
      if (!res.ok || !json.data) {
        throw new Error(json.error?.message ?? "Upload failed.");
      }
      const nextAsset = {
        assetId: json.data.assetId,
        filename: json.data.filename,
        category: target === "hero" ? "BANNERS" : "BRANDING",
        approvedForPublic: true,
        url: json.data.publicUrl || `/api/public/website-media`,
      };
      setMediaList((prev) => [nextAsset, ...prev]);
      if (target === "logo") setLogoAssetId(json.data.assetId);
      if (target === "favicon") setFaviconAssetId(json.data.assetId);
      if (target === "hero") setHeroImageAssetId(json.data.assetId);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Could not upload image.");
    } finally {
      setUploadingField(null);
    }
  }

  async function saveWizardProgress(silent = false) {
    if (!silent) setSavingDraft(true);
    try {
      await fetch("/api/v1/school/website/setup", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          currentStep: step,
          schoolName,
          tagline,
          address,
          phone,
          email,
          description,
          academicLevels,
          templateKey,
          variationKey,
          primaryColor,
          secondaryColor,
          accentColor,
          headingFont,
          bodyFont,
          buttonStyle,
          logoAssetId,
          faviconAssetId,
          selectedPageKeys,
          heroImageAssetId,
          principalName,
          principalMessage,
          facilitiesSummary,
          facultySummary,
          admissionSummary,
          officeHours,
        }),
      });
      if (!silent) {
        setSaveNotice("Setup progress saved. You can leave and resume anytime.");
      }
    } catch {
      if (!silent) setErrorMsg("Unable to save setup progress.");
    } finally {
      if (!silent) setSavingDraft(false);
    }
  }

  // Gentle debounced autosave while stepping through wizard
  useEffect(() => {
    if (completedResult) return;
    const t = setTimeout(() => {
      void saveWizardProgress(true);
    }, 1500);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, templateKey, primaryColor, selectedPageKeys.length]);

  async function handleCompleteSetup() {
    setSubmitting(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/v1/school/website/setup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          schoolName: schoolName.trim(),
          tagline,
          address,
          phone,
          email,
          description,
          academicLevels,
          templateKey,
          variationKey,
          primaryColor,
          secondaryColor,
          accentColor,
          headingFont,
          bodyFont,
          buttonStyle,
          logoAssetId,
          faviconAssetId,
          selectedPageKeys,
          heroImageAssetId,
          principalName,
          principalMessage,
          facilitiesSummary,
          facultySummary,
          admissionSummary,
          officeHours,
          overwriteExistingPages,
        }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        data?: {
          websiteId: string;
          createdCount: number;
          updatedCount: number;
          totalSelectedPages: number;
        };
        error?: { message?: string };
      };
      if (!res.ok || !json.data) {
        throw new Error(json.error?.message ?? "Failed to create website draft.");
      }
      setCompletedResult(json.data);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Could not complete website setup.");
    } finally {
      setSubmitting(false);
    }
  }

  if (completedResult) {
    return (
      <Card className="mx-auto max-w-3xl border-emerald-300/70">
        <CardHeader>
          <div className="flex items-center gap-3">
            <div className="flex size-10 items-center justify-center rounded-full bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
              <CheckCircle2 className="size-5" aria-hidden="true" />
            </div>
            <div>
              <CardTitle>Your School Website Draft Is Ready</CardTitle>
              <p className="mt-1 text-sm text-muted-foreground">
                Saved {completedResult.totalSelectedPages} pages ({completedResult.createdCount} created, {completedResult.updatedCount} updated) using{" "}
                <strong>{activeTemplate.name}</strong>. Your site remains a private draft until you explicitly publish it.
              </p>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="grid gap-3 sm:grid-cols-3">
            <Link
              href={`${props.basePath}/builder`}
              className="flex flex-col gap-1.5 rounded-xl border border-primary/40 bg-primary/5 p-4 transition hover:bg-primary/10"
            >
              <Paintbrush className="size-5 text-primary" aria-hidden="true" />
              <span className="font-semibold text-sm">Continue Editing</span>
              <span className="text-xs text-muted-foreground">
                Customize sections, text, and images in the Visual Builder.
              </span>
            </Link>
            <Link
              href={`${props.basePath}/preview`}
              className="flex flex-col gap-1.5 rounded-xl border border-border bg-card p-4 transition hover:bg-muted"
            >
              <Eye className="size-5 text-foreground" aria-hidden="true" />
              <span className="font-semibold text-sm">Preview Complete Website</span>
              <span className="text-xs text-muted-foreground">
                Inspect desktop, tablet, and mobile responsive views.
              </span>
            </Link>
            <Link
              href={`${props.basePath}/publishing`}
              className="flex flex-col gap-1.5 rounded-xl border border-border bg-card p-4 transition hover:bg-muted"
            >
              <Rocket className="size-5 text-foreground" aria-hidden="true" />
              <span className="font-semibold text-sm">Review Publication</span>
              <span className="text-xs text-muted-foreground">
                Run validation checks and review domain requirements.
              </span>
            </Link>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      {props.savedWizardState ? (
        <InlineAlert
          variant="info"
          title="Saved setup progress restored"
          description="You can continue from where you left off or save and return anytime."
        />
      ) : null}

      {errorMsg ? <InlineAlert variant="destructive" title="Setup Notice" description={errorMsg} /> : null}
      {saveNotice ? <InlineAlert variant="success" title="Progress Saved" description={saveNotice} /> : null}

      {/* 7-Step Stepper */}
      <nav aria-label="Website setup steps" className="rounded-xl border border-border bg-card p-3">
        <ol className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-7">
          {WIZARD_STEPS.map((s) => {
            const active = s.id === step;
            const done = s.id < step;
            return (
              <li key={s.id}>
                <button
                  type="button"
                  onClick={() => setStep(s.id)}
                  className={`flex w-full items-center gap-2 rounded-lg border px-2.5 py-2 text-left text-xs transition ${
                    active
                      ? "border-primary bg-primary/10 font-semibold text-primary"
                      : done
                        ? "border-emerald-300/60 bg-emerald-50/40 text-foreground dark:border-emerald-800 dark:bg-emerald-950/30"
                        : "border-transparent text-muted-foreground hover:bg-muted"
                  }`}
                >
                  <span
                    className={`flex size-5 shrink-0 items-center justify-center rounded-full text-[11px] font-bold ${
                      active
                        ? "bg-primary text-primary-foreground"
                        : done
                          ? "bg-emerald-600 text-white"
                          : "bg-muted text-muted-foreground"
                    }`}
                  >
                    {done ? <Check className="size-3" aria-hidden="true" /> : s.id}
                  </span>
                  <span className="truncate">{s.short}</span>
                </button>
              </li>
            );
          })}
        </ol>
      </nav>

      {/* Step 1: School Identity */}
      {step === 1 ? (
        <Card>
          <CardHeader>
            <CardTitle>Step 1 — School Identity</CardTitle>
            <p className="text-sm text-muted-foreground">
              We pre-filled details from your school profile. Review or update what visitors will see on your website.
            </p>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="wiz-school-name">School Name *</Label>
                <Input
                  id="wiz-school-name"
                  value={schoolName}
                  onChange={(e) => setSchoolName(e.target.value)}
                  placeholder="Sunrise Public School"
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="wiz-tagline">School Tagline / Motto</Label>
                <Input
                  id="wiz-tagline"
                  value={tagline}
                  onChange={(e) => setTagline(e.target.value)}
                  placeholder="Learn Today. Lead Tomorrow."
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="wiz-phone">Contact Number</Label>
                <Input
                  id="wiz-phone"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+91 612 555 0100"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="wiz-email">Official Contact Email</Label>
                <Input
                  id="wiz-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="admissions@school.org"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="wiz-address">Campus Address</Label>
              <Input
                id="wiz-address"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="100 Campus Avenue, City, State"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="wiz-desc">School Description</Label>
              <textarea
                id="wiz-desc"
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full rounded-md border border-border bg-background p-2.5 text-sm"
                placeholder="Describe your school's educational philosophy, student community, and heritage..."
              />
            </div>

            <div className="space-y-2">
              <Label>Academic Levels Offered</Label>
              <div className="flex flex-wrap gap-2">
                {ACADEMIC_LEVEL_OPTIONS.map((lvl) => {
                  const selected = academicLevels.includes(lvl);
                  return (
                    <button
                      key={lvl}
                      type="button"
                      aria-pressed={selected}
                      onClick={() =>
                        setAcademicLevels((prev) =>
                          prev.includes(lvl) ? prev.filter((item) => item !== lvl) : [...prev, lvl],
                        )
                      }
                      className={`rounded-full border px-3 py-1 text-xs font-medium transition ${
                        selected
                          ? "border-primary bg-primary/10 text-primary"
                          : "border-border bg-background text-muted-foreground hover:bg-muted"
                      }`}
                    >
                      {lvl}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-4 rounded-lg border border-border bg-muted/20 p-3">
              <div className="flex-1 space-y-1">
                <p className="text-sm font-medium">School Logo</p>
                <p className="text-xs text-muted-foreground">
                  {logoAssetId ? "Logo linked and ready." : "Optional — upload PNG, JPEG, or WebP crest."}
                </p>
              </div>
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-border bg-background px-3 py-1.5 text-xs font-medium hover:bg-muted">
                <ImagePlus className="size-3.5" aria-hidden="true" />
                <span>{uploadingField === "logo" ? "Uploading..." : "Upload Logo"}</span>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="sr-only"
                  disabled={uploadingField !== null}
                  onChange={(e) => void handleQuickImageUpload(e.target.files?.[0], "logo")}
                />
              </label>
            </div>
          </CardContent>
        </Card>
      ) : null}

      {/* Step 2: Choose Template */}
      {step === 2 ? (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-5">
            <Card>
              <CardHeader className="pb-3">
                <CardTitle>Step 2 — Choose Template</CardTitle>
                <div className="relative mt-2">
                  <Search className="pointer-events-none absolute left-2.5 top-2.5 size-4 text-muted-foreground" aria-hidden="true" />
                  <Input
                    type="search"
                    value={tplSearch}
                    onChange={(e) => setTplSearch(e.target.value)}
                    placeholder="Search templates..."
                    className="pl-8"
                  />
                </div>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {TEMPLATE_CATEGORIES.map((cat) => (
                    <Button
                      key={cat.key}
                      type="button"
                      size="sm"
                      variant={tplCategory === cat.key ? "primary" : "outline"}
                      onClick={() => setTplCategory(cat.key)}
                    >
                      {cat.label}
                    </Button>
                  ))}
                </div>
              </CardHeader>
              <CardContent className="max-h-[540px] space-y-2.5 overflow-y-auto">
                {filteredTemplates.map((tpl) => {
                  const selected = tpl.key === templateKey;
                  const locked = Boolean(tpl.isPremium && !props.entitlements.premiumTemplatesEnabled);
                  return (
                    <div
                      key={tpl.key}
                      className={`rounded-lg border p-3 transition ${
                        selected ? "border-primary bg-primary/5 ring-1 ring-primary" : "border-border hover:bg-muted/40"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="text-sm font-semibold">{tpl.name}</p>
                          <p className="text-xs text-muted-foreground line-clamp-2">{tpl.description}</p>
                        </div>
                        <Badge variant={tpl.isPremium ? "warning" : "secondary"}>
                          {tpl.isPremium ? "Premium" : tpl.category}
                        </Badge>
                      </div>
                      <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5">
                          <span className="size-4 rounded-full border" style={{ backgroundColor: tpl.theme.colors.primary }} />
                          <span className="size-4 rounded-full border" style={{ backgroundColor: tpl.theme.colors.accent }} />
                          <span className="text-[11px] text-muted-foreground">{tpl.pages.length} starter pages</span>
                        </div>
                        <Button
                          type="button"
                          size="sm"
                          disabled={locked}
                          variant={selected ? "primary" : "outline"}
                          onClick={() => selectTemplate(tpl, null)}
                        >
                          {locked ? "Upgrade Plan" : selected ? "Selected" : "Select Template"}
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </CardContent>
            </Card>
          </div>

          <div className="lg:col-span-7">
            <Card>
              <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 pb-3">
                <div>
                  <CardTitle className="text-base">{activeTemplate.name}</CardTitle>
                  <p className="text-xs text-muted-foreground">Live preview with your school name</p>
                </div>
                <div className="flex items-center gap-1.5">
                  <Button type="button" size="sm" variant={tplViewport === "desktop" ? "primary" : "outline"} onClick={() => setTplViewport("desktop")}>
                    <Monitor className="size-3.5" aria-hidden="true" />
                    <span className="hidden sm:inline">Desktop</span>
                  </Button>
                  <Button type="button" size="sm" variant={tplViewport === "tablet" ? "primary" : "outline"} onClick={() => setTplViewport("tablet")}>
                    <Tablet className="size-3.5" aria-hidden="true" />
                    <span className="hidden sm:inline">Tablet</span>
                  </Button>
                  <Button type="button" size="sm" variant={tplViewport === "mobile" ? "primary" : "outline"} onClick={() => setTplViewport("mobile")}>
                    <Smartphone className="size-3.5" aria-hidden="true" />
                    <span className="hidden sm:inline">Mobile</span>
                  </Button>
                  <Button type="button" size="sm" variant="outline" onClick={() => setFullPreviewModalOpen(true)}>
                    <Expand className="size-3.5" aria-hidden="true" />
                    <span className="hidden sm:inline">Full Preview</span>
                  </Button>
                </div>
              </CardHeader>
              <CardContent className="bg-muted/30 p-0">
                <ResponsivePreviewViewport
                  viewportWidthPx={tplViewport === "desktop" ? 1280 : tplViewport === "tablet" ? 768 : 390}
                  viewportHeightPx={560}
                  zoom="fit"
                  mode="iframe"
                  iframeTitle={`${activeTemplate.name} responsive template preview`}
                >
                  <WebsiteRenderer
                    snapshot={previewSnapshot}
                    schoolName={schoolName || "Your School"}
                    pageSlug=""
                    mode="preview"
                    activeBreakpoint={tplViewport}
                  />
                </ResponsivePreviewViewport>
              </CardContent>
            </Card>
          </div>
        </div>
      ) : null}

      {/* Full template preview modal */}
      {fullPreviewModalOpen ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Full template preview"
          className="fixed inset-0 z-50 flex flex-col bg-background"
        >
          <div className="flex items-center justify-between border-b border-border px-4 py-2.5">
            <div className="flex items-center gap-3">
              <LayoutTemplate className="size-4 text-primary" aria-hidden="true" />
              <span className="font-semibold text-sm">{activeTemplate.name} — Full Preview</span>
            </div>
            <div className="flex items-center gap-2">
              <Button type="button" size="sm" variant={tplViewport === "desktop" ? "primary" : "outline"} onClick={() => setTplViewport("desktop")}>
                Desktop
              </Button>
              <Button type="button" size="sm" variant={tplViewport === "tablet" ? "primary" : "outline"} onClick={() => setTplViewport("tablet")}>
                Tablet
              </Button>
              <Button type="button" size="sm" variant={tplViewport === "mobile" ? "primary" : "outline"} onClick={() => setTplViewport("mobile")}>
                Mobile
              </Button>
              <Button type="button" size="sm" variant="outline" onClick={() => setFullPreviewModalOpen(false)}>
                <X className="size-4" aria-hidden="true" />
                Close
              </Button>
            </div>
          </div>
          <div className="flex-1 overflow-auto bg-muted/40 p-4">
            <ResponsivePreviewViewport
              viewportWidthPx={tplViewport === "desktop" ? 1440 : tplViewport === "tablet" ? 768 : 390}
              zoom="fit"
              mode="iframe"
            >
              <WebsiteRenderer
                snapshot={previewSnapshot}
                schoolName={schoolName || "Your School"}
                pageSlug=""
                mode="preview"
                activeBreakpoint={tplViewport}
              />
            </ResponsivePreviewViewport>
          </div>
        </div>
      ) : null}

      {/* Step 3: Branding */}
      {step === 3 ? (
        <div className="grid gap-6 lg:grid-cols-12">
          <Card className="lg:col-span-5">
            <CardHeader>
              <CardTitle>Step 3 — Brand Colors, Fonts &amp; Identity</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-3">
                <div className="space-y-1">
                  <Label htmlFor="wiz-primary-color">Primary</Label>
                  <div className="flex items-center gap-1.5">
                    <input
                      id="wiz-primary-color"
                      type="color"
                      value={primaryColor}
                      onChange={(e) => setPrimaryColor(e.target.value)}
                      className="h-9 w-10 cursor-pointer rounded border border-border bg-background"
                    />
                    <Input value={primaryColor} onChange={(e) => setPrimaryColor(e.target.value)} maxLength={7} />
                  </div>
                </div>
                <div className="space-y-1">
                  <Label htmlFor="wiz-secondary-color">Secondary</Label>
                  <div className="flex items-center gap-1.5">
                    <input
                      id="wiz-secondary-color"
                      type="color"
                      value={secondaryColor}
                      onChange={(e) => setSecondaryColor(e.target.value)}
                      className="h-9 w-10 cursor-pointer rounded border border-border bg-background"
                    />
                    <Input value={secondaryColor} onChange={(e) => setSecondaryColor(e.target.value)} maxLength={7} />
                  </div>
                </div>
                <div className="space-y-1">
                  <Label htmlFor="wiz-accent-color">Accent</Label>
                  <div className="flex items-center gap-1.5">
                    <input
                      id="wiz-accent-color"
                      type="color"
                      value={accentColor}
                      onChange={(e) => setAccentColor(e.target.value)}
                      className="h-9 w-10 cursor-pointer rounded border border-border bg-background"
                    />
                    <Input value={accentColor} onChange={(e) => setAccentColor(e.target.value)} maxLength={7} />
                  </div>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <Label htmlFor="wiz-heading-font">Heading Font</Label>
                  <NativeSelect
                    id="wiz-heading-font"
                    value={headingFont}
                    onChange={(e) => setHeadingFont(e.target.value as WebsiteFontKey)}
                  >
                    {FONT_OPTIONS.map((f) => (
                      <option key={f.value} value={f.value}>{f.label}</option>
                    ))}
                  </NativeSelect>
                </div>
                <div className="space-y-1">
                  <Label htmlFor="wiz-body-font">Body Font</Label>
                  <NativeSelect
                    id="wiz-body-font"
                    value={bodyFont}
                    onChange={(e) => setBodyFont(e.target.value as WebsiteFontKey)}
                  >
                    {FONT_OPTIONS.map((f) => (
                      <option key={f.value} value={f.value}>{f.label}</option>
                    ))}
                  </NativeSelect>
                </div>
              </div>

              <div className="space-y-1">
                <Label htmlFor="wiz-btn-style">Button Style</Label>
                <NativeSelect
                  id="wiz-btn-style"
                  value={buttonStyle}
                  onChange={(e) => setButtonStyle(e.target.value as "solid" | "outline" | "soft")}
                >
                  <option value="solid">Solid Fill</option>
                  <option value="outline">Outline</option>
                  <option value="soft">Soft Accent</option>
                </NativeSelect>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <Label htmlFor="wiz-logo-select">Logo Asset</Label>
                  <NativeSelect
                    id="wiz-logo-select"
                    value={logoAssetId ?? ""}
                    onChange={(e) => setLogoAssetId(e.target.value || null)}
                  >
                    <option value="">School Monogram Badge</option>
                    {mediaList.map((m) => (
                      <option key={m.assetId} value={m.assetId}>{m.filename}</option>
                    ))}
                  </NativeSelect>
                  <label className="inline-flex cursor-pointer items-center gap-1 text-xs font-medium text-primary hover:underline">
                    <ImagePlus className="size-3" aria-hidden="true" />
                    <span>{uploadingField === "logo" ? "Uploading..." : "Upload new logo"}</span>
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      className="sr-only"
                      onChange={(e) => void handleQuickImageUpload(e.target.files?.[0], "logo")}
                    />
                  </label>
                </div>
                <div className="space-y-1">
                  <Label htmlFor="wiz-favicon-select">Favicon Asset</Label>
                  <NativeSelect
                    id="wiz-favicon-select"
                    value={faviconAssetId ?? ""}
                    onChange={(e) => setFaviconAssetId(e.target.value || null)}
                  >
                    <option value="">Default Icon</option>
                    {mediaList.map((m) => (
                      <option key={m.assetId} value={m.assetId}>{m.filename}</option>
                    ))}
                  </NativeSelect>
                  <label className="inline-flex cursor-pointer items-center gap-1 text-xs font-medium text-primary hover:underline">
                    <ImagePlus className="size-3" aria-hidden="true" />
                    <span>{uploadingField === "favicon" ? "Uploading..." : "Upload favicon"}</span>
                    <input
                      type="file"
                      accept="image/png,image/x-icon,image/jpeg,image/webp"
                      className="sr-only"
                      onChange={(e) => void handleQuickImageUpload(e.target.files?.[0], "favicon")}
                    />
                  </label>
                </div>
              </div>

              <div className="rounded-lg border border-border bg-muted/30 p-3 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-medium">Accessibility Contrast Check</span>
                  <Badge variant={contrastAudit.passed ? "success" : "warning"}>
                    {contrastAudit.passed ? "WCAG AA Pass" : "Review Colors"}
                  </Badge>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="lg:col-span-7">
            <CardHeader>
              <CardTitle className="text-base">Live Branding Preview</CardTitle>
            </CardHeader>
            <CardContent className="bg-muted/30 p-0">
              <ResponsivePreviewViewport viewportWidthPx={1200} viewportHeightPx={540} zoom="fit" mode="iframe">
                <WebsiteRenderer
                  snapshot={previewSnapshot}
                  schoolName={schoolName || "Your School"}
                  pageSlug=""
                  mode="preview"
                  activeBreakpoint="desktop"
                />
              </ResponsivePreviewViewport>
            </CardContent>
          </Card>
        </div>
      ) : null}

      {/* Step 4: Website Pages */}
      {step === 4 ? (
        <Card>
          <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle>Step 4 — Select Website Pages</CardTitle>
              <p className="text-sm text-muted-foreground">
                Pick the standard school pages to generate into your draft ({selectedPageKeys.length}
                {props.entitlements.maxPages !== null ? ` / ${props.entitlements.maxPages} max` : ""} selected).
              </p>
            </div>
            <div className="flex gap-2">
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() =>
                  setSelectedPageKeys(
                    STANDARD_PAGES.slice(0, props.entitlements.maxPages ?? STANDARD_PAGES.length).map((p) => p.key),
                  )
                }
              >
                Select All Allowed
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {STANDARD_PAGES.map((p) => {
                const checked = selectedPageKeys.includes(p.key);
                const overLimit =
                  !checked &&
                  props.entitlements.maxPages !== null &&
                  selectedPageKeys.length >= props.entitlements.maxPages;
                return (
                  <button
                    key={p.key}
                    type="button"
                    disabled={p.required || overLimit}
                    onClick={() => {
                      if (p.required) return;
                      setSelectedPageKeys((prev) =>
                        prev.includes(p.key) ? prev.filter((k) => k !== p.key) : [...prev, p.key],
                      );
                    }}
                    className={`flex items-start gap-3 rounded-xl border p-3.5 text-left transition ${
                      checked
                        ? "border-primary bg-primary/5"
                        : overLimit
                          ? "cursor-not-allowed border-border opacity-50"
                          : "border-border hover:bg-muted/40"
                    }`}
                  >
                    <div
                      className={`mt-0.5 flex size-5 shrink-0 items-center justify-center rounded border ${
                        checked ? "border-primary bg-primary text-primary-foreground" : "border-border"
                      }`}
                    >
                      {checked ? <Check className="size-3.5" aria-hidden="true" /> : null}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-sm">{p.label}</span>
                        <code className="text-[11px] text-muted-foreground">{p.slug}</code>
                      </div>
                      <p className="mt-0.5 text-xs text-muted-foreground">{p.description}</p>
                    </div>
                  </button>
                );
              })}
            </div>
          </CardContent>
        </Card>
      ) : null}

      {/* Step 5: School Content */}
      {step === 5 ? (
        <Card>
          <CardHeader>
            <CardTitle>Step 5 — School Content (Optional)</CardTitle>
            <p className="text-sm text-muted-foreground">
              Add key starter copy now or skip any section and customize everything visually later.
            </p>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="wiz-principal-name">Principal Name</Label>
                <Input
                  id="wiz-principal-name"
                  value={principalName}
                  onChange={(e) => setPrincipalName(e.target.value)}
                  placeholder="Dr. Meera Nair"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="wiz-office-hours">Campus Office Hours</Label>
                <Input
                  id="wiz-office-hours"
                  value={officeHours}
                  onChange={(e) => setOfficeHours(e.target.value)}
                  placeholder="Mon – Fri, 8:30 AM – 4:00 PM"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="wiz-principal-msg">Principal&apos;s Welcome Message</Label>
              <textarea
                id="wiz-principal-msg"
                rows={3}
                value={principalMessage}
                onChange={(e) => setPrincipalMessage(e.target.value)}
                className="w-full rounded-md border border-border bg-background p-2.5 text-sm"
                placeholder="Share a warm welcome message for prospective families and students..."
              />
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="wiz-facilities">Campus Facilities Overview</Label>
                <textarea
                  id="wiz-facilities"
                  rows={2}
                  value={facilitiesSummary}
                  onChange={(e) => setFacilitiesSummary(e.target.value)}
                  className="w-full rounded-md border border-border bg-background p-2.5 text-sm"
                  placeholder="Science & robotics labs, smart classrooms, reading library, playgrounds..."
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="wiz-faculty">Faculty &amp; Educators Overview</Label>
                <textarea
                  id="wiz-faculty"
                  rows={2}
                  value={facultySummary}
                  onChange={(e) => setFacultySummary(e.target.value)}
                  className="w-full rounded-md border border-border bg-background p-2.5 text-sm"
                  placeholder="Experienced, student-focused teachers across sciences, humanities, and arts..."
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="wiz-admissions">Admissions Information</Label>
              <textarea
                id="wiz-admissions"
                rows={2}
                value={admissionSummary}
                onChange={(e) => setAdmissionSummary(e.target.value)}
                className="w-full rounded-md border border-border bg-background p-2.5 text-sm"
                placeholder="Admissions open for the upcoming session. Campus tours available on weekdays."
              />
            </div>

            <div className="flex flex-wrap items-center gap-4 rounded-lg border border-border bg-muted/20 p-3">
              <div className="flex-1 space-y-1">
                <p className="text-sm font-medium">Homepage Hero Campus Image</p>
                <p className="text-xs text-muted-foreground">
                  {heroImageAssetId ? "Campus hero image selected." : "Upload a campus photograph for the homepage hero."}
                </p>
              </div>
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-border bg-background px-3 py-1.5 text-xs font-medium hover:bg-muted">
                <ImagePlus className="size-3.5" aria-hidden="true" />
                <span>{uploadingField === "hero" ? "Uploading..." : "Upload Campus Photo"}</span>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="sr-only"
                  disabled={uploadingField !== null}
                  onChange={(e) => void handleQuickImageUpload(e.target.files?.[0], "hero")}
                />
              </label>
            </div>
          </CardContent>
        </Card>
      ) : null}

      {/* Step 6: Complete Preview & Warnings */}
      {step === 6 ? (
        <div className="space-y-4">
          {missingContentWarnings.length > 0 ? (
            <Card className="border-amber-300/80 bg-amber-50/40 dark:border-amber-800 dark:bg-amber-950/20">
              <CardHeader className="pb-2">
                <CardTitle className="flex items-center gap-2 text-sm text-amber-800 dark:text-amber-300">
                  <AlertTriangle className="size-4" aria-hidden="true" />
                  Missing Content &amp; Configuration Warnings ({missingContentWarnings.length})
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-1.5 text-xs">
                {missingContentWarnings.map((w, idx) => (
                  <div key={idx} className="flex items-center justify-between gap-2">
                    <span>{w.message}</span>
                    <Button type="button" size="sm" variant="outline" onClick={() => setStep(w.step)}>
                      Fix in Step {w.step}
                    </Button>
                  </div>
                ))}
              </CardContent>
            </Card>
          ) : null}

          <Card>
            <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3 pb-3">
              <div className="flex flex-wrap items-center gap-2">
                <CardTitle className="text-base">Step 6 — Complete Website Preview</CardTitle>
                <Badge variant="outline">
                  Quality: {previewQualityReport.passedChecks}/{previewQualityReport.totalChecksExecuted} checks
                </Badge>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <NativeSelect
                  aria-label="Preview page selector"
                  value={previewPageSlug}
                  onChange={(e) => setPreviewPageSlug(e.target.value)}
                  className="h-8 w-44 text-xs"
                >
                  {previewSnapshot.pages.map((p) => (
                    <option key={p.id} value={p.slug}>
                      {p.title} ({p.slug ? `/${p.slug}` : "/"})
                    </option>
                  ))}
                </NativeSelect>
                <Button type="button" size="sm" variant={previewViewport === "desktop" ? "primary" : "outline"} onClick={() => setPreviewViewport("desktop")}>
                  Desktop
                </Button>
                <Button type="button" size="sm" variant={previewViewport === "tablet" ? "primary" : "outline"} onClick={() => setPreviewViewport("tablet")}>
                  Tablet
                </Button>
                <Button type="button" size="sm" variant={previewViewport === "mobile" ? "primary" : "outline"} onClick={() => setPreviewViewport("mobile")}>
                  Mobile
                </Button>
              </div>
            </CardHeader>
            <CardContent className="bg-muted/30 p-0">
              <ResponsivePreviewViewport
                viewportWidthPx={previewViewport === "desktop" ? 1440 : previewViewport === "tablet" ? 768 : 390}
                viewportHeightPx={640}
                zoom="fit"
                mode="iframe"
                iframeTitle="Complete wizard preview"
              >
                <WebsiteRenderer
                  snapshot={previewSnapshot}
                  schoolName={schoolName || "Your School"}
                  pageSlug={previewPageSlug}
                  mode="preview"
                  activeBreakpoint={previewViewport}
                />
              </ResponsivePreviewViewport>
            </CardContent>
          </Card>
        </div>
      ) : null}

      {/* Step 7: Finish */}
      {step === 7 ? (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Sparkles className="size-5 text-primary" aria-hidden="true" />
              Step 7 — Create Website Draft
            </CardTitle>
            <p className="text-sm text-muted-foreground">
              Review your setup summary below. Clicking &ldquo;Create Website Draft&rdquo; saves everything safely as a draft without publishing live.
            </p>
          </CardHeader>
          <CardContent className="space-y-4 text-sm">
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-lg border border-border p-3">
                <p className="text-xs text-muted-foreground">School Website</p>
                <p className="font-semibold">{schoolName || "Your School"}</p>
              </div>
              <div className="rounded-lg border border-border p-3">
                <p className="text-xs text-muted-foreground">Template</p>
                <p className="font-semibold">{activeTemplate.name}</p>
              </div>
              <div className="rounded-lg border border-border p-3">
                <p className="text-xs text-muted-foreground">Pages Selected</p>
                <p className="font-semibold">{selectedPageKeys.length} pages</p>
              </div>
              <div className="rounded-lg border border-border p-3">
                <p className="text-xs text-muted-foreground">Publication Mode</p>
                <p className="font-semibold text-amber-700 dark:text-amber-300">Draft Only (Safe)</p>
              </div>
            </div>

            {props.hasExistingWebsite ? (
              <label className="flex items-center gap-2 rounded-lg border border-amber-300 bg-amber-50/40 p-3 text-xs dark:border-amber-800 dark:bg-amber-950/20">
                <input
                  type="checkbox"
                  checked={overwriteExistingPages}
                  onChange={(e) => setOverwriteExistingPages(e.target.checked)}
                />
                <span>
                  Replace matching existing draft page sections with wizard selections (your live published website remains untouched).
                </span>
              </label>
            ) : null}

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <Button
                type="button"
                variant="primary"
                disabled={submitting || !schoolName.trim()}
                onClick={() => void handleCompleteSetup()}
                data-testid="wizard-complete-btn"
              >
                <FileText className="size-4" aria-hidden="true" />
                {submitting ? "Creating Website Draft..." : "Create Website Draft"}
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : null}

      {/* Footer Navigation */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card px-4 py-3">
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            disabled={step === 1}
            onClick={() => setStep((s) => Math.max(1, s - 1))}
          >
            <ArrowLeft className="size-4" aria-hidden="true" />
            Previous
          </Button>
          <Button
            type="button"
            variant="outline"
            disabled={savingDraft}
            onClick={() => void saveWizardProgress(false)}
          >
            <Save className="size-4" aria-hidden="true" />
            {savingDraft ? "Saving..." : "Save & Resume Later"}
          </Button>
        </div>

        <div className="flex items-center gap-2">
          {step < 7 ? (
            <Button
              type="button"
              variant="primary"
              onClick={() => setStep((s) => Math.min(7, s + 1))}
              data-testid="wizard-next-btn"
            >
              <span>Next: {WIZARD_STEPS[step]?.short}</span>
              <ArrowRight className="size-4" aria-hidden="true" />
            </Button>
          ) : null}
        </div>
      </div>
    </div>
  );
}
