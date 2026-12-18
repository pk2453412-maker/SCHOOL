"use client";

import "@arclivo/website-builder/styles.css";

import { useMemo, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  ChevronRight,
  Compass,
  Eye,
  Monitor,
  PanelBottom,
  PanelTop,
  Plus,
  Save,
  Smartphone,
  Tablet,
  Trash2,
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
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  Textarea,
} from "@arclivo/ui";
import {
  ResponsivePreviewViewport,
  WebsiteRenderer,
  footerRegistry,
  headerRegistry,
  resolvePreviewDimensions,
  sanitizeHref,
  type FooterVariant,
  type HeaderVariant,
  type PreviewViewportKey,
  type ReleaseSnapshot,
  type WebsiteFooterConfig,
  type WebsiteHeaderConfig,
  type WebsiteNavigationItem,
} from "@arclivo/website-builder";
import type { WebsiteMediaAssetItem } from "./WebsitePagesWorkbench";

export interface HeaderFooterNavigationBuilderProps {
  schoolName: string;
  initialHeaderVariant: HeaderVariant;
  initialHeaderConfig: WebsiteHeaderConfig;
  initialFooterVariant: FooterVariant;
  initialFooterConfig: WebsiteFooterConfig;
  initialNavigation: WebsiteNavigationItem[];
  pages: Array<{ id: string; title: string; slug: string; kind: string; status: string }>;
  mediaItems: WebsiteMediaAssetItem[];
  baseSnapshot: ReleaseSnapshot | null;
}

