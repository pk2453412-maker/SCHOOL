import type { WebsiteSectionRenderProps } from "../../types";
import type { CardItemListProps } from "../academics/AcademicProgramsSection";
import { EmptySection } from "../common/EmptySection";
import { FeatureGrid } from "../common/FeatureGrid";
import { IconCard } from "../common/IconCard";
import { SectionHeading } from "../common/SectionHeading";
import { WebsiteSection } from "../common/WebsiteSection";

export function WhyChooseUsSection({ config, style }: WebsiteSectionRenderProps<CardItemListProps>) {
  const items = config.items ?? [];
  return (
    <WebsiteSection style={style}>
      <SectionHeading eyebrow="Our Difference" heading={config.heading} description={config.description} />
      {items.length === 0 ? (
        <EmptySection message="No key highlights have been configured for this section yet." />
      ) : (
        <FeatureGrid columns={config.columns ?? 3}>
          {items.map((item, idx) => (
            <IconCard
              key={`${item.title}-${idx}`}
              icon={item.icon || "shield"}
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
