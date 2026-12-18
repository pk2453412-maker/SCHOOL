"use client";

import { useMemo, useState } from "react";
import { CheckCircle2, Palette, AlertTriangle } from "lucide-react";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Checkbox,
  InlineAlert,
  Input,
  Label,
  NativeSelect,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@arclivo/ui";
import {
  ResponsivePreviewViewport,
  WEBSITE_GLOBAL_STYLE_PRESETS,
  WebsiteRenderer,
  applyGlobalStylePreset,
  auditThemeContrast,
  footerRegistry,
  headerRegistry,
  normalizeWebsiteTheme,
  resolvePreviewDimensions,
  websiteTemplateRegistry,
  type FooterVariant,
  type HeaderVariant,
  type PreviewViewportKey,
  type ReleaseSnapshot,
  type WebsiteFontKey,
  type WebsiteNormalizedTheme,
  type WebsiteTemplateKey,
} from "@arclivo/website-builder";

export interface WebsiteAppearanceWorkbenchProps {
  mode: "school" | "platform";
  websiteId: string;
  schoolName: string;
  initialTemplateKey: string;
  initialTheme: WebsiteNormalizedTheme;
  initialHeaderVariant: HeaderVariant;
  initialHeaderAnnouncement?: string;
  initialHeaderCtaLabel?: string;
  initialHeaderCtaHref?: string;
  initialFooterVariant: FooterVariant;
  initialFooterDescription?: string;
  initialFooterCopyright?: string;
  initialSnapshot: ReleaseSnapshot | null;
}

const fontOptions: Array<{ value: WebsiteFontKey; label: string }> = [
  { value: "system-sans", label: "System Sans" },
  { value: "system-serif", label: "Classic Serif" },
  { value: "inter", label: "Inter" },
  { value: "geist", label: "Geist" },
  { value: "plus-jakarta", label: "Plus Jakarta Sans" },
  { value: "source-sans", label: "Source Sans 3" },
  { value: "merriweather", label: "Merriweather" },
];

