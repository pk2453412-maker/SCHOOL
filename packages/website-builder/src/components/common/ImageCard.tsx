import type { WebsiteMediaMap } from "../../types";
import { ResponsiveImage } from "./ResponsiveImage";
import { WebsiteLink } from "./WebsiteLink";

export function ImageCard({
  media,
  assetId,
  imageAlt,
  title,
  subtitle,
  description,
  href,
}: {
  media?: WebsiteMediaMap;
  assetId?: string | null;
  imageAlt?: string;
  title: string;
  subtitle?: string;
  description?: string;
  href?: string;
}) {
  return (
    <article className="ws-card" style={{ padding: 0, overflow: "hidden", display: "flex", flexDirection: "column" }}>
      <ResponsiveImage
        media={media}
        assetId={assetId}
        alt={imageAlt || title}
        fallbackTitle={title}
        variant="medium"
        aspectRatio="16 / 10"
      />
      <div style={{ padding: "1.25rem 1.5rem", display: "grid", gap: "0.5rem" }}>
        {subtitle ? (
          <span style={{ fontSize: "0.8125rem", fontWeight: 600, color: "var(--website-primary, #172554)" }}>
            {subtitle}
          </span>
        ) : null}
        <h3 style={{ fontSize: "1.125rem" }}>{title}</h3>
        {description ? <p style={{ margin: 0, fontSize: "0.9375rem" }}>{description}</p> : null}
        {href ? (
          <div style={{ paddingTop: "0.35rem" }}>
            <WebsiteLink href={href} className="ws-nav-link">
              Explore →
            </WebsiteLink>
          </div>
        ) : null}
      </div>
    </article>
  );
}
