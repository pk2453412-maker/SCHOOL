"use client";

import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, X } from "lucide-react";

export interface GalleryDisplayItem {
  id: string;
  imageUrl?: string;
  alt: string;
  title?: string;
  caption?: string;
  category?: string;
}

export function MediaGalleryLightboxClient({
  items,
  layout = "grid",
  columns = 3,
}: {
  items: readonly GalleryDisplayItem[];
  layout?: "grid" | "masonry";
  columns?: 2 | 3 | 4;
}) {
  const [activeIndex, setActiveIndex] = useState<number | null>(null);

  useEffect(() => {
    if (activeIndex === null) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setActiveIndex(null);
      } else if (event.key === "ArrowRight") {
        setActiveIndex((prev) => (prev === null ? null : (prev + 1) % items.length));
      } else if (event.key === "ArrowLeft") {
        setActiveIndex((prev) => (prev === null ? null : (prev - 1 + items.length) % items.length));
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [activeIndex, items.length]);

  const activeItem = activeIndex !== null ? items[activeIndex] : null;
  const gridClass =
    layout === "masonry"
      ? "ws-masonry"
      : `ws-grid ${columns === 2 ? "ws-grid-2" : columns === 4 ? "ws-grid-4" : "ws-grid-3"}`;

  return (
    <>
      <div className={gridClass}>
        {items.map((item, idx) => (
          <figure
            key={item.id}
            className={`ws-card ${layout === "masonry" ? "ws-masonry-item" : ""}`.trim()}
            style={{ margin: layout === "masonry" ? undefined : 0, padding: 0, overflow: "hidden" }}
          >
            <button
              type="button"
              onClick={() => setActiveIndex(idx)}
              aria-label={`View gallery item: ${item.title || item.alt}`}
              style={{
                width: "100%",
                padding: 0,
                border: "none",
                background: "transparent",
                textAlign: "left",
                cursor: "pointer",
                display: "block",
                color: "inherit",
              }}
            >
              {item.imageUrl ? (
                <img
                  src={item.imageUrl}
                  alt={item.alt}
                  loading="lazy"
                  style={{
                    width: "100%",
                    aspectRatio: layout === "masonry" && idx % 2 === 1 ? "4 / 5" : "4 / 3",
                    objectFit: "cover",
                    display: "block",
                  }}
                />
              ) : (
                <div
                  style={{
                    width: "100%",
                    aspectRatio: layout === "masonry" && idx % 2 === 1 ? "4 / 5" : "4 / 3",
                    background:
                      "linear-gradient(135deg, var(--website-surface, #f8fafc), color-mix(in srgb, var(--website-primary, #172554) 15%, var(--website-surface, #f8fafc)))",
                    display: "grid",
                    placeItems: "center",
                    padding: "1rem",
                    color: "var(--website-muted, #64748b)",
                    fontSize: "0.875rem",
                  }}
                >
                  {item.title || item.alt}
                </div>
              )}
              {(item.title || item.caption) ? (
                <figcaption style={{ padding: "0.85rem 1rem" }}>
                  {item.title ? <strong style={{ display: "block", fontSize: "0.95rem" }}>{item.title}</strong> : null}
                  {item.caption ? (
                    <span style={{ display: "block", fontSize: "0.85rem", color: "var(--website-muted, #64748b)" }}>
                      {item.caption}
                    </span>
                  ) : null}
                </figcaption>
              ) : null}
            </button>
          </figure>
        ))}
      </div>

      {activeItem && activeIndex !== null ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={activeItem.title || activeItem.alt}
          className="ws-lightbox-backdrop"
          onClick={() => setActiveIndex(null)}
        >
          <div className="ws-lightbox-dialog" onClick={(event) => event.stopPropagation()}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "0.75rem" }}>
              <strong>{activeItem.title || activeItem.alt}</strong>
              <button
                type="button"
                className="ws-btn ws-btn-secondary"
                onClick={() => setActiveIndex(null)}
                aria-label="Close gallery viewer"
              >
                <X aria-hidden="true" size={18} />
              </button>
            </div>
            {activeItem.imageUrl ? (
              <img
                src={activeItem.imageUrl}
                alt={activeItem.alt}
                style={{ width: "100%", maxHeight: "65vh", objectFit: "contain", borderRadius: "0.5rem" }}
              />
            ) : (
              <div style={{ padding: "3rem 1rem", textAlign: "center", background: "var(--website-surface, #f8fafc)" }}>
                {activeItem.alt}
              </div>
            )}
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: "1rem", gap: "0.75rem" }}>
              <button
                type="button"
                className="ws-btn ws-btn-secondary"
                onClick={() => setActiveIndex((activeIndex - 1 + items.length) % items.length)}
                aria-label="Previous gallery item"
              >
                <ChevronLeft aria-hidden="true" size={18} /> Previous
              </button>
              <span style={{ fontSize: "0.875rem" }}>
                {activeIndex + 1} / {items.length}
              </span>
              <button
                type="button"
                className="ws-btn ws-btn-secondary"
                onClick={() => setActiveIndex((activeIndex + 1) % items.length)}
                aria-label="Next gallery item"
              >
                Next <ChevronRight aria-hidden="true" size={18} />
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
