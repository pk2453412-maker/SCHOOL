import crypto from "node:crypto";
import { z } from "zod";
import {
  validateAndPlanAnalyticsQuery,
  type AnalyticsQuerySpec,
  type ValidatedAnalyticsQueryPlan,
} from "@arclivo/analytics";

import { REPORT_VISUALIZATION_TYPES, type ReportVisualizationType } from "./visualizations";

export { REPORT_VISUALIZATION_TYPES, type ReportVisualizationType };

export const savedReportDefinitionSchema = z.object({
  title: z.string().trim().min(2).max(160),
  description: z.string().trim().max(500).optional(),
  datasetKey: z.string().trim().min(2).max(64),
  visualizationType: z.enum(REPORT_VISUALIZATION_TYPES).default("DATA_TABLE"),
  querySpec: z.record(z.string(), z.unknown()),
  columns: z
    .array(
      z.object({
        key: z.string().min(1).max(64),
        label: z.string().min(1).max(120),
        format: z.enum(["TEXT", "NUMBER", "MONEY_INR", "PERCENT", "DATE"]).default("TEXT"),
      }),
    )
    .max(30)
    .default([]),
  pivotConfig: z
    .object({
      rowDimension: z.string().min(1).max(64),
      columnDimension: z.string().min(1).max(64),
      valueMeasure: z.string().min(1).max(64),
      numeratorField: z.string().min(1).max(64).optional(),
      denominatorField: z.string().min(1).max(64).optional(),
    })
    .optional(),
  calculatedFields: z
    .array(
      z.object({
        key: z.string().regex(/^[a-z0-9_]{2,64}$/),
        label: z.string().min(1).max(100),
        expression: z.record(z.string(), z.unknown()),
      }),
    )
    .max(10)
    .default([]),
});

export type SavedReportDefinition = z.infer<typeof savedReportDefinitionSchema>;

export interface ValidatedSavedReportResult {
  definition: SavedReportDefinition;
  queryPlan: ValidatedAnalyticsQueryPlan;
  definitionHash: string;
}

export function validateSavedReportDefinition(
  raw: unknown,
  actorPermissions: ReadonlySet<string>,
  options?: { allowDrillDown?: boolean },
): ValidatedSavedReportResult {
  const parsed = savedReportDefinitionSchema.parse(raw);
  const queryPlan = validateAndPlanAnalyticsQuery(
    { ...parsed.querySpec, dataset: parsed.datasetKey } as AnalyticsQuerySpec,
    actorPermissions,
    options,
  );
  const definitionHash = crypto
    .createHash("sha256")
    .update(JSON.stringify(parsed))
    .digest("hex")
    .slice(0, 32);

  return {
    definition: parsed,
    queryPlan,
    definitionHash,
  };
}
