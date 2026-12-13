import type { ReactNode } from "react";
import { WebsiteLink } from "./WebsiteLink";

export function WebsiteButton({
  href,
  label,
  variant = "primary",
  className = "",
  icon,
  openInNewTab,
}: {
  href?: string;
  label: string;
  variant?: "primary" | "secondary";
  className?: string;
  icon?: ReactNode;
  openInNewTab?: boolean;
}) {
  const cls = `ws-btn ${variant === "secondary" ? "ws-btn-secondary" : "ws-btn-primary"} ${className}`.trim();
  if (!href) {
    return (
      <span className={cls}>
        <span>{label}</span>
        {icon}
      </span>
    );
  }
  return (
    <WebsiteLink href={href} className={cls} openInNewTab={openInNewTab}>
      <span>{label}</span>
      {icon}
    </WebsiteLink>
  );
}