export function HeaderFooterNavigationBuilder({
  schoolName,
  initialHeaderVariant,
  initialHeaderConfig,
  initialFooterVariant,
  initialFooterConfig,
  initialNavigation,
  pages,
  mediaItems,
  baseSnapshot,
}: HeaderFooterNavigationBuilderProps) {
  const [navItems, setNavItems] = useState<WebsiteNavigationItem[]>(initialNavigation);
  const [headerVariant, setHeaderVariant] = useState<HeaderVariant>(initialHeaderVariant);
  const [headerConfig, setHeaderConfig] = useState<WebsiteHeaderConfig>(initialHeaderConfig);
  const [footerVariant, setFooterVariant] = useState<FooterVariant>(initialFooterVariant);
  const [footerConfig, setFooterConfig] = useState<WebsiteFooterConfig>(initialFooterConfig);

  const [newNavLabel, setNewNavLabel] = useState("");
  const [newNavHref, setNewNavHref] = useState("/");
  const [newNavKind, setNewNavKind] = useState<WebsiteNavigationItem["kind"]>("internal");
  const [subItemLabel, setSubItemLabel] = useState("");
  const [subItemHref, setSubItemHref] = useState("/");
  const [activeParentIdx, setActiveParentIdx] = useState<number | null>(null);

  const [socialPlatform, setSocialPlatform] = useState<"youtube" | "instagram" | "facebook" | "linkedin" | "x" | "website">("youtube");
  const [socialLabel, setSocialLabel] = useState("YouTube");
  const [socialHref, setSocialHref] = useState("https://");

  const [viewport, setViewport] = useState<PreviewViewportKey>("desktop");
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "success" | "danger" | "info"; text: string } | null>(null);

  const liveSnapshot = useMemo<ReleaseSnapshot | null>(() => {
    if (!baseSnapshot) return null;
    return {
      ...baseSnapshot,
      header: {
        variant: headerVariant,
        config: headerConfig,
      },
      footer: {
        variant: footerVariant,
        config: footerConfig,
      },
      navigation: navItems.map((item, idx) => ({ ...item, order: idx })),
    };
  }, [baseSnapshot, footerConfig, footerVariant, headerConfig, headerVariant, navItems]);

  const previewDims = resolvePreviewDimensions({ presetKey: viewport });
  const activePages = pages.filter((p) => p.status !== "ARCHIVED");

  async function saveNavigation() {
    setSaving(true);
    setFeedback(null);
    try {
      const normalized = navItems.map((item, idx) => ({
        ...item,
        order: idx,
        href: sanitizeHref(item.href) || "/",
        children: item.children?.map((c, cIdx) => ({
          ...c,
          order: cIdx,
          href: sanitizeHref(c.href) || "/",
        })),
      }));
      const res = await fetch("/api/v1/school/website/navigation", {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ items: normalized }),
      });
      const json = (await res.json().catch(() => ({}))) as { error?: { message?: string } };
      if (!res.ok) {
        throw new Error(json.error?.message ?? "Failed to update navigation.");
      }
      setFeedback({ type: "success", text: "Global navigation menu saved across all pages." });
    } catch (err) {
      setFeedback({
        type: "danger",
        text: err instanceof Error ? err.message : "Failed to save navigation.",
      });
    } finally {
      setSaving(false);
    }
  }

  async function saveHeader() {
    setSaving(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/v1/school/website/header", {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          variant: headerVariant,
          config: {
            ...headerConfig,
            variant: headerVariant,
            callToAction: headerConfig.callToAction
              ? {
                  label: headerConfig.callToAction.label,
                  href: sanitizeHref(headerConfig.callToAction.href) || "/admissions",
                }
              : undefined,
            secondaryCallToAction: headerConfig.secondaryCallToAction
              ? {
                  label: headerConfig.secondaryCallToAction.label,
                  href: sanitizeHref(headerConfig.secondaryCallToAction.href) || "/contact",
                }
              : undefined,
          },
        }),
      });
      const json = (await res.json().catch(() => ({}))) as { error?: { message?: string } };
      if (!res.ok) {
        throw new Error(json.error?.message ?? "Failed to update global header.");
      }
      setFeedback({ type: "success", text: "Global header layout and CTAs saved across the site." });
    } catch (err) {
      setFeedback({
        type: "danger",
        text: err instanceof Error ? err.message : "Failed to save header.",
      });
    } finally {
      setSaving(false);
    }
  }

  async function saveFooter() {
    setSaving(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/v1/school/website/footer", {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          variant: footerVariant,
          config: {
            ...footerConfig,
            variant: footerVariant,
            privacyPolicyHref: sanitizeHref(footerConfig.privacyPolicyHref) || "/privacy-policy",
            mandatoryDisclosureHref:
              sanitizeHref(footerConfig.mandatoryDisclosureHref) || "/mandatory-disclosure",
          },
        }),
      });
      const json = (await res.json().catch(() => ({}))) as { error?: { message?: string } };
      if (!res.ok) {
        throw new Error(json.error?.message ?? "Failed to update global footer.");
      }
      setFeedback({ type: "success", text: "Global footer settings saved across every page." });
    } catch (err) {
      setFeedback({
        type: "danger",
        text: err instanceof Error ? err.message : "Failed to save footer.",
      });
    } finally {
      setSaving(false);
    }
  }

  const handleAddTopNav = () => {
    const safeHref = sanitizeHref(newNavHref);
    if (!newNavLabel.trim() || !safeHref) {
      setFeedback({
        type: "danger",
        text: "Provide a menu label and a valid internal path (/page) or https:// URL.",
      });
      return;
    }
    setNavItems((prev) => [
      ...prev,
      {
        label: newNavLabel.trim(),
        href: safeHref,
        kind: newNavKind ?? "internal",
        enabled: true,
        order: prev.length,
        openInNewTab: safeHref.startsWith("https://"),
      },
    ]);
    setNewNavLabel("");
    setNewNavHref("/");
  };

  const moveItem = (index: number, delta: -1 | 1) => {
    setNavItems((prev) => {
      const target = index + delta;
      if (target < 0 || target >= prev.length) return prev;
      const copy = [...prev];
      const [moved] = copy.splice(index, 1);
      if (!moved) return prev;
      copy.splice(target, 0, moved);
      return copy.map((item, i) => ({ ...item, order: i }));
    });
  };

  return (
    <div className="space-y-6">
      {feedback ? (
        <InlineAlert
          variant={feedback.type}
          title={feedback.type === "success" ? "Updated" : "Notice"}
          description={feedback.text}
        />
      ) : null}

      <Tabs defaultValue="navigation">
        <TabsList>
          <TabsTrigger value="navigation">
            <Compass size={14} className="mr-1.5" aria-hidden="true" />
            Navigation &amp; Dropdowns ({navItems.length})
          </TabsTrigger>
          <TabsTrigger value="header">
            <PanelTop size={14} className="mr-1.5" aria-hidden="true" />
            Global Header
          </TabsTrigger>
          <TabsTrigger value="footer">
            <PanelBottom size={14} className="mr-1.5" aria-hidden="true" />
            Global Footer
          </TabsTrigger>
        </TabsList>

        <TabsContent value="navigation" className="space-y-4 pt-3">
          <div className="grid gap-4 lg:grid-cols-3">
            <Card className="lg:col-span-2">
              <CardHeader className="flex-row items-center justify-between gap-2">
                <div>
                  <CardTitle className="text-base">Main Website Menu &amp; Nested Dropdowns</CardTitle>
                  <p className="text-xs text-muted-foreground">
                    Reorder links, toggle menu visibility, or nest child dropdown items under parent sections.
                  </p>
                </div>
                <Button type="button" size="sm" onClick={saveNavigation} disabled={saving} data-testid="save-navigation-btn">
                  <Save size={14} className="mr-1" aria-hidden="true" />
                  {saving ? "Saving..." : "Save Menu"}
                </Button>
              </CardHeader>
              <CardContent className="space-y-3">
                {navItems.map((item, idx) => (
                  <div key={`${item.label}-${idx}`} className="rounded-lg border border-border p-3 space-y-2.5 bg-background">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2 min-w-0 flex-1">
                        <Input
                          value={item.label}
                          onChange={(e) =>
                            setNavItems((prev) =>
                              prev.map((row, i) => (i === idx ? { ...row, label: e.target.value } : row)),
                            )
                          }
                          className="h-8 w-40 text-sm font-medium"
                          aria-label={`Menu item ${idx + 1} label`}
                        />
                        <Input
                          value={item.href}
                          onChange={(e) =>
                            setNavItems((prev) =>
                              prev.map((row, i) => (i === idx ? { ...row, href: e.target.value } : row)),
                            )
                          }
                          className="h-8 w-40 text-xs font-mono"
                          aria-label={`Menu item ${idx + 1} link`}
                        />
                        <NativeSelect
                          value={item.kind ?? "internal"}
                          onChange={(e) =>
                            setNavItems((prev) =>
                              prev.map((row, i) =>
                                i === idx
                                  ? { ...row, kind: e.target.value as WebsiteNavigationItem["kind"] }
                                  : row,
                              ),
                            )
                          }
                          className="h-8 w-28 text-xs"
                          aria-label={`Menu item ${idx + 1} kind`}
                        >
                          <option value="internal">Page link</option>
                          <option value="cta">CTA button</option>
                          <option value="login">Portal login</option>
                          <option value="external">External</option>
                        </NativeSelect>
                        <label className="flex items-center gap-1.5 text-xs">
                          <input
                            type="checkbox"
                            className="h-4 w-4 rounded border-border accent-primary"
                            checked={item.enabled !== false}
                            onChange={(e) =>
                              setNavItems((prev) =>
                                prev.map((row, i) =>
                                  i === idx ? { ...row, enabled: e.target.checked } : row,
                                ),
                              )
                            }
                          />
                          Visible
                        </label>
                      </div>

                      <div className="flex items-center gap-1">
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          disabled={idx === 0}
                          onClick={() => moveItem(idx, -1)}
                          aria-label={`Move ${item.label} up`}
                        >
                          <ArrowUp size={13} aria-hidden="true" />
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          disabled={idx === navItems.length - 1}
                          onClick={() => moveItem(idx, 1)}
                          aria-label={`Move ${item.label} down`}
                        >
                          <ArrowDown size={13} aria-hidden="true" />
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant={activeParentIdx === idx ? "secondary" : "outline"}
                          onClick={() => setActiveParentIdx(activeParentIdx === idx ? null : idx)}
                        >
                          + Submenu ({item.children?.length ?? 0})
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => setNavItems((prev) => prev.filter((_, i) => i !== idx))}
                          aria-label={`Remove ${item.label}`}
                        >
                          <Trash2 size={13} aria-hidden="true" />
                        </Button>
                      </div>
                    </div>

                    {item.children && item.children.length > 0 ? (
                      <div className="pl-5 border-l-2 border-border space-y-1.5">
                        {item.children.map((child, cIdx) => (
                          <div key={`${child.label}-${cIdx}`} className="flex items-center justify-between gap-2 text-xs">
                            <span className="inline-flex items-center gap-1.5 font-medium">
                              <ChevronRight size={12} className="text-muted-foreground" aria-hidden="true" />
                              {child.label}{" "}
                              <span className="text-muted-foreground font-mono">({child.href})</span>
                            </span>
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              className="h-6 px-2 text-[11px]"
                              onClick={() =>
                                setNavItems((prev) =>
                                  prev.map((row, i) =>
                                    i === idx
                                      ? {
                                          ...row,
                                          children: (row.children ?? []).filter((_, j) => j !== cIdx),
                                        }
                                      : row,
                                  ),
                                )
                              }
                            >
                              Remove
                            </Button>
                          </div>
                        ))}
                      </div>
                    ) : null}

                    {activeParentIdx === idx ? (
                      <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-border">
                        <Input
                          placeholder="Dropdown label"
                          value={subItemLabel}
                          onChange={(e) => setSubItemLabel(e.target.value)}
                          className="h-8 w-36 text-xs"
                        />
                        <NativeSelect
                          value={subItemHref}
                          onChange={(e) => setSubItemHref(e.target.value)}
                          className="h-8 w-40 text-xs"
                        >
                          {activePages.map((p) => (
                            <option key={p.id} value={p.slug === "" ? "/" : `/${p.slug}`}>
                              {p.title} ({p.slug === "" ? "/" : `/${p.slug}`})
                            </option>
                          ))}
                        </NativeSelect>
                        <Button
                          type="button"
                          size="sm"
                          onClick={() => {
                            if (!subItemLabel.trim()) return;
                            const href = sanitizeHref(subItemHref) || "/";
                            setNavItems((prev) =>
                              prev.map((row, i) =>
                                i === idx
                                  ? {
                                      ...row,
                                      children: [
                                        ...(row.children ?? []),
                                        {
                                          label: subItemLabel.trim(),
                                          href,
                                          kind: "internal",
                                          enabled: true,
                                          order: (row.children ?? []).length,
                                        },
                                      ],
                                    }
                                  : row,
                              ),
                            );
                            setSubItemLabel("");
                          }}
                        >
                          Add Nested Link
                        </Button>
                      </div>
                    ) : null}
                  </div>
                ))}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base">Add Menu Item</CardTitle>
                <p className="text-xs text-muted-foreground">Pick an existing page or enter any safe path.</p>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="space-y-1">
                  <Label>Quick pick from school pages</Label>
                  <div className="flex flex-wrap gap-1.5">
                    {activePages.map((p) => {
                      const href = p.slug === "" ? "/" : `/${p.slug}`;
                      const already = navItems.some((item) => item.href === href);
                      return (
                        <Button
                          key={p.id}
                          type="button"
                          size="sm"
                          variant={already ? "secondary" : "outline"}
                          className="h-7 px-2 text-xs"
                          onClick={() => {
                            setNewNavLabel(p.kind === "HOME" ? "Home" : p.title);
                            setNewNavHref(href);
                          }}
                        >
                          + {p.kind === "HOME" ? "Home" : p.title}
                        </Button>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-1">
                  <Label htmlFor="nav-new-label">Link Label</Label>
                  <Input
                    id="nav-new-label"
                    placeholder="e.g., Admissions"
                    value={newNavLabel}
                    onChange={(e) => setNewNavLabel(e.target.value)}
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="nav-new-href">Destination Path or URL</Label>
                  <Input
                    id="nav-new-href"
                    placeholder="/admissions or https://..."
                    value={newNavHref}
                    onChange={(e) => setNewNavHref(e.target.value)}
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="nav-new-kind">Display Style</Label>
                  <NativeSelect
                    id="nav-new-kind"
                    value={newNavKind ?? "internal"}
                    onChange={(e) => setNewNavKind(e.target.value as WebsiteNavigationItem["kind"])}
                  >
                    <option value="internal">Standard Navigation Link</option>
                    <option value="cta">Highlighted Admissions Button</option>
                    <option value="login">Portal Login Link</option>
                    <option value="external">External HTTPS Link</option>
                  </NativeSelect>
                </div>
                <Button type="button" className="w-full" onClick={handleAddTopNav}>
                  <Plus size={14} className="mr-1" aria-hidden="true" />
                  Add to Menu
                </Button>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="header" className="space-y-4 pt-3">
          <Card>
            <CardHeader className="flex-row items-center justify-between gap-2">
              <div>
                <CardTitle className="text-base">Global Website Header Settings</CardTitle>
                <p className="text-xs text-muted-foreground">
                  Update school identity, announcement bar, login button, CTA buttons, and sticky behavior globally.
                </p>
              </div>
              <Button type="button" size="sm" onClick={saveHeader} disabled={saving}>
                <Save size={14} className="mr-1" aria-hidden="true" />
                {saving ? "Saving..." : "Save Header"}
              </Button>
            </CardHeader>
            <CardContent className="grid gap-4 md:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="hdr-variant">Header Layout</Label>
                <NativeSelect
                  id="hdr-variant"
                  value={headerVariant}
                  onChange={(e) => setHeaderVariant(e.target.value as HeaderVariant)}
                >
                  {headerRegistry.map((v) => (
                    <option key={v.key} value={v.key}>
                      {v.displayName} — {v.description}
                    </option>
                  ))}
                </NativeSelect>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="hdr-logo">Header School Logo</Label>
                <NativeSelect
                  id="hdr-logo"
                  value={headerConfig.logoAssetId ?? ""}
                  onChange={(e) =>
                    setHeaderConfig((prev) => ({
                      ...prev,
                      logoAssetId: e.target.value || undefined,
                    }))
                  }
                >
                  <option value="">Use Default School Profile Logo</option>
                  {mediaItems
                    .filter((m) => m.approvedForPublic)
                    .map((m) => (
                      <option key={m.assetId} value={m.assetId}>
                        {m.filename} ({m.category})
                      </option>
                    ))}
                </NativeSelect>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="hdr-announcement">Top Announcement Banner</Label>
                <Input
                  id="hdr-announcement"
                  placeholder="e.g., Admissions Open for 2026–27 Academic Session"
                  value={headerConfig.announcement ?? ""}
                  onChange={(e) =>
                    setHeaderConfig((prev) => ({ ...prev, announcement: e.target.value }))
                  }
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="hdr-login-label">Portal Login Button Label</Label>
                <Input
                  id="hdr-login-label"
                  placeholder="Portal Login"
                  value={headerConfig.loginLabel ?? "Portal Login"}
                  onChange={(e) =>
                    setHeaderConfig((prev) => ({ ...prev, loginLabel: e.target.value }))
                  }
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="hdr-cta-label">Primary Admission CTA Label</Label>
                <Input
                  id="hdr-cta-label"
                  value={headerConfig.callToAction?.label ?? "Admissions"}
                  onChange={(e) =>
                    setHeaderConfig((prev) => ({
                      ...prev,
                      callToAction: {
                        label: e.target.value,
                        href: prev.callToAction?.href ?? "/admissions",
                      },
                    }))
                  }
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="hdr-cta-href">Primary Admission CTA Link</Label>
                <Input
                  id="hdr-cta-href"
                  value={headerConfig.callToAction?.href ?? "/admissions"}
                  onChange={(e) =>
                    setHeaderConfig((prev) => ({
                      ...prev,
                      callToAction: {
                        label: prev.callToAction?.label ?? "Admissions",
                        href: e.target.value,
                      },
                    }))
                  }
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="hdr-top-phone">Top Bar Phone (for Academic/Top-Contact)</Label>
                <Input
                  id="hdr-top-phone"
                  value={headerConfig.topBarPhone ?? ""}
                  onChange={(e) =>
                    setHeaderConfig((prev) => ({ ...prev, topBarPhone: e.target.value }))
                  }
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="hdr-top-hours">Office Hours</Label>
                <Input
                  id="hdr-top-hours"
                  placeholder="Mon–Fri 8:30 AM – 4:00 PM"
                  value={headerConfig.topBarHours ?? ""}
                  onChange={(e) =>
                    setHeaderConfig((prev) => ({ ...prev, topBarHours: e.target.value }))
                  }
                />
              </div>

              <div className="md:col-span-2 flex flex-wrap gap-6 pt-2">
                <label className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    className="h-4 w-4 rounded border-border accent-primary"
                    checked={headerConfig.showLogo !== false}
                    onChange={(e) =>
                      setHeaderConfig((prev) => ({ ...prev, showLogo: e.target.checked }))
                    }
                  />
                  Show school logo
                </label>
                <label className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    className="h-4 w-4 rounded border-border accent-primary"
                    checked={headerConfig.showSchoolName !== false}
                    onChange={(e) =>
                      setHeaderConfig((prev) => ({ ...prev, showSchoolName: e.target.checked }))
                    }
                  />
                  Show school name
                </label>
                <label className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    className="h-4 w-4 rounded border-border accent-primary"
                    checked={headerConfig.showLoginLink !== false}
                    onChange={(e) =>
                      setHeaderConfig((prev) => ({ ...prev, showLoginLink: e.target.checked }))
                    }
                  />
                  Show Portal Login button
                </label>
                <label className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    className="h-4 w-4 rounded border-border accent-primary"
                    checked={headerConfig.sticky ?? false}
                    onChange={(e) =>
                      setHeaderConfig((prev) => ({ ...prev, sticky: e.target.checked }))
                    }
                  />
                  Sticky header on scroll
                </label>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="footer" className="space-y-4 pt-3">
          <Card>
            <CardHeader className="flex-row items-center justify-between gap-2">
              <div>
                <CardTitle className="text-base">Global Website Footer Settings</CardTitle>
                <p className="text-xs text-muted-foreground">
                  Manage footer layout, campus contact information, legal disclosures, social links, and app downloads.
                </p>
              </div>
              <Button type="button" size="sm" onClick={saveFooter} disabled={saving}>
                <Save size={14} className="mr-1" aria-hidden="true" />
                {saving ? "Saving..." : "Save Footer"}
              </Button>
            </CardHeader>
            <CardContent className="grid gap-4 md:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="ftr-variant">Footer Layout</Label>
                <NativeSelect
                  id="ftr-variant"
                  value={footerVariant}
                  onChange={(e) => setFooterVariant(e.target.value as FooterVariant)}
                >
                  {footerRegistry.map((v) => (
                    <option key={v.key} value={v.key}>
                      {v.displayName} — {v.description}
                    </option>
                  ))}
                </NativeSelect>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="ftr-copyright">Copyright Text</Label>
                <Input
                  id="ftr-copyright"
                  placeholder={`© ${new Date().getFullYear()} ${schoolName}. All rights reserved.`}
                  value={footerConfig.copyrightText ?? ""}
                  onChange={(e) =>
                    setFooterConfig((prev) => ({ ...prev, copyrightText: e.target.value }))
                  }
                />
              </div>

              <div className="space-y-1.5 md:col-span-2">
                <Label htmlFor="ftr-desc">School Overview Summary</Label>
                <Textarea
                  id="ftr-desc"
                  rows={2}
                  value={footerConfig.description ?? ""}
                  onChange={(e) =>
                    setFooterConfig((prev) => ({ ...prev, description: e.target.value }))
                  }
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="ftr-address">Campus Address Override</Label>
                <Input
                  id="ftr-address"
                  value={footerConfig.address ?? ""}
                  onChange={(e) =>
                    setFooterConfig((prev) => ({ ...prev, address: e.target.value }))
                  }
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="ftr-phone">Phone Override</Label>
                <Input
                  id="ftr-phone"
                  value={footerConfig.phone ?? ""}
                  onChange={(e) =>
                    setFooterConfig((prev) => ({ ...prev, phone: e.target.value }))
                  }
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="ftr-disclosure">Mandatory Disclosure Document Path</Label>
                <Input
                  id="ftr-disclosure"
                  value={footerConfig.mandatoryDisclosureHref ?? "/mandatory-disclosure"}
                  onChange={(e) =>
                    setFooterConfig((prev) => ({ ...prev, mandatoryDisclosureHref: e.target.value }))
                  }
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="ftr-privacy">Privacy Policy Path</Label>
                <Input
                  id="ftr-privacy"
                  value={footerConfig.privacyPolicyHref ?? "/privacy-policy"}
                  onChange={(e) =>
                    setFooterConfig((prev) => ({ ...prev, privacyPolicyHref: e.target.value }))
                  }
                />
              </div>

              <div className="md:col-span-2 space-y-2 border-t border-border pt-3">
                <Label>Official Social Channels</Label>
                <div className="flex flex-wrap gap-2">
                  {(footerConfig.socialLinks ?? []).map((soc, sIdx) => (
                    <Badge key={`${soc.platform}-${sIdx}`} variant="outline" className="gap-1.5 py-1">
                      <span>{soc.label}</span>
                      <button
                        type="button"
                        onClick={() =>
                          setFooterConfig((prev) => ({
                            ...prev,
                            socialLinks: (prev.socialLinks ?? []).filter((_, idx) => idx !== sIdx),
                          }))
                        }
                        aria-label={`Remove ${soc.label}`}
                        className="text-muted-foreground hover:text-foreground"
                      >
                        ×
                      </button>
                    </Badge>
                  ))}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <NativeSelect
                    value={socialPlatform}
                    onChange={(e) =>
                      setSocialPlatform(e.target.value as typeof socialPlatform)
                    }
                    className="h-8 w-32 text-xs"
                  >
                    <option value="youtube">YouTube</option>
                    <option value="instagram">Instagram</option>
                    <option value="facebook">Facebook</option>
                    <option value="linkedin">LinkedIn</option>
                    <option value="x">X</option>
                    <option value="website">School App / Portal</option>
                  </NativeSelect>
                  <Input
                    placeholder="Display label"
                    value={socialLabel}
                    onChange={(e) => setSocialLabel(e.target.value)}
                    className="h-8 w-32 text-xs"
                  />
                  <Input
                    placeholder="https://..."
                    value={socialHref}
                    onChange={(e) => setSocialHref(e.target.value)}
                    className="h-8 w-52 text-xs"
                  />
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      const safe = sanitizeHref(socialHref);
                      if (!safe || !safe.startsWith("https://") || !socialLabel.trim()) {
                        setFeedback({
                          type: "danger",
                          text: "Enter a valid https:// social channel URL and label.",
                        });
                        return;
                      }
                      setFooterConfig((prev) => ({
                        ...prev,
                        socialLinks: [
                          ...(prev.socialLinks ?? []),
                          { platform: socialPlatform, label: socialLabel.trim(), href: safe },
                        ],
                      }));
                      setSocialHref("https://");
                    }}
                  >
                    Add Social Link
                  </Button>
                </div>
              </div>

              <div className="md:col-span-2 flex flex-wrap gap-6 pt-2">
                <label className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    className="h-4 w-4 rounded border-border accent-primary"
                    checked={footerConfig.showAddress !== false}
                    onChange={(e) =>
                      setFooterConfig((prev) => ({ ...prev, showAddress: e.target.checked }))
                    }
                  />
                  Show address
                </label>
                <label className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    className="h-4 w-4 rounded border-border accent-primary"
                    checked={footerConfig.showContactDetails !== false}
                    onChange={(e) =>
                      setFooterConfig((prev) => ({ ...prev, showContactDetails: e.target.checked }))
                    }
                  />
                  Show phone &amp; email
                </label>
                <label className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    className="h-4 w-4 rounded border-border accent-primary"
                    checked={footerConfig.showOfficeHours !== false}
                    onChange={(e) =>
                      setFooterConfig((prev) => ({ ...prev, showOfficeHours: e.target.checked }))
                    }
                  />
                  Show office hours
                </label>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {liveSnapshot ? (
        <Card>
          <CardHeader className="flex-row flex-wrap items-center justify-between gap-2 border-b border-border">
            <div>
              <CardTitle className="flex items-center gap-2 text-base">
                <Eye size={16} aria-hidden="true" />
                Live Responsive Header, Mobile Menu &amp; Footer Preview ({previewDims.widthPx}px)
              </CardTitle>
              <p className="text-xs text-muted-foreground">
                Switch viewports to inspect desktop dropdowns, tablet stacking, and the mobile hamburger drawer.
              </p>
            </div>
            <div className="flex flex-wrap gap-1.5">
              <Button
                type="button"
                size="sm"
                variant={viewport === "desktop" ? "primary" : "outline"}
                onClick={() => setViewport("desktop")}
              >
                <Monitor size={14} className="mr-1" aria-hidden="true" />
                Desktop
              </Button>
              <Button
                type="button"
                size="sm"
                variant={viewport === "tablet" ? "primary" : "outline"}
                onClick={() => setViewport("tablet")}
              >
                <Tablet size={14} className="mr-1" aria-hidden="true" />
                Tablet
              </Button>
              <Button
                type="button"
                size="sm"
                variant={viewport === "mobile" ? "primary" : "outline"}
                onClick={() => setViewport("mobile")}
              >
                <Smartphone size={14} className="mr-1" aria-hidden="true" />
                Mobile (390px)
              </Button>
            </div>
          </CardHeader>
          <CardContent className="bg-muted/30 p-0">
            <ResponsivePreviewViewport
              viewportWidthPx={previewDims.widthPx}
              viewportHeightPx={Math.min(720, previewDims.heightPx)}
              zoom="fit"
              mode="container"
              iframeTitle="Global navigation and chrome preview"
            >
              <WebsiteRenderer
                snapshot={liveSnapshot}
                schoolName={schoolName}
                pageSlug=""
                mode="preview"
                activeBreakpoint={previewDims.breakpoint}
              />
            </ResponsivePreviewViewport>
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}
