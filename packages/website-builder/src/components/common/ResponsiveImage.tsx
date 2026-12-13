import type { WebsiteImageVariant } from "../../media/media-resolver";
import { resolveWebsiteMediaAsset } from "../../media/media-resolver";
import type { WebsiteMediaMap } from "../../types";

export function ResponsiveImage({
  media,
  assetId,
  alt,
  variant = "medium",
  aspectRatio = "16 / 9",
  objectFit = "cover",
  objectPosition = "center",
  overlayIntensity = "none",
  filter = "none",
  priority = false,
  className = "",
  fallbackTitle = "School campus",
}: {
  media?: WebsiteMediaMap;
  assetId?: string | null;
  alt?: string;
  variant?: WebsiteImageVariant;
  aspectRatio?: string;
  objectFit?: "cover" | "contain" | "fill";
  objectPosition?: "center" | "top" | "bottom" | "left" | "right";
  overlayIntensity?: "none" | "subtle" | "dark";
  filter?: "none" | "grayscale" | "warm" | "crisp";
  priority?: boolean;
  className?: string;
  fallbackTitle?: string;
}) {
  const resolved = resolveWebsiteMediaAsset(media, assetId, { variant, fallbackAlt: alt });

  if (!resolved) {
    return (
      <div
        role="img"
        aria-label={alt || fallbackTitle}
        className={className}
        style={{
          aspectRatio,
          width: "100%",
          borderRadius: "var(--website-radius, 0.75rem)",
          border: "1px solid var(--website-border, #cbd5e1)",
          background:
            "linear-gradient(135deg, var(--website-surface, #f8fafc) 0%, color-mix(in srgb, var(--website-primary, #172554) 12%, var(--website-surface, #f8fafc)) 100%)",
          display: "grid",
          placeItems: "center",
          padding: "1.5rem",
          color: "var(--website-muted, #64748b)",
          textAlign: "center",
          fontSize: "0.875rem",
          fontWeight: 500,
        }}
      >
        <span>{alt || fallbackTitle}</span>
      </div>
    );
  }

  const resolvedFilter =
    filter === "grayscale"
      ? "grayscale(100%)"
      : filter === "warm"
        ? "sepia(14%) saturate(108%)"
        : filter === "crisp"
          ? "contrast(106%) saturate(104%)"
          : undefined;

  return (
    <div
      style={{
        position: "relative",
        aspectRatio,
        width: "100%",
        overflow: "hidden",
        borderRadius: "var(--website-radius, 0.75rem)",
        backgroundColor: "var(--website-surface, #f8fafc)",
      }}
      className={className}
    >
      <img
        src={resolved.url}
        alt={alt || resolved.alt}
        width={resolved.width ?? 1200}
        height={resolved.height ?? 675}
        loading={priority ? "eager" : "lazy"}
        decoding={priority ? "sync" : "async"}
        fetchPriority={priority ? "high" : "auto"}
        style={{
          width: "100%",
          height: "100%",
          objectFit,
          objectPosition,
          filter: resolvedFilter,
          display: "block",
        }}
      />
      {overlayIntensity !== "none" ? (
        <div
          aria-hidden="true"
          style={{
            position: "absolute",
            inset: 0,
            pointerEvents: "none",
            background:
              overlayIntensity === "dark"
                ? "linear-gradient(180deg, rgba(15, 23, 42, 0.25) 0%, rgba(15, 23, 42, 0.62) 100%)"
                : "linear-gradient(180deg, rgba(15, 23, 42, 0.05) 0%, rgba(15, 23, 42, 0.28) 100%)",
          }}
        />
      ) : null}
    </div>
  );
}
