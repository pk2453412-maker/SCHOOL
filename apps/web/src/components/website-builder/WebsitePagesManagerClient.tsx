"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  AlertTriangle,
  Archive,
  Compass,
  Copy,
  Edit3,
  ExternalLink,
  Eye,
  EyeOff,
  FilePlus2,
  Home,
  LayoutGrid,
  Link2,
  RotateCcw,
  Search,
  Sparkles,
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
  Textarea,
} from "@arclivo/ui";
import {
  buildComponentThumbnailDataUri,
  normalizePageSlug,
  websitePageTypeRegistry,
  type PageLayoutKey,
  type WebsiteNavigationItem,
  type WebsitePageType,
  type WebsiteSectionConfig,
} from "@arclivo/website-builder";

const PAGE_LAYOUT_OPTIONS: readonly PageLayoutKey[] = [
  "standard",
  "narrow",
  "landing",
  "sidebar",
  "hero-first",
  "grid",
  "editorial",
];

export interface ManagedPageItem {
  id: string;
  slug: string;
  title: string;
  kind: string;
  pageType: string;
  layout: string;
  status: string;
  isSystem?: boolean;
  sortOrder?: number;
  updatedAt?: string | Date;
  seoTitle: string | null;
  seoDescription: string | null;
  content: {
    version: number;
    sections: WebsiteSectionConfig[];
  };
}

function formatShortDate(value?: string | Date): string {
  if (!value) return "Recently";
  const d = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(d.getTime())) return "Recently";
  return d.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
}

