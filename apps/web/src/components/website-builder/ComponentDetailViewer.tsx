"use client";

import { useState } from "react";
import Link from "next/link";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, NativeSelect } from "@arclivo/ui";
import {
  PREVIEW_ZOOM_PRESETS,
  ResponsivePreviewViewport,
  SectionRenderer,
  WebsiteFooter,
  WebsiteHeader,
  buildDemoSchoolSnapshot,
  normalizeWebsiteTheme,
  previewViewportPresets,
  resolvePreviewDimensions,
  resolvePublicNavigation,
  type FooterVariant,
  type HeaderVariant,
  type PreviewViewportKey,
  type PreviewZoomValue,
} from "@arclivo/website-builder";
import type { ComponentCatalogItemView } from "./component-catalog-client";

type StressScenario = "default" | "long-text" | "hindi" | "no-logo";

export function ComponentDetailViewer({
  item,
  backHref,
  backLabel = "Back to Component Library",
}: {
  item: ComponentCatalogItemView;
  backHref: string;
  backLabel?: string;
}) {
  const [viewport, setViewport] = useState<PreviewViewportKey>("desktop");
  const [zoom, setZoom] = useState<PreviewZoomValue>("fit");
  const [renderMode, setRenderMode] = useState<"container" | "iframe">("container");
  const [stress, setStress] = useState<StressScenario>("default");

  const demo = buildDemoSchoolSnapshot("sunrise-public-school");
  const theme = normalizeWebsiteTheme(demo.snapshot.theme);

  const stressSchool =
    stress === "long-text"
      ? {
          ...demo.snapshot.school!,
          schoolName: "Maharshi Dayanand International Senior Secondary Residential Vidyalaya & Science Academy",
        }
      : stress === "hindi"
        ? {
            ...demo.snapshot.school!,
            schoolName: "सूर्योदय पब्लिक इंटरनेशनल स्कूल",
          }
        : stress === "no-logo"
          ? {
              ...demo.snapshot.school!,
              logoAssetId: undefined,
            }
          : demo.snapshot.school!;

  const stressNavSource =
    stress === "hindi"
      ? [
          { id: "h1", label: "मुख्य पृष्ठ", href: "/", openInNewTab: false, order: 0 },
          { id: "h2", label: "हमारे बारे में", href: "/about", openInNewTab: false, order: 1 },
          {
            id: "h3",
            label: "शैक्षणिक",
            href: "/academics",
            openInNewTab: false,
            order: 2,
            children: [
              { id: "h3a", label: "पाठ्यक्रम", href: "/curriculum", openInNewTab: false, order: 0 },
              { id: "h3b", label: "पुस्तकालय और प्रयोगशाला", href: "/facilities", openInNewTab: false, order: 1 },
            ],
          },
          { id: "h4", label: "प्रवेश", href: "/admissions", openInNewTab: false, order: 3 },
          { id: "h5", label: "संपर्क", href: "/contact", openInNewTab: false, order: 4 },
        ]
      : demo.snapshot.navigation;

  const resolvedNav = resolvePublicNavigation(stressNavSource, { currentPageSlug: "" });
  const dims = resolvePreviewDimensions({ presetKey: viewport });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href={backHref}
          className="inline-flex h-8 items-center rounded-md border border-border px-3 text-xs font-medium hover:bg-muted"
        >
          &larr; {backLabel}
        </Link>
        <div className="flex flex-wrap items-center gap-1.5">
          <Badge variant="outline">{item.category}</Badge>
          <Badge variant={item.isPremium ? "warning" : "secondary"}>
            {item.isPremium ? "Premium Tier" : "Standard Tier"}
          </Badge>
          <Badge variant={item.lifecycleStatus === "ACTIVE" ? "success" : "secondary"}>
            {item.lifecycleStatus}
          </Badge>
        </div>
      </div>

      <Card>
        <CardHeader className="flex-col gap-3 border-b border-border lg:flex-row lg:items-center lg:justify-between">
          <div>
            <CardTitle>{item.displayName}</CardTitle>
            <p className="mt-1 text-xs text-muted-foreground">
              <code>{item.key}@{item.version}</code> · {item.description}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {(["desktop", "tablet", "mobile", "xs-mobile"] as const).map((vp) => (
              <Button
                key={vp}
                type="button"
                size="sm"
                variant={viewport === vp ? "primary" : "outline"}
                onClick={() => setViewport(vp)}
                data-testid={`component-viewport-${vp}`}
              >
                {vp === "desktop"
                  ? "Desktop (1440px)"
                  : vp === "tablet"
                    ? "Tablet (768px)"
                    : vp === "mobile"
                      ? "Mobile (390px)"
                      : "320px"}
              </Button>
            ))}

            <NativeSelect
              aria-label="All preview viewports"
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
              aria-label="Preview zoom"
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

            <NativeSelect
              aria-label="Content stress scenario"
              value={stress}
              onChange={(e) => setStress(e.target.value as StressScenario)}
              className="h-8 w-36 text-xs"
            >
              <option value="default">Standard Content</option>
              <option value="long-text">Long Name &amp; Notice</option>
              <option value="hindi">Hindi Navigation</option>
              <option value="no-logo">No Logo Variant</option>
            </NativeSelect>

            <Button
              type="button"
              size="sm"
              variant={renderMode === "iframe" ? "primary" : "outline"}
              onClick={() => setRenderMode((m) => (m === "iframe" ? "container" : "iframe"))}
              data-testid="component-preview-mode-toggle"
            >
              {renderMode === "iframe" ? "Iframe Viewport" : "Container Viewport"}
            </Button>
          </div>
        </CardHeader>
        <CardContent className="bg-muted/30 p-0">
          <ResponsivePreviewViewport
            viewportWidthPx={dims.widthPx}
            viewportHeightPx={item.kind === "header" ? 420 : item.kind === "footer" ? 460 : undefined}
            zoom={zoom}
            mode={renderMode}
            iframeTitle={`${item.displayName} isolated preview`}
            frameTestId="component-preview-frame"
          >
            <div className="school-public-site" style={{ minHeight: "auto" }}>
              {item.kind === "header" ? (
                <WebsiteHeader
                  variant={item.key.replace("header.", "") as HeaderVariant}
                  config={{
                    variant: item.key.replace("header.", "") as HeaderVariant,
                    showLogo: stress !== "no-logo",
                    announcement:
                      stress === "long-text"
                        ? "Admissions Open for Academic Session 2027–28 — Campus Tours, Merit Scholarships & Transport Registration Available Monday to Saturday"
                        : stress === "hindi"
                          ? "शैक्षणिक सत्र 2027–28 के लिए प्रवेश प्रारंभ"
                          : "Approved school header announcement bar preview",
                    topBarPhone: demo.config.phone,
                    topBarEmail: demo.config.email,
                    topBarHours: demo.config.officeHours,
                    callToAction:
                      stress === "no-logo"
                        ? undefined
                        : { label: stress === "hindi" ? "प्रवेश" : "Admissions", href: "/admissions" },
                  }}
                  school={stressSchool}
                  navigation={resolvedNav}
                />
              ) : item.kind === "footer" ? (
                <WebsiteFooter
                  variant={item.key.replace("footer.", "") as FooterVariant}
                  config={{
                    variant: item.key.replace("footer.", "") as FooterVariant,
                    description: demo.config.tagline,
                    address: demo.config.address,
                    phone: demo.config.phone,
                    email: demo.config.email,
                    officeHours: demo.config.officeHours,
                    showPlatformBranding: true,
                  }}
                  school={stressSchool}
                  navigation={resolvedNav}
                />
              ) : (
                <SectionRenderer
                  section={{
                    id: "00000000-0000-4000-8000-000000000099",
                    component: item.key,
                    componentId: item.key,
                    version: item.version,
                    enabled: true,
                    order: 0,
                    config: item.defaultConfig,
                  }}
                  index={0}
                  theme={theme}
                  media={{}}
                  school={stressSchool}
                  mode="preview"
                  activeBreakpoint={dims.breakpoint}
                />
              )}
            </div>
          </ResponsivePreviewViewport>
        </CardContent>
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader><CardTitle className="text-base">Responsive &amp; Accessibility Specifications</CardTitle></CardHeader>
          <CardContent className="space-y-3 text-xs">
            <div className="space-y-1">
              <p className="font-semibold text-foreground">Responsive Breakpoint Behavior</p>
              <p className="text-muted-foreground">Mobile (360–390px): {item.supportedResponsive.mobile}</p>
              <p className="text-muted-foreground">Tablet (768px): {item.supportedResponsive.tablet}</p>
              <p className="text-muted-foreground">Desktop (1024–1920px): {item.supportedResponsive.desktop}</p>
            </div>
            <div className="space-y-1">
              <p className="font-semibold text-foreground">Accessibility Compliance (WCAG 2.2 AA)</p>
              <ul className="list-disc space-y-1 pl-4 text-muted-foreground">
                {item.accessibilityRequirements.map((req) => (
                  <li key={req}>{req}</li>
                ))}
              </ul>
            </div>
            <div className="space-y-1">
              <p className="font-semibold text-foreground">Tags &amp; Website Compatibility</p>
              <div className="flex flex-wrap gap-1">
                {item.tags.map((t) => (
                  <Badge key={t} variant="secondary">{t}</Badge>
                ))}
                {item.supportedWebsiteTypes.map((w) => (
                  <Badge key={w} variant="outline">{w}</Badge>
                ))}
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle className="text-base">Schema Default Configuration (JSON)</CardTitle></CardHeader>
          <CardContent>
            <pre className="max-h-64 overflow-auto rounded-lg border border-border bg-muted/40 p-3 text-xs">
              {JSON.stringify(item.defaultConfig, null, 2)}
            </pre>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader><CardTitle className="text-base">Registered Editor Inspector Fields ({item.editorFields.length})</CardTitle></CardHeader>
        <CardContent className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-border text-muted-foreground">
                <th className="py-2 pr-4 font-medium">Field Name</th>
                <th className="py-2 pr-4 font-medium">Label</th>
                <th className="py-2 pr-4 font-medium">Type</th>
                <th className="py-2 pr-4 font-medium">Group</th>
              </tr>
            </thead>
            <tbody>
              {(item.editorFields as Array<{ name: string; label: string; type: string; group?: string }>).map((field) => (
                <tr key={field.name} className="border-b border-border/60">
                  <td className="py-2 pr-4 font-mono">{field.name}</td>
                  <td className="py-2 pr-4">{field.label}</td>
                  <td className="py-2 pr-4"><Badge variant="outline">{field.type}</Badge></td>
                  <td className="py-2 pr-4 text-muted-foreground">{field.group ?? "General"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>
    </div>
  );
}
