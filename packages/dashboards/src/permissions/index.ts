import { BI_WIDGET_CATALOG, type BiWidgetDefinition } from "../widgets/index.js";

export interface PermittedWidgetEvaluation {
  widgetTypeKey: string;
  visible: boolean;
  reason?: string;
  definition?: BiWidgetDefinition;
}

const CATALOG_MAP = new Map(BI_WIDGET_CATALOG.map((w) => [w.widgetTypeKey, w]));

export function filterDashboardWidgetsForViewer(input: {
  widgetTypeKeys: readonly string[];
  viewerPermissions: ReadonlySet<string>;
}): PermittedWidgetEvaluation[] {
  return input.widgetTypeKeys.map((key) => {
    const def = CATALOG_MAP.get(key);
    if (!def) {
      return { widgetTypeKey: key, visible: false, reason: "UNKNOWN_WIDGET" };
    }
    const allowed = def.requiredPermissions.some((p) => input.viewerPermissions.has(p));
    if (!allowed) {
      return { widgetTypeKey: key, visible: false, reason: "PERMISSION_DENIED" };
    }
    return { widgetTypeKey: key, visible: true, definition: def };
  });
}
