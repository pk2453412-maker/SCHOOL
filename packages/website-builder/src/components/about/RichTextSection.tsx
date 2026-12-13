import type { WebsiteSectionRenderProps } from "../../types";
import { RichTextRenderer } from "../common/RichTextRenderer";
import { SectionHeading } from "../common/SectionHeading";
import { WebsiteSection } from "../common/WebsiteSection";

export interface RichTextSectionProps {
  heading?: string;
  description?: string;
  body: string;
}

export function RichTextSection({ config, style }: WebsiteSectionRenderProps<RichTextSectionProps>) {
  return (
    <WebsiteSection style={style}>
      <SectionHeading heading={config.heading} description={config.description} />
      <RichTextRenderer content={config.body || ""} />
    </WebsiteSection>
  );
}
