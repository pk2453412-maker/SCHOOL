import type { ReactNode } from "react";

export function WebsiteContainer({
  width = "standard",
  className = "",
  children,
}: {
  width?: "narrow" | "standard" | "wide" | "full";
  className?: string;
  children: ReactNode;
}) {
  const widthClass =
    width === "narrow"
      ? "ws-container-narrow"
      : width === "wide"
        ? "ws-container-wide"
        : width === "full"
          ? "ws-container-full"
          : "ws-container-standard";

  return <div className={`${widthClass} ${className}`.trim()}>{children}</div>;
}
