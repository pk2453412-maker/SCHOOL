import type { WebsiteSectionRenderProps } from "../../types";
import { ContentCard } from "../common/ContentCard";
import { ResponsiveGrid } from "../common/ResponsiveGrid";
import { SectionHeading } from "../common/SectionHeading";
import { WebsiteSection } from "../common/WebsiteSection";

export interface MissionVisionProps {
  heading: string;
  description?: string;
  missionTitle?: string;
  mission?: string;
  visionTitle?: string;
  vision?: string;
  values?: string[];
}

export function MissionVisionSection({ config, style }: WebsiteSectionRenderProps<MissionVisionProps>) {
  return (
    <WebsiteSection style={style}>
      <SectionHeading eyebrow="Purpose & Values" heading={config.heading} description={config.description} />
      <ResponsiveGrid columns={2}>
        <ContentCard
          badge="Mission"
          title={config.missionTitle || "Our Mission"}
          description={config.mission || "Our school mission statement is configured in the website draft."}
        />
        <ContentCard
          badge="Vision"
          title={config.visionTitle || "Our Vision"}
          description={config.vision || "Our school vision statement is configured in the website draft."}
        />
      </ResponsiveGrid>
      {config.values && config.values.length > 0 ? (
        <div style={{ display: "flex", flexWrap: "wrap", gap: "0.65rem", marginTop: "1.5rem" }}>
          {config.values.map((value) => (
            <span
              key={value}
              className="ws-card"
              style={{ padding: "0.5rem 1rem", fontSize: "0.875rem", fontWeight: 600 }}
            >
              {value}
            </span>
          ))}
        </div>
      ) : null}
    </WebsiteSection>
  );
}
