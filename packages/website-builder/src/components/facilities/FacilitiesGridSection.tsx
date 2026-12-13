import type { WebsiteSectionRenderProps } from "../../types";
import type { CardItemListProps } from "../academics/AcademicProgramsSection";
import { EmptySection } from "../common/EmptySection";
import { FeatureGrid } from "../common/FeatureGrid";
import { IconCard } from "../common/IconCard";
import { SectionHeading } from "../common/SectionHeading";
import { WebsiteSection } from "../common/WebsiteSection";

export function FacilitiesGridSection({ config, style }: WebsiteSectionRenderProps<CardItemListProps>) {
  const items = config.items ?? [];
  return (
    <WebsiteSection style={style}>
      <SectionHeading eyebrow="Campus Facilities" heading={config.heading} description={config.description} />
      {items.length === 0 ? (
        <EmptySection message="No campus facilities are configured for public display." />
      ) : (
        <FeatureGrid columns={config.columns ?? 3}>
          {items.map((item, idx) => (
            <IconCard
              key={`${item.title}-${idx}`}
              icon={item.icon || "building"}
              title={item.title}
              description={item.description}
              badge={item.badge}
            />
          ))}
        </FeatureGrid>
      )}
    </WebsiteSection>
  );
}
