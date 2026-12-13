import type { WebsiteMediaMap } from "../../types";
import { ContentCard } from "../common/ContentCard";
import { ResponsiveImage } from "../common/ResponsiveImage";

export function ProfileCard({
  name,
  role,
  summary,
  quote,
  assetId,
  alt,
  media,
}: {
  name: string;
  role?: string;
  summary?: string;
  quote?: string;
  assetId?: string | null;
  alt?: string;
  media?: WebsiteMediaMap;
}) {
  return (
    <ContentCard style={{ display: "grid", gap: "0.85rem", alignContent: "start" }}>
      <ResponsiveImage
        media={media}
        assetId={assetId}
        alt={alt || `${name}${role ? ` — ${role}` : ""}`}
        variant="small"
        aspectRatio="4 / 3"
        fallbackTitle={name}
      />
      <div style={{ display: "grid", gap: "0.35rem" }}>
        <h3 style={{ fontSize: "1.125rem" }}>{name}</h3>
        {role ? (
          <p style={{ margin: 0, fontSize: "0.85rem", fontWeight: 600, color: "var(--website-primary)" }}>
            {role}
          </p>
        ) : null}
        {quote ? (
          <blockquote style={{ margin: "0.35rem 0 0", fontStyle: "italic", color: "var(--website-heading)" }}>
            &ldquo;{quote}&rdquo;
          </blockquote>
        ) : null}
        {summary ? (
          <p style={{ margin: "0.25rem 0 0", fontSize: "0.9375rem", color: "var(--website-muted)" }}>
            {summary}
          </p>
        ) : null}
      </div>
    </ContentCard>
  );
}
