import { describe, expect, it } from "vitest";
import { defaultRoleTemplates } from "../../../../../../packages/permissions/src/registry/role-registry";

describe("QA permission grants", () => {
  it("grants QA control permissions to the default Super Admin role only", () => {
    const holders = defaultRoleTemplates.filter((role) => role.permissions.some((grant) => grant.permissionKey.startsWith("platform.qa.")));
    expect(holders.map((role) => role.key)).toEqual(["SUPER_ADMIN"]);
    const superAdmin = defaultRoleTemplates.find((role) => role.key === "SUPER_ADMIN");
    expect(superAdmin?.permissions.map((grant) => grant.permissionKey)).toEqual(expect.arrayContaining(["platform.qa.view", "platform.qa.manage"]));
  });
});
