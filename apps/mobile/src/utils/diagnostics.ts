import type { MobilePlatform } from "@arclivo/api-client";

export interface DiagnosticReportInput {
  level: "ERROR" | "WARN" | "INFO";
  category: string;
  message: string;
  correlationId?: string;
  stack?: string;
}

const REDACTION_PATTERNS: ReadonlyArray<[RegExp, string]> = [
  [/Bearer\s+[A-Za-z0-9._-]+/gi, "Bearer [REDACTED]"],
  [/(password|token|secret|authorization|cookie|salary|marks|cvv|pin)=[^\s&]+/gi, "$1=[REDACTED]"],
  [/\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g, "[EMAIL_REDACTED]"],
  [/\b\d{10,16}\b/g, "[NUMBER_REDACTED]"],
];

export function sanitizeDiagnosticPayload(input: string): string {
  let clean = input.trim();
  for (const [pattern, replacement] of REDACTION_PATTERNS) {
    clean = clean.replace(pattern, replacement);
  }
  return clean.slice(0, 1200);
}

export function buildSanitizedDiagnosticBody(params: {
  report: DiagnosticReportInput;
  appVersion: string;
  platform: MobilePlatform;
  osVersion: string;
}) {
  return {
    level: params.report.level,
    category: params.report.category.replace(/[^a-zA-Z0-9_.-]/g, "_").slice(0, 48) || "app_error",
    message: sanitizeDiagnosticPayload(params.report.message).slice(0, 400),
    appVersion: params.appVersion.slice(0, 32),
    platform: params.platform,
    osVersion: params.osVersion.slice(0, 64),
    correlationId: params.report.correlationId?.slice(0, 80),
    sanitizedStack: params.report.stack ? sanitizeDiagnosticPayload(params.report.stack) : undefined,
  };
}
