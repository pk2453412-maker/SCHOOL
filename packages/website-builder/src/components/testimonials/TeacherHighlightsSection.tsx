import type { WebsiteSectionRenderProps } from "../../types";
import type { CardItemListProps } from "../academics/AcademicProgramsSection";
import { EmptySection } from "../common/EmptySection";
import { FeatureGrid } from "../common/FeatureGrid";
import { ImageCard } from "../common/ImageCard";
import { SectionHeading } from "../common/SectionHeading";
import { WebsiteSection } from "../common/WebsiteSection";

export function TeacherHighlightsSection({
  config,
  style,
  media,
}: WebsiteSectionRenderProps<CardItemListProps>) {
  const items = config.items ?? [];
  return (
    <WebsiteSection style={style}>
      <SectionHeading eyebrow="Faculty" heading={config.heading} description={config.description} />
      {items.length === 0 ? (
        <EmptySection message="No approved educator highlights are published for this release." />
      ) : (
        <FeatureGrid columns={config.columns ?? 3}>
          {items.map((item, idx) => (
            <ImageCard
              key={`${item.title}-${idx}`}
              media={media}
              assetId={item.imageAssetId}
              imageAlt={item.imageAlt || item.title}
              title={item.title}
              subtitle={item.subtitle}
              description={item.description}
            />
          ))}
        </FeatureGrid>
      )}
    </WebsiteSection>
  );
}
