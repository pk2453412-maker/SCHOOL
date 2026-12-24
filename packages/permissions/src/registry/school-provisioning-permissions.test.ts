import { describe, expect, it } from "vitest";
import { defaultRoleTemplates } from "./role-registry";
import { permissionRegistry } from "./permission-registry";

describe("platform school provisioning permission", () => {
  it("grants school creation only to the Super Admin role template", () => {
    expect(permissionRegistry.find((permission) => permission.key === "platform.schools.create")?.status)
      .toBe("IMPLEMENTED");
    const rolesWithCreatePermission = defaultRoleTemplates
      .filter((role) => role.context === "PLATFORM")
      .filter((role) =>
        role.permissions.some(
          (permission) => permission.permissionKey === "platform.schools.create",
        ),
      )
      .map((role) => role.key);

    expect(rolesWithCreatePermission).toEqual(["SUPER_ADMIN"]);
    for (const restrictedRole of [
      "PLATFORM_ADMIN",
      "BILLING_MANAGER",
      "SALES_EXECUTIVE",
      "SUPPORT_EXECUTIVE",
      "WEBSITE_DESIGNER",
    ]) {
      const role = defaultRoleTemplates.find((template) => template.key === restrictedRole);
      expect(
        role?.permissions.some(
          (permission) => permission.permissionKey === "platform.schools.create",
        ) ?? false,
      ).toBe(false);
    }
  });
});
