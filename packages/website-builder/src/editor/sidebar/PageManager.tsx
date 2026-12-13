"use client";

import { Archive, Copy, FilePlus2 } from "lucide-react";
import { useState } from "react";
import { pageLayoutDefinitions } from "../../layouts/layout-engine";
import { websitePageTypeRegistry } from "../../registry/page-types";
import type { PageLayoutKey, WebsitePageType } from "../../types";
import { normalizePageSlug } from "../../utils/safety";
import { useWebsiteEditorStore } from "../store/editor-context";
import type { WebsiteEditorPageDocument } from "../store/editor-types";

export function PageManager({
  onCreatePage,
  onDuplicatePage,
  onArchivePage,
}: {
  onCreatePage?: (payload: {
    title: string;
    slug: string;
    pageType: WebsitePageType;
    layout: PageLayoutKey;
  }) => Promise<WebsiteEditorPageDocument | null>;
  onDuplicatePage?: (pageId: string) => Promise<WebsiteEditorPageDocument | null>;
  onArchivePage?: (pageId: string) => Promise<boolean>;
}) {
  const pages = useWebsiteEditorStore((s) => s.document.pages);
  const activePageId = useWebsiteEditorStore((s) => s.activePageId);
  const setActivePage = useWebsiteEditorStore((s) => s.setActivePage);
  const updatePageMetadata = useWebsiteEditorStore((s) => s.updatePageMetadata);
  const addDraftPage = useWebsiteEditorStore((s) => s.addDraftPage);
  const duplicateDraftPageInState = useWebsiteEditorStore((s) => s.duplicateDraftPageInState);
  const archiveDraftPageInState = useWebsiteEditorStore((s) => s.archiveDraftPageInState);
  const permissions = useWebsiteEditorStore((s) => s.permissions);
  const entitlements = useWebsiteEditorStore((s) => s.entitlements);

  const [newTitle, setNewTitle] = useState("");
  const [newSlug, setNewSlug] = useState("");
  const [newType, setNewType] = useState<WebsitePageType>("custom");
  const [newLayout, setNewLayout] = useState<PageLayoutKey>("standard");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const activePage = pages.find((p) => p.id === activePageId) ?? pages[0];
  const atLimit = pages.length >= entitlements.maxPages;

  const handleCreate = async () => {
    if (!newTitle.trim() || !onCreatePage) return;
    const rawSlug = newSlug.trim() || newTitle.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
    const norm = normalizePageSlug(rawSlug);
    if (!norm.valid || norm.reserved || !norm.slug) {
      setError("Enter a valid non-reserved page slug (letters, numbers, hyphens).");
      return;
    }
    if (pages.some((p) => normalizePageSlug(p.slug).slug === norm.slug)) {
      setError(`Slug "/${norm.slug}" already exists in this website.`);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const created = await onCreatePage({
        title: newTitle.trim(),
        slug: norm.slug,
        pageType: newType,
        layout: newLayout,
      });
      if (created) {
        addDraftPage(created);
        setNewTitle("");
        setNewSlug("");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create page.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div style={{ display: "grid", gap: 12 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <span style={{ fontWeight: 600 }}>Pages ({pages.length}/{entitlements.maxPages})</span>
      </div>

      <div style={{ display: "grid", gap: 6 }}>
        {pages.map((page) => {
          const selected = page.id === activePage?.id;
          return (
            <div
              key={page.id}
              className="wb-card"
              style={{
                borderColor: selected ? "var(--wb-accent)" : undefined,
                background: selected ? "var(--wb-accent-soft)" : undefined,
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 6,
                padding: "6px 8px",
              }}
            >
              <button
                type="button"
                onClick={() => setActivePage(page.id)}
                style={{
                  background: "transparent",
                  border: "none",
                  textAlign: "left",
                  flex: 1,
                  minWidth: 0,
                  cursor: "pointer",
                  color: "var(--wb-text)",
                }}
              >
                <div style={{ fontWeight: 600 }}>{page.title}</div>
                <div style={{ fontSize: 10.5, color: "var(--wb-muted)" }}>
                  /{page.slug} · {page.kind} · {page.content.sections.length} sections
                </div>
              </button>

              {permissions.canManagePages ? (
                <div style={{ display: "flex", gap: 4 }}>
                  {onDuplicatePage && !atLimit ? (
                    <button
                      type="button"
                      className="wb-btn wb-btn-icon"
                      style={{ width: 24, height: 24 }}
                      disabled={busy}
                      title="Duplicate draft page"
                      aria-label={`Duplicate ${page.title}`}
                      onClick={async () => {
                        setBusy(true);
                        try {
                          const dup = await onDuplicatePage(page.id);
                          if (dup) duplicateDraftPageInState(dup);
                        } catch (err) {
                          setError(err instanceof Error ? err.message : "Could not duplicate page.");
                        } finally {
                          setBusy(false);
                        }
                      }}
                    >
                      <Copy size={11} aria-hidden="true" />
                    </button>
                  ) : null}
                  {onArchivePage && page.kind !== "HOME" && pages.length > 1 ? (
                    <button
                      type="button"
                      className="wb-btn wb-btn-icon wb-btn-danger"
                      style={{ width: 24, height: 24 }}
                      disabled={busy}
                      title="Archive draft page (keeps published release intact)"
                      aria-label={`Archive ${page.title}`}
                      onClick={async () => {
                        setBusy(true);
                        try {
                          const ok = await onArchivePage(page.id);
                          if (ok) archiveDraftPageInState(page.id);
                        } finally {
                          setBusy(false);
                        }
                      }}
                    >
                      <Archive size={11} aria-hidden="true" />
                    </button>
                  ) : null}
                </div>
              ) : null}
            </div>
          );
        })}
      </div>

      {activePage && permissions.canManagePages ? (
        <div className="wb-card" style={{ display: "grid", gap: 8 }}>
          <div style={{ fontSize: 11.5, fontWeight: 700, color: "var(--wb-muted)" }}>
            ACTIVE PAGE SETTINGS
          </div>
          <div>
            <label className="wb-label" htmlFor="pm-title">Page Title</label>
            <input
              id="pm-title"
              className="wb-input"
              value={activePage.title}
              onChange={(e) => updatePageMetadata(activePage.id, { title: e.target.value })}
            />
          </div>
          {activePage.kind !== "HOME" ? (
            <div>
              <label className="wb-label" htmlFor="pm-slug">URL Slug</label>
              <input
                id="pm-slug"
                className="wb-input"
                value={activePage.slug}
                onChange={(e) => {
                  const norm = normalizePageSlug(e.target.value);
                  if (norm.valid && !norm.reserved) {
                    updatePageMetadata(activePage.id, { slug: norm.slug });
                  }
                }}
              />
            </div>
          ) : null}
          <div>
            <label className="wb-label" htmlFor="pm-layout">Page Layout Template</label>
            <select
              id="pm-layout"
              className="wb-select"
              value={activePage.layout}
              onChange={(e) =>
                updatePageMetadata(activePage.id, { layout: e.target.value as PageLayoutKey })
              }
            >
              {Object.values(pageLayoutDefinitions).map((def) => (
                <option key={def.key} value={def.key}>
                  {def.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="wb-label" htmlFor="pm-seo-title">SEO Title</label>
            <input
              id="pm-seo-title"
              className="wb-input"
              value={activePage.seoTitle ?? ""}
              onChange={(e) => updatePageMetadata(activePage.id, { seoTitle: e.target.value || null })}
            />
          </div>
          <div>
            <label className="wb-label" htmlFor="pm-seo-desc">Meta Description</label>
            <textarea
              id="pm-seo-desc"
              rows={2}
              className="wb-textarea"
              value={activePage.seoDescription ?? ""}
              onChange={(e) =>
                updatePageMetadata(activePage.id, { seoDescription: e.target.value || null })
              }
            />
          </div>
        </div>
      ) : null}

      {permissions.canManagePages && onCreatePage ? (
        <div className="wb-card" style={{ display: "grid", gap: 6 }}>
          <div style={{ fontSize: 11.5, fontWeight: 700, color: "var(--wb-muted)" }}>
            NEW DRAFT PAGE
          </div>
          {atLimit ? (
            <div style={{ fontSize: 11.5, color: "var(--wb-warn)" }}>
              Page quota reached ({entitlements.maxPages} pages on {entitlements.planCode} plan).
            </div>
          ) : (
            <>
              <input
                type="text"
                className="wb-input"
                placeholder="Page Title (e.g., Library)"
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
              />
              <input
                type="text"
                className="wb-input"
                placeholder="Slug (e.g., library)"
                value={newSlug}
                onChange={(e) => setNewSlug(e.target.value)}
              />
              <select
                aria-label="Page type"
                className="wb-select"
                value={newType}
                onChange={(e) => {
                  const t = e.target.value as WebsitePageType;
                  setNewType(t);
                  const reg = websitePageTypeRegistry.find((r) => r.type === t);
                  if (reg) setNewLayout(reg.defaultLayout);
                }}
              >
                {websitePageTypeRegistry
                  .filter((r) => r.type !== "home")
                  .map((r) => (
                    <option key={r.type} value={r.type}>
                      {r.defaultTitle}
                    </option>
                  ))}
              </select>
              <button
                type="button"
                className="wb-btn wb-btn-primary"
                disabled={busy || !newTitle.trim()}
                onClick={() => void handleCreate()}
              >
                <FilePlus2 size={13} aria-hidden="true" />
                <span>{busy ? "Creating…" : "Create Draft Page"}</span>
              </button>
              {error ? (
                <div role="alert" style={{ fontSize: 11, color: "var(--wb-danger)" }}>
                  {error}
                </div>
              ) : null}
            </>
          )}
        </div>
      ) : null}
    </div>
  );
}
