import { describe, expect, it } from "vitest";
import { successResponse } from "@/server/api-response";

describe("support API serialization", () => {
  it("serializes database BigInt fields as decimal strings", async () => {
    const response = successResponse({
      ticket: { number: "TKT-000001" },
      sla: { pausedDurationMs: 9_007_199_254_740_993n },
    });

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({
      data: {
        ticket: { number: "TKT-000001" },
        sla: { pausedDurationMs: "9007199254740993" },
      },
      error: null,
    });
  });
});
