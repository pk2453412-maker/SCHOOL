import { MapPin } from "lucide-react";
import { isSafeApprovedMapEmbedUrl, sanitizeHref } from "../../utils/safety";
import { ContentCard } from "../common/ContentCard";
import { WebsiteButton } from "../common/WebsiteButton";

export function SafeMapEmbed({
  title,
  embedUrl,
  directionsHref,
  address,
  height = 320,
}: {
  title: string;
  embedUrl?: string;
  directionsHref?: string;
  address?: string | null;
  height?: number;
}) {
  const validEmbed = embedUrl && isSafeApprovedMapEmbedUrl(embedUrl) ? embedUrl : null;
  const safeDirections = directionsHref ? sanitizeHref(directionsHref, "") : "";

  if (!validEmbed) {
    return (
      <ContentCard style={{ display: "grid", gap: "0.75rem", alignContent: "center", minHeight: "220px" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", fontWeight: 700 }}>
          <MapPin size={18} aria-hidden="true" />
          <span>{title}</span>
        </div>
        {address ? <p style={{ margin: 0, color: "var(--website-muted)" }}>{address}</p> : null}
        {safeDirections ? (
          <div>
            <WebsiteButton href={safeDirections} label="Open Directions" variant="secondary" openInNewTab={safeDirections.startsWith("https://")} />
          </div>
        ) : (
          <p style={{ margin: 0, fontSize: "0.85rem", color: "var(--website-muted)" }}>
            Campus directions URL can be configured by the school administrator.
          </p>
        )}
      </ContentCard>
    );
  }

  return (
    <div style={{ display: "grid", gap: "0.75rem" }}>
      <iframe
        title={title}
        src={validEmbed}
        loading="lazy"
        referrerPolicy="no-referrer-when-downgrade"
        style={{
          width: "100%",
          height: `${height}px`,
          border: "1px solid var(--website-border)",
          borderRadius: "var(--website-radius, 0.75rem)",
        }}
      />
      {safeDirections ? (
        <div>
          <WebsiteButton href={safeDirections} label="Open Directions" variant="secondary" openInNewTab={safeDirections.startsWith("https://")} />
        </div>
      ) : null}
    </div>
  );
}
