import type { ReactNode } from "react";

export function ResponsiveGrid({
  columns = 3,
  className = "",
  children,
}: {
  columns?: 1 | 2 | 3 | 4;
  className?: string;
  children: ReactNode;
}) {
  const colClass =
    columns === 1
      ? ""
      : columns === 2
        ? "ws-grid-2"
        : columns === 4
          ? "ws-grid-4"
          : "ws-grid-3";
  return <div className={`ws-grid ${colClass} ${className}`.trim()}>{children}</div>;
}
