import type { WebsiteSectionRenderProps } from "../../types";
import type { CardItemListProps } from "../academics/AcademicProgramsSection";
import { EmptySection } from "../common/EmptySection";
import { FeatureGrid } from "../common/FeatureGrid";
import { ImageCard } from "../common/ImageCard";
import { SectionHeading } from "../common/SectionHeading";
import { WebsiteSection } from "../common/WebsiteSection";

export function CampusHighlightsSection({
  config,
  style,
  media,
}: WebsiteSectionRenderProps<CardItemListProps>) {
  const items = config.items ?? [];
  return (
    <WebsiteSection style={style}>
      <SectionHeading eyebrow="Campus Life" heading={config.heading} description={config.description} />
      {items.length === 0 ? (
        <EmptySection message="No campus highlights are configured for this release." />
      ) : (
        <FeatureGrid columns={config.columns ?? 3}>
          {items.map((item, idx) => (
            <ImageCard
              key={`${item.title}-${idx}`}
              media={media}
              assetId={item.imageAssetId}
              imageAlt={item.imageAlt}
              title={item.title}
              subtitle={item.subtitle}
              description={item.description}
              href={item.href}
            />
          ))}
        </FeatureGrid>
      )}
    </WebsiteSection>
  );
}
