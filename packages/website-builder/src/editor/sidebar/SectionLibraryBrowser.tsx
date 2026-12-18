"use client";

import { useMemo, useState, type RefObject } from "react";
import { Eye, Layout, PanelBottom, PanelTop, Plus, Search, Sparkles, X } from "lucide-react";
import { SectionRenderer } from "../../engine/SectionRenderer";
import { getWebsiteComponentDefinition, websiteComponentRegistry } from "../../registry/component-registry";
import { footerRegistry } from "../../registry/footer-registry";
import { headerRegistry } from "../../registry/header-registry";
import { compileThemeCssVariables, normalizeWebsiteTheme } from "../../themes/theme-compiler";
import type { WebsiteComponentDefinition } from "../../types";
import { useWebsiteEditorExternalData, useWebsiteEditorStore } from "../store/editor-context";
import { ComponentLibraryCard } from "./ComponentLibraryCard";

interface CategoryFilterSpec {
  id: string;
  label: string;
  match: (def: WebsiteComponentDefinition) => boolean;
}

const SCHOOL_SECTION_FILTERS: readonly CategoryFilterSpec[] = [
  { id: "all", label: "All Sections", match: () => true },
  { id: "hero", label: "Hero Sections", match: (d) => d.category === "hero" },
  {
    id: "announcement-bars",
    label: "Announcement Bars",
    match: (d) =>
      d.key === "announcements.ticker" ||
      d.key === "announcements.important-banner" ||
      d.key === "admissions.announcement-banner",
  },
  {
    id: "intro",
    label: "School Introduction",
    match: (d) =>
      d.category === "about" &&
      !d.key.includes("principal") &&
      !d.key.includes("founder") &&
      !d.key.includes("mission"),
  },
  {
    id: "principal",
    label: "Principal's Message",
    match: (d) => d.key === "principal-message" || d.key === "about.founder-message" || d.key === "hero.principal-welcome",
  },
  {
    id: "mission",
    label: "Mission & Vision",
    match: (d) => d.key === "mission-vision" || d.key === "about.values-grid",
  },
  { id: "statistics", label: "Statistics", match: (d) => d.category === "statistics" },
  { id: "academics", label: "Academic Programs", match: (d) => d.category === "academics" },
  {
    id: "faculty",
    label: "Faculty & Leadership",
    match: (d) => d.key === "teacher-highlights" || d.key === "additional.management-profiles",
  },
  { id: "facilities", label: "Facilities", match: (d) => d.category === "facilities" },
  { id: "admissions", label: "Admission Process", match: (d) => d.category === "admissions" || d.key === "admission-cta" },
  {
    id: "events",
    label: "Events",
    match: (d) => d.key === "events-list" || d.key === "additional.events-calendar",
  },
  {
    id: "news-notices",
    label: "News & Notices",
    match: (d) => d.category === "announcements" || d.key === "additional.school-newsletter",
  },
  { id: "testimonials", label: "Testimonials", match: (d) => d.category === "testimonials" },
  { id: "gallery", label: "Image Galleries", match: (d) => d.category === "gallery" },
  {
    id: "video",
    label: "Video Sections",
    match: (d) => d.key === "hero.video-poster" || d.key.includes("video"),
  },
  {
    id: "achievements",
    label: "Achievements",
    match: (d) => d.key === "achievements" || d.key === "additional.awards-recognition",
  },
  {
    id: "faq",
    label: "FAQ",
    match: (d) => d.key === "faq" || d.key === "admissions.faq",
  },
  {
    id: "contact-forms",
    label: "Contact Forms",
    match: (d) => d.key === "contact.inquiry-layout" || d.key === "admissions.inquiry-layout",
  },
  {
    id: "contact-info",
    label: "Contact Information",
    match: (d) => d.category === "contact" && !d.key.includes("map"),
  },
  {
    id: "maps",
    label: "Maps",
    match: (d) => d.key === "contact.split-map" || d.key === "contact.fullwidth-map",
  },
  {
    id: "school-app",
    label: "School App & Downloads",
    match: (d) => d.key === "school-app-download" || d.key === "additional.download-center",
  },
  {
    id: "cta",
    label: "Call-to-Action",
    match: (d) =>
      d.key === "admission-cta" ||
      d.key === "contact.minimal-cta" ||
      d.key === "admissions.announcement-banner" ||
      d.key === "admissions.deadline-panel",
  },
  { id: "headers", label: "Header Styles (Global)", match: () => false },
  { id: "footers", label: "Footer Styles (Global)", match: () => false },
];

