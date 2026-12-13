import type { WebsiteSectionRenderProps } from "../../types";
import { MediaGallery } from "../common/MediaGallery";
import { SectionHeading } from "../common/SectionHeading";
import { WebsiteSection } from "../common/WebsiteSection";
import type { GallerySectionProps } from "./GalleryGridSection";

export function GalleryMasonrySection({ config, style, media }: WebsiteSectionRenderProps<GallerySectionProps>) {
  return (
    <WebsiteSection style={style}>
      <SectionHeading eyebrow="Campus Showcase" heading={config.heading} description={config.description} />
      <MediaGallery items={config.items ?? []} media={media} layout="masonry" />
    </WebsiteSection>
  );
}
