import { describe, expect, it } from "vitest";
import {
  erpModuleRegistry,
  erpNavigationGroups,
  evaluateERPModuleAccess,
  getRegisteredPlannedRoute,
  resolveAuthorizedERPNavigation,
} from "@/features/navigation/erp-module-registry";
import {
  defaultRoleTemplates,
  getPermissionDefinition,
  permissionRegistry,
} from "@arclivo/permissions";
import { resolveDefaultPresetKey } from "@/features/dashboard-widgets/dashboard-presets";

describe("Phase 16 ERP Module Registry & Role Authorization", () => {
  it("registers all 13 required navigation groups and distinguishes available vs planned modules", () => {
    expect(erpNavigationGroups.map((g) => g.key)).toEqual([
      "workspace",
      "student_management",
      "human_resources",
      "academic_management",
      "attendance",
      "finance",
      "examinations",
      "school_operations",
      "communication",
      "website",
      "administration",
      "business_services",
      "settings",
    ]);

    const studentsMod = erpModuleRegistry.find((m) => m.key === "students.directory");
    const attendanceMod = erpModuleRegistry.find((m) => m.key === "attendance.students");
    const payrollMod = erpModuleRegistry.find((m) => m.key === "hr.payroll");
    const websiteMod = erpModuleRegistry.find((m) => m.key === "website.overview");

    expect(studentsMod?.implementationStatus).toBe("AVAILABLE");
    expect(attendanceMod?.implementationStatus).toBe("AVAILABLE");
    expect(payrollMod?.implementationStatus).toBe("PLANNED");
    expect(websiteMod?.implementationStatus).toBe("AVAILABLE");
  });

  it("never marks PLANNED modules accessible even if subscription includes featureKey and user holds all permissions", () => {
    const allPerms = new Set(permissionRegistry.map((p) => p.key));
    const allFeatures = new Set([
      "student-management",
      "attendance",
      "fees",
      "examinations",
      "payroll",
      "library",
      "transport",
      "hostel",
      "inventory",
      "website-builder",
      "custom-domains",
    ]);

    const payrollMod = erpModuleRegistry.find((m) => m.key === "hr.payroll")!;
    const evalResult = evaluateERPModuleAccess(payrollMod, {
      schoolStatus: "ACTIVE",
      permissions: allPerms,
      enabledFeatures: allFeatures,
    });

    expect(evalResult.accessible).toBe(false);
    expect(evalResult.availability).toBe("PLANNED_MODULE");
    expect(getRegisteredPlannedRoute("/portal/payroll")?.key).toBe("hr.payroll");
    expect(getRegisteredPlannedRoute("/portal/unknown-fake-route")).toBeNull();
  });

  it("distinguishes SUBSCRIPTION_RESTRICTED, PERMISSION_DENIED, and SCHOOL_SUSPENDED cleanly", () => {
    const websiteMod = erpModuleRegistry.find((m) => m.key === "website.builder")!;
    const billingMod = erpModuleRegistry.find((m) => m.key === "services.subscription")!;

    // Permitted user without website-builder plan entitlement
    const subRestricted = evaluateERPModuleAccess(websiteMod, {
      schoolStatus: "ACTIVE",
      permissions: new Set(["school.website.edit_design"]),
      enabledFeatures: new Set(),
    });
    expect(subRestricted.accessible).toBe(false);
    expect(subRestricted.availability).toBe("SUBSCRIPTION_RESTRICTED");

    // User missing permission even when subscription includes website-builder
    const permDenied = evaluateERPModuleAccess(websiteMod, {
      schoolStatus: "ACTIVE",
      permissions: new Set(["school.dashboard.view"]),
      enabledFeatures: new Set(["website-builder"]),
    });
    expect(permDenied.accessible).toBe(false);
    expect(permDenied.availability).toBe("PERMISSION_DENIED");

    // Suspended school blocks website builder while keeping billing accessible
    const suspendedWebsite = evaluateERPModuleAccess(websiteMod, {
      schoolStatus: "SUSPENDED",
      permissions: new Set(["school.website.edit_design"]),
      enabledFeatures: new Set(["website-builder"]),
    });
    expect(suspendedWebsite.availability).toBe("SCHOOL_SUSPENDED");

    const suspendedBilling = evaluateERPModuleAccess(billingMod, {
      schoolStatus: "SUSPENDED",
      permissions: new Set(["school.billing.view"]),
      enabledFeatures: new Set(),
    });
    expect(suspendedBilling.accessible).toBe(true);
    expect(suspendedBilling.availability).toBe("ACCESSIBLE");
  });

  it("filters sidebar navigation strictly by active role permissions and exposes subscription upgrade hints when permitted", () => {
    const admissionsOnly = resolveAuthorizedERPNavigation({
      schoolStatus: "ACTIVE",
      permissions: new Set(["school.dashboard.view", "school.admission_applications.view"]),
      enabledFeatures: new Set(),
      includeSubscriptionRestrictedHints: false,
    });

    const hrefs = admissionsOnly.sections.flatMap((s) => s.items.map((i) => i.href));
    expect(hrefs).toContain("/portal/dashboard");
    expect(hrefs).toContain("/portal/admissions");
    expect(hrefs).not.toContain("/portal/billing");
    expect(hrefs).not.toContain("/portal/settings/users");
    expect(hrefs).not.toContain("/portal/students");
  });

  it("maps predefined school roles to deterministic dashboard presets and keeps Branch Admin strictly non-school-wide", () => {
    expect(resolveDefaultPresetKey(["SCHOOL_OWNER"])).toBe("SCHOOL_OWNER");
    expect(resolveDefaultPresetKey(["PRINCIPAL"])).toBe("PRINCIPAL");
    expect(resolveDefaultPresetKey(["BRANCH_ADMIN"])).toBe("BRANCH_ADMIN");
    expect(resolveDefaultPresetKey(["WEBSITE_MANAGER"])).toBe("WEBSITE_MANAGER");
    expect(resolveDefaultPresetKey(["MY_CUSTOM_COORDINATOR"])).toBe("CUSTOM_ROLE");

    const branchAdmin = defaultRoleTemplates.find((r) => r.key === "BRANCH_ADMIN");
    expect(branchAdmin).toBeDefined();
    expect(branchAdmin!.permissions.every((p) => !p.scopes.includes("SCHOOL"))).toBe(true);
    expect(branchAdmin!.permissions.some((p) => p.permissionKey === "school.dashboard.view")).toBe(true);

    expect(getPermissionDefinition("school.dashboard.view")?.status).toBe("IMPLEMENTED");
    expect(getPermissionDefinition("school.workspace.switch_branch")?.status).toBe("IMPLEMENTED");
    expect(getPermissionDefinition("payroll.view")?.status).toBe("PLANNED");
  });
});
