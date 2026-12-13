import type { WebsiteSectionRenderProps } from "../../types";
import { ResponsiveImage } from "../common/ResponsiveImage";
import { SectionHeading } from "../common/SectionHeading";
import { WebsiteSection } from "../common/WebsiteSection";

export interface PrincipalMessageProps {
  heading: string;
  name?: string;
  roleTitle?: string;
  quote?: string;
  body?: string;
  description?: string;
  portraitAssetId?: string;
  portraitAlt?: string;
}

export function PrincipalMessageSection({
  config,
  style,
  media,
  school,
}: WebsiteSectionRenderProps<PrincipalMessageProps>) {
  const messageBody = config.body || config.description || "";
  return (
    <WebsiteSection style={style}>
      <div className="ws-card" style={{ padding: "clamp(1.5rem, 3vw, 2.5rem)" }}>
        <div className="ws-hero-split-grid" style={{ gridTemplateColumns: "minmax(0, 260px) minmax(0, 1fr)" }}>
          <div style={{ display: "grid", gap: "0.75rem", alignContent: "start" }}>
            <ResponsiveImage
              media={media}
              assetId={config.portraitAssetId}
              alt={config.portraitAlt || `${config.name || "Principal"} portrait`}
              fallbackTitle={config.name || "School Leadership"}
              variant="small"
              aspectRatio="1 / 1"
            />
            {config.name ? (
              <div>
                <strong style={{ display: "block", fontSize: "1.05rem" }}>{config.name}</strong>
                <span style={{ fontSize: "0.875rem", color: "var(--website-muted, #64748b)" }}>
                  {config.roleTitle || `Principal, ${school.schoolName}`}
                </span>
              </div>
            ) : null}
          </div>
          <div style={{ display: "grid", gap: "1rem", alignContent: "center" }}>
            <SectionHeading eyebrow="Leadership" heading={config.heading} />
            {config.quote ? (
              <blockquote
                style={{
                  margin: 0,
                  paddingLeft: "1rem",
                  borderLeft: "3px solid var(--website-primary, #172554)",
                  fontStyle: "italic",
                  fontSize: "1.1rem",
                  color: "var(--website-heading, #101828)",
                }}
              >
                {config.quote}
              </blockquote>
            ) : null}
            {messageBody ? <p style={{ margin: 0 }}>{messageBody}</p> : null}
          </div>
        </div>
      </div>
    </WebsiteSection>
  );
}