export function WebsitePagesManagerClient({
  basePath,
  initialPages,
  initialNavigation,
  maxPages,
}: {
  basePath: "/website" | "/portal/website";
  initialPages: ManagedPageItem[];
  initialNavigation: WebsiteNavigationItem[];
  maxPages: number;
}) {
  const [pages, setPages] = useState<ManagedPageItem[]>(initialPages);
  const [navItems, setNavItems] = useState<WebsiteNavigationItem[]>(initialNavigation);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"active" | "DRAFT" | "PUBLISHED" | "ARCHIVED">("active");

  // Wizard state
  const [wizardOpen, setWizardOpen] = useState(false);
  const [wizardMode, setWizardMode] = useState<"blank" | "template" | "duplicate">("template");
  const [newTitle, setNewTitle] = useState("");
  const [newSlug, setNewSlug] = useState("");
  const [newPageType, setNewPageType] = useState<WebsitePageType>("about");
  const [newLayout, setNewLayout] = useState<PageLayoutKey>("standard");
  const [duplicateSourceId, setDuplicateSourceId] = useState(initialPages[0]?.id ?? "");

  // Quick edit SEO / Rename / Layout
  const [editingPageId, setEditingPageId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editLayout, setEditLayout] = useState<PageLayoutKey>("standard");
  const [editSeoTitle, setEditSeoTitle] = useState("");
  const [editSeoDescription, setEditSeoDescription] = useState("");

  // Slug change dialog state
  const [slugModalPage, setSlugModalPage] = useState<ManagedPageItem | null>(null);
  const [nextSlugInput, setNextSlugInput] = useState("");
  const [createRedirect, setCreateRedirect] = useState(true);
  const [updateNavLinks, setUpdateNavLinks] = useState(true);

  // Permanent delete confirm state
  const [deleteConfirmPage, setDeleteConfirmPage] = useState<ManagedPageItem | null>(null);

  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "success" | "danger" | "info"; text: string } | null>(null);

  const activeCount = pages.filter((p) => p.status !== "ARCHIVED").length;
  const archivedCount = pages.filter((p) => p.status === "ARCHIVED").length;

  const isInNavigation = (slug: string) => {
    const targetHref = slug === "" ? "/" : `/${slug}`;
    return navItems.some(
      (item) =>
        item.enabled !== false &&
        (item.href === targetHref || (item.children ?? []).some((c) => c.enabled !== false && c.href === targetHref)),
    );
  };

  const countInboundReferences = (slug: string) => {
    const href = slug === "" ? "/" : `/${slug}`;
    let navRefs = 0;
    for (const item of navItems) {
      if (item.href === href) navRefs += 1;
      for (const child of item.children ?? []) {
        if (child.href === href) navRefs += 1;
      }
    }
    let sectionRefs = 0;
    for (const p of pages) {
      const json = JSON.stringify(p.content.sections ?? []);
      if (json.includes(`"${href}"`)) {
        sectionRefs += 1;
      }
    }
    return { navRefs, sectionRefs };
  };

  const filteredPages = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return pages.filter((p) => {
      if (statusFilter === "active" && p.status === "ARCHIVED") return false;
      if (statusFilter !== "active" && p.status !== statusFilter) return false;
      if (!q) return true;
      return p.title.toLowerCase().includes(q) || p.slug.toLowerCase().includes(q);
    });
  }, [pages, searchQuery, statusFilter]);

  async function refreshFromApiError(res: Response, fallback: string) {
    const json = (await res.json().catch(() => ({}))) as { error?: { message?: string } };
    throw new Error(json.error?.message ?? fallback);
  }

  async function handleToggleNavVisibility(page: ManagedPageItem) {
    setBusy(true);
    setFeedback(null);
    const targetHref = page.slug === "" ? "/" : `/${page.slug}`;
    const currentlyVisible = isInNavigation(page.slug);
    let nextNav: WebsiteNavigationItem[];

    if (currentlyVisible) {
      nextNav = navItems
        .map((item) => {
          const children = item.children?.filter((c) => c.href !== targetHref);
          if (item.href === targetHref) {
            return { ...item, enabled: false, children };
          }
          return { ...item, children };
        });
    } else {
      const existingHiddenIdx = navItems.findIndex((i) => i.href === targetHref);
      if (existingHiddenIdx !== -1) {
        nextNav = navItems.map((i, idx) => (idx === existingHiddenIdx ? { ...i, enabled: true } : i));
      } else {
        nextNav = [
          ...navItems,
          {
            label: page.kind === "HOME" ? "Home" : page.title,
            href: targetHref,
            kind: page.slug === "admissions" ? "cta" : "internal",
            enabled: true,
            order: navItems.length,
          },
        ];
      }
    }

    try {
      const res = await fetch("/api/v1/school/website/navigation", {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ items: nextNav }),
      });
      if (!res.ok) await refreshFromApiError(res, "Failed to update menu visibility.");
      setNavItems(nextNav);
      setFeedback({
        type: "success",
        text: currentlyVisible
          ? `Hidden "${page.title}" from the main website menu.`
          : `Added "${page.title}" to the main website menu.`,
      });
    } catch (err) {
      setFeedback({ type: "danger", text: err instanceof Error ? err.message : "Update failed." });
    } finally {
      setBusy(false);
    }
  }

  async function handleCreateWizardSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setFeedback(null);
    try {
      if (wizardMode === "duplicate") {
        if (!duplicateSourceId) throw new Error("Choose a source page to duplicate.");
        const res = await fetch("/api/v1/school/website/pages/manage", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ action: "duplicate", pageId: duplicateSourceId }),
        });
        if (!res.ok) await refreshFromApiError(res, "Failed to duplicate page.");
        const json = (await res.json()) as { data?: { page?: ManagedPageItem } };
        if (json.data?.page) {
          setPages((prev) => [...prev, json.data!.page!]);
        }
        setWizardOpen(false);
        setFeedback({ type: "success", text: "Duplicated page into a new editable draft." });
        return;
      }

      const rawSlug =
        newSlug.trim() || normalizePageSlug(newTitle.trim()).slug || `page-${pages.length + 1}`;
      const chosenType: WebsitePageType = wizardMode === "blank" ? "custom" : newPageType;
      const res = await fetch("/api/v1/school/website/pages", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          title: newTitle.trim(),
          slug: rawSlug,
          pageType: chosenType,
          layout: newLayout,
          seedDefaultSections: wizardMode === "template",
          addToNavigation: true,
        }),
      });
      if (!res.ok) await refreshFromApiError(res, "Failed to create page.");
      const json = (await res.json()) as { data?: ManagedPageItem };
      if (json.data) {
        setPages((prev) => [...prev, json.data!]);
      }
      setNewTitle("");
      setNewSlug("");
      setWizardOpen(false);
      setFeedback({ type: "success", text: `Created page "${newTitle.trim()}" in draft.` });
    } catch (err) {
      setFeedback({ type: "danger", text: err instanceof Error ? err.message : "Failed to create page." });
    } finally {
      setBusy(false);
    }
  }

  async function handleSaveQuickEdit(page: ManagedPageItem) {
    setBusy(true);
    setFeedback(null);
    try {
      const res = await fetch(`/api/v1/school/website/pages/${page.id}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          title: editTitle.trim() || page.title,
          layout: editLayout,
          seoTitle: editSeoTitle.trim() || null,
          seoDescription: editSeoDescription.trim() || null,
          sections: page.content.sections,
        }),
      });
      if (!res.ok) await refreshFromApiError(res, "Failed to save page changes.");
      setPages((prev) =>
        prev.map((row) =>
          row.id === page.id
            ? {
                ...row,
                title: editTitle.trim() || row.title,
                layout: editLayout,
                seoTitle: editSeoTitle.trim() || null,
                seoDescription: editSeoDescription.trim() || null,
                updatedAt: new Date().toISOString(),
              }
            : row,
        ),
      );
      setEditingPageId(null);
      setFeedback({ type: "success", text: `Saved details for "${editTitle.trim() || page.title}".` });
    } catch (err) {
      setFeedback({ type: "danger", text: err instanceof Error ? err.message : "Save failed." });
    } finally {
      setBusy(false);
    }
  }

  async function handleManageAction(
    body: Record<string, unknown>,
    onSuccess: (data: Record<string, unknown>) => void,
    errorFallback: string,
  ) {
    setBusy(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/v1/school/website/pages/manage", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!res.ok) await refreshFromApiError(res, errorFallback);
      const json = (await res.json()) as { data?: Record<string, unknown> };
      onSuccess(json.data ?? {});
    } catch (err) {
      setFeedback({ type: "danger", text: err instanceof Error ? err.message : errorFallback });
    } finally {
      setBusy(false);
    }
  }

  async function handleArchive(page: ManagedPageItem) {
    setBusy(true);
    setFeedback(null);
    try {
      const res = await fetch(`/api/v1/website-builder/pages/${page.id}/archive`, {
        method: "POST",
      });
      if (!res.ok) await refreshFromApiError(res, "Failed to archive page.");
      setPages((prev) => prev.map((p) => (p.id === page.id ? { ...p, status: "ARCHIVED" } : p)));
      setFeedback({ type: "success", text: `Archived "${page.title}". You can restore it anytime from the Archived filter.` });
    } catch (err) {
      setFeedback({ type: "danger", text: err instanceof Error ? err.message : "Archive failed." });
    } finally {
      setBusy(false);
    }
  }

  const startQuickEdit = (page: ManagedPageItem) => {
    setEditingPageId(editingPageId === page.id ? null : page.id);
    setEditTitle(page.title);
    setEditLayout((page.layout as PageLayoutKey) || "standard");
    setEditSeoTitle(page.seoTitle ?? "");
    setEditSeoDescription(page.seoDescription ?? "");
  };

  return (
    <div className="space-y-6">
      {feedback ? (
        <InlineAlert
          variant={feedback.type}
          title={feedback.type === "success" ? "Updated" : "Action notice"}
          description={feedback.text}
        />
      ) : null}

      {/* Top Controls Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
            <Input
              placeholder="Filter pages by title or /slug..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-64 pl-8"
              data-testid="pages-search-input"
            />
          </div>

          <div className="inline-flex rounded-lg border border-border bg-background p-0.5 text-xs">
            {(
              [
                { id: "active", label: `Active (${activeCount})` },
                { id: "DRAFT", label: "Draft" },
                { id: "PUBLISHED", label: "Published" },
                { id: "ARCHIVED", label: `Archived (${archivedCount})` },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStatusFilter(tab.id)}
                className={`rounded-md px-2.5 py-1.5 font-medium transition-colors ${
                  statusFilter === tab.id ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href={`${basePath}/navigation`}
            className="inline-flex h-9 items-center gap-1.5 rounded-md border border-border bg-background px-3 text-xs font-medium hover:bg-muted"
          >
            <Compass size={14} aria-hidden="true" />
            Reorder &amp; Header/Footer Builder
          </Link>
          <Button
            type="button"
            onClick={() => setWizardOpen((v) => !v)}
            disabled={activeCount >= maxPages}
            data-testid="open-page-wizard-btn"
          >
            <FilePlus2 size={14} className="mr-1.5" aria-hidden="true" />
            Create Page ({activeCount}/{maxPages})
          </Button>
        </div>
      </div>

      {/* Guided Page Creation Wizard */}
      {wizardOpen ? (
        <Card className="border-primary/40 bg-primary/5" data-testid="page-creation-wizard">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Sparkles size={16} className="text-primary" aria-hidden="true" />
              Page Creation Wizard
            </CardTitle>
            <p className="text-xs text-muted-foreground">
              Start from a blank canvas, a ready-to-edit school page template, or duplicate an existing page.
            </p>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleCreateWizardSubmit} className="space-y-4">
              <div className="grid gap-2 sm:grid-cols-3">
                {[
                  { id: "template" as const, title: "School Page Template", desc: "Pre-filled with matching school sections" },
                  { id: "blank" as const, title: "Blank Page", desc: "Clean empty page ready for custom sections" },
                  { id: "duplicate" as const, title: "Duplicate Existing", desc: "Clone an existing page and its layout" },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setWizardMode(opt.id)}
                    className={`rounded-lg border p-3 text-left transition-colors ${
                      wizardMode === opt.id ? "border-primary bg-background shadow-sm" : "border-border bg-background/60 hover:bg-background"
                    }`}
                  >
                    <div className="text-sm font-semibold">{opt.title}</div>
                    <div className="mt-0.5 text-xs text-muted-foreground">{opt.desc}</div>
                  </button>
                ))}
              </div>

              {wizardMode === "duplicate" ? (
                <div className="space-y-1.5 max-w-md">
                  <Label htmlFor="wizard-dup-source">Source page to clone</Label>
                  <NativeSelect
                    id="wizard-dup-source"
                    value={duplicateSourceId}
                    onChange={(e) => setDuplicateSourceId(e.target.value)}
                  >
                    {pages.filter((p) => p.status !== "ARCHIVED").map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.title} ({p.slug ? `/${p.slug}` : "/"}) — {p.content.sections.length} sections
                      </option>
                    ))}
                  </NativeSelect>
                </div>
              ) : (
                <div className="grid gap-3 md:grid-cols-4">
                  <div className="space-y-1">
                    <Label htmlFor="wizard-page-title">Page Title</Label>
                    <Input
                      id="wizard-page-title"
                      required
                      placeholder="e.g., Library & Resource Wing"
                      value={newTitle}
                      onChange={(e) => {
                        setNewTitle(e.target.value);
                        if (!newSlug) {
                          // allow auto-preview
                        }
                      }}
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="wizard-page-slug">URL Slug</Label>
                    <Input
                      id="wizard-page-slug"
                      placeholder={normalizePageSlug(newTitle).slug || "library"}
                      value={newSlug}
                      onChange={(e) => setNewSlug(e.target.value)}
                    />
                  </div>
                  {wizardMode === "template" ? (
                    <div className="space-y-1">
                      <Label htmlFor="wizard-page-type">Starter Template Type</Label>
                      <NativeSelect
                        id="wizard-page-type"
                        value={newPageType}
                        onChange={(e) => {
                          const t = e.target.value as WebsitePageType;
                          setNewPageType(t);
                          const def = websitePageTypeRegistry.find((r) => r.type === t);
                          if (def) setNewLayout(def.defaultLayout);
                        }}
                      >
                        {websitePageTypeRegistry
                          .filter((r) => r.type !== "home")
                          .map((r) => (
                            <option key={r.type} value={r.type}>
                              {r.defaultTitle}
                            </option>
                          ))}
                      </NativeSelect>
                    </div>
                  ) : null}
                  <div className="space-y-1">
                    <Label htmlFor="wizard-page-layout">Page Width Layout</Label>
                    <NativeSelect
                      id="wizard-page-layout"
                      value={newLayout}
                      onChange={(e) => setNewLayout(e.target.value as PageLayoutKey)}
                    >
                      {PAGE_LAYOUT_OPTIONS.map((layout) => (
                        <option key={layout} value={layout}>
                          {layout}
                        </option>
                      ))}
                    </NativeSelect>
                  </div>
                </div>
              )}

              <div className="flex flex-wrap gap-2">
                <Button type="submit" disabled={busy}>
                  {busy ? "Creating..." : wizardMode === "duplicate" ? "Duplicate Page Now" : "Create Draft Page"}
                </Button>
                <Button type="button" variant="outline" onClick={() => setWizardOpen(false)}>
                  Cancel
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      ) : null}

      {/* Pages Cards Grid */}
      <div className="grid gap-4 md:grid-cols-2">
        {filteredPages.map((page) => {
          const firstSectionKey = page.content.sections?.[0]?.component ?? page.content.sections?.[0]?.componentId ?? "hero.split-image";
          const thumbUri = buildComponentThumbnailDataUri({
            componentKey: firstSectionKey,
            category: "template",
          });
          const seoComplete = Boolean(page.seoTitle?.trim() && page.seoDescription?.trim());
          const inNav = isInNavigation(page.slug);
          const isEditing = editingPageId === page.id;

          return (
            <Card key={page.id} className="overflow-hidden" data-testid={`managed-page-card-${page.slug || "home"}`}>
              <CardHeader className="pb-3">
                <div className="flex items-start gap-3">
                  <img
                    src={thumbUri}
                    alt=""
                    className="h-14 w-24 shrink-0 rounded-md border border-border object-cover bg-slate-50"
                  />
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <CardTitle className="text-base truncate">{page.title}</CardTitle>
                      {page.kind === "HOME" ? (
                        <Badge variant="default" className="gap-1">
                          <Home size={11} aria-hidden="true" />
                          Homepage
                        </Badge>
                      ) : null}
                      <Badge
                        variant={
                          page.status === "PUBLISHED"
                            ? "success"
                            : page.status === "ARCHIVED"
                              ? "warning"
                              : "outline"
                        }
                      >
                        {page.status}
                      </Badge>
                    </div>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                      <span className="font-mono text-foreground">{page.slug ? `/${page.slug}` : "/"}</span>
                      <span>{page.content.sections.length} sections</span>
                      <span>Edited {formatShortDate(page.updatedAt)}</span>
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-1.5 pt-2">
                  <Badge variant={seoComplete ? "success" : "warning"}>
                    SEO: {seoComplete ? "Configured" : "Needs Title/Meta"}
                  </Badge>
                  <button
                    type="button"
                    disabled={busy || page.status === "ARCHIVED"}
                    onClick={() => handleToggleNavVisibility(page)}
                    className="inline-flex items-center gap-1 rounded-full border border-border px-2 py-0.5 text-[11px] font-medium hover:bg-muted"
                    title="Click to show or hide in main menu"
                  >
                    {inNav ? <Eye size={11} className="text-emerald-600" aria-hidden="true" /> : <EyeOff size={11} className="text-muted-foreground" aria-hidden="true" />}
                    {inNav ? "In Main Menu" : "Hidden from Menu"}
                  </button>
                  <span className="text-[11px] text-muted-foreground">Layout: {page.layout}</span>
                </div>
              </CardHeader>

              <CardContent className="space-y-3 border-t border-border/70 bg-muted/20 pt-3">
                <div className="flex flex-wrap items-center gap-1.5">
                  {page.status !== "ARCHIVED" ? (
                    <>
                      <Link
                        href={`${basePath}/builder/${page.id}`}
                        className="inline-flex h-8 items-center gap-1 rounded-md bg-primary px-2.5 text-xs font-medium text-primary-foreground hover:opacity-95"
                      >
                        <LayoutGrid size={12} aria-hidden="true" />
                        Edit in Visual Builder
                      </Link>
                      <Link
                        href={`${basePath}/preview?page=${encodeURIComponent(page.slug || "")}`}
                        className="inline-flex h-8 items-center gap-1 rounded-md border border-border bg-background px-2.5 text-xs font-medium hover:bg-muted"
                      >
                        <ExternalLink size={12} aria-hidden="true" />
                        Preview
                      </Link>
                      <Button type="button" size="sm" variant="outline" onClick={() => startQuickEdit(page)}>
                        <Edit3 size={12} className="mr-1" aria-hidden="true" />
                        Rename &amp; SEO
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={busy || activeCount >= maxPages}
                        onClick={() =>
                          handleManageAction(
                            { action: "duplicate", pageId: page.id },
                            (d) => {
                              if (d.page) setPages((prev) => [...prev, d.page as ManagedPageItem]);
                              setFeedback({ type: "success", text: `Duplicated "${page.title}".` });
                            },
                            "Failed to duplicate page.",
                          )
                        }
                      >
                        <Copy size={12} className="mr-1" aria-hidden="true" />
                        Duplicate
                      </Button>
                      {page.kind !== "HOME" && !page.isSystem ? (
                        <>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => {
                              setSlugModalPage(page);
                              setNextSlugInput(page.slug);
                            }}
                          >
                            <Link2 size={12} className="mr-1" aria-hidden="true" />
                            Change URL
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            disabled={busy}
                            onClick={() =>
                              handleManageAction(
                                { action: "set-homepage", pageId: page.id },
                                () => {
                                  setPages((prev) =>
                                    prev.map((row) => {
                                      if (row.id === page.id) return { ...row, kind: "HOME", slug: "" };
                                      if (row.kind === "HOME") return { ...row, kind: "STANDARD", slug: row.slug || "previous-home" };
                                      return row;
                                    }),
                                  );
                                  setFeedback({ type: "success", text: `Promoted "${page.title}" as school Homepage.` });
                                },
                                "Failed to set homepage.",
                              )
                            }
                          >
                            <Home size={12} className="mr-1" aria-hidden="true" />
                            Set Homepage
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            disabled={busy}
                            onClick={() => handleArchive(page)}
                          >
                            <Archive size={12} className="mr-1" aria-hidden="true" />
                            Archive
                          </Button>
                        </>
                      ) : null}
                    </>
                  ) : (
                    <>
                      <Button
                        type="button"
                        size="sm"
                        disabled={busy}
                        onClick={() =>
                          handleManageAction(
                            { action: "restore", pageId: page.id },
                            () => {
                              setPages((prev) =>
                                prev.map((row) => (row.id === page.id ? { ...row, status: "DRAFT" } : row)),
                              );
                              setFeedback({ type: "success", text: `Restored "${page.title}" back to Active Drafts.` });
                            },
                            "Failed to restore page.",
                          )
                        }
                      >
                        <RotateCcw size={12} className="mr-1" aria-hidden="true" />
                        Restore Page
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => setDeleteConfirmPage(page)}
                      >
                        <Trash2 size={12} className="mr-1 text-destructive" aria-hidden="true" />
                        Delete Permanently
                      </Button>
                    </>
                  )}
                </div>

                {isEditing ? (
                  <div className="space-y-3 rounded-lg border border-border bg-background p-3">
                    <div className="grid gap-3 sm:grid-cols-2">
                      <div className="space-y-1">
                        <Label>Page Title</Label>
                        <Input value={editTitle} onChange={(e) => setEditTitle(e.target.value)} />
                      </div>
                      <div className="space-y-1">
                        <Label>Layout Preset</Label>
                        <NativeSelect
                          value={editLayout}
                          onChange={(e) => setEditLayout(e.target.value as PageLayoutKey)}
                        >
                          {PAGE_LAYOUT_OPTIONS.map((l) => (
                            <option key={l} value={l}>{l}</option>
                          ))}
                        </NativeSelect>
                      </div>
                    </div>
                    <div className="space-y-1">
                      <Label>SEO Page Title</Label>
                      <Input value={editSeoTitle} onChange={(e) => setEditSeoTitle(e.target.value)} maxLength={160} />
                    </div>
                    <div className="space-y-1">
                      <Label>SEO Meta Description</Label>
                      <Textarea
                        rows={2}
                        value={editSeoDescription}
                        onChange={(e) => setEditSeoDescription(e.target.value)}
                        maxLength={320}
                      />
                    </div>
                    <div className="flex gap-2">
                      <Button type="button" size="sm" disabled={busy} onClick={() => handleSaveQuickEdit(page)}>
                        Save Page Info
                      </Button>
                      <Button type="button" size="sm" variant="outline" onClick={() => setEditingPageId(null)}>
                        Cancel
                      </Button>
                    </div>
                  </div>
                ) : null}
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Slug Change + Broken Link Protection Modal */}
      {slugModalPage ? (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/50 p-4" role="dialog" aria-modal="true" aria-label="Change page URL slug">
          <Card className="w-full max-w-lg">
            <CardHeader>
              <CardTitle className="text-base">Change Page URL: {slugModalPage.title}</CardTitle>
              <p className="text-xs text-muted-foreground">
                Current URL: <code className="font-mono">/{slugModalPage.slug}</code>
              </p>
            </CardHeader>
            <CardContent className="space-y-4">
              {(() => {
                const refs = countInboundReferences(slugModalPage.slug);
                return refs.navRefs > 0 || refs.sectionRefs > 0 || slugModalPage.status === "PUBLISHED" ? (
                  <div className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs text-amber-950 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200 flex gap-2">
                    <AlertTriangle size={16} className="shrink-0 text-amber-600" aria-hidden="true" />
                    <div className="space-y-1">
                      <div className="font-semibold">Broken-Link &amp; Published URL Protection</div>
                      <p>
                        Detected {refs.navRefs} menu link(s) and {refs.sectionRefs} page reference(s) pointing to{" "}
                        <code>/{slugModalPage.slug}</code>. Keep redirect enabled so shared links and bookmarks keep working.
                      </p>
                    </div>
                  </div>
                ) : null;
              })()}

              <div className="space-y-1.5">
                <Label htmlFor="rename-slug-input">New URL Slug</Label>
                <Input
                  id="rename-slug-input"
                  value={nextSlugInput}
                  onChange={(e) => setNextSlugInput(e.target.value)}
                  placeholder="admissions-overview"
                />
              </div>

              <div className="space-y-2 text-xs">
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    className="h-4 w-4 rounded border-border accent-primary"
                    checked={createRedirect}
                    onChange={(e) => setCreateRedirect(e.target.checked)}
                  />
                  Create automatic 301 redirect from <code>/{slugModalPage.slug}</code> to new URL
                </label>
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    className="h-4 w-4 rounded border-border accent-primary"
                    checked={updateNavLinks}
                    onChange={(e) => setUpdateNavLinks(e.target.checked)}
                  />
                  Automatically update matching main navigation links
                </label>
              </div>

              <div className="flex justify-end gap-2">
                <Button type="button" variant="outline" onClick={() => setSlugModalPage(null)}>
                  Cancel
                </Button>
                <Button
                  type="button"
                  disabled={busy || !nextSlugInput.trim()}
                  onClick={() =>
                    handleManageAction(
                      {
                        action: "rename-slug",
                        pageId: slugModalPage.id,
                        newSlug: nextSlugInput.trim(),
                        createRedirect,
                        updateNavigationLinks: updateNavLinks,
                      },
                      (d) => {
                        const finalSlug = String(d.newSlug ?? nextSlugInput.trim());
                        setPages((prev) =>
                          prev.map((row) => (row.id === slugModalPage.id ? { ...row, slug: finalSlug } : row)),
                        );
                        setSlugModalPage(null);
                        setFeedback({
                          type: "success",
                          text: `Updated URL to /${finalSlug}${d.redirectCreated ? " with 301 redirect." : "."}`,
                        });
                      },
                      "Failed to update slug.",
                    )
                  }
                >
                  Save URL &amp; Redirect
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      ) : null}

      {/* Explicit Delete Confirmation Modal */}
      {deleteConfirmPage ? (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/50 p-4" role="dialog" aria-modal="true" aria-label="Confirm permanent page deletion">
          <Card className="w-full max-w-md border-destructive/50">
            <CardHeader>
              <CardTitle className="text-base text-destructive">Delete Archived Page Permanently?</CardTitle>
              <p className="text-xs text-muted-foreground">
                &ldquo;{deleteConfirmPage.title}&rdquo; (/{deleteConfirmPage.slug}) and its draft revision history will
                be permanently removed.
              </p>
            </CardHeader>
            <CardContent className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setDeleteConfirmPage(null)}>
                Cancel
              </Button>
              <Button
                type="button"
                variant="destructive"
                disabled={busy}
                onClick={() =>
                  handleManageAction(
                    { action: "delete", pageId: deleteConfirmPage.id, confirmPermanent: true },
                    () => {
                      setPages((prev) => prev.filter((row) => row.id !== deleteConfirmPage.id));
                      setDeleteConfirmPage(null);
                      setFeedback({ type: "success", text: `Deleted page "${deleteConfirmPage.title}".` });
                    },
                    "Failed to delete page.",
                  )
                }
              >
                Delete Forever
              </Button>
            </CardContent>
          </Card>
        </div>
      ) : null}
    </div>
  );
}
