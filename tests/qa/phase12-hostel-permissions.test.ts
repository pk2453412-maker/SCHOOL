import { describe, expect, it } from "vitest";
import { getPermissionDefinition } from "../../packages/permissions/src/registry/permission-registry";
import { hostelRecordPermissions } from "../../packages/operations/src/hostel/workspace";

describe("Hostel workspace permission definitions", () => {
  it("registers every operational permission with the school feature gate", () => {
    for (const permission of new Set(Object.values(hostelRecordPermissions))) {
      expect(getPermissionDefinition(permission), permission).toMatchObject({
        status: "IMPLEMENTED",
        featureKey: "hostel",
        contexts: ["SCHOOL"],
        allowedScopes: expect.arrayContaining(["BRANCH"]),
      });
    }
  });

  it("keeps assignment administration non-delegable and guardian consent linked", () => {
    expect(getPermissionDefinition("hostel.manage_assignments")).toMatchObject({ risk: "HIGH", delegable: false });
    expect(getPermissionDefinition("hostel.authorize_leave")?.allowedScopes).toContain("LINKED");
  });
});
