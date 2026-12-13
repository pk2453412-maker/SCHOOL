"use client";

import { useState } from "react";
import { FileImage, Plus, ShieldCheck, Trash2 } from "lucide-react";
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
} from "@arclivo/ui";
import {
  pageLayoutDefinitions,
  type PageLayoutKey,
  type WebsiteNavigationItem,
  type WebsiteSectionConfig,
} from "@arclivo/website-builder";

export interface WebsitePageItem {
  id: string;
  slug: string;
  title: string;
  kind: string;
  pageType: string;
  layout: string;
  status: string;
  seoTitle: string | null;
  seoDescription: string | null;
  content: {
    version: number;
    sections: WebsiteSectionConfig[];
  };
}

export interface WebsiteMediaAssetItem {
  id: string;
  assetId: string;
  filename: string;
  mimeType: string;
  sizeBytes: string;
  category: string;
  usageKind: string;
  approvedForPublic: boolean;
  consentStatus: string;
  altText: string | null;
  publicUrl: string | null;
}

export interface WebsitePagesWorkbenchProps {
  initialPages: WebsitePageItem[];
  initialNavigation: WebsiteNavigationItem[];
  initialMedia: WebsiteMediaAssetItem[];
  maxPages: number | null;
}

export function WebsitePagesWorkbench({
  initialPages,
  initialNavigation,
  initialMedia,
  maxPages,
}: WebsitePagesWorkbenchProps) {
  const [pages, setPages] = useState<WebsitePageItem[]>(initialPages);
  const [selectedPageId, setSelectedPageId] = useState<string>(initialPages[0]?.id ?? "");
  const [navItems, setNavItems] = useState<WebsiteNavigationItem[]>(initialNavigation);
  const [media, setMedia] = useState<WebsiteMediaAssetItem[]>(initialMedia);

  const selectedPage = pages.find((p) => p.id === selectedPageId) ?? pages[0] ?? null;

  const [newPageTitle, setNewPageTitle] = useState("");
  const [newPageSlug, setNewPageSlug] = useState("");
  const [newPageLayout, setNewPageLayout] = useState<PageLayoutKey>("standard");

  const [uploadAlt, setUploadAlt] = useState("");
  const [uploadCategory, setUploadCategory] = useState<"website" | "gallery" | "banners" | "branding">("website");
  const [uploadConsent, setUploadConsent] = useState<"NOT_REQUIRED" | "PENDING" | "VERIFIED">("NOT_REQUIRED");

  const [busy, setBusy] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    variant: "success" | "destructive" | "info";
    title: string;
    description: string;
  } | null>(null);

  async function handleSaveSelectedPage(updates: {
    title?: string;
    layout?: PageLayoutKey;
    seoTitle?: string | null;
    seoDescription?: string | null;
    sections?: WebsiteSectionConfig[];
  }) {
    if (!selectedPage) return;
    setBusy("page");
    setFeedback(null);
    try {
      const response = await fetch(`/api/v1/school/website/pages/${selectedPage.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...(updates.title !== undefined ? { title: updates.title } : {}),
          ...(updates.layout !== undefined ? { layout: updates.layout } : {}),
          ...(updates.seoTitle !== undefined ? { seoTitle: updates.seoTitle } : {}),
          ...(updates.seoDescription !== undefined
            ? { seoDescription: updates.seoDescription }
            : {}),
          ...(updates.sections !== undefined
            ? { content: { version: 1, sections: updates.sections } }
            : {}),
        }),
      });
      const json = (await response.json()) as {
        data?: WebsitePageItem;
        error?: { message?: string };
      };
      if (!response.ok || !json.data) {
        setFeedback({
          variant: "destructive",
          title: "Page update failed",
          description: json.error?.message ?? "Unable to update website page.",
        });
        return;
      }
      setPages((prev) => prev.map((p) => (p.id === selectedPage.id ? json.data! : p)));
      setFeedback({
        variant: "success",
        title: "Draft page saved",
        description: `Saved draft changes to ${selectedPage.title} and recorded a revision snapshot.`,
      });
    } catch {
      setFeedback({
        variant: "destructive",
        title: "Network error",
        description: "Unable to reach the server while saving page.",
      });
    } finally {
      setBusy(null);
    }
  }

  async function handleCreatePage() {
    if (!newPageTitle.trim() || !newPageSlug.trim()) return;
    setBusy("create-page");
    setFeedback(null);
    try {
      const response = await fetch("/api/v1/school/website/pages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: newPageTitle.trim(),
          slug: newPageSlug.trim(),
          layout: newPageLayout,
          pageType: "custom",
        }),
      });
      const json = (await response.json()) as {
        data?: WebsitePageItem;
        error?: { message?: string };
      };
      if (!response.ok || !json.data) {
        setFeedback({
          variant: "destructive",
          title: "Create page rejected",
          description: json.error?.message ?? "Unable to create page.",
        });
        return;
      }
      setPages((prev) => [...prev, json.data!]);
      setSelectedPageId(json.data.id);
      setNewPageTitle("");
      setNewPageSlug("");
      setFeedback({
        variant: "success",
        title: "Draft page created",
        description: `Created "${json.data.title}" (${json.data.slug}). Create and publish a release when ready to go live.`,
      });
    } catch {
      setFeedback({
        variant: "destructive",
        title: "Network error",
        description: "Unable to create website page.",
      });
    } finally {
      setBusy(null);
    }
  }

  async function handleSaveNavigation() {
    setBusy("navigation");
    setFeedback(null);
    try {
      const response = await fetch("/api/v1/school/website/navigation", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ menuKey: "main", items: navItems }),
      });
      const json = (await response.json()) as { error?: { message?: string } };
      if (!response.ok) {
        setFeedback({
          variant: "destructive",
          title: "Navigation update failed",
          description: json.error?.message ?? "Navigation links must start with / or https://.",
        });
        return;
      }
      setFeedback({
        variant: "success",
        title: "Navigation saved",
        description: "Main website navigation links updated in draft.",
      });
    } catch {
      setFeedback({
        variant: "destructive",
        title: "Network error",
        description: "Unable to save navigation.",
      });
    } finally {
      setBusy(null);
    }
  }

  async function handleUploadMedia(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const formData = new FormData(formElement);
    formData.set("category", uploadCategory);
    formData.set("altText", uploadAlt);
    formData.set("consentStatus", uploadConsent);
    formData.set(
      "approvedForPublic",
      uploadConsent === "NOT_REQUIRED" || uploadConsent === "VERIFIED" ? "true" : "false",
    );

    setBusy("upload");
    setFeedback(null);
    try {
      const response = await fetch("/api/v1/school/website/media", {
        method: "POST",
        body: formData,
      });
      const json = (await response.json()) as {
        data?: WebsiteMediaAssetItem;
        error?: { message?: string };
      };
      if (!response.ok || !json.data) {
        setFeedback({
          variant: "destructive",
          title: "Upload failed",
          description: json.error?.message ?? "Unable to upload website media asset.",
        });
        return;
      }
      setMedia((prev) => [json.data!, ...prev]);
      formElement.reset();
      setUploadAlt("");
      setFeedback({
        variant: "success",
        title: "Media uploaded to VPS storage",
        description: `Stored ${json.data.filename} securely. Asset ID: ${json.data.assetId}`,
      });
    } catch {
      setFeedback({
        variant: "destructive",
        title: "Upload error",
        description: "Unable to upload file to server.",
      });
    } finally {
      setBusy(null);
    }
  }

  async function handleToggleMediaApproval(item: WebsiteMediaAssetItem) {
    const nextApproved = !item.approvedForPublic;
    const consentStatus =
      nextApproved && item.consentStatus === "PENDING" ? "VERIFIED" : item.consentStatus;
    setBusy(`approve-${item.assetId}`);
    setFeedback(null);
    try {
      const response = await fetch(`/api/v1/school/website/media/${item.assetId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          approvedForPublic: nextApproved,
          consentStatus,
        }),
      });
      const json = (await response.json()) as { error?: { message?: string } };
      if (!response.ok) {
        setFeedback({
          variant: "destructive",
          title: "Media status update failed",
          description: json.error?.message ?? "Unable to update public approval.",
        });
        return;
      }
      setMedia((prev) =>
        prev.map((m) =>
          m.assetId === item.assetId
            ? {
                ...m,
                approvedForPublic: nextApproved,
                consentStatus,
              }
            : m,
        ),
      );
      setFeedback({
        variant: "success",
        title: nextApproved ? "Media approved for public display" : "Media unpublished",
        description: `${item.filename} updated.`,
      });
    } finally {
      setBusy(null);
    }
  }

  async function handleDeleteMedia(item: WebsiteMediaAssetItem) {
    setBusy(`delete-${item.assetId}`);
    setFeedback(null);
    try {
      const response = await fetch(`/api/v1/school/website/media/${item.assetId}`, {
        method: "DELETE",
      });
      const json = (await response.json()) as { error?: { message?: string } };
      if (!response.ok) {
        setFeedback({
          variant: "destructive",
          title: "Cannot delete media asset",
          description: json.error?.message ?? "Asset could not be removed.",
        });
        return;
      }
      setMedia((prev) => prev.filter((m) => m.assetId !== item.assetId));
      setFeedback({
        variant: "success",
        title: "Media removed",
        description: `${item.filename} removed cleanly.`,
      });
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="space-y-6">
      {feedback ? (
        <InlineAlert
          variant={feedback.variant}
          title={feedback.title}
          description={feedback.description}
        />
      ) : null}

      <Tabs defaultValue="pages">
        <TabsList>
          <TabsTrigger value="pages">
            Pages ({pages.length}
            {maxPages !== null ? ` / ${maxPages}` : ""})
          </TabsTrigger>
          <TabsTrigger value="navigation">Navigation ({navItems.length})</TabsTrigger>
          <TabsTrigger value="media">Public Media ({media.length})</TabsTrigger>
        </TabsList>

        <TabsContent value="pages" className="space-y-4 pt-3">
          <div className="grid gap-4 lg:grid-cols-3">
            <Card>
              <CardHeader>
                <CardTitle>Site Pages</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                {pages.map((page) => {
                  const active = page.id === selectedPage?.id;
                  return (
                    <button
                      key={page.id}
                      type="button"
                      onClick={() => setSelectedPageId(page.id)}
                      className={`flex w-full items-center justify-between rounded-lg border px-3 py-2.5 text-left text-sm transition-colors ${
                        active
                          ? "border-primary bg-primary/5 font-medium"
                          : "border-border hover:bg-muted/50"
                      }`}
                    >
                      <div>
                        <p>{page.title}</p>
                        <p className="text-xs text-muted-foreground">
                          {page.slug === "" || page.slug === "/" ? "/" : `/${page.slug}`} · {page.layout}
                        </p>
                      </div>
                      <Badge variant={page.status === "PUBLISHED" ? "success" : "secondary"}>
                        {page.status}
                      </Badge>
                    </button>
                  );
                })}

                <div className="mt-4 space-y-2 border-t border-border pt-4">
                  <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Add New Page
                  </p>
                  <Input
                    placeholder="Page title (e.g. Disclosures)"
                    value={newPageTitle}
                    onChange={(e) => setNewPageTitle(e.target.value)}
                  />
                  <Input
                    placeholder="Slug (e.g. disclosures)"
                    value={newPageSlug}
                    onChange={(e) => setNewPageSlug(e.target.value)}
                  />
                  <NativeSelect
                    value={newPageLayout}
                    onChange={(e) => setNewPageLayout(e.target.value as PageLayoutKey)}
                  >
                    {Object.values(pageLayoutDefinitions).map((layout) => (
                      <option key={layout.key} value={layout.key}>
                        {layout.label}
                      </option>
                    ))}
                  </NativeSelect>
                  <Button
                    type="button"
                    size="sm"
                    disabled={busy !== null}
                    onClick={handleCreatePage}
                  >
                    <Plus aria-hidden="true" size={14} /> Create draft page
                  </Button>
                </div>
              </CardContent>
            </Card>

            {selectedPage ? (
              <Card className="lg:col-span-2">
                <CardHeader className="flex-row items-center justify-between">
                  <div>
                    <CardTitle>{selectedPage.title}</CardTitle>
                    <p className="mt-1 text-xs text-muted-foreground">
                      Page type: {selectedPage.pageType} · Sections: {selectedPage.content.sections.length}
                    </p>
                  </div>
                  <Badge variant="outline">{selectedPage.status}</Badge>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <Label htmlFor="page-title-input">Page Title</Label>
                      <Input
                        id="page-title-input"
                        value={selectedPage.title}
                        onChange={(e) =>
                          setPages((prev) =>
                            prev.map((p) =>
                              p.id === selectedPage.id ? { ...p, title: e.target.value } : p,
                            ),
                          )
                        }
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="page-layout-select">Page Layout</Label>
                      <NativeSelect
                        id="page-layout-select"
                        value={selectedPage.layout}
                        onChange={(e) =>
                          setPages((prev) =>
                            prev.map((p) =>
                              p.id === selectedPage.id ? { ...p, layout: e.target.value } : p,
                            ),
                          )
                        }
                      >
                        {Object.values(pageLayoutDefinitions).map((layout) => (
                          <option key={layout.key} value={layout.key}>
                            {layout.label} — {layout.description}
                          </option>
                        ))}
                      </NativeSelect>
                    </div>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <Label htmlFor="page-seo-title">SEO Title</Label>
                      <Input
                        id="page-seo-title"
                        value={selectedPage.seoTitle ?? ""}
                        onChange={(e) =>
                          setPages((prev) =>
                            prev.map((p) =>
                              p.id === selectedPage.id
                                ? { ...p, seoTitle: e.target.value || null }
                                : p,
                            ),
                          )
                        }
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="page-seo-desc">Meta Description</Label>
                      <Input
                        id="page-seo-desc"
                        value={selectedPage.seoDescription ?? ""}
                        onChange={(e) =>
                          setPages((prev) =>
                            prev.map((p) =>
                              p.id === selectedPage.id
                                ? { ...p, seoDescription: e.target.value || null }
                                : p,
                            ),
                          )
                        }
                      />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <p className="text-sm font-medium">Configured Sections</p>
                    {selectedPage.content.sections.map((section, idx) => {
                      const componentKey = section.component ?? section.componentId ?? "rich-text";
                      const enabled = section.enabled !== false;
                      return (
                        <div
                          key={section.id}
                          className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border px-3 py-2 text-sm"
                        >
                          <div>
                            <span className="font-medium">
                              #{idx + 1} · {componentKey}
                            </span>
                            <span className="ml-2 text-xs text-muted-foreground">
                              v{section.version ?? 1}
                            </span>
                          </div>
                          <Button
                            type="button"
                            size="sm"
                            variant={enabled ? "outline" : "secondary"}
                            onClick={() => {
                              const nextSections = selectedPage.content.sections.map((s) =>
                                s.id === section.id ? { ...s, enabled: !enabled } : s,
                              );
                              setPages((prev) =>
                                prev.map((p) =>
                                  p.id === selectedPage.id
                                    ? { ...p, content: { ...p.content, sections: nextSections } }
                                    : p,
                                ),
                              );
                            }}
                          >
                            {enabled ? "Enabled (Hide)" : "Hidden (Enable)"}
                          </Button>
                        </div>
                      );
                    })}
                  </div>

                  <Button
                    type="button"
                    disabled={busy !== null}
                    onClick={() =>
                      handleSaveSelectedPage({
                        title: selectedPage.title,
                        layout: selectedPage.layout as PageLayoutKey,
                        seoTitle: selectedPage.seoTitle,
                        seoDescription: selectedPage.seoDescription,
                        sections: selectedPage.content.sections,
                      })
                    }
                  >
                    {busy === "page" ? "Saving..." : "Save page changes"}
                  </Button>
                </CardContent>
              </Card>
            ) : null}
          </div>
        </TabsContent>

        <TabsContent value="navigation" className="space-y-4 pt-3">
          <Card>
            <CardHeader className="flex-row items-center justify-between">
              <CardTitle>Main Header Navigation Links</CardTitle>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() =>
                  setNavItems((prev) => [
                    ...prev,
                    { label: "New Link", href: "/about", kind: "internal", enabled: true },
                  ])
                }
              >
                <Plus aria-hidden="true" size={14} /> Add Link
              </Button>
            </CardHeader>
            <CardContent className="space-y-3">
              {navItems.map((item, idx) => (
                <div
                  key={`${item.href}-${idx}`}
                  className="grid gap-2 rounded-lg border border-border p-3 sm:grid-cols-4"
                >
                  <Input
                    value={item.label}
                    onChange={(e) =>
                      setNavItems((prev) =>
                        prev.map((entry, i) =>
                          i === idx ? { ...entry, label: e.target.value } : entry,
                        ),
                      )
                    }
                    placeholder="Menu label"
                  />
                  <Input
                    value={item.href}
                    onChange={(e) =>
                      setNavItems((prev) =>
                        prev.map((entry, i) =>
                          i === idx ? { ...entry, href: e.target.value } : entry,
                        ),
                      )
                    }
                    placeholder="/about or https://..."
                  />
                  <NativeSelect
                    value={item.kind ?? "internal"}
                    onChange={(e) =>
                      setNavItems((prev) =>
                        prev.map((entry, i) =>
                          i === idx
                            ? {
                                ...entry,
                                kind: e.target.value as WebsiteNavigationItem["kind"],
                              }
                            : entry,
                        ),
                      )
                    }
                  >
                    <option value="internal">Internal page</option>
                    <option value="external">External HTTPS</option>
                    <option value="cta">CTA highlight</option>
                    <option value="login">Portal login</option>
                  </NativeSelect>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setNavItems((prev) => prev.filter((_, i) => i !== idx))}
                  >
                    Remove
                  </Button>
                </div>
              ))}
              <Button type="button" disabled={busy !== null} onClick={handleSaveNavigation}>
                {busy === "navigation" ? "Saving..." : "Save navigation links"}
              </Button>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="media" className="space-y-4 pt-3">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <FileImage aria-hidden="true" size={18} />
                Upload Approved Public Website Media
              </CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleUploadMedia} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <div className="space-y-1.5">
                  <Label htmlFor="media-file-input">Image or PDF Brochure</Label>
                  <Input
                    id="media-file-input"
                    name="file"
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/gif,application/pdf"
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="media-category">Category</Label>
                  <NativeSelect
                    id="media-category"
                    value={uploadCategory}
                    onChange={(e) =>
                      setUploadCategory(
                        e.target.value as "website" | "gallery" | "banners" | "branding",
                      )
                    }
                  >
                    <option value="website">Website page media</option>
                    <option value="banners">Campus hero banners</option>
                    <option value="gallery">Photo gallery</option>
                    <option value="branding">Logo &amp; branding</option>
                  </NativeSelect>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="media-consent">Publication Consent</Label>
                  <NativeSelect
                    id="media-consent"
                    value={uploadConsent}
                    onChange={(e) =>
                      setUploadConsent(e.target.value as "NOT_REQUIRED" | "PENDING" | "VERIFIED")
                    }
                  >
                    <option value="NOT_REQUIRED">Campus / Non-personal (Not required)</option>
                    <option value="VERIFIED">Verified public release consent</option>
                    <option value="PENDING">Pending consent verification (Hidden)</option>
                  </NativeSelect>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="media-alt">Accessible Alt Text</Label>
                  <Input
                    id="media-alt"
                    value={uploadAlt}
                    onChange={(e) => setUploadAlt(e.target.value)}
                    placeholder="Campus main library exterior"
                  />
                </div>
                <div className="sm:col-span-2 lg:col-span-4">
                  <Button type="submit" disabled={busy !== null}>
                    {busy === "upload" ? "Uploading..." : "Upload to VPS Storage"}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>

          <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
            {media.map((item) => (
              <Card key={item.assetId}>
                <CardHeader className="flex-row items-start justify-between gap-2">
                  <div>
                    <CardTitle className="text-sm">{item.filename}</CardTitle>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {item.category} · {(Number(item.sizeBytes) / 1024).toFixed(1)} KB
                    </p>
                  </div>
                  <Badge variant={item.approvedForPublic ? "success" : "warning"}>
                    {item.approvedForPublic ? "Public" : "Draft / Private"}
                  </Badge>
                </CardHeader>
                <CardContent className="space-y-3 text-xs">
                  <p className="text-muted-foreground">
                    Consent: <strong>{item.consentStatus}</strong> · ID:{" "}
                    <code>{item.assetId.slice(0, 8)}...</code>
                  </p>
                  {item.altText ? <p>Alt: {item.altText}</p> : null}
                  <div className="flex items-center gap-2">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={busy !== null}
                      onClick={() => handleToggleMediaApproval(item)}
                    >
                      <ShieldCheck aria-hidden="true" size={14} />
                      {item.approvedForPublic ? "Unpublish" : "Approve public"}
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={busy !== null}
                      onClick={() => handleDeleteMedia(item)}
                    >
                      <Trash2 aria-hidden="true" size={14} />
                      Delete
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
