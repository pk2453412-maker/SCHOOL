import type { WebsiteSectionRenderProps } from "../../types";
import { MediaGallery } from "../common/MediaGallery";
import { SectionHeading } from "../common/SectionHeading";
import { WebsiteSection } from "../common/WebsiteSection";

export interface GallerySectionProps {
  heading: string;
  description?: string;
  columns?: 2 | 3 | 4;
  items?: Array<{
    imageAssetId?: string;
    title?: string;
    caption?: string;
    alt?: string;
    category?: string;
  }>;
}

export function GalleryGridSection({ config, style, media }: WebsiteSectionRenderProps<GallerySectionProps>) {
  return (
    <WebsiteSection style={style}>
      <SectionHeading eyebrow="Gallery" heading={config.heading} description={config.description} />
      <MediaGallery items={config.items ?? []} media={media} layout="grid" columns={config.columns ?? 3} />
    </WebsiteSection>
  );
}
