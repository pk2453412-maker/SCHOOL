import type { ReactNode } from "react";
import { ResponsiveGrid } from "./ResponsiveGrid";

export function FeatureGrid({
  columns = 3,
  className = "",
  children,
}: {
  columns?: 2 | 3 | 4;
  className?: string;
  children: ReactNode;
}) {
  return (
    <ResponsiveGrid columns={columns} className={className}>
      {children}
    </ResponsiveGrid>
  );
}
