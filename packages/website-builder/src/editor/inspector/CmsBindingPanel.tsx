"use client";

import { Database, ExternalLink, Unlink } from "lucide-react";
import type {
  WebsiteCmsCollectionKey,
  WebsiteCmsDataSourceConfig,
  WebsiteSectionConfig,
} from "../../types";
import { useWebsiteEditorExternalData, useWebsiteEditorStore } from "../store/editor-context";

const CMS_COMPATIBLE_MAP: Record<string, WebsiteCmsCollectionKey[]> = {
  announcements: ["notices"],
  "announcements.ticker": ["notices"],
  "announcements.notice-grid": ["notices"],
  "announcements.featured": ["notices"],
  "events-list": ["events"],
  "additional.events-calendar": ["events"],
  "gallery-grid": ["gallery-albums"],
  "gallery-masonry": ["gallery-albums"],
  "gallery.carousel": ["gallery-albums"],
  "gallery.album-grid": ["gallery-albums"],
  "gallery.category-filtered": ["gallery-albums"],
  "gallery.campus-photography": ["gallery-albums"],
  "gallery.events-photography": ["gallery-albums"],
  "gallery.accessible-lightbox": ["gallery-albums"],
  "facilities-grid": ["facilities"],
  "campus-highlights": ["facilities"],
  "facilities.carousel": ["facilities"],
  "facilities.infrastructure-bento": ["facilities"],
  "academic-programs": ["academic-programs"],
  "academics.grade-levels": ["academic-programs"],
  "academics.subject-highlights": ["academic-programs"],
  "teacher-highlights": ["staff-profiles"],
  "additional.management-profiles": ["staff-profiles"],
  achievements: ["achievements"],
  "additional.awards-recognition": ["achievements"],
  testimonials: ["testimonials"],
  "testimonials.carousel": ["testimonials"],
  "additional.download-center": ["downloads"],
  "additional.school-newsletter": ["downloads"],
};

const COLLECTION_LABELS: Record<WebsiteCmsCollectionKey, string> = {
  notices: "News & Notices",
  events: "School Events",
  "gallery-albums": "Gallery Albums",
  facilities: "Campus Facilities",
  "academic-programs": "Academic Programs",
  "staff-profiles": "Faculty & Staff",
  achievements: "Achievements",
  testimonials: "Testimonials",
  downloads: "Public Downloads",
  "job-openings": "Career Openings",
};

export function isCmsCapableComponent(componentKey: string): boolean {
  return Boolean(CMS_COMPATIBLE_MAP[componentKey]);
}

