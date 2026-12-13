import { z } from "zod";

export const DASHBOARD_BREAKPOINTS = {
  DESKTOP: { columns: 12, label: "Desktop (>= 1280px)" },
  TABLET: { columns: 8, label: "Tablet (>= 768px)" },
  MOBILE: { columns: 4, label: "Mobile (< 768px)" },
  WIDE: { columns: 12, label: "Widescreen (>= 1536px)" },
} as const;

export type DashboardBreakpoint = keyof typeof DASHBOARD_BREAKPOINTS;

export const gridWidgetPlacementSchema = z.object({
  widgetId: z.string().min(1).max(80),
  breakpoint: z.enum(["DESKTOP", "TABLET", "MOBILE", "WIDE"]).default("DESKTOP"),
  x: z.number().int().min(0).max(11),
  y: z.number().int().min(0).max(100),
  w: z.number().int().min(1).max(12),
  h: z.number().int().min(1).max(12),
});

export type GridWidgetPlacement = z.infer<typeof gridWidgetPlacementSchema>;

function overlaps(a: GridWidgetPlacement, b: GridWidgetPlacement): boolean {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

export function validateResponsiveGridLayout(placements: ReadonlyArray<GridWidgetPlacement>): {
  valid: boolean;
  errors: string[];
} {
  const errors: string[] = [];
  const byBreakpoint = new Map<string, GridWidgetPlacement[]>();

  for (const item of placements) {
    const parsed = gridWidgetPlacementSchema.parse(item);
    const maxCols = DASHBOARD_BREAKPOINTS[parsed.breakpoint].columns;
    if (parsed.x + parsed.w > maxCols) {
      errors.push(
        `Widget "${parsed.widgetId}" exceeds ${parsed.breakpoint} ${maxCols}-column width (x=${parsed.x}, w=${parsed.w}).`,
      );
    }
    const list = byBreakpoint.get(parsed.breakpoint) ?? [];
    for (const existing of list) {
      if (existing.widgetId === parsed.widgetId) {
        errors.push(`Duplicate widget placement "${parsed.widgetId}" on ${parsed.breakpoint}.`);
      } else if (overlaps(existing, parsed)) {
        errors.push(`Widget collision on ${parsed.breakpoint} between "${existing.widgetId}" and "${parsed.widgetId}".`);
      }
    }
    list.push(parsed);
    byBreakpoint.set(parsed.breakpoint, list);
  }

  return { valid: errors.length === 0, errors };
}

export function resolveNonOverlappingGrid(placements: ReadonlyArray<GridWidgetPlacement>): GridWidgetPlacement[] {
  const sorted = [...placements].sort((a, b) => (a.y !== b.y ? a.y - b.y : a.x - b.x));
  const placed: GridWidgetPlacement[] = [];

  for (const item of sorted) {
    const maxCols = DASHBOARD_BREAKPOINTS[item.breakpoint].columns;
    const width = Math.min(item.w, maxCols);
    let candidate: GridWidgetPlacement = { ...item, w: width, x: Math.min(item.x, maxCols - width) };
    while (placed.some((p) => p.breakpoint === candidate.breakpoint && overlaps(p, candidate))) {
      candidate = { ...candidate, y: candidate.y + 1 };
    }
    placed.push(candidate);
  }
  return placed;
}
