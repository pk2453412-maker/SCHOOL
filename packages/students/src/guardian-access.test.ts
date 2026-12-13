import { describe, expect, it } from "vitest";
import { guardianInputSchema, studentGuardianPermissionUpdateSchema } from "./schemas/index";

describe("guardian document access", () => {
  it("defaults document access to denied for new guardian links", () => {
    const parsed = guardianInputSchema.parse({
      fullName: "Asha Rao",
      relationshipType: "PARENT",
    });

    expect(parsed.canViewDocuments).toBe(false);
  });

  it("accepts an explicit document scope update and rejects non-boolean values", () => {
    expect(studentGuardianPermissionUpdateSchema.parse({ canViewDocuments: true })).toEqual({
      canViewDocuments: true,
    });
    expect(
      studentGuardianPermissionUpdateSchema.safeParse({ canViewDocuments: "true" }).success,
    ).toBe(false);
  });
});