export function SectionLibraryBrowser({
  searchInputRef,
}: {
  searchInputRef?: RefObject<HTMLInputElement | null>;
}) {
  const searchQuery = useWebsiteEditorStore((s) => s.componentSearchQuery);
  const setSearchQuery = useWebsiteEditorStore((s) => s.setComponentSearchQuery);
  const categoryFilter = useWebsiteEditorStore((s) => s.componentCategoryFilter);
  const setCategoryFilter = useWebsiteEditorStore((s) => s.setComponentCategoryFilter);
  const favorites = useWebsiteEditorStore((s) => s.favoriteComponentKeys);
  const toggleFavorite = useWebsiteEditorStore((s) => s.toggleFavoriteComponent);
  const insertComponent = useWebsiteEditorStore((s) => s.insertComponent);
  const pendingInsertIndex = useWebsiteEditorStore((s) => s.pendingInsertIndex);
  const setPendingInsertIndex = useWebsiteEditorStore((s) => s.setPendingInsertIndex);
  const setLastActionNotice = useWebsiteEditorStore((s) => s.setLastActionNotice);
  const allowPremium = useWebsiteEditorStore((s) => s.entitlements.allowPremiumComponents);
  const document = useWebsiteEditorStore((s) => s.document);
  const updateHeader = useWebsiteEditorStore((s) => s.updateHeader);
  const updateFooter = useWebsiteEditorStore((s) => s.updateFooter);
  const setActiveLeftTab = useWebsiteEditorStore((s) => s.setActiveLeftTab);
  const external = useWebsiteEditorExternalData();

  const [onlyFavorites, setOnlyFavorites] = useState(false);
  const [previewKey, setPreviewKey] = useState<string | null>(null);

  const normalizedSearch = searchQuery.trim().toLowerCase();
  const activeSpec =
    SCHOOL_SECTION_FILTERS.find((f) => f.id === categoryFilter) ?? SCHOOL_SECTION_FILTERS[0]!;

  const filteredComponents = useMemo(() => {
    return websiteComponentRegistry.filter((comp) => {
      if (categoryFilter === "headers" || categoryFilter === "footers") {
        return false;
      }
      if (categoryFilter !== "all") {
        const matchesSpec = activeSpec.match(comp);
        const matchesRawCategory = comp.category === categoryFilter;
        if (!matchesSpec && !matchesRawCategory) return false;
      }
      if (onlyFavorites && !favorites.includes(comp.key)) return false;
      if (!normalizedSearch) return true;
      return (
        comp.displayName.toLowerCase().includes(normalizedSearch) ||
        comp.description.toLowerCase().includes(normalizedSearch) ||
        comp.category.toLowerCase().includes(normalizedSearch) ||
        comp.key.toLowerCase().includes(normalizedSearch) ||
        (comp.tags ?? []).some((t) => t.toLowerCase().includes(normalizedSearch))
      );
    });
  }, [activeSpec, categoryFilter, favorites, normalizedSearch, onlyFavorites]);

  const handleInsert = (componentKey: string) => {
    const res = insertComponent(
      componentKey,
      pendingInsertIndex === null ? undefined : pendingInsertIndex,
    );
    if (!res.ok && res.error) {
      setLastActionNotice(res.error);
    } else if (pendingInsertIndex !== null) {
      setPendingInsertIndex(null);
    }
  };

  const previewDefinition = previewKey ? getWebsiteComponentDefinition(previewKey) : undefined;
  const normalizedTheme = useMemo(() => normalizeWebsiteTheme(document.theme), [document.theme]);
  const themeCssVars = useMemo(() => compileThemeCssVariables(normalizedTheme), [normalizedTheme]);
  const schoolInfo = useMemo(
    () => ({
      schoolName: document.schoolName,
      tagline: document.header.config.announcement || undefined,
      logoAssetId: document.header.config.logoAssetId ?? null,
      email: document.footer.config.email,
      phone: document.footer.config.phone,
      address: document.footer.config.address,
      officeHours: document.footer.config.officeHours,
      portalLoginHref: document.header.config.loginHref,
    }),
    [document],
  );

  return (
    <div style={{ display: "grid", gap: 10 }}>
      {pendingInsertIndex !== null ? (
        <div
          className="wb-card"
          style={{
            padding: 8,
            background: "var(--wb-accent-soft)",
            borderColor: "var(--wb-accent)",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 6,
            fontSize: 11.5,
          }}
        >
          <span>
            Inserting at slot <strong>#{pendingInsertIndex + 1}</strong>
          </span>
          <button
            type="button"
            className="wb-btn"
            style={{ height: 22, padding: "0 6px", fontSize: 10.5 }}
            onClick={() => setPendingInsertIndex(null)}
          >
            Cancel
          </button>
        </div>
      ) : null}

      <div style={{ position: "relative" }}>
        <Search
          size={13}
          style={{
            position: "absolute",
            left: 10,
            top: "50%",
            transform: "translateY(-50%)",
            color: "var(--wb-muted)",
            pointerEvents: "none",
          }}
          aria-hidden="true"
        />
        <input
          ref={searchInputRef}
          type="search"
          className="wb-input"
          style={{ paddingLeft: 28 }}
          placeholder="Search sections (hero, faculty, map, video…)"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          data-testid="component-search-input"
          aria-label="Search component library"
        />
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr auto", gap: 6, alignItems: "center" }}>
        <select
          aria-label="Filter by school section category"
          className="wb-select"
          style={{ fontSize: 11.5 }}
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          data-testid="section-category-select"
        >
          {SCHOOL_SECTION_FILTERS.map((cat) => (
            <option key={cat.id} value={cat.id}>
              {cat.label}
            </option>
          ))}
        </select>

        <button
          type="button"
          className={`wb-btn ${onlyFavorites ? "wb-btn-active" : ""}`}
          style={{ height: 30, padding: "0 8px", fontSize: 11 }}
          onClick={() => setOnlyFavorites((v) => !v)}
          aria-pressed={onlyFavorites}
          title="Filter favorite sections"
        >
          ★ ({favorites.length})
        </button>
      </div>

      {categoryFilter === "headers" ? (
        <div style={{ display: "grid", gap: 8 }}>
          <div className="wb-card" style={{ padding: 10, fontSize: 11.5, display: "grid", gap: 6 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 6, fontWeight: 700 }}>
              <PanelTop size={13} aria-hidden="true" />
              <span>Global Website Headers ({headerRegistry.length} layouts)</span>
            </div>
            <p style={{ margin: 0, color: "var(--wb-muted)" }}>
              Headers apply site-wide. Switch your header layout here or customize links in Header & Nav.
            </p>
            <button
              type="button"
              className="wb-btn"
              style={{ justifySelf: "start", fontSize: 11 }}
              onClick={() => setActiveLeftTab("navigation")}
            >
              Configure Header Links & CTA →
            </button>
          </div>
          {headerRegistry.map((hdr) => {
            const locked = Boolean(hdr.isPremium && !allowPremium);
            const isCurrent = document.header.variant === hdr.key;
            return (
              <div key={hdr.key} className="wb-card" style={{ padding: 10, display: "grid", gap: 4 }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 6 }}>
                  <strong style={{ fontSize: 12 }}>{hdr.displayName}</strong>
                  <button
                    type="button"
                    className={`wb-btn ${isCurrent ? "wb-btn-active" : "wb-btn-primary"}`}
                    style={{ height: 24, padding: "0 8px", fontSize: 11 }}
                    disabled={locked}
                    onClick={() => updateHeader({ variant: hdr.key })}
                  >
                    {isCurrent ? "Active" : locked ? "Pro" : "Apply"}
                  </button>
                </div>
                <p style={{ margin: 0, fontSize: 11, color: "var(--wb-muted)" }}>{hdr.description}</p>
              </div>
            );
          })}
        </div>
      ) : null}

      {categoryFilter === "footers" ? (
        <div style={{ display: "grid", gap: 8 }}>
          <div className="wb-card" style={{ padding: 10, fontSize: 11.5, display: "grid", gap: 6 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 6, fontWeight: 700 }}>
              <PanelBottom size={13} aria-hidden="true" />
              <span>Global Website Footers ({footerRegistry.length} layouts)</span>
            </div>
            <p style={{ margin: 0, color: "var(--wb-muted)" }}>
              Footers apply site-wide across every page. Choose a school footer layout below.
            </p>
            <button
              type="button"
              className="wb-btn"
              style={{ justifySelf: "start", fontSize: 11 }}
              onClick={() => setActiveLeftTab("navigation")}
            >
              Configure Footer Details →
            </button>
          </div>
          {footerRegistry.map((ftr) => {
            const locked = Boolean(ftr.isPremium && !allowPremium);
            const isCurrent = document.footer.variant === ftr.key;
            return (
              <div key={ftr.key} className="wb-card" style={{ padding: 10, display: "grid", gap: 4 }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 6 }}>
                  <strong style={{ fontSize: 12 }}>{ftr.displayName}</strong>
                  <button
                    type="button"
                    className={`wb-btn ${isCurrent ? "wb-btn-active" : "wb-btn-primary"}`}
                    style={{ height: 24, padding: "0 8px", fontSize: 11 }}
                    disabled={locked}
                    onClick={() => updateFooter({ variant: ftr.key })}
                  >
                    {isCurrent ? "Active" : locked ? "Pro" : "Apply"}
                  </button>
                </div>
                <p style={{ margin: 0, fontSize: 11, color: "var(--wb-muted)" }}>{ftr.description}</p>
              </div>
            );
          })}
        </div>
      ) : null}

      {categoryFilter !== "headers" && categoryFilter !== "footers" ? (
        <>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 11, color: "var(--wb-muted)" }}>
            <span>Showing {filteredComponents.length} section variations</span>
            {categoryFilter !== "all" || normalizedSearch || onlyFavorites ? (
              <button
                type="button"
                onClick={() => {
                  setCategoryFilter("all");
                  setSearchQuery("");
                  setOnlyFavorites(false);
                }}
                style={{
                  border: "none",
                  background: "transparent",
                  color: "var(--wb-accent)",
                  cursor: "pointer",
                  fontSize: 11,
                  padding: 0,
                }}
              >
                Reset filters
              </button>
            ) : null}
          </div>

          <div style={{ display: "grid", gap: 8 }}>
            {filteredComponents.map((def) => {
              const locked = Boolean(def.isPremium && !allowPremium);
              return (
                <div key={def.key} style={{ display: "grid", gap: 3 }}>
                  <ComponentLibraryCard
                    definition={def}
                    lockedByPlan={locked}
                    isFavorite={favorites.includes(def.key)}
                    onToggleFavorite={toggleFavorite}
                    onInsert={handleInsert}
                  />
                  <div style={{ display: "flex", justifyContent: "flex-end", gap: 4 }}>
                    <button
                      type="button"
                      className="wb-btn"
                      style={{ height: 22, padding: "0 7px", fontSize: 10.5 }}
                      onClick={() => setPreviewKey(def.key)}
                      data-testid={`preview-component-${def.key}`}
                    >
                      <Eye size={11} aria-hidden="true" />
                      <span>Live Preview</span>
                    </button>
                  </div>
                </div>
              );
            })}

            {filteredComponents.length === 0 ? (
              <div className="wb-card" style={{ padding: 14, textAlign: "center", fontSize: 12, color: "var(--wb-muted)" }}>
                <Layout size={18} style={{ margin: "0 auto 6px", opacity: 0.6 }} aria-hidden="true" />
                <div>No sections matched your filter. Try clearing search or category filter.</div>
              </div>
            ) : null}
          </div>
        </>
      ) : null}

      {previewDefinition ? (
        <div
          className="wb-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label={`Live preview of ${previewDefinition.displayName}`}
        >
          <div className="wb-modal" style={{ width: "min(960px, 95vw)" }}>
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 8,
                paddingBottom: 10,
                borderBottom: "1px solid var(--wb-border)",
                marginBottom: 12,
              }}
            >
              <div>
                <div style={{ fontSize: 14, fontWeight: 700, display: "flex", alignItems: "center", gap: 6 }}>
                  <Sparkles size={14} style={{ color: "var(--wb-accent)" }} aria-hidden="true" />
                  <span>{previewDefinition.displayName}</span>
                </div>
                <div style={{ fontSize: 11.5, color: "var(--wb-muted)" }}>
                  {previewDefinition.description}
                </div>
              </div>
              <div style={{ display: "flex", gap: 6 }}>
                <button
                  type="button"
                  className="wb-btn wb-btn-primary"
                  disabled={Boolean(previewDefinition.isPremium && !allowPremium)}
                  onClick={() => {
                    handleInsert(previewDefinition.key);
                    setPreviewKey(null);
                  }}
                >
                  <Plus size={13} aria-hidden="true" />
                  <span>Insert Section</span>
                </button>
                <button
                  type="button"
                  className="wb-btn wb-btn-icon"
                  onClick={() => setPreviewKey(null)}
                  aria-label="Close section preview"
                >
                  <X size={14} aria-hidden="true" />
                </button>
              </div>
            </div>

            <div
              className="school-public-site"
              style={{
                ...themeCssVars,
                border: "1px solid var(--wb-border-strong)",
                borderRadius: 8,
                overflow: "auto",
                maxHeight: "65vh",
                background: normalizedTheme.colors.background,
                color: normalizedTheme.colors.text,
              }}
            >
              <SectionRenderer
                section={{
                  id: `preview-${previewDefinition.key}`,
                  component: previewDefinition.key,
                  componentId: previewDefinition.key,
                  version: previewDefinition.version,
                  enabled: true,
                  order: 0,
                  props: previewDefinition.defaultConfig as Record<string, unknown>,
                  config: previewDefinition.defaultConfig as Record<string, unknown>,
                  style: { spacing: "comfortable", background: "transparent", alignment: "left" },
                }}
                index={0}
                theme={normalizedTheme}
                media={document.media}
                school={schoolInfo}
                mode="preview"
                cmsCollections={external.cmsCollections}
              />
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
