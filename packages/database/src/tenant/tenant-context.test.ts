import { describe, expect, it } from "vitest";
import { resolveTenantContext } from "./tenant-resolver";

describe("tenant context validation", () => {
  it("accepts server-verified school, branch, session, and request identifiers", () => {
    expect(
      resolveTenantContext({
        schoolId: "62b5f211-2177-4e84-9d99-a138a4d94c82",
        branchId: "72b5f211-2177-4e84-9d99-a138a4d94c82",
        academicSessionId: "82b5f211-2177-4e84-9d99-a138a4d94c82",
        requestId: "req:abc-123",
      }).schoolId,
    ).toBe("62b5f211-2177-4e84-9d99-a138a4d94c82");
  });

  it("rejects missing schools and unexpected client-controlled fields", () => {
    expect(() => resolveTenantContext({ branchId: "72b5f211-2177-4e84-9d99-a138a4d94c82" })).toThrow();
    expect(() =>
      resolveTenantContext({
        schoolId: "62b5f211-2177-4e84-9d99-a138a4d94c82",
        role: "platform-admin",
      }),
    ).toThrow();
  });
});
