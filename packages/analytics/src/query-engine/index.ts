import { z } from "zod";
import { getAnalyticsDatasetDefinition } from "../datasets/index.js";
import {
  ANALYTICS_DATE_PRESETS,
  ANALYTICS_FILTER_OPERATORS,
  type AnalyticsDatasetDefinition,
  type AnalyticsQuerySpec,
} from "../types/index.js";

const RAW_SQL_BLOCK_PATTERN = /\b(SELECT\s+\*|UNION\s+SELECT|DROP\s+TABLE|pg_catalog|information_schema|;--)\b/i;

export const analyticsQuerySpecSchema = z.object({
  dataset: z.string().trim().regex(/^[a-z0-9_]{2,64}$/),
  dimensions: z.array(z.string().regex(/^[a-z0-9_]{2,64}$/)).max(6).default([]),
  measures: z.array(z.string().regex(/^[a-z0-9_]{2,64}$/)).min(1).max(12),
  filters: z
    .array(
      z.object({
        field: z.string().regex(/^[a-z0-9_]{2,64}$/),
        operator: z.enum(ANALYTICS_FILTER_OPERATORS),
        value: z
          .union([
            z.string().max(200),
            z.number().finite(),
            z.boolean(),
            z.array(z.union([z.string().max(120), z.number().finite()])).max(50),
          ])
          .optional(),
      }),
    )
    .max(20)
    .default([]),
  datePreset: z.enum(ANALYTICS_DATE_PRESETS).optional(),
  dateRange: z
    .object({
      fromIso: z.string().min(8).max(40),
      toIso: z.string().min(8).max(40),
    })
    .optional(),
  sort: z
    .array(
      z.object({
        field: z.string().regex(/^[a-z0-9_]{2,64}$/),
        direction: z.enum(["asc", "desc"]),
      }),
    )
    .max(5)
    .optional(),
  limit: z.number().int().min(1).max(5000).default(100),
  offset: z.number().int().min(0).max(50000).default(0),
});

export interface ValidatedAnalyticsQueryPlan {
  dataset: AnalyticsDatasetDefinition;
  spec: AnalyticsQuerySpec;
  complexityCost: number;
  selectedFields: string[];
}

export function validateAndPlanAnalyticsQuery(
  rawSpec: unknown,
  actorPermissions: ReadonlySet<string>,
  options?: { allowDrillDown?: boolean },
): ValidatedAnalyticsQueryPlan {
  const serialized = JSON.stringify(rawSpec);
  if (RAW_SQL_BLOCK_PATTERN.test(serialized)) {
    throw new Error("SECURITY_VIOLATION: Raw SQL fragments are strictly rejected by the BI query engine.");
  }

  const parsed = analyticsQuerySpecSchema.parse(rawSpec);
  const dataset = getAnalyticsDatasetDefinition(parsed.dataset);
  if (!dataset) {
    throw new Error(`Unknown or non-allowlisted dataset "${parsed.dataset}".`);
  }

  const hasDatasetPerm = dataset.requiredPermissions.some((p) => actorPermissions.has(p));
  if (!hasDatasetPerm) {
    throw new Error(
      `PERMISSION_DENIED: Dataset "${dataset.displayName}" requires one of [${dataset.requiredPermissions.join(", ")}].`,
    );
  }

  if (options?.allowDrillDown && dataset.drillDownPermission && !actorPermissions.has(dataset.drillDownPermission)) {
    throw new Error(
      `DRILL_DOWN_DENIED: Aggregate access does not grant row detail access (${dataset.drillDownPermission}).`,
    );
  }

  const fieldMap = new Map(dataset.fields.map((f) => [f.key, f]));

  for (const d of parsed.dimensions) {
    const def = fieldMap.get(d);
    if (!def || def.role !== "DIMENSION") {
      throw new Error(`Disallowed or invalid grouping dimension "${d}" on dataset "${dataset.datasetKey}".`);
    }
    if (def.requiredPermission && !actorPermissions.has(def.requiredPermission)) {
      throw new Error(`FIELD_PERMISSION_DENIED: Missing permission for dimension "${d}".`);
    }
  }

  for (const m of parsed.measures) {
    const def = fieldMap.get(m);
    if (!def || def.role !== "MEASURE") {
      throw new Error(`Disallowed or invalid measure "${m}" on dataset "${dataset.datasetKey}".`);
    }
    if (def.requiredPermission && !actorPermissions.has(def.requiredPermission)) {
      throw new Error(`FIELD_PERMISSION_DENIED: Missing confidential field permission "${def.requiredPermission}" for measure "${m}".`);
    }
  }

  for (const f of parsed.filters) {
    const def = fieldMap.get(f.field);
    if (!def) {
      throw new Error(`Disallowed filter field "${f.field}" on dataset "${dataset.datasetKey}".`);
    }
    if (def.requiredPermission && !actorPermissions.has(def.requiredPermission)) {
      throw new Error(`FIELD_PERMISSION_DENIED: Missing permission to filter by "${f.field}".`);
    }
  }

  const boundedLimit = Math.min(parsed.limit ?? 100, dataset.maxRowLimit);
  const complexityCost = parsed.dimensions.length * 10 + parsed.measures.length * 5 + parsed.filters.length * 3;
  if (complexityCost > 160) {
    throw new Error(`QUERY_COMPLEXITY_LIMIT: Query complexity score (${complexityCost}) exceeds safe ceiling (160).`);
  }

  return {
    dataset,
    spec: { ...parsed, limit: boundedLimit },
    complexityCost,
    selectedFields: [...parsed.dimensions, ...parsed.measures],
  };
}
