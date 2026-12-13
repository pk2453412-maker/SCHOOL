import type { WebsiteSectionRenderProps } from "../../types";
import type { CardItemListProps } from "../academics/AcademicProgramsSection";
import { EmptySection } from "../common/EmptySection";
import { FeatureGrid } from "../common/FeatureGrid";
import { IconCard } from "../common/IconCard";
import { SectionHeading } from "../common/SectionHeading";
import { WebsiteSection } from "../common/WebsiteSection";

export function AchievementsSection({ config, style }: WebsiteSectionRenderProps<CardItemListProps>) {
  const items = config.items ?? [];
  return (
    <WebsiteSection style={style}>
      <SectionHeading eyebrow="Recognition" heading={config.heading} description={config.description} />
      {items.length === 0 ? (
        <EmptySection message="No published achievements are configured yet." />
      ) : (
        <FeatureGrid columns={config.columns ?? 3}>
          {items.map((item, idx) => (
            <IconCard
              key={`${item.title}-${idx}`}
              icon={item.icon || "trophy"}
              title={item.title}
              description={item.description}
              badge={item.badge || item.subtitle}
            />
          ))}
        </FeatureGrid>
      )}
    </WebsiteSection>
  );
}
