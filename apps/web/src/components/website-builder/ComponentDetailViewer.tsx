"use client";

import { useState } from "react";
import Link from "next/link";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle } from "@arclivo/ui";
import {
  SectionRenderer,
  WebsiteFooter,
  WebsiteHeader,
  buildDemoSchoolSnapshot,
  normalizeWebsiteTheme,
  resolvePublicNavigation,
  type FooterVariant,
  type HeaderVariant,
} from "@arclivo/website-builder";
import type { ComponentCatalogItemView } from "./component-catalog-client";

type PreviewViewport = "desktop" | "tablet" | "mobile";

export function ComponentDetailViewer({
  item,
  backHref,
  backLabel = "Back to Component Library",
}: {
  item: ComponentCatalogItemView;
  backHref: string;
  backLabel?: string;
}) {
  const [viewport, setViewport] = useState<PreviewViewport>("desktop");
  const demo = buildDemoSchoolSnapshot("sunrise-public-school");
  const theme = normalizeWebsiteTheme(demo.snapshot.theme);
  const resolvedNav = resolvePublicNavigation(demo.snapshot.navigation, { currentPageSlug: "" });

  const widthPx = viewport === "mobile" ? "390px" : viewport === "tablet" ? "768px" : "100%";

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
        <CardHeader className="flex-col gap-3 border-b border-border sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle>{item.displayName}</CardTitle>
            <p className="mt-1 text-xs text-muted-foreground">
              <code>{item.key}@{item.version}</code> · {item.description}
            </p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {(["desktop", "tablet", "mobile"] as const).map((vp) => (
              <Button
                key={vp}
                type="button"
                size="sm"
                variant={viewport === vp ? "primary" : "outline"}
                onClick={() => setViewport(vp)}
              >
                {vp === "desktop" ? "Desktop" : vp === "tablet" ? "Tablet (768px)" : "Mobile (390px)"}
              </Button>
            ))}
          </div>
        </CardHeader>
        <CardContent className="bg-muted/30 p-4">
          <div
            className="school-public-site mx-auto overflow-hidden rounded-lg border border-border bg-white shadow-sm transition-all"
            style={{ width: widthPx, maxWidth: "100%", minHeight: "auto" }}
          >
            {item.kind === "header" ? (
              <WebsiteHeader
                variant={item.key.replace("header.", "") as HeaderVariant}
                config={{
                  variant: item.key.replace("header.", "") as HeaderVariant,
                  announcement: "Approved school header announcement bar preview",
                  topBarPhone: demo.config.phone,
                  topBarEmail: demo.config.email,
                  topBarHours: demo.config.officeHours,
                  callToAction: { label: "Admissions", href: "/admissions" },
                }}
                school={demo.snapshot.school!}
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
                school={demo.snapshot.school!}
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
                school={demo.snapshot.school!}
                mode="preview"
                activeBreakpoint={viewport}
              />
            )}
          </div>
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
