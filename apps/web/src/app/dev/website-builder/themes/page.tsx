"use client";

import { useMemo, useState } from "react";
import { Badge, Card, CardContent, CardHeader, CardTitle, Input, Label, NativeSelect, PageContainer, PageHeader } from "@arclivo/ui";
import {
  WebsiteRenderer,
  auditThemeContrast,
  buildDemoSchoolSnapshot,
  normalizeWebsiteTheme,
  websiteTemplateRegistry,
  type WebsiteFontKey,
  type WebsiteNormalizedTheme,
} from "@arclivo/website-builder";

export default function WebsiteBuilderThemesPage() {
  const initialTemplate = websiteTemplateRegistry[0]!;
  const [theme, setTheme] = useState<WebsiteNormalizedTheme>(() =>
    normalizeWebsiteTheme(initialTemplate.theme),
  );

  const contrast = useMemo(() => auditThemeContrast(theme), [theme]);
  const demoSnapshot = useMemo(() => {
    const base = buildDemoSchoolSnapshot("sunrise-public-school");
    return {
      ...base.snapshot,
      theme,
    };
  }, [theme]);

  return (
    <PageContainer className="space-y-6">
      <PageHeader
        eyebrow="Dynamic Theme Engine"
        title="Theme Tokens, Typography &amp; Contrast Playground"
        description="Test independent school color tokens, font families, border radii, and motion presets without modifying ERP styling."
      />

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Interactive Token Preset Controls</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex flex-wrap gap-2">
              {websiteTemplateRegistry.map((tpl) => (
                <button
                  key={tpl.key}
                  type="button"
                  onClick={() => setTheme(normalizeWebsiteTheme(tpl.theme))}
                  className="inline-flex h-8 items-center rounded-md border border-border px-3 text-xs font-medium hover:bg-muted"
                >
                  Load {tpl.name}
                </button>
              ))}
            </div>

            <div className="grid gap-3 sm:grid-cols-4">
              {(["primary", "secondary", "accent", "background", "surface", "heading", "text", "footerBg"] as const).map((key) => (
                <div key={key} className="space-y-1">
                  <Label htmlFor={`pg-${key}`}>{key}</Label>
                  <div className="flex items-center gap-2">
                    <input
                      id={`pg-${key}`}
                      type="color"
                      value={theme.colors[key]}
                      onChange={(e) =>
                        setTheme((prev) => ({
                          ...prev,
                          colors: { ...prev.colors, [key]: e.target.value },
                        }))
                      }
                      className="h-9 w-10 rounded border border-border"
                    />
                    <Input
                      value={theme.colors[key]}
                      onChange={(e) =>
                        setTheme((prev) => ({
                          ...prev,
                          colors: { ...prev.colors, [key]: e.target.value },
                        }))
                      }
                    />
                  </div>
                </div>
              ))}
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <div className="space-y-1">
                <Label htmlFor="pg-heading-font">Heading Font</Label>
                <NativeSelect
                  id="pg-heading-font"
                  value={theme.typography.headingFont}
                  onChange={(e) =>
                    setTheme((prev) => ({
                      ...prev,
                      typography: { ...prev.typography, headingFont: e.target.value as WebsiteFontKey },
                    }))
                  }
                >
                  <option value="geist">Geist</option>
                  <option value="inter">Inter</option>
                  <option value="plus-jakarta">Plus Jakarta</option>
                  <option value="merriweather">Merriweather</option>
                  <option value="system-serif">System Serif</option>
                </NativeSelect>
              </div>
              <div className="space-y-1">
                <Label htmlFor="pg-button-style">Button Style</Label>
                <NativeSelect
                  id="pg-button-style"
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
              <div className="space-y-1">
                <Label htmlFor="pg-radius">Border Radius</Label>
                <NativeSelect
                  id="pg-radius"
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
                  <option value="none">None</option>
                  <option value="small">Small</option>
                  <option value="medium">Medium</option>
                  <option value="large">Large</option>
                </NativeSelect>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Live WCAG AA Audit</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            {contrast.issues.map((c) => (
              <div key={c.pair} className="flex items-center justify-between border-b border-border pb-2">
                <span>{c.pair}</span>
                <Badge variant={c.passed ? "success" : "warning"}>{c.ratio}:1</Badge>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      <div className="overflow-hidden rounded-xl border border-border">
        <WebsiteRenderer
          snapshot={demoSnapshot}
          schoolName="Theme Playground School"
          pageSlug=""
          mode="preview"
        />
      </div>
    </PageContainer>
  );
}
