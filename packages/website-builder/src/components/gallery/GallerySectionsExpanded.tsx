"use client";

import { useMemo, useState } from "react";
import type { z } from "zod";
import { galleryConfigSchema } from "../../schemas/components.schema";
import type { WebsiteSectionRenderProps } from "../../types";
import {
  AccessibleCarousel,
  ContentCard,
  MediaGallery,
  ResponsiveImage,
  SectionHeading,
  WebsiteSection,
} from "../common";

type GalleryCfg = z.infer<typeof galleryConfigSchema>;

export function GalleryCarousel({ config, style, media, school }: WebsiteSectionRenderProps<GalleryCfg>) {
  return (
    <WebsiteSection style={style} ariaLabel={config.heading}>
      <SectionHeading heading={config.heading} description={config.description} align={style.alignment} />
      <AccessibleCarousel
        items={config.items}
        label={config.heading}
        renderSlide={(item) => (
          <ContentCard style={{ padding: "0.75rem", display: "grid", gap: "0.65rem" }}>
            <ResponsiveImage
              media={media}
              assetId={item.imageAssetId}
              alt={item.alt || item.title || `${school.schoolName} campus gallery`}
              variant="large"
              aspectRatio="16 / 9"
            />
            <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: "0.5rem" }}>
              {item.title ? <strong>{item.title}</strong> : null}
              {item.caption ? <span style={{ color: "var(--website-muted)" }}>{item.caption}</span> : null}
            </div>
          </ContentCard>
        )}
      />
    </WebsiteSection>
  );
}

export function GalleryFullwidthShowcase({ config, style, media, school }: WebsiteSectionRenderProps<GalleryCfg>) {
  return (
    <WebsiteSection style={{ ...style, containerWidth: "full" }} ariaLabel={config.heading}>
      <SectionHeading heading={config.heading} description={config.description} align={style.alignment} />
      <div className="ws-grid ws-grid-2">
        {config.items.slice(0, 6).map((item, idx) => (
          <ContentCard key={idx} style={{ padding: "0.75rem", display: "grid", gap: "0.5rem" }}>
            <ResponsiveImage
              media={media}
              assetId={item.imageAssetId}
              alt={item.alt || item.title || school.schoolName}
              variant="large"
              aspectRatio="16 / 9"
            />
            {item.title || item.caption ? (
              <div style={{ fontSize: "0.9rem" }}>
                {item.title ? <strong>{item.title} </strong> : null}
                {item.caption ? <span style={{ color: "var(--website-muted)" }}>{item.caption}</span> : null}
              </div>
            ) : null}
          </ContentCard>
        ))}
      </div>
    </WebsiteSection>
  );
}

export function GalleryAlbumGrid({ config, style, media, school }: WebsiteSectionRenderProps<GalleryCfg>) {
  const albums = useMemo(() => {
    const grouped = new Map<string, GalleryCfg["items"]>();
    for (const item of config.items) {
      const cat = item.category || "Campus Life";
      grouped.set(cat, [...(grouped.get(cat) ?? []), item]);
    }
    return Array.from(grouped.entries());
  }, [config.items]);

  return (
    <WebsiteSection style={style} ariaLabel={config.heading}>
      <SectionHeading eyebrow="Photo Albums" heading={config.heading} description={config.description} align={style.alignment} />
      <div className="ws-grid ws-grid-3">
        {albums.map(([albumName, items]) => {
          const cover = items[0];
          return (
            <ContentCard key={albumName} style={{ display: "grid", gap: "0.65rem" }}>
              <ResponsiveImage
                media={media}
                assetId={cover?.imageAssetId}
                alt={cover?.alt || `${albumName} — ${school.schoolName}`}
                variant="medium"
                aspectRatio="4 / 3"
              />
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <strong>{albumName}</strong>
                <span style={{ fontSize: "0.8125rem", color: "var(--website-muted)" }}>{items.length} photos</span>
              </div>
            </ContentCard>
          );
        })}
      </div>
    </WebsiteSection>
  );
}

export function GalleryCategoryFiltered({ config, style, media }: WebsiteSectionRenderProps<GalleryCfg>) {
  const categories = useMemo(() => {
    const set = new Set<string>(["All"]);
    for (const item of config.items) {
      if (item.category) set.add(item.category);
    }
    return Array.from(set);
  }, [config.items]);
  const [activeCategory, setActiveCategory] = useState("All");

  const visibleItems =
    activeCategory === "All"
      ? config.items
      : config.items.filter((i) => i.category === activeCategory);

  return (
    <WebsiteSection style={style} ariaLabel={config.heading}>
      <SectionHeading heading={config.heading} description={config.description} align={style.alignment} />
      {categories.length > 1 ? (
        <div role="tablist" aria-label="Filter gallery by category" style={{ display: "flex", flexWrap: "wrap", gap: "0.5rem", marginBottom: "1.5rem" }}>
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              role="tab"
              aria-selected={activeCategory === cat}
              className={`ws-btn ${activeCategory === cat ? "ws-btn-primary" : "ws-btn-secondary"}`}
              style={{ minHeight: "38px", padding: "0.35rem 0.9rem" }}
              onClick={() => setActiveCategory(cat)}
            >
              {cat}
            </button>
          ))}
        </div>
      ) : null}
      <MediaGallery items={visibleItems} media={media} layout="grid" columns={config.columns ?? 3} />
    </WebsiteSection>
  );
}

export function GalleryEditorialCollage({ config, style, media, school }: WebsiteSectionRenderProps<GalleryCfg>) {
  return (
    <WebsiteSection style={style} ariaLabel={config.heading}>
      <SectionHeading heading={config.heading} description={config.description} align={style.alignment} />
      <MediaGallery items={config.items.slice(0, 6)} media={media} layout="masonry" columns={3} />
      {config.items.length === 0 ? (
        <p style={{ color: "var(--website-muted)" }}>{school.schoolName} approved editorial photos will display here.</p>
      ) : null}
    </WebsiteSection>
  );
}

export function GalleryCampusPhotography(props: WebsiteSectionRenderProps<GalleryCfg>) {
  return (
    <WebsiteSection style={props.style} ariaLabel={props.config.heading}>
      <SectionHeading eyebrow="Campus Spaces" heading={props.config.heading} description={props.config.description} align={props.style.alignment} />
      <MediaGallery items={props.config.items} media={props.media} layout="grid" columns={props.config.columns ?? 3} />
    </WebsiteSection>
  );
}

export function GalleryEventsPhotography(props: WebsiteSectionRenderProps<GalleryCfg>) {
  return (
    <WebsiteSection style={props.style} ariaLabel={props.config.heading}>
      <SectionHeading eyebrow="Events & Celebrations" heading={props.config.heading} description={props.config.description} align={props.style.alignment} />
      <MediaGallery items={props.config.items} media={props.media} layout="grid" columns={props.config.columns ?? 3} />
    </WebsiteSection>
  );
}

export function GalleryAccessibleLightbox(props: WebsiteSectionRenderProps<GalleryCfg>) {
  return (
    <WebsiteSection style={props.style} ariaLabel={props.config.heading}>
      <SectionHeading eyebrow="Interactive Lightbox" heading={props.config.heading} description={props.config.description} align={props.style.alignment} />
      <MediaGallery items={props.config.items} media={props.media} layout="grid" columns={props.config.columns ?? 4} />
    </WebsiteSection>
  );
}
