import type { WebsiteSectionRenderProps } from "../../types";
import { ContentCard } from "../common/ContentCard";
import { EmptySection } from "../common/EmptySection";
import { FeatureGrid } from "../common/FeatureGrid";
import { SectionHeading } from "../common/SectionHeading";
import { WebsiteSection } from "../common/WebsiteSection";

export interface CardItemListProps {
  heading: string;
  description?: string;
  columns?: 2 | 3 | 4;
  items?: Array<{
    title: string;
    description?: string;
    subtitle?: string;
    badge?: string;
    icon?: string;
    imageAssetId?: string;
    imageAlt?: string;
    href?: string;
  }>;
}

export function AcademicProgramsSection({ config, style }: WebsiteSectionRenderProps<CardItemListProps>) {
  const items = config.items ?? [];
  return (
    <WebsiteSection style={style}>
      <SectionHeading eyebrow="Academics" heading={config.heading} description={config.description} />
      {items.length === 0 ? (
        <EmptySection message="No academic programs have been added to this release." />
      ) : (
        <FeatureGrid columns={config.columns ?? 3}>
          {items.map((item, idx) => (
            <ContentCard
              key={`${item.title}-${idx}`}
              title={item.title}
              subtitle={item.subtitle}
              badge={item.badge}
              description={item.description}
              href={item.href}
            />
          ))}
        </FeatureGrid>
      )}
    </WebsiteSection>
  );
}