export function CmsBindingPanel({ section }: { section: WebsiteSectionConfig }) {
  const componentKey = section.component ?? section.componentId ?? "";
  const recommended = CMS_COMPATIBLE_MAP[componentKey];
  const updateSectionDataSource = useWebsiteEditorStore((s) => s.updateSectionDataSource);
  const external = useWebsiteEditorExternalData();

  if (!recommended || recommended.length === 0) {
    return null;
  }

  const activeSource = section.dataSource;
  const selectedCollection =
    activeSource?.collection ?? recommended[0]!;
  const collectionCount =
    external.cmsCollections?.[selectedCollection]?.length ?? 0;

  const enableBinding = (collectionKey: WebsiteCmsCollectionKey) => {
    const nextConfig: WebsiteCmsDataSourceConfig = {
      type: "cms",
      collection: collectionKey,
      sort: activeSource?.sort ?? "newest",
      limit: activeSource?.limit ?? 6,
      mode: activeSource?.mode ?? "replace",
      ...(activeSource?.filter ? { filter: activeSource.filter } : {}),
    };
    updateSectionDataSource(section.id, nextConfig);
  };

  return (
    <div
      className="wb-card"
      style={{
        display: "grid",
        gap: 8,
        padding: 10,
        background: activeSource ? "rgba(37, 99, 235, 0.06)" : "var(--wb-surface-2, var(--wb-panel))",
        borderColor: activeSource ? "var(--wb-accent)" : "var(--wb-border)",
      }}
      data-testid="cms-binding-panel"
    >
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 6 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
          <Database size={13} style={{ color: "var(--wb-accent)" }} aria-hidden="true" />
          <span style={{ fontSize: 12, fontWeight: 700 }}>School CMS Connection</span>
        </div>
        {activeSource ? (
          <button
            type="button"
            className="wb-btn"
            style={{ height: 24, padding: "0 7px", fontSize: 11 }}
            onClick={() => updateSectionDataSource(section.id, undefined)}
          >
            <Unlink size={11} aria-hidden="true" />
            <span>Use Static Text</span>
          </button>
        ) : (
          <button
            type="button"
            className="wb-btn wb-btn-primary"
            style={{ height: 24, padding: "0 8px", fontSize: 11 }}
            onClick={() => enableBinding(recommended[0]!)}
            data-testid="connect-cms-btn"
          >
            Connect Live CMS
          </button>
        )}
      </div>

      <p style={{ margin: 0, fontSize: 11, color: "var(--wb-muted)" }}>
        {activeSource
          ? `Connected to ${COLLECTION_LABELS[activeSource.collection]} (${collectionCount} published item${collectionCount === 1 ? "" : "s"}). Updates in CMS sync here automatically.`
          : `Link this section to live ${COLLECTION_LABELS[recommended[0]!]} records so updates in CMS appear automatically.`}
      </p>

      {activeSource ? (
        <div style={{ display: "grid", gap: 8 }}>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6 }}>
            <div>
              <label className="wb-label" htmlFor={`cms-col-${section.id}`}>
                Collection
              </label>
              <select
                id={`cms-col-${section.id}`}
                className="wb-select"
                value={activeSource.collection}
                onChange={(e) =>
                  enableBinding(e.target.value as WebsiteCmsCollectionKey)
                }
              >
                {(Object.keys(COLLECTION_LABELS) as WebsiteCmsCollectionKey[]).map((key) => (
                  <option key={key} value={key}>
                    {COLLECTION_LABELS[key]}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="wb-label" htmlFor={`cms-limit-${section.id}`}>
                Max Items
              </label>
              <input
                id={`cms-limit-${section.id}`}
                type="number"
                min={1}
                max={24}
                className="wb-input"
                value={activeSource.limit ?? 6}
                onChange={(e) => {
                  const limit = Math.max(1, Math.min(24, Number(e.target.value) || 6));
                  updateSectionDataSource(section.id, {
                    ...activeSource,
                    limit,
                  });
                }}
              />
            </div>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6 }}>
            <div>
              <label className="wb-label" htmlFor={`cms-sort-${section.id}`}>
                Sort Order
              </label>
              <select
                id={`cms-sort-${section.id}`}
                className="wb-select"
                value={activeSource.sort ?? "newest"}
                onChange={(e) =>
                  updateSectionDataSource(section.id, {
                    ...activeSource,
                    sort: e.target.value as WebsiteCmsDataSourceConfig["sort"],
                  })
                }
              >
                <option value="newest">Newest First</option>
                <option value="upcoming">Upcoming First</option>
                <option value="order">Custom Sort Order</option>
                <option value="oldest">Oldest First</option>
              </select>
            </div>
            <div>
              <label className="wb-label" htmlFor={`cms-mode-${section.id}`}>
                Merge Mode
              </label>
              <select
                id={`cms-mode-${section.id}`}
                className="wb-select"
                value={activeSource.mode ?? "replace"}
                onChange={(e) =>
                  updateSectionDataSource(section.id, {
                    ...activeSource,
                    mode: e.target.value as WebsiteCmsDataSourceConfig["mode"],
                  })
                }
              >
                <option value="replace">Live CMS Only</option>
                <option value="append">Combine With Manual</option>
              </select>
            </div>
          </div>
        </div>
      ) : null}

      {external.cmsPortalBasePath ? (
        <div>
          <a
            href={`${external.cmsPortalBasePath}/cms`}
            target="_blank"
            rel="noreferrer"
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 4,
              fontSize: 11,
              color: "var(--wb-accent)",
              fontWeight: 600,
              textDecoration: "none",
            }}
          >
            <span>Open School CMS Manager</span>
            <ExternalLink size={11} aria-hidden="true" />
          </a>
        </div>
      ) : null}
    </div>
  );
}
