export type QaTestType =
  | "SMOKE"
  | "UNIT"
  | "INTEGRATION"
  | "API"
  | "E2E"
  | "PERMISSION"
  | "TENANT_ISOLATION"
  | "REGRESSION"
  | "RESPONSIVE"
  | "VISUAL"
  | "DOCUMENT"
  | "PERFORMANCE"
  | "BUILD";

export type QaTestStatus = "passed" | "failed" | "blocked" | "skipped" | "flaky" | "not_executed";

export type QaTestResult = {
  schemaVersion: 1;
  runId: string;
  testId: string;
  featureIds: string[];
  module: string;
  role?: string;
  testType: QaTestType;
  status: QaTestStatus;
  startedAt: string;
  finishedAt?: string;
  durationMs?: number;
  browser?: string;
  viewport?: string;
  route?: string;
  attempts: number;
  failureSummary?: string;
  artifactReferences: string[];
};
