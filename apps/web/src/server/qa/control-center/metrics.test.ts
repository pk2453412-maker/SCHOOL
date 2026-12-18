import { describe, expect, it } from "vitest";
import { calculateCoverage, classifyResult, compareQaResults, evaluateQaReleaseReadiness, summarizeQaRuns } from "./metrics";

describe("QA metrics", () => {
  it("summarizes only recorded test counts and leaves pass rate empty without executed tests", () => {
    const summary = summarizeQaRuns([
      { expectedTests: null, completedTests: 4, passedTests: 2, failedTests: 1, skippedTests: 1, blockedTests: 0, flakyTests: 0, pendingTests: 0 },
    ], 0);

    expect(summary.totalExecutedTests).toBe(3);
    expect(summary.passRate).toBeCloseTo(2 / 3);
    expect(summarizeQaRuns([], 0).passRate).toBeNull();
    expect(summarizeQaRuns([], 0).expectedTests).toBeNull();
  });

  it("keeps unverified gates out of ready status", () => {
    expect(evaluateQaReleaseReadiness([
      { key: "browser", required: true, verified: false, passed: false, summary: "No browser evidence." },
    ]).status).toBe("NOT_VERIFIED");
    expect(evaluateQaReleaseReadiness([
      { key: "environment", required: true, verified: false, passed: false, blocked: true, summary: "Isolation check blocked." },
    ]).status).toBe("BLOCKED");
    expect(evaluateQaReleaseReadiness([
      { key: "functional", required: true, verified: true, passed: false, summary: "A test failed." },
    ]).status).toBe("NOT_READY");
    expect(evaluateQaReleaseReadiness([
      { key: "functional", required: true, verified: true, passed: true, summary: "Passed." },
    ]).status).toBe("READY_FOR_REVIEW");
  });

  it("bounds coverage and detects flaky recovery from prior results", () => {
    expect(calculateCoverage(0, 0)).toBeNull();
    expect(calculateCoverage(4, 9)).toBe(1);
    expect(classifyResult(["FAILED"], "PASSED").flaky).toBe(true);
    expect(classifyResult(["PASSED"], "FAILED").regression).toBe(true);
  });

  it("compares runs without overwriting previous failures", () => {
    const comparison = compareQaResults(
      [{ testKey: "stable.a", testName: "Recovered", status: "FAILED" }, { testKey: "stable.b", testName: "Regression", status: "PASSED" }],
      [{ testKey: "stable.a", testName: "Recovered", status: "PASSED" }, { testKey: "stable.b", testName: "Regression", status: "FAILED" }, { testKey: "stable.c", testName: "Added", status: "PASSED" }],
    );
    expect(comparison.recovered.map((result) => result.testKey)).toEqual(["stable.a"]);
    expect(comparison.newlyFailed.map((result) => result.testKey)).toEqual(["stable.b"]);
    expect(comparison.added.map((result) => result.testKey)).toEqual(["stable.c"]);
  });
});
