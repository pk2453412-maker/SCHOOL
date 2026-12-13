import type { CSSProperties, ReactNode } from "react";
import { WebsiteLink } from "./WebsiteLink";

export function ContentCard({
  title,
  subtitle,
  badge,
  description,
  href,
  footer,
  className = "",
  style,
  children,
}: {
  title?: string;
  subtitle?: string;
  badge?: string;
  description?: string;
  href?: string;
  footer?: ReactNode;
  className?: string;
  style?: CSSProperties;
  children?: ReactNode;
}) {
  if (children !== undefined) {
    return (
      <article className={`ws-card ${className}`.trim()} style={style}>
        {children}
      </article>
    );
  }
  return (
    <article
      className={`ws-card ${className}`.trim()}
      style={{ display: "flex", flexDirection: "column", gap: "0.65rem", ...style }}
    >
      {badge ? (
        <span
          style={{
            alignSelf: "flex-start",
            fontSize: "0.75rem",
            fontWeight: 700,
            padding: "0.2rem 0.65rem",
            borderRadius: "9999px",
            backgroundColor: "var(--website-surface, #f8fafc)",
            border: "1px solid var(--website-border, #cbd5e1)",
            color: "var(--website-primary, #172554)",
          }}
        >
          {badge}
        </span>
      ) : null}
      {title ? <h3 style={{ fontSize: "1.15rem" }}>{title}</h3> : null}
      {subtitle ? (
        <p style={{ margin: 0, fontSize: "0.875rem", fontWeight: 600, color: "var(--website-primary, #172554)" }}>
          {subtitle}
        </p>
      ) : null}
      {description ? (
        <p style={{ margin: 0, fontSize: "0.9375rem", color: "var(--website-text, #475569)" }}>
          {description}
        </p>
      ) : null}
      {href ? (
        <div style={{ marginTop: "auto", paddingTop: "0.5rem" }}>
          <WebsiteLink href={href} className="ws-nav-link" >
            Learn more →
          </WebsiteLink>
        </div>
      ) : null}
      {footer}
    </article>
  );
}
