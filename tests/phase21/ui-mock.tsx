import React from "react";
export * from "../phase17/mocks";

export const DashboardGrid = ({ children }: { children?: React.ReactNode }) => (
  <div data-testid="dashboard-grid">{children}</div>
);

export const DashboardSkeleton = () => <div data-testid="dashboard-skeleton">Loading...</div>;

export const MetricCard = ({
  title,
  value,
  description,
}: {
  title: string;
  value: string | number;
  description?: string;
}) => (
  <div data-testid="metric-card">
    <span>{title}</span>
    <strong>{value}</strong>
    {description && <small>{description}</small>}
  </div>
);

export const BarChartWidget = ({ label, data }: { label: string; data: unknown[] }) => (
  <div data-testid="bar-chart" aria-label={label}>
    bars:{data.length}
  </div>
);

export const DonutChartWidget = ({ label, data }: { label: string; data: unknown[] }) => (
  <div data-testid="donut-chart" aria-label={label}>
    slices:{data.length}
  </div>
);

export const EmptyState = ({ title, description }: { title: string; description?: string }) => (
  <div data-testid="empty-state">
    <p>{title}</p>
    {description && <p>{description}</p>}
  </div>
);

export const NativeSelect = (props: React.SelectHTMLAttributes<HTMLSelectElement>) => (
  <select {...props} />
);

export const Dialog = ({ open, children }: { open?: boolean; onOpenChange?: (v: boolean) => void; children?: React.ReactNode }) =>
  open ? <div role="dialog">{children}</div> : null;

export const DialogContent = ({ children }: { children?: React.ReactNode; className?: string }) => <div>{children}</div>;
export const DialogHeader = ({ children }: { children?: React.ReactNode }) => <div>{children}</div>;
export const DialogTitle = ({ children }: { children?: React.ReactNode }) => <h2>{children}</h2>;
export const DialogDescription = ({ children }: { children?: React.ReactNode }) => <p>{children}</p>;
export const DialogFooter = ({ children }: { children?: React.ReactNode; className?: string }) => <div>{children}</div>;
