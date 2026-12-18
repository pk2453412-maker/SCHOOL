import { describe, expect, it } from "vitest";
import { classifyQaFailure, stableQaFailureKey } from "./failure-classification";

describe("QA failure classification and deduplication", () => {
  it("classifies resource, fixture, environment, dependency and flaky outcomes", () => {
    expect(classifyQaFailure("Heap out of memory").failureType).toBe("RESOURCE_EXHAUSTION");
    expect(classifyQaFailure("Fixture data setup failed").failureType).toBe("TEST_FIXTURE");
    expect(classifyQaFailure("ECONNREFUSED 127.0.0.1").failureType).toBe("DEPENDENCY_FAILURE");
    expect(classifyQaFailure("Isolation check failed").failureType).toBe("ENVIRONMENT_FAILURE");
    expect(classifyQaFailure("A retry passed", true).failureType).toBe("FLAKY_TEST");
  });

  it("keeps uncertain assertions provisional and creates stable failure fingerprints", () => {
    expect(classifyQaFailure("AssertionError: expected true to equal false")).toEqual({ failureType: "APPLICATION_DEFECT", confidence: "LOW" });
    expect(stableQaFailureKey("profile:test-a", "APPLICATION_DEFECT")).toBe(stableQaFailureKey("profile:test-a", "APPLICATION_DEFECT"));
    expect(stableQaFailureKey("profile:test-a", "APPLICATION_DEFECT")).not.toBe(stableQaFailureKey("profile:test-a", "DEPENDENCY_FAILURE"));
  });
});
