"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, InlineAlert, NativeSelect } from "@arclivo/ui";
import {
  PREVIEW_ZOOM_PRESETS,
  ResponsivePreviewViewport,
  WebsiteRenderer,
  applyVariationToTheme,
  buildTemplatePagesForWebsite,
  normalizeWebsiteTheme,
  previewViewportPresets,
  releaseSnapshotSchema,
  resolvePreviewDimensions,
  websiteTemplateRegistry,
  type PreviewViewportKey,
  type PreviewZoomValue,
  type ReleaseSnapshot,
  type WebsiteTemplateDefinition,
  type WebsiteTemplateVariation,
} from "@arclivo/website-builder";

const CATEGORY_FILTERS = [
  { key: "all", label: "All Categories" },
  { key: "premium", label: "Premium" },
  { key: "academic", label: "Traditional Academic" },
  { key: "kindergarten", label: "Kindergarten" },
  { key: "modern", label: "Modern" },
  { key: "specialized", label: "Specialized" },
] as const;

type TierFilter = "all" | "standard" | "premium";

function buildSyntheticPreviewSnapshot(
  tpl: WebsiteTemplateDefinition,
  variation?: WebsiteTemplateVariation,
): ReleaseSnapshot {
  const effectiveTheme = variation ? applyVariationToTheme(tpl.theme, variation) : tpl.theme;
  const normalized = normalizeWebsiteTheme(effectiveTheme);
  const pages = buildTemplatePagesForWebsite(tpl.key, "00000000-0000-4000-8000-000000000001");

  return releaseSnapshotSchema.parse({
    schemaVersion: 1,
    website: {
      id: "00000000-0000-4000-8000-000000000001",
      name: `${tpl.name} Preview Website`,
      defaultLocale: "en",
      templateKey: tpl.key,
      templateVersion: tpl.version,
    },
    theme: {
      schemaVersion: 1,
      colors: normalized.colors,
      fonts: normalized.typography,
      layout: normalized.layout,
      appearance: normalized.appearance,
    },
    header: { variant: tpl.headerVariant, config: tpl.headerConfig },
    footer: { variant: tpl.footerVariant, config: tpl.footerConfig },
    navigation: tpl.navigation,
    school: {
      schoolName: `${tpl.name} Preview School`,
      tagline: tpl.previewSummary,
      email: "admissions@school-preview.example.org",
      phone: "+1-555-0100",
      address: "100 Campus Avenue, Preview Town",
      officeHours: "Mon – Fri, 8:30 AM – 4:00 PM",
      portalLoginHref: "/login",
    },
    pages: pages.map((page, index) => ({
      id: `00000000-0000-4000-8000-00000000010${index}`,
      slug: page.slug,
      title: page.title,
      kind: page.kind,
      pageType: page.pageType,
      layout: page.layout,
      content: { version: 1, sections: page.sections },
      seoTitle: `${tpl.name} · ${page.title}`,
      seoDescription: page.seoDescription ?? tpl.description,
    })),
    media: {},
  });
}

