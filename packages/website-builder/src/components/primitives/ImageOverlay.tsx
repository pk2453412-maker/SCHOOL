import type { ReactNode } from "react";
import type { WebsiteMediaMap } from "../../types";
import { ResponsiveImage } from "../common/ResponsiveImage";

export function ImageOverlay({
  media,
  assetId,
  alt,
  aspectRatio = "16 / 9",
  strength = "medium",
  children,
}: {
  media?: WebsiteMediaMap;
  assetId?: string | null;
  alt?: string;
  aspectRatio?: string;
  strength?: "subtle" | "medium" | "dark";
  children: ReactNode;
}) {
  return (
    <div
      style={{
        position: "relative",
        borderRadius: "var(--website-radius, 0.75rem)",
        overflow: "hidden",
        minHeight: "280px",
      }}
    >
      <ResponsiveImage
        media={media}
        assetId={assetId}
        alt={alt}
        variant="large"
        aspectRatio={aspectRatio}
        overlayIntensity={strength === "dark" ? "dark" : "subtle"}
      />
      <div
        style={{
          position: "relative",
          zIndex: 2,
          padding: "1.5rem",
          background:
            "linear-gradient(180deg, rgba(15, 23, 42, 0.78) 0%, rgba(15, 23, 42, 0.92) 100%)",
          color: "#FFFFFF",
        }}
      >
        {children}
      </div>
    </div>
  );
}
