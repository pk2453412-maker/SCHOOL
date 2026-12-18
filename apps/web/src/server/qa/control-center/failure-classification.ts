import { createHash } from "node:crypto";

export const QA_FAILURE_TYPES = [
  "APPLICATION_DEFECT", "TEST_IMPLEMENTATION", "TEST_FIXTURE", "MISSING_CONFIGURATION",
  "DEPENDENCY_FAILURE", "ENVIRONMENT_FAILURE", "RESOURCE_EXHAUSTION", "FLAKY_TEST", "UNCLASSIFIED",
] as const;
export type QaFailureType = (typeof QA_FAILURE_TYPES)[number];

export function classifyQaFailure(message: string, flaky = false): { failureType: QaFailureType; confidence: "HIGH" | "MEDIUM" | "LOW" } {
  const normalized = message.toLowerCase();
  if (flaky) return { failureType: "FLAKY_TEST", confidence: "MEDIUM" };
  if (/heap out of memory|allocation failed|resource exhausted|too many open files/.test(normalized))
    return { failureType: "RESOURCE_EXHAUSTION", confidence: "HIGH" };
  if (/fixture|factory data|test data setup/.test(normalized))
    return { failureType: "TEST_FIXTURE", confidence: "MEDIUM" };
  if (/missing environment variable|not configured|configuration is required|no such file or directory/.test(normalized))
    return { failureType: "MISSING_CONFIGURATION", confidence: "MEDIUM" };
  if (/econnrefused|enotfound|etimedout|ehostunreach|socket hang up|connection reset/.test(normalized))
    return { failureType: "DEPENDENCY_FAILURE", confidence: "MEDIUM" };
  if (/isolation|permission denied|database role|redis database/.test(normalized))
    return { failureType: "ENVIRONMENT_FAILURE", confidence: "MEDIUM" };
  if (/assertionerror|expected .+ (to|not to) |expected:|received:/.test(normalized))
    return { failureType: "APPLICATION_DEFECT", confidence: "LOW" };
  return { failureType: "UNCLASSIFIED", confidence: "LOW" };
}

export function stableQaFailureKey(testKey: string, failureType: QaFailureType): string {
  return createHash("sha256").update(`${testKey}:${failureType}`).digest("hex");
}
