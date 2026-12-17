import type { WebsiteSectionRenderProps } from "../../types";
import { EmptySection } from "../common/EmptySection";
import { ResponsiveGrid } from "../common/ResponsiveGrid";
import { SectionHeading } from "../common/SectionHeading";
import { WebsiteSection } from "../common/WebsiteSection";

export interface SchoolStatisticsProps {
  heading: string;
  description?: string;
  items?: Array<{
    value: string;
    label: string;
    detail?: string;
  }>;
}

export function SchoolStatisticsSection({ config, style }: WebsiteSectionRenderProps<SchoolStatisticsProps>) {
  const items = config.items ?? [];
  const cols = items.length === 2 ? 2 : items.length === 4 ? 4 : 3;

  return (
    <WebsiteSection style={style}>
      <SectionHeading eyebrow="By the numbers" heading={config.heading} description={config.description} />
      {items.length === 0 ? (
        <EmptySection message="No public statistics are configured for this section yet." />
      ) : (
        <ResponsiveGrid columns={cols}>
          {items.map((stat, idx) => (
            <div key={`${stat.label}-${idx}`} className="ws-card" style={{ display: "grid", gap: "0.35rem" }}>
              <strong style={{ fontSize: "clamp(1.5rem, 3.2cqi, 2.5rem)", color: "var(--website-primary, #172554)" }}>
                {stat.value}
              </strong>
              <span style={{ fontWeight: 700, fontSize: "1rem", color: "var(--website-heading, #101828)" }}>
                {stat.label}
              </span>
              {stat.detail ? (
                <span style={{ fontSize: "0.875rem", color: "var(--website-muted, #64748b)" }}>{stat.detail}</span>
              ) : null}
            </div>
          ))}
        </ResponsiveGrid>
      )}
    </WebsiteSection>
  );
}
