import type { CSSProperties, ReactNode } from "react";
import { FONT_STACKS, LINE_HEIGHT, RADIUS_VALUES, SHADOW_VALUES } from "../../themes/theme-compiler";
import type { WebsiteSectionStyle } from "../../types";
import { WebsiteContainer } from "./WebsiteContainer";

const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;
const SAFE_ANCHOR_RE = /^[a-z0-9][a-z0-9-]{0,63}$/;

export function WebsiteSection({
  id,
  ariaLabel,
  style,
  className = "",
  children,
}: {
  id?: string;
  ariaLabel?: string;
  style?: WebsiteSectionStyle;
  className?: string;
  children: ReactNode;
}) {
  const spacing = style?.spacing ?? "comfortable";
  const background = style?.background ?? "transparent";
  const alignment = style?.alignment ?? "left";
  const containerWidth = style?.containerWidth ?? "wide";
  const visibilityClass = [
    style?.hideOnMobile ? "ws-hide-mobile" : "",
    style?.hideOnTablet ? "ws-hide-tablet" : "",
    style?.hideOnDesktop ? "ws-hide-desktop" : "",
  ]
    .filter(Boolean)
    .join(" ");

  const alignClass =
    alignment === "center"
      ? "ws-align-center"
      : alignment === "right"
        ? "ws-align-right"
        : "";

  const resolvedAnchor =
    style?.anchorId && SAFE_ANCHOR_RE.test(style.anchorId) ? style.anchorId : id;

  const customVars: Record<string, string> = {};
  if (style?.backgroundColor && HEX_COLOR_RE.test(style.backgroundColor)) {
    customVars["--ws-sec-bg"] = style.backgroundColor;
  }
  if (style?.textColor && HEX_COLOR_RE.test(style.textColor)) {
    customVars["--ws-sec-text"] = style.textColor;
  }
  if (style?.borderColor && HEX_COLOR_RE.test(style.borderColor)) {
    customVars["--website-border"] = style.borderColor;
  }
  if (style?.borderRadius && style.borderRadius !== "inherit") {
    customVars["--website-radius"] = RADIUS_VALUES[style.borderRadius];
  }
  if (style?.shadow && style.shadow !== "inherit") {
    customVars["--website-shadow"] = SHADOW_VALUES[style.shadow];
  }
  if (style?.fontFamily && style.fontFamily in FONT_STACKS) {
    customVars["--website-font-body"] = FONT_STACKS[style.fontFamily];
    customVars["--website-font-heading"] = FONT_STACKS[style.fontFamily];
  }
  if (style?.lineHeightPreset && style.lineHeightPreset !== "inherit") {
    customVars["--website-line-height"] = LINE_HEIGHT[style.lineHeightPreset];
  }

  return (
    <section
      id={resolvedAnchor}
      aria-label={ariaLabel}
      className={`ws-section ${alignClass} ${visibilityClass} ${className}`.trim()}
      data-spacing={spacing}
      data-padding={style?.paddingPreset}
      data-margin={style?.marginPreset}
      data-bg={background}
      data-gradient={style?.backgroundGradient}
      data-min-height={style?.minHeight}
      data-valign={style?.verticalAlign}
      data-font-size={style?.fontSizePreset}
      data-font-weight={style?.fontWeight}
      style={Object.keys(customVars).length > 0 ? (customVars as CSSProperties) : undefined}
    >
      <WebsiteContainer width={containerWidth}>{children}</WebsiteContainer>
    </section>
  );
}
