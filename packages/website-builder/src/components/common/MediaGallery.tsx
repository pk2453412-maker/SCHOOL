import type { WebsiteMediaMap } from "../../types";
import { resolveWebsiteMediaAsset } from "../../media/media-resolver";
import { EmptySection } from "./EmptySection";
import { MediaGalleryLightboxClient, type GalleryDisplayItem } from "./MediaGalleryLightboxClient";

export function MediaGallery({
  items,
  media,
  layout = "grid",
  columns = 3,
}: {
  items: ReadonlyArray<{
    imageAssetId?: string;
    title?: string;
    caption?: string;
    alt?: string;
    category?: string;
  }>;
  media?: WebsiteMediaMap;
  layout?: "grid" | "masonry";
  columns?: 2 | 3 | 4;
}) {
  if (!items || items.length === 0) {
    return <EmptySection message="No approved gallery media is configured for this release." />;
  }

  const displayItems: GalleryDisplayItem[] = items.map((item, idx) => {
    const resolved = resolveWebsiteMediaAsset(media, item.imageAssetId, {
      variant: "medium",
      fallbackAlt: item.alt || item.title || `School gallery item ${idx + 1}`,
    });
    return {
      id: `${item.imageAssetId ?? "item"}-${idx}`,
      imageUrl: resolved?.url,
      alt: item.alt || resolved?.alt || item.title || `School gallery image ${idx + 1}`,
      title: item.title,
      caption: item.caption,
      category: item.category,
    };
  });

  return <MediaGalleryLightboxClient items={displayItems} layout={layout} columns={columns} />;
}
