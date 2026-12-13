import type { WebsiteSectionRenderProps } from "../../types";
import { EmptySection } from "../common/EmptySection";
import { SectionHeading } from "../common/SectionHeading";
import { WebsiteSection } from "../common/WebsiteSection";
import { FaqAccordionClient } from "./FaqAccordionClient";

export interface FaqSectionProps {
  heading: string;
  description?: string;
  items?: Array<{
    question: string;
    answer: string;
  }>;
}

export function FaqSection({ config, style }: WebsiteSectionRenderProps<FaqSectionProps>) {
  const items = config.items ?? [];
  return (
    <WebsiteSection style={style}>
      <SectionHeading eyebrow="Questions & Answers" heading={config.heading} description={config.description} />
      {items.length === 0 ? (
        <EmptySection message="No frequently asked questions are configured for this release." />
      ) : (
        <FaqAccordionClient items={items} />
      )}
    </WebsiteSection>
  );
}