export function WebsiteAppearanceWorkbench({
  mode,
  websiteId,
  schoolName,
  initialTemplateKey,
  initialTheme,
  initialHeaderVariant,
  initialHeaderAnnouncement = "",
  initialHeaderCtaLabel = "Admissions",
  initialHeaderCtaHref = "/admissions",
  initialFooterVariant,
  initialFooterDescription = "",
  initialFooterCopyright = "",
  initialSnapshot,
}: WebsiteAppearanceWorkbenchProps) {
  const apiBase =
    mode === "platform"
      ? `/api/v1/platform/websites/${websiteId}`
      : `/api/v1/school/website`;

  const [templateKey, setTemplateKey] = useState<string>(initialTemplateKey);
  const [overwriteExistingPages, setOverwriteExistingPages] = useState(false);
  const [preserveTheme, setPreserveTheme] = useState(false);
  const [theme, setTheme] = useState<WebsiteNormalizedTheme>(initialTheme);

  const [headerVariant, setHeaderVariant] = useState<HeaderVariant>(initialHeaderVariant);
  const [headerAnnouncement, setHeaderAnnouncement] = useState(initialHeaderAnnouncement);
  const [headerCtaLabel, setHeaderCtaLabel] = useState(initialHeaderCtaLabel);
  const [headerCtaHref, setHeaderCtaHref] = useState(initialHeaderCtaHref);

  const [footerVariant, setFooterVariant] = useState<FooterVariant>(initialFooterVariant);
  const [footerDescription, setFooterDescription] = useState(initialFooterDescription);
  const [footerCopyright, setFooterCopyright] = useState(initialFooterCopyright);

  const [saving, setSaving] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<{
    variant: "success" | "destructive" | "info";
    title: string;
    description: string;
  } | null>(null);

  const contrastAudit = useMemo(() => auditThemeContrast(theme), [theme]);

  const livePreviewSnapshot: ReleaseSnapshot | null = useMemo(() => {
    if (!initialSnapshot) return null;
    return {
      ...initialSnapshot,
      website: {
        ...initialSnapshot.website,
        templateKey,
      },
      theme,
      header: {
        variant: headerVariant,
        config: {
          ...initialSnapshot.header.config,
          variant: headerVariant,
          announcement: headerAnnouncement || undefined,
          callToAction:
            headerCtaLabel && headerCtaHref
              ? { label: headerCtaLabel, href: headerCtaHref }
              : undefined,
        },
      },
      footer: {
        variant: footerVariant,
        config: {
          ...initialSnapshot.footer.config,
          variant: footerVariant,
          description: footerDescription || undefined,
          copyrightText: footerCopyright || undefined,
        },
      },
    };
  }, [
    initialSnapshot,
    templateKey,
    theme,
    headerVariant,
    headerAnnouncement,
    headerCtaLabel,
    headerCtaHref,
    footerVariant,
    footerDescription,
    footerCopyright,
  ]);

  async function saveTemplate(selectedKey: WebsiteTemplateKey) {
    setSaving("template");
    setStatusMessage(null);
    try {
      const response = await fetch(`${apiBase}/apply-template`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          templateKey: selectedKey,
          overwriteExistingPages,
          ...(mode === "school" ? { preserveTheme } : {}),
        }),
      });
      const json = (await response.json()) as {
        data?: { templateKey: string; createdCount?: number; preservedCount?: number; updatedCount?: number };
        error?: { message?: string };
      };
      if (!response.ok) {
        setStatusMessage({
          variant: "destructive",
          title: "Template application failed",
          description: json.error?.message ?? "Unable to apply selected template.",
        });
        return;
      }
      setTemplateKey(selectedKey);
      const selectedTemplate = websiteTemplateRegistry.find((t) => t.key === selectedKey);
      if (selectedTemplate && !preserveTheme) {
        setTheme(normalizeWebsiteTheme(selectedTemplate.theme));
        setHeaderVariant(selectedTemplate.headerVariant);
        setFooterVariant(selectedTemplate.footerVariant);
      }
      setStatusMessage({
        variant: "success",
        title: "Template applied",
        description: `Applied ${selectedKey}. Created ${json.data?.createdCount ?? 0}, updated ${json.data?.updatedCount ?? 0}, preserved ${json.data?.preservedCount ?? 0} existing pages.`,
      });
    } catch {
      setStatusMessage({
        variant: "destructive",
        title: "Network error",
        description: "Unable to reach the server while applying template.",
      });
    } finally {
      setSaving(null);
    }
  }

  async function saveTheme() {
    setSaving("theme");
    setStatusMessage(null);
    try {
      const endpoint = mode === "platform" ? `${apiBase}/theme` : `${apiBase}/theme`;
      const response = await fetch(endpoint, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          schemaVersion: 1,
          colors: theme.colors,
          typography: theme.typography,
          layout: theme.layout,
          appearance: theme.appearance,
        }),
      });
      const json = (await response.json()) as { error?: { message?: string } };
      if (!response.ok) {
        setStatusMessage({
          variant: "destructive",
          title: "Theme update rejected",
          description: json.error?.message ?? "Theme values did not pass validation.",
        });
        return;
      }
      setStatusMessage({
        variant: "success",
        title: "Theme updated",
        description: contrastAudit.passed
          ? "Theme tokens saved and passed WCAG AA contrast verification."
          : "Theme tokens saved with contrast warnings — review readability ratios.",
      });
    } catch {
      setStatusMessage({
        variant: "destructive",
        title: "Network error",
        description: "Unable to save theme configuration.",
      });
    } finally {
      setSaving(null);
    }
  }

  async function saveHeaderFooter() {
    setSaving("layout");
    setStatusMessage(null);
    try {
      const headerPayload = {
        variant: headerVariant,
        announcement: headerAnnouncement || undefined,
        callToAction:
          headerCtaLabel && headerCtaHref
            ? { label: headerCtaLabel, href: headerCtaHref }
            : undefined,
      };
      const footerPayload = {
        variant: footerVariant,
        description: footerDescription || undefined,
        copyrightText: footerCopyright || undefined,
      };

      if (mode === "platform") {
        const res = await fetch(`${apiBase}/layout`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ header: headerPayload, footer: footerPayload }),
        });
        const json = (await res.json()) as { error?: { message?: string } };
        if (!res.ok) {
          setStatusMessage({
            variant: "destructive",
            title: "Layout save failed",
            description: json.error?.message ?? "Unable to update header/footer.",
          });
          return;
        }
      } else {
        const [resH, resF] = await Promise.all([
          fetch(`${apiBase}/header`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(headerPayload),
          }),
          fetch(`${apiBase}/footer`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(footerPayload),
          }),
        ]);
        if (!resH.ok || !resF.ok) {
          setStatusMessage({
            variant: "destructive",
            title: "Layout save failed",
            description: "Header or footer validation failed. Verify links start with / or https://.",
          });
          return;
        }
      }

      setStatusMessage({
        variant: "success",
        title: "Header & footer updated",
        description: `Saved header (${headerVariant}) and footer (${footerVariant}) layout variants.`,
      });
    } catch {
      setStatusMessage({
        variant: "destructive",
        title: "Network error",
        description: "Unable to update header and footer configuration.",
      });
    } finally {
      setSaving(null);
    }
  }

  function updateColor(key: keyof WebsiteNormalizedTheme["colors"], value: string) {
    setTheme((prev) => ({
      ...prev,
      colors: { ...prev.colors, [key]: value },
    }));
  }

  return (
    <div className="space-y-6">
      {statusMessage ? (
        <InlineAlert
          variant={statusMessage.variant}
          title={statusMessage.title}
          description={statusMessage.description}
        />
      ) : null}

      <Tabs defaultValue="theme">
        <TabsList>
          <TabsTrigger value="templates">Templates</TabsTrigger>
          <TabsTrigger value="theme">Theme &amp; Typography</TabsTrigger>
          <TabsTrigger value="layout">Header &amp; Footer</TabsTrigger>
        </TabsList>

        <TabsContent value="templates" className="space-y-4 pt-3">
          <Card>
            <CardHeader>
              <CardTitle>Safety controls</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <label className="flex items-center gap-2 text-sm">
                <Checkbox
                  checked={overwriteExistingPages}
                  onCheckedChange={(checked) => setOverwriteExistingPages(checked === true)}
                />
                <span>Overwrite customized existing pages (off preserves custom edits)</span>
              </label>
              {mode === "school" ? (
                <label className="flex items-center gap-2 text-sm">
                  <Checkbox
                    checked={preserveTheme}
                    onCheckedChange={(checked) => setPreserveTheme(checked === true)}
                  />
                  <span>Keep current custom brand colors &amp; fonts</span>
                </label>
              ) : null}
            </CardContent>
          </Card>

          <div className="grid gap-4 md:grid-cols-2">
            {websiteTemplateRegistry.map((template) => {
              const isCurrent = template.key === templateKey;
              return (
                <Card key={template.key}>
                  <CardHeader className="flex-row items-start justify-between gap-3">
                    <div>
                      <CardTitle>{template.name}</CardTitle>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {template.key} · v{template.version} · Header: {template.headerVariant} · Footer: {template.footerVariant}
                      </p>
                    </div>
                    {isCurrent ? <Badge variant="success">Active</Badge> : null}
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <p className="text-sm text-muted-foreground">{template.description}</p>
                    <div className="flex items-center gap-2">
                      {(["primary", "secondary", "accent", "surface", "heading"] as const).map((colorKey) => (
                        <span
                          key={colorKey}
                          title={`${colorKey}: ${template.theme.colors[colorKey]}`}
                          className="h-6 w-6 rounded-md border border-border"
                          style={{ backgroundColor: template.theme.colors[colorKey] }}
                        />
                      ))}
                    </div>
                    <Button
                      type="button"
                      variant={isCurrent ? "outline" : "primary"}
                      disabled={saving !== null}
                      onClick={() => saveTemplate(template.key)}
                    >
                      {saving === "template" ? "Applying..." : isCurrent ? "Re-apply missing pages" : "Apply template"}
                    </Button>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </TabsContent>

        <TabsContent value="theme" className="space-y-4 pt-3">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">School Global Style Presets</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {WEBSITE_GLOBAL_STYLE_PRESETS.map((preset) => (
                <button
                  key={preset.key}
                  type="button"
                  disabled={saving !== null}
                  onClick={() => {
                    setTheme(normalizeWebsiteTheme(applyGlobalStylePreset(theme, preset.key)));
                    setStatusMessage({
                      variant: "info",
                      title: `Loaded "${preset.name}" style preset`,
                      description: "Click Save changes to apply globally to your draft.",
                    });
                  }}
                  className="rounded-lg border p-3 text-left transition-colors hover:border-primary/60 hover:bg-muted/30"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold">{preset.name}</span>
                    <span className="flex items-center gap-1">
                      {[preset.swatches.primary, preset.swatches.secondary, preset.swatches.accent].map(
                        (hex, i) => (
                          <span
                            key={i}
                            className="h-3 w-3 rounded-full border border-black/15"
                            style={{ backgroundColor: hex }}
                          />
                        ),
                      )}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">{preset.tagline}</p>
                </button>
              ))}
            </CardContent>
          </Card>

          <div className="grid gap-4 lg:grid-cols-3">
            <Card className="lg:col-span-2">
              <CardHeader className="flex-row items-center justify-between">
                <CardTitle className="flex items-center gap-2">
                  <Palette aria-hidden="true" size={18} />
                  Design tokens
                </CardTitle>
                <Badge variant={contrastAudit.passed ? "success" : "warning"}>
                  {contrastAudit.passed ? (
                    <span className="inline-flex items-center gap-1">
                      <CheckCircle2 aria-hidden="true" size={13} /> WCAG AA Pass
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1">
                      <AlertTriangle aria-hidden="true" size={13} /> Check Contrast
                    </span>
                  )}
                </Badge>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="grid gap-3 sm:grid-cols-3">
                  {(
                    [
                      ["primary", "Primary"],
                      ["secondary", "Secondary"],
                      ["accent", "Accent"],
                      ["background", "Background"],
                      ["surface", "Surface"],
                      ["heading", "Heading"],
                      ["text", "Body Text"],
                      ["headerBg", "Header Bg"],
                      ["footerBg", "Footer Bg"],
                    ] as const
                  ).map(([key, label]) => (
                    <div key={key} className="space-y-1.5">
                      <Label htmlFor={`color-${key}`}>{label}</Label>
                      <div className="flex items-center gap-2">
                        <input
                          id={`color-${key}`}
                          type="color"
                          value={theme.colors[key]}
                          onChange={(e) => updateColor(key, e.target.value)}
                          className="h-9 w-11 cursor-pointer rounded-md border border-border bg-background p-0.5"
                        />
                        <Input
                          value={theme.colors[key]}
                          onChange={(e) => updateColor(key, e.target.value)}
                          maxLength={7}
                        />
                      </div>
                    </div>
                  ))}
                </div>

                <div className="grid gap-3 sm:grid-cols-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="heading-font">Heading Font</Label>
                    <NativeSelect
                      id="heading-font"
                      value={theme.typography.headingFont}
                      onChange={(e) =>
                        setTheme((prev) => ({
                          ...prev,
                          typography: { ...prev.typography, headingFont: e.target.value as WebsiteFontKey },
                        }))
                      }
                    >
                      {fontOptions.map((font) => (
                        <option key={font.value} value={font.value}>
                          {font.label}
                        </option>
                      ))}
                    </NativeSelect>
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="body-font">Body Font</Label>
                    <NativeSelect
                      id="body-font"
                      value={theme.typography.bodyFont}
                      onChange={(e) =>
                        setTheme((prev) => ({
                          ...prev,
                          typography: { ...prev.typography, bodyFont: e.target.value as WebsiteFontKey },
                        }))
                      }
                    >
                      {fontOptions.map((font) => (
                        <option key={font.value} value={font.value}>
                          {font.label}
                        </option>
                      ))}
                    </NativeSelect>
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="border-radius">Corner Radius</Label>
                    <NativeSelect
                      id="border-radius"
                      value={theme.layout.borderRadius}
                      onChange={(e) =>
                        setTheme((prev) => ({
                          ...prev,
                          layout: {
                            ...prev.layout,
                            borderRadius: e.target.value as WebsiteNormalizedTheme["layout"]["borderRadius"],
                          },
                        }))
                      }
                    >
                      <option value="none">Square</option>
                      <option value="small">Small</option>
                      <option value="medium">Medium</option>
                      <option value="large">Rounded</option>
                    </NativeSelect>
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="button-style">Button Style</Label>
                    <NativeSelect
                      id="button-style"
                      value={theme.appearance.buttonStyle}
                      onChange={(e) =>
                        setTheme((prev) => ({
                          ...prev,
                          appearance: {
                            ...prev.appearance,
                            buttonStyle: e.target.value as WebsiteNormalizedTheme["appearance"]["buttonStyle"],
                          },
                        }))
                      }
                    >
                      <option value="solid">Solid</option>
                      <option value="outline">Outline</option>
                      <option value="soft">Soft</option>
                    </NativeSelect>
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="card-style">Card Style</Label>
                    <NativeSelect
                      id="card-style"
                      value={theme.appearance.cardStyle}
                      onChange={(e) =>
                        setTheme((prev) => ({
                          ...prev,
                          appearance: {
                            ...prev.appearance,
                            cardStyle: e.target.value as WebsiteNormalizedTheme["appearance"]["cardStyle"],
                          },
                        }))
                      }
                    >
                      <option value="plain">Plain</option>
                      <option value="bordered">Bordered</option>
                      <option value="elevated">Elevated</option>
                    </NativeSelect>
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="animation-preset">Animation</Label>
                    <NativeSelect
                      id="animation-preset"
                      value={theme.appearance.animation}
                      onChange={(e) =>
                        setTheme((prev) => ({
                          ...prev,
                          appearance: {
                            ...prev.appearance,
                            animation: e.target.value as WebsiteNormalizedTheme["appearance"]["animation"],
                          },
                        }))
                      }
                    >
                      <option value="none">None</option>
                      <option value="fade">Fade</option>
                      <option value="fade-up">Fade up</option>
                      <option value="slide-in">Slide in</option>
                      <option value="scale">Scale</option>
                      <option value="stagger">Stagger</option>
                    </NativeSelect>
                  </div>
                </div>

                <Button type="button" disabled={saving !== null} onClick={saveTheme}>
                  {saving === "theme" ? "Saving..." : "Save theme configuration"}
                </Button>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Accessibility Contrast Audit</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2.5 text-sm">
                {contrastAudit.issues.map((check) => (
                  <div
                    key={check.pair}
                    className="flex items-center justify-between rounded-md border border-border px-3 py-2"
                  >
                    <span>{check.pair}</span>
                    <Badge variant={check.passed ? "success" : "warning"}>
                      {check.ratio}:1
                    </Badge>
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="layout" className="space-y-4 pt-3">
          <div className="grid gap-4 md:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>Header Variant</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="header-variant">Header Style</Label>
                  <NativeSelect
                    id="header-variant"
                    value={headerVariant}
                    onChange={(e) => setHeaderVariant(e.target.value as HeaderVariant)}
                  >
                    {headerRegistry.map((item) => (
                      <option key={item.key} value={item.key}>
                        {item.displayName} — {item.description}
                      </option>
                    ))}
                  </NativeSelect>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="header-announcement">Announcement Bar Text</Label>
                  <Input
                    id="header-announcement"
                    value={headerAnnouncement}
                    onChange={(e) => setHeaderAnnouncement(e.target.value)}
                    placeholder="Admissions open for 2027–28"
                  />
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="header-cta-label">CTA Button Label</Label>
                    <Input
                      id="header-cta-label"
                      value={headerCtaLabel}
                      onChange={(e) => setHeaderCtaLabel(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="header-cta-href">CTA Target Path</Label>
                    <Input
                      id="header-cta-href"
                      value={headerCtaHref}
                      onChange={(e) => setHeaderCtaHref(e.target.value)}
                    />
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Footer Variant</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="footer-variant">Footer Style</Label>
                  <NativeSelect
                    id="footer-variant"
                    value={footerVariant}
                    onChange={(e) => setFooterVariant(e.target.value as FooterVariant)}
                  >
                    {footerRegistry.map((item) => (
                      <option key={item.key} value={item.key}>
                        {item.displayName} — {item.description}
                      </option>
                    ))}
                  </NativeSelect>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="footer-description">School Summary</Label>
                  <Input
                    id="footer-description"
                    value={footerDescription}
                    onChange={(e) => setFooterDescription(e.target.value)}
                    placeholder="Brief motto or mission displayed in footer"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="footer-copyright">Copyright Notice</Label>
                  <Input
                    id="footer-copyright"
                    value={footerCopyright}
                    onChange={(e) => setFooterCopyright(e.target.value)}
                    placeholder={`© ${new Date().getFullYear()} ${schoolName}`}
                  />
                </div>
              </CardContent>
            </Card>
          </div>
          <Button type="button" disabled={saving !== null} onClick={saveHeaderFooter}>
            {saving === "layout" ? "Saving..." : "Save header & footer settings"}
          </Button>
        </TabsContent>
      </Tabs>

      {livePreviewSnapshot ? (
        <AppearanceLivePreviewCard snapshot={livePreviewSnapshot} schoolName={schoolName} />
      ) : null}
    </div>
  );
}

function AppearanceLivePreviewCard({
  snapshot,
  schoolName,
}: {
  snapshot: ReleaseSnapshot;
  schoolName: string;
}) {
  const [viewport, setViewport] = useState<PreviewViewportKey>("desktop");
  const dims = resolvePreviewDimensions({ presetKey: viewport });

  return (
    <Card>
      <CardHeader className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <CardTitle>Live Theme &amp; Chrome Preview ({dims.widthPx}px)</CardTitle>
        <div className="flex flex-wrap gap-1.5">
          {(["desktop", "tablet", "mobile", "xs-mobile"] as const).map((vp) => (
            <Button
              key={vp}
              type="button"
              size="sm"
              variant={viewport === vp ? "primary" : "outline"}
              onClick={() => setViewport(vp)}
            >
              {vp === "desktop" ? "Desktop" : vp === "tablet" ? "Tablet" : vp === "mobile" ? "Mobile" : "320px"}
            </Button>
          ))}
        </div>
      </CardHeader>
      <CardContent className="overflow-hidden rounded-b-xl bg-muted/30 p-0">
        <ResponsivePreviewViewport
          viewportWidthPx={dims.widthPx}
          viewportHeightPx={680}
          zoom="fit"
          mode="container"
        >
          <WebsiteRenderer
            snapshot={snapshot}
            schoolName={schoolName}
            pageSlug=""
            mode="preview"
            activeBreakpoint={dims.breakpoint}
          />
        </ResponsivePreviewViewport>
      </CardContent>
    </Card>
  );
}
