export const ANALYTICS_FRESHNESS_MODES = [
  "LIVE_QUERY",
  "RECENT_CACHE",
  "SCHEDULED_SNAPSHOT",
  "HISTORICAL_SNAPSHOT",
  "PROVISIONAL",
  "UNAVAILABLE",
] as const;
export type AnalyticsFreshnessMode = (typeof ANALYTICS_FRESHNESS_MODES)[number];

export const ANALYTICS_AGGREGATIONS = [
  "COUNT",
  "DISTINCT_COUNT",
  "SUM",
  "AVG",
  "MIN",
  "MAX",
  "PERCENTAGE",
  "RATIO",
  "WEIGHTED_AVG",
] as const;
export type AnalyticsAggregationKind = (typeof ANALYTICS_AGGREGATIONS)[number];

export const ANALYTICS_DATE_PRESETS = [
  "today",
  "yesterday",
  "current_week",
  "previous_week",
  "current_month",
  "previous_month",
  "current_quarter",
  "financial_year",
  "academic_session",
  "custom",
] as const;
export type AnalyticsDatePreset = (typeof ANALYTICS_DATE_PRESETS)[number];

export const ANALYTICS_FILTER_OPERATORS = [
  "eq",
  "neq",
  "gt",
  "gte",
  "lt",
  "lte",
  "between",
  "in",
  "contains",
  "is_null",
] as const;
export type AnalyticsFilterOperator = (typeof ANALYTICS_FILTER_OPERATORS)[number];

export interface AnalyticsFieldDefinition {
  key: string;
  label: string;
  dataType: "string" | "number" | "minor_money" | "boolean" | "date";
  role: "DIMENSION" | "MEASURE" | "FILTER_ONLY";
  sensitiveClassification?: "PUBLIC_AGGREGATE" | "PII_RESTRICTED" | "FINANCIAL_CONFIDENTIAL" | "PAYROLL_CONFIDENTIAL";
  requiredPermission?: string;
}

export interface ApprovedDatasetRelationship {
  targetDatasetKey: string;
  cardinality: "MANY_TO_ONE" | "ONE_TO_ONE";
  joinDescription: string;
}

export interface AnalyticsDatasetDefinition {
  datasetKey: string;
  displayName: string;
  description: string;
  domain: string;
  requiredPermissions: readonly string[];
  drillDownPermission?: string;
  fields: readonly AnalyticsFieldDefinition[];
  approvedRelationships: readonly ApprovedDatasetRelationship[];
  supportedAggregations: readonly AnalyticsAggregationKind[];
  maxRowLimit: number;
  freshnessDefault: AnalyticsFreshnessMode;
}

export interface AnalyticsMetricDefinition {
  metricKey: string;
  displayName: string;
  businessDefinition: string;
  datasetKey: string;
  calculationMethod: string;
  numeratorDescription?: string;
  denominatorDescription?: string;
  dateBasis: string;
  unit: "COUNT" | "PERCENT" | "PERCENT_POINTS" | "MINOR_CURRENCY" | "HOURS" | "RATIO";
  requiredPermissions: readonly string[];
  supportedDimensions: readonly string[];
  definitionVersion: number;
}

export interface AnalyticsFilterClause {
  field: string;
  operator: AnalyticsFilterOperator;
  value?: string | number | boolean | Array<string | number>;
}

export interface AnalyticsQuerySpec {
  dataset: string;
  dimensions: string[];
  measures: string[];
  filters: AnalyticsFilterClause[];
  datePreset?: AnalyticsDatePreset;
  dateRange?: { fromIso: string; toIso: string };
  sort?: Array<{ field: string; direction: "asc" | "desc" }>;
  limit?: number;
  offset?: number;
}

export interface MetricMeasurementValue {
  metricKey: string;
  value: number | null;
  status: "OK" | "MISSING_DATA" | "UNAVAILABLE";
  freshness: AnalyticsFreshnessMode;
  calculatedAtIso: string;
  numerator?: number;
  denominator?: number;
  definitionVersion: number;
  unit: AnalyticsMetricDefinition["unit"];
}