export function TemplateGalleryBrowser({
  mode,
  activeTemplateKey,
  detailBaseHref,
  applyEndpoint,
  premiumTemplatesEnabled = true,
  initialSelectedKey,
}: {
  mode: "platform" | "school" | "dev";
  activeTemplateKey?: string | null;
  detailBaseHref?: string;
  applyEndpoint?: string;
  premiumTemplatesEnabled?: boolean;
  initialSelectedKey?: string;
}) {
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState<string>("all");
  const [tier, setTier] = useState<TierFilter>("all");
  const [selectedKey, setSelectedKey] = useState<string>(
    initialSelectedKey || activeTemplateKey || websiteTemplateRegistry[0]!.key,
  );
  const [selectedVariationByTemplate, setSelectedVariationByTemplate] = useState<Record<string, string>>({});
  const [viewport, setViewport] = useState<PreviewViewportKey>("desktop");
  const [zoom, setZoom] = useState<PreviewZoomValue>("fit");
  const [renderMode, setRenderMode] = useState<"container" | "iframe">("container");
  const [previewPageSlug, setPreviewPageSlug] = useState<string>("");
  const [pendingApply, setPendingApply] = useState<WebsiteTemplateDefinition | null>(null);
  const [overwritePages, setOverwritePages] = useState(false);
  const [applying, setApplying] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: "success" | "error"; message: string } | null>(null);

  const filteredTemplates = useMemo(() => {
    const q = search.trim().toLowerCase();
    return websiteTemplateRegistry.filter((tpl) => {
      if (category !== "all" && tpl.category !== category) return false;
      if (tier === "standard" && tpl.isPremium) return false;
      if (tier === "premium" && !tpl.isPremium) return false;
      if (!q) return true;
      const hay = `${tpl.key} ${tpl.name} ${tpl.description} ${tpl.previewSummary} ${tpl.category}`.toLowerCase();
      return hay.includes(q);
    });
  }, [category, search, tier]);

  const activePreviewTemplate =
    websiteTemplateRegistry.find((tpl) => tpl.key === selectedKey) ??
    filteredTemplates[0] ??
    websiteTemplateRegistry[0]!;

  const activeVariationKey = selectedVariationByTemplate[activePreviewTemplate.key];
  const activeVariation = activePreviewTemplate.variations?.find((v) => v.key === activeVariationKey);

  const previewSnapshot = useMemo(
    () => buildSyntheticPreviewSnapshot(activePreviewTemplate, activeVariation),
    [activePreviewTemplate, activeVariation],
  );

  async function handleConfirmApply() {
    if (!pendingApply || !applyEndpoint) return;
    setApplying(true);
    setFeedback(null);
    try {
      const variationKey = selectedVariationByTemplate[pendingApply.key];
      const response = await fetch(applyEndpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          templateKey: pendingApply.key,
          ...(variationKey ? { variationKey } : {}),
          ...(mode === "school" ? { overwriteExistingPages: overwritePages } : {}),
        }),
      });
      const json = (await response.json().catch(() => ({}))) as { error?: { message?: string } };
      if (!response.ok) {
        throw new Error(json.error?.message || "Failed to apply template to draft.");
      }
      setFeedback({
        kind: "success",
        message: `Applied "${pendingApply.name}" to your school draft without affecting the live published release.`,
      });
      setPendingApply(null);
    } catch (err) {
      setFeedback({
        kind: "error",
        message: err instanceof Error ? err.message : "Could not apply template.",
      });
    } finally {
      setApplying(false);
    }
  }

  return (
    <div className="space-y-6">
      {feedback ? (
        <InlineAlert
          variant={feedback.kind === "success" ? "success" : "danger"}
          title={feedback.kind === "success" ? "Draft Updated" : "Template Action Failed"}
          description={feedback.message}
        />
      ) : null}

      <Card>
        <CardContent className="space-y-4 pt-5">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search 20 templates by school type, palette, header, or curriculum style..."
              aria-label="Search website templates"
              className="h-9 w-full rounded-md border border-border bg-background px-3 text-sm outline-none focus:ring-2 focus:ring-primary lg:max-w-md"
            />
            <div className="flex flex-wrap items-center gap-2">
              {(["all", "standard", "premium"] as const).map((tierOpt) => (
                <Button
                  key={tierOpt}
                  type="button"
                  size="sm"
                  variant={tier === tierOpt ? "primary" : "outline"}
                  onClick={() => setTier(tierOpt)}
                >
                  {tierOpt === "all" ? "All Tiers" : tierOpt === "standard" ? "Standard" : "Premium"}
                </Button>
              ))}
              <Badge variant="secondary">{filteredTemplates.length} templates</Badge>
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {CATEGORY_FILTERS.map((cat) => (
              <Button
                key={cat.key}
                type="button"
                size="sm"
                variant={category === cat.key ? "secondary" : "outline"}
                onClick={() => setCategory(cat.key)}
              >
                {cat.label}
              </Button>
            ))}
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {filteredTemplates.map((tpl) => {
          const isCurrent = activeTemplateKey === tpl.key;
          const isInspected = activePreviewTemplate.key === tpl.key;
          const varKey = selectedVariationByTemplate[tpl.key];
          const chosenVar = tpl.variations?.find((v) => v.key === varKey);
          const locked = Boolean(tpl.isPremium && !premiumTemplatesEnabled && mode === "school");

          return (
            <Card key={tpl.key} className={isInspected ? "ring-2 ring-primary" : ""}>
              <CardHeader className="space-y-2 pb-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <CardTitle className="text-base">{tpl.name}</CardTitle>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      <code>{tpl.key}</code> · v{tpl.version}
                    </p>
                  </div>
                  <div className="flex flex-wrap justify-end gap-1">
                    {isCurrent ? <Badge variant="success">Current</Badge> : null}
                    <Badge variant="outline">{tpl.category}</Badge>
                    {tpl.isPremium ? <Badge variant="warning">Premium</Badge> : <Badge variant="secondary">Standard</Badge>}
                  </div>
                </div>
                {tpl.thumbnailDataUri ? (
                  <div className="overflow-hidden rounded-lg border border-border bg-muted/20 p-2">
                    <img
                      src={tpl.thumbnailDataUri}
                      alt={`${tpl.name} wireframe thumbnail`}
                      className="h-24 w-full object-contain"
                      loading="lazy"
                    />
                  </div>
                ) : null}
              </CardHeader>

              <CardContent className="space-y-3 text-xs">
                <p className="line-clamp-2 text-muted-foreground">{tpl.description}</p>
                <div className="flex flex-wrap gap-2 text-muted-foreground">
                  <span>Header: <strong className="text-foreground">{tpl.headerVariant}</strong></span>
                  <span>· Footer: <strong className="text-foreground">{tpl.footerVariant}</strong></span>
                  <span>· {tpl.pages.length} pages</span>
                </div>

                {tpl.variations && tpl.variations.length > 0 ? (
                  <div className="space-y-1">
                    <span className="text-[11px] font-medium text-muted-foreground">
                      Palette Variations ({tpl.variations.length}):{" "}
                      <strong className="text-foreground">{chosenVar?.name ?? "Default"}</strong>
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {tpl.variations.map((v) => (
                        <button
                          key={v.key}
                          type="button"
                          onClick={() => {
                            setSelectedVariationByTemplate((prev) => ({ ...prev, [tpl.key]: v.key }));
                            setSelectedKey(tpl.key);
                          }}
                          title={`${v.name} — ${v.description}`}
                          className={`inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-[11px] transition ${
                            chosenVar?.key === v.key ? "border-primary bg-primary/10 font-medium" : "border-border hover:bg-muted"
                          }`}
                        >
                          <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: v.primary }} />
                          <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: v.accent }} />
                          <span>{v.name}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                ) : null}

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <Button
                    type="button"
                    size="sm"
                    variant={isInspected ? "primary" : "outline"}
                    onClick={() => {
                      setSelectedKey(tpl.key);
                      setPreviewPageSlug("");
                    }}
                  >
                    Live Preview
                  </Button>
                  {detailBaseHref ? (
                    <Link
                      href={`${detailBaseHref}/${encodeURIComponent(tpl.key)}`}
                      className="inline-flex h-8 items-center rounded-md border border-border px-2.5 text-xs font-medium hover:bg-muted"
                    >
                      Details
                    </Link>
                  ) : null}
                  {applyEndpoint ? (
                    <Button
                      type="button"
                      size="sm"
                      variant="secondary"
                      disabled={locked}
                      onClick={() => setPendingApply(tpl)}
                    >
                      {locked ? "Upgrade Plan Required" : "Apply to Draft"}
                    </Button>
                  ) : null}
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {pendingApply ? (
        <Card className="border-primary/60 bg-primary/5">
          <CardHeader>
            <CardTitle className="text-base">
              Review Template Switch: {activeTemplateKey ?? "Current"} → {pendingApply.name}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 text-sm">
            <div className="grid gap-3 md:grid-cols-2">
              <div className="rounded-lg border border-border bg-background p-3">
                <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Before (Current Active Template)
                </div>
                <div className="mt-1 font-semibold">
                  {websiteTemplateRegistry.find((t) => t.key === activeTemplateKey)?.name ??
                    activeTemplateKey ??
                    "Starter Draft"}
                </div>
                <p className="mt-1 text-xs text-muted-foreground">
                  Header:{" "}
                  {websiteTemplateRegistry.find((t) => t.key === activeTemplateKey)?.headerVariant ??
                    "current"}{" "}
                  · Footer:{" "}
                  {websiteTemplateRegistry.find((t) => t.key === activeTemplateKey)?.footerVariant ??
                    "current"}
                </p>
              </div>
              <div className="rounded-lg border border-primary/40 bg-background p-3">
                <div className="text-xs font-semibold uppercase tracking-wide text-primary">
                  After ({pendingApply.name})
                </div>
                <div className="mt-1 font-semibold">{pendingApply.name}</div>
                <p className="mt-1 text-xs text-muted-foreground">
                  Header: {pendingApply.headerVariant} · Footer: {pendingApply.footerVariant} ·{" "}
                  {pendingApply.pages.length} supported page blueprints
                </p>
              </div>
            </div>

            <div className="rounded-lg border border-border bg-background/80 p-3 text-xs space-y-1">
              <div className="font-semibold text-foreground">Content Compatibility &amp; Safety Check</div>
              <p className="text-muted-foreground">
                Your uploaded school media, CMS collections (News, Events, Faculty, Facilities, Gallery), domain
                settings, and published live release are preserved safely. An automatic recoverable draft checkpoint is
                created before switching.
              </p>
              <p className="text-muted-foreground">
                {overwritePages
                  ? "Warning: Overwrite mode is checked — current draft page sections will be replaced with this template's starter pages (recoverable via Checkpoints)."
                  : "Non-destructive mode: Existing draft page content stays intact; only theme tokens, header, and footer chrome update to match this template."}
              </p>
            </div>

            {mode === "school" ? (
              <label className="flex items-center gap-2 text-xs">
                <input
                  type="checkbox"
                  checked={overwritePages}
                  onChange={(e) => setOverwritePages(e.target.checked)}
                />
                <span>Also replace existing draft page sections and navigation with this template&apos;s defaults</span>
              </label>
            ) : null}
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                size="sm"
                onClick={handleConfirmApply}
                disabled={applying}
                data-testid="confirm-apply-template-btn"
              >
                {applying ? "Applying Template..." : "Confirm & Apply to Draft"}
              </Button>
              <Button type="button" size="sm" variant="outline" onClick={() => setPendingApply(null)} disabled={applying}>
                Cancel
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : null}

      <Card>
        <CardHeader className="flex-col gap-3 border-b border-border lg:flex-row lg:items-center lg:justify-between">
          <div>
            <CardTitle className="text-base">
              Isolated Preview: {activePreviewTemplate.name}
              {activeVariation ? ` · ${activeVariation.name}` : ""}
            </CardTitle>
            <p className="mt-0.5 text-xs text-muted-foreground">{activePreviewTemplate.previewSummary}</p>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {(["desktop", "tablet", "mobile", "xs-mobile"] as const).map((vp) => (
              <Button
                key={vp}
                type="button"
                size="sm"
                variant={viewport === vp ? "primary" : "outline"}
                onClick={() => setViewport(vp)}
              >
                {vp === "desktop" ? "Desktop (1440px)" : vp === "tablet" ? "Tablet (768px)" : vp === "mobile" ? "Mobile (390px)" : "320px"}
              </Button>
            ))}
            <NativeSelect
              aria-label="Template preview viewport"
              value={viewport}
              onChange={(e) => setViewport(e.target.value as PreviewViewportKey)}
              className="h-8 w-36 text-xs"
            >
              {previewViewportPresets.map((p) => (
                <option key={p.key} value={p.key}>
                  {p.label} ({p.widthPx}px)
                </option>
              ))}
            </NativeSelect>
            <NativeSelect
              aria-label="Template preview zoom"
              value={zoom === "fit" ? "fit" : String(zoom)}
              onChange={(e) => setZoom(e.target.value === "fit" ? "fit" : Number(e.target.value))}
              className="h-8 w-20 text-xs"
            >
              {PREVIEW_ZOOM_PRESETS.map((z) => (
                <option key={String(z.value)} value={String(z.value)}>
                  {z.label}
                </option>
              ))}
            </NativeSelect>
            <Button
              type="button"
              size="sm"
              variant={renderMode === "iframe" ? "primary" : "outline"}
              onClick={() => setRenderMode((m) => (m === "iframe" ? "container" : "iframe"))}
            >
              {renderMode === "iframe" ? "Iframe On" : "Iframe"}
            </Button>
            {previewSnapshot.pages.map((p) => (
              <Button
                key={p.id}
                type="button"
                size="sm"
                variant={previewPageSlug === p.slug ? "secondary" : "outline"}
                onClick={() => setPreviewPageSlug(p.slug)}
              >
                {p.title}
              </Button>
            ))}
          </div>
        </CardHeader>
        <CardContent className="bg-muted/30 p-0">
          {(() => {
            const dims = resolvePreviewDimensions({ presetKey: viewport });
            return (
              <ResponsivePreviewViewport
                viewportWidthPx={dims.widthPx}
                viewportHeightPx={dims.heightPx}
                zoom={zoom}
                mode={renderMode}
                iframeTitle={`${activePreviewTemplate.name} template preview`}
              >
                <WebsiteRenderer
                  snapshot={previewSnapshot}
                  schoolName={`${activePreviewTemplate.name} Preview`}
                  pageSlug={previewPageSlug}
                  mode="preview"
                  activeBreakpoint={dims.breakpoint}
                />
              </ResponsivePreviewViewport>
            );
          })()}
        </CardContent>
      </Card>
    </div>
  );
}
