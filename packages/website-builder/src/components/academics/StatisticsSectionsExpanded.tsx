import type { z } from "zod";
import { statisticsConfigSchema } from "../../schemas/components.schema";
import { mediaWithMetricsConfigSchema } from "../../schemas/expanded-components.schema";
import type { WebsiteSectionRenderProps } from "../../types";
import {
  ResponsiveImage,
  SectionHeading,
  StatisticCard,
  WebsiteSection,
} from "../common";

type StatsCfg = z.infer<typeof statisticsConfigSchema>;
type MediaStatsCfg = z.infer<typeof mediaWithMetricsConfigSchema>;

export function StatisticsMinimalRow({ config, style }: WebsiteSectionRenderProps<StatsCfg>) {
  return (
    <WebsiteSection style={{ ...style, spacing: "standard" }} ariaLabel={config.heading}>
      <SectionHeading heading={config.heading} description={config.description} align="center" />
      <div className="ws-grid ws-grid-4" style={{ borderTop: "1px solid var(--website-border)", borderBottom: "1px solid var(--website-border)", paddingBlock: "1.25rem" }}>
        {config.items.map((stat) => (
          <StatisticCard key={stat.label} value={stat.value} label={stat.label} detail={stat.detail} compact />
        ))}
      </div>
    </WebsiteSection>
  );
}

export function StatisticsAnimatedCounters({ config, style }: WebsiteSectionRenderProps<StatsCfg>) {
  return (
    <WebsiteSection style={style} ariaLabel={config.heading}>
      <SectionHeading eyebrow="Key Milestones" heading={config.heading} description={config.description} align={style.alignment} />
      <div className="ws-grid ws-grid-3">
        {config.items.map((stat) => (
          <StatisticCard key={stat.label} value={stat.value} label={stat.label} detail={stat.detail} animate />
        ))}
      </div>
    </WebsiteSection>
  );
}

export function StatisticsImageMetrics({ config, style, media, school }: WebsiteSectionRenderProps<MediaStatsCfg>) {
  return (
    <WebsiteSection style={style} ariaLabel={config.heading}>
      <div className="ws-hero-split-grid">
        <ResponsiveImage
          media={media}
          assetId={config.imageAssetId}
          alt={config.imageAlt || `${school.schoolName} facts`}
          variant="large"
          aspectRatio="4 / 3"
        />
        <div style={{ display: "grid", gap: "1.25rem" }}>
          <SectionHeading eyebrow={config.eyebrow} heading={config.heading} description={config.description} />
          <div className="ws-grid ws-grid-2">
            {config.items.map((stat) => (
              <StatisticCard key={stat.label} value={stat.value} label={stat.label} detail={stat.detail} />
            ))}
          </div>
        </div>
      </div>
    </WebsiteSection>
  );
}

export function StatisticsAchievementMetrics({ config, style }: WebsiteSectionRenderProps<StatsCfg>) {
  return (
    <WebsiteSection style={{ ...style, background: "primary" }} ariaLabel={config.heading}>
      <SectionHeading eyebrow="Verified Academic Outcomes" heading={config.heading} description={config.description} align={style.alignment} />
      <div className="ws-grid ws-grid-3">
        {config.items.map((stat) => (
          <div
            key={stat.label}
            style={{
              padding: "1.5rem",
              borderRadius: "var(--website-radius, 0.75rem)",
              backgroundColor: "rgba(255, 255, 255, 0.1)",
              textAlign: "center",
            }}
          >
            <div style={{ fontSize: "clamp(1.85rem, 3.5vw, 2.5rem)", fontWeight: 800 }}>{stat.value}</div>
            <div style={{ fontWeight: 700, marginTop: "0.35rem" }}>{stat.label}</div>
            {stat.detail ? <p style={{ margin: "0.35rem 0 0", fontSize: "0.875rem", opacity: 0.88 }}>{stat.detail}</p> : null}
          </div>
        ))}
      </div>
    </WebsiteSection>
  );
}
