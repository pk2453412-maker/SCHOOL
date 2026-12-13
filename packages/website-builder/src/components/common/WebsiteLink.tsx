import type { CSSProperties, ReactNode } from "react";
import { sanitizeHref, isSafeExternalHttpsHref } from "../../utils/safety";

export function WebsiteLink({
  href,
  className = "",
  style,
  ariaCurrent,
  openInNewTab,
  children,
}: {
  href: string;
  className?: string;
  style?: CSSProperties;
  ariaCurrent?: "page" | undefined;
  openInNewTab?: boolean;
  children: ReactNode;
}) {
  const safeHref = sanitizeHref(href, "/");
  const external = openInNewTab || isSafeExternalHttpsHref(safeHref);
  return (
    <a
      href={safeHref}
      className={className}
      style={style}
      aria-current={ariaCurrent}
      {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
    >
      {children}
    </a>
  );
}
