import { describe, expect, it } from "vitest";
import { evaluateAuthorization } from "./policy-evaluator";
import { getPermissionDefinition } from "../registry/permission-registry";
import { defaultRoleTemplates } from "../registry/role-registry";
import type { AuthorizationRequest, AuthorizationSubject } from "../types/authorization";

const subject: AuthorizationSubject = {
  authenticated: true,
  accountActive: true,
  membershipActive: true,
  schoolActive: true,
  schoolId: "school-a",
  membershipId: "member-a",
  context: "SCHOOL",
  twoFactorVerified: false,
  twoFactorRequired: false,
  grants: [],
  denies: [],
};

function request(
  permission: string,
  changes: Partial<AuthorizationRequest> = {},
): AuthorizationRequest {
  return {
    permission,
    permissionDefinition: getPermissionDefinition(permission),
    subject,
    policyVersion: 3,
    requestId: "request-test",
    ...changes,
  };
}

describe("authorization policy evaluator", () => {
  it("denies missing grants and permissions that are only planned", () => {
    expect(
      evaluateAuthorization(
        request("students.view", {
          permissionDefinition: {
            ...getPermissionDefinition("students.view")!,
            status: "PLANNED",
          },
        }),
      ).reason,
    ).toBe("permission_not_implemented");
    expect(evaluateAuthorization(request("students.view")).reason).toBe("feature_disabled");
    expect(evaluateAuthorization(request("students.unknown")).reason).toBe("unknown_permission");
  });

  it("keeps branch restrictions attached to their individual role grant", () => {
    const branchGrant = {
      permissionKey: "attendance.mark",
      scopes: ["BRANCH"] as const,
      schoolId: "school-a",
      branchId: "branch-a",
      restrictedResourceIds: [],
    };
    const otherBranchGrant = {
      permissionKey: "attendance.mark",
      scopes: ["BRANCH"] as const,
      schoolId: "school-a",
      branchId: "branch-c",
      restrictedResourceIds: [],
    };
    const definition = {
      ...getPermissionDefinition("attendance.mark")!,
      status: "IMPLEMENTED" as const,
    };
    const resource = { schoolId: "school-a", branchId: "branch-b" };
    const branchOnly = request("attendance.mark", {
      permissionDefinition: definition,
      resource,
      resourcePolicyVerified: true,
      subject: { ...subject, grants: [branchGrant] },
    });
    expect(evaluateAuthorization(branchOnly).allowed).toBe(false);

    const unrelatedGrants = request("attendance.mark", {
      permissionDefinition: definition,
      resource,
      resourcePolicyVerified: true,
      subject: { ...subject, grants: [branchGrant, otherBranchGrant] },
    });
    expect(evaluateAuthorization(unrelatedGrants).allowed).toBe(false);
  });

  it("applies explicit denials before any matching allow", () => {
    const definition = {
      ...getPermissionDefinition("students.view")!,
      status: "IMPLEMENTED" as const,
    };
    const grant = {
      permissionKey: "students.view",
      scopes: ["SCHOOL"] as const,
      schoolId: "school-a",
      branchId: null,
      restrictedResourceIds: [],
    };
    const deny = {
      ...grant,
      scopes: ["BRANCH"] as const,
      branchId: "branch-a",
    };
    const result = evaluateAuthorization(request("students.view", {
      permissionDefinition: definition,
      resource: { schoolId: "school-a", branchId: "branch-a" },
      resourcePolicyVerified: true,
      featureEnabled: true,
      subject: { ...subject, grants: [grant], denies: [deny] },
    }));
    expect(result.reason).toBe("explicit_deny");
  });

  it("requires a verified second factor for critical role-management permissions", () => {
    const definition = getPermissionDefinition("roles.assign")!;
    const grant = {
      permissionKey: "roles.assign",
      scopes: ["SCHOOL"] as const,
      schoolId: "school-a",
      branchId: null,
      restrictedResourceIds: [],
    };
    const result = evaluateAuthorization(request("roles.assign", {
      permissionDefinition: definition,
      subject: { ...subject, grants: [grant] },
    }));
    expect(result.reason).toBe("two_factor_required");
  });

  it("requires a platform session and fresh second factor for platform role assignment", () => {
    const definition = getPermissionDefinition("platform.roles.assign")!;
    const grant = {
      permissionKey: "platform.roles.assign",
      scopes: ["PLATFORM"] as const,
      schoolId: null,
      branchId: null,
      restrictedResourceIds: [],
    };
    const platformSubject: AuthorizationSubject = {
      ...subject,
      schoolId: null,
      membershipId: "platform-member",
      context: "PLATFORM",
      grants: [grant],
    };
    const unauthenticatedFactor = evaluateAuthorization(request("platform.roles.assign", {
      permissionDefinition: definition,
      subject: platformSubject,
    }));
    expect(unauthenticatedFactor.reason).toBe("two_factor_required");

    const verifiedFactor = evaluateAuthorization(request("platform.roles.assign", {
      permissionDefinition: definition,
      subject: { ...platformSubject, twoFactorVerified: true },
    }));
    expect(verifiedFactor.allowed).toBe(true);

    const schoolContext = evaluateAuthorization(request("platform.roles.assign", {
      permissionDefinition: definition,
      subject: { ...platformSubject, schoolId: "school-a", context: "SCHOOL" },
    }));
    expect(schoolContext.allowed).toBe(false);
  });

  it("does not reuse a platform-scoped grant for a different permission", () => {
    const websiteViewGrant = {
      permissionKey: "platform.websites.view",
      scopes: ["PLATFORM"] as const,
      schoolId: null,
      branchId: null,
      restrictedResourceIds: [],
    };
    const platformSubject: AuthorizationSubject = {
      ...subject,
      schoolId: null,
      membershipId: "platform-member",
      context: "PLATFORM",
      twoFactorVerified: true,
      grants: [websiteViewGrant],
    };

    for (const permission of [
      "platform.websites.assign_designer",
      "platform.sales.leads.view",
    ]) {
      const result = evaluateAuthorization(request(permission, {
        subject: platformSubject,
      }));
      expect(result.allowed, permission).toBe(false);
      expect(result.reason, permission).toBe("scope_denied");
    }
  });

  it("fails closed for unverified own, linked, assigned, class, and subject relationships", () => {
    for (const [permissionKey, scope] of [
      ["students.view", "OWN"],
      ["students.view", "LINKED"],
      ["students.view", "ASSIGNED"],
      ["classes.view", "CLASS"],
      ["subjects.view", "SUBJECT"],
    ] as const) {
      const definition = {
        ...getPermissionDefinition(permissionKey)!,
        status: "IMPLEMENTED" as const,
      };
      const result = evaluateAuthorization(request(permissionKey, {
        permissionDefinition: definition,
        resource: {
          schoolId: "school-a",
          ownerMembershipId: "member-a",
          linkedMembershipIds: ["member-a"],
          assignedMembershipIds: ["member-a"],
        },
        subject: {
          ...subject,
          grants: [{
            permissionKey,
            scopes: [scope],
            schoolId: "school-a",
            branchId: null,
            restrictedResourceIds: [],
          }],
        },
      }));
      expect(result.allowed).toBe(false);
    }
  });

  it("registers exactly 32 distinct role templates with context-matched permissions", () => {
    expect(defaultRoleTemplates).toHaveLength(32);
    expect(new Set(defaultRoleTemplates.map(({ key }) => key)).size).toBe(32);
    for (const template of defaultRoleTemplates) {
      for (const grant of template.permissions) {
        const definition = getPermissionDefinition(grant.permissionKey);
        expect(definition, `${template.key}: ${grant.permissionKey}`).toBeDefined();
        expect(definition?.contexts).toContain(template.context);
        expect(grant.scopes.every((scope) => definition?.allowedScopes.includes(scope))).toBe(true);
      }
    }
  });

  it("activates Phase 21 finance, accounting, and payroll permissions with least privilege", () => {
    const teacher = defaultRoleTemplates.find((r) => r.key === "TEACHER");
    const parent = defaultRoleTemplates.find((r) => r.key === "PARENT");
    const accountant = defaultRoleTemplates.find((r) => r.key === "ACCOUNTANT");
    expect(teacher?.permissions.some((g) => g.permissionKey === "school.fees.collect")).toBe(false);
    expect(teacher?.permissions.some((g) => g.permissionKey === "school.payroll.view" && g.scopes.includes("OWN"))).toBe(true);
    expect(parent?.permissions.some((g) => g.permissionKey === "school.fees.view" && g.scopes.includes("LINKED"))).toBe(true);
    expect(accountant?.permissions.some((g) => g.permissionKey === "school.accounting.journals.post")).toBe(true);
    expect(getPermissionDefinition("school.fees.approve_refund")?.risk).toBe("HIGH");
    expect(getPermissionDefinition("school.payroll.disburse")?.status).toBe("IMPLEMENTED");
  });

  it("activates Phase 22 examination permissions with assigned/own/linked least privilege", () => {
    const teacher = defaultRoleTemplates.find((r) => r.key === "TEACHER");
    const student = defaultRoleTemplates.find((r) => r.key === "STUDENT");
    const parent = defaultRoleTemplates.find((r) => r.key === "PARENT");
    const controller = defaultRoleTemplates.find((r) => r.key === "EXAMINATION_CONTROLLER");
    expect(teacher?.permissions.some((g) => g.permissionKey === "school.exams.marks.enter" && g.scopes.includes("ASSIGNED"))).toBe(true);
    expect(teacher?.permissions.some((g) => g.permissionKey === "school.exams.results.publish")).toBe(false);
    expect(student?.permissions.some((g) => g.permissionKey === "results.view" && g.scopes.includes("OWN"))).toBe(true);
    expect(parent?.permissions.some((g) => g.permissionKey === "report_cards.view" && g.scopes.includes("LINKED"))).toBe(true);
    expect(controller?.permissions.some((g) => g.permissionKey === "school.exams.results.publish")).toBe(true);
  });

  it("activates Phase 23 LMS, homework, and quiz permissions with student/parent/teacher separation", () => {
    const teacher = defaultRoleTemplates.find((r) => r.key === "TEACHER");
    const student = defaultRoleTemplates.find((r) => r.key === "STUDENT");
    const parent = defaultRoleTemplates.find((r) => r.key === "PARENT");
    expect(teacher?.permissions.some((g) => g.permissionKey === "school.lms.assignments.grade" && g.scopes.includes("ASSIGNED"))).toBe(true);
    expect(teacher?.permissions.some((g) => g.permissionKey === "school.lms.lesson_plans.approve")).toBe(false);
    expect(student?.permissions.some((g) => g.permissionKey === "school.lms.quizzes.attempt" && g.scopes.includes("OWN"))).toBe(true);
    expect(student?.permissions.some((g) => g.permissionKey === "school.lms.questions.view_answers")).toBe(false);
    expect(parent?.permissions.some((g) => g.permissionKey === "school.lms.progress.view" && g.scopes.includes("LINKED"))).toBe(true);
    expect(parent?.permissions.some((g) => g.permissionKey === "school.lms.quizzes.attempt")).toBe(false);
  });

  it("activates Phase 25 communication, provider, inbox, and announcement permissions safely", () => {
    const teacher = defaultRoleTemplates.find((r) => r.key === "TEACHER");
    const student = defaultRoleTemplates.find((r) => r.key === "STUDENT");
    const parent = defaultRoleTemplates.find((r) => r.key === "PARENT");
    const principal = defaultRoleTemplates.find((r) => r.key === "PRINCIPAL");
    expect(teacher?.permissions.some((g) => g.permissionKey === "school.communication.send" && g.scopes.includes("ASSIGNED"))).toBe(true);
    expect(teacher?.permissions.some((g) => g.permissionKey === "school.communication.send_school_wide")).toBe(false);
    expect(teacher?.permissions.some((g) => g.permissionKey === "school.communication.providers.manage")).toBe(false);
    expect(student?.permissions.some((g) => g.permissionKey === "school.communication.preferences.manage" && g.scopes.includes("OWN"))).toBe(true);
    expect(parent?.permissions.some((g) => g.permissionKey === "school.communication.preferences.manage" && g.scopes.includes("LINKED"))).toBe(true);
    expect(principal?.permissions.some((g) => g.permissionKey === "school.communication.send_emergency")).toBe(true);
    expect(getPermissionDefinition("school.communication.providers.manage")?.risk).toBe("CRITICAL");
    expect(getPermissionDefinition("school.communication.send_school_wide")?.risk).toBe("CRITICAL");
  });

  it("activates Phase 26 automation engine permissions with separation of duties", () => {
    const teacher = defaultRoleTemplates.find((r) => r.key === "TEACHER");
    const student = defaultRoleTemplates.find((r) => r.key === "STUDENT");
    const parent = defaultRoleTemplates.find((r) => r.key === "PARENT");
    const principal = defaultRoleTemplates.find((r) => r.key === "PRINCIPAL");
    const admin = defaultRoleTemplates.find((r) => r.key === "SCHOOL_ADMIN");
    expect(teacher?.permissions.some((g) => g.permissionKey === "school.automation.activate")).toBe(false);
    expect(student?.permissions.some((g) => g.permissionKey === "school.automation.create")).toBe(false);
    expect(parent?.permissions.some((g) => g.permissionKey === "school.automation.create")).toBe(false);
    expect(principal?.permissions.some((g) => g.permissionKey === "school.automation.manage_limits")).toBe(false);
    expect(principal?.permissions.some((g) => g.permissionKey === "school.automation.publish")).toBe(true);
    expect(admin?.permissions.some((g) => g.permissionKey === "school.automation.activate")).toBe(true);
    expect(getPermissionDefinition("school.automation.activate")?.risk).toBe("CRITICAL");
    expect(getPermissionDefinition("school.automation.manage_limits")?.risk).toBe("CRITICAL");
    expect(getPermissionDefinition("school.automation.publish")?.risk).toBe("HIGH");
  });

  it("activates Phase 27 analytics, reports & dashboards RBAC with least-privilege payroll & finance guards", () => {
    const teacher = defaultRoleTemplates.find((r) => r.key === "TEACHER");
    const student = defaultRoleTemplates.find((r) => r.key === "STUDENT");
    const parent = defaultRoleTemplates.find((r) => r.key === "PARENT");
    const accountant = defaultRoleTemplates.find((r) => r.key === "ACCOUNTANT");
    const principal = defaultRoleTemplates.find((r) => r.key === "PRINCIPAL");
    const superAdmin = defaultRoleTemplates.find((r) => r.key === "SUPER_ADMIN");

    expect(teacher?.permissions.some((g) => g.permissionKey === "school.analytics.academics.view" && g.scopes.includes("ASSIGNED"))).toBe(true);
    expect(teacher?.permissions.some((g) => g.permissionKey === "school.analytics.payroll.view")).toBe(false);
    expect(teacher?.permissions.some((g) => g.permissionKey === "school.analytics.finance.view")).toBe(false);
    expect(student?.permissions.some((g) => g.permissionKey === "school.reports.execute")).toBe(false);
    expect(parent?.permissions.some((g) => g.permissionKey === "school.dashboards.publish")).toBe(false);
    expect(accountant?.permissions.some((g) => g.permissionKey === "school.analytics.finance.view")).toBe(true);
    expect(principal?.permissions.some((g) => g.permissionKey === "school.analytics.payroll.view")).toBe(false);
    expect(principal?.permissions.some((g) => g.permissionKey === "school.analytics.finance.view")).toBe(false);
    expect(principal?.permissions.some((g) => g.permissionKey === "payroll.approve")).toBe(false);
    expect(principal?.permissions.some((g) => g.permissionKey === "fees.approve_refund")).toBe(false);
    expect(principal?.permissions.some((g) => g.permissionKey === "accounts.approve")).toBe(false);
    expect(superAdmin?.permissions.some((g) => g.permissionKey === "platform.analytics.subscriptions.view")).toBe(true);
    expect(getPermissionDefinition("school.analytics.payroll.view")?.risk).toBe("HIGH");
    expect(getPermissionDefinition("school.reports.export")?.risk).toBe("HIGH");
  });

  it("activates Phase 29 platform and school mobile management permissions with least privilege", () => {
    const teacher = defaultRoleTemplates.find((r) => r.key === "TEACHER");
    const student = defaultRoleTemplates.find((r) => r.key === "STUDENT");
    const parent = defaultRoleTemplates.find((r) => r.key === "PARENT");
    const schoolAdmin = defaultRoleTemplates.find((r) => r.key === "SCHOOL_ADMIN");
    const platformAdmin = defaultRoleTemplates.find((r) => r.key === "PLATFORM_ADMIN");
    const superAdmin = defaultRoleTemplates.find((r) => r.key === "SUPER_ADMIN");

    expect(superAdmin?.permissions.some((g) => g.permissionKey === "platform.mobile.manage")).toBe(true);
    expect(platformAdmin?.permissions.some((g) => g.permissionKey === "platform.mobile.view")).toBe(true);
    expect(platformAdmin?.permissions.some((g) => g.permissionKey === "platform.mobile.manage")).toBe(false);
    expect(schoolAdmin?.permissions.some((g) => g.permissionKey === "school.mobile.manage")).toBe(true);
    expect(teacher?.permissions.some((g) => g.permissionKey === "school.mobile.manage")).toBe(false);
    expect(student?.permissions.some((g) => g.permissionKey === "school.mobile.view")).toBe(false);
    expect(parent?.permissions.some((g) => g.permissionKey === "school.mobile.view")).toBe(false);
  });

  it("activates Phase 3 sales CRM and marketing CMS permissions with strict separation of duties", () => {
    const salesExec = defaultRoleTemplates.find((r) => r.key === "SALES_EXECUTIVE");
    const websiteDesigner = defaultRoleTemplates.find((r) => r.key === "WEBSITE_DESIGNER");
    const teacher = defaultRoleTemplates.find((r) => r.key === "TEACHER");
    const superAdmin = defaultRoleTemplates.find((r) => r.key === "SUPER_ADMIN");

    expect(salesExec?.permissions.some((g) => g.permissionKey === "platform.sales.leads.view")).toBe(true);
    expect(salesExec?.permissions.some((g) => g.permissionKey === "platform.sales.leads.manage")).toBe(true);
    expect(salesExec?.permissions.some((g) => g.permissionKey === "platform.sales.leads.assign")).toBe(false);
    expect(salesExec?.permissions.some((g) => g.permissionKey === "platform.billing.manage")).toBe(false);
    expect(websiteDesigner?.permissions.some((g) => g.permissionKey === "platform.marketing.content.create")).toBe(true);
    expect(websiteDesigner?.permissions.some((g) => g.permissionKey === "platform.marketing.content.publish")).toBe(false);
    expect(websiteDesigner?.permissions.some((g) => g.permissionKey === "platform.marketing.legal.approve")).toBe(false);
    expect(teacher?.permissions.some((g) => g.permissionKey === "platform.sales.leads.view")).toBe(false);
    expect(superAdmin?.permissions.some((g) => g.permissionKey === "platform.marketing.legal.publish")).toBe(true);
  });
});
