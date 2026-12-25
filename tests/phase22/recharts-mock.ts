import type { ReactNode } from "react";

function ChartPrimitive({ children }: { children?: ReactNode }) {
  return children ?? null;
}

export const Area = () => null;
export const AreaChart = ChartPrimitive;
export const Bar = () => null;
export const BarChart = ChartPrimitive;
export const CartesianGrid = () => null;
export const Cell = () => null;
export const Line = () => null;
export const LineChart = ChartPrimitive;
export const Pie = () => null;
export const PieChart = ChartPrimitive;
export const ResponsiveContainer = ChartPrimitive;
export const Tooltip = () => null;
export const XAxis = () => null;
export const YAxis = () => null;
