import { describe, expect, it } from "vitest";
import { defaultRoleTemplates } from "@arclivo/permissions";
import { selectionSchema, subscriptionEligible } from "@arclivo/database/school-plan";
import {
  seatUsage,
  responsibilityIssue,
  featureGroups,
  preset,
  prune,
  roleGroups,
  validSelection,
  type Catalog,
} from "./school-plan";

const teacher = {
  name: "Teacher",
  branch: "Main",
  assignmentId: "9aa1404b-94ce-40f3-96c5-21f1638d27aa",
  branchId: "fc337f3a-0ef0-4db4-8041-7cfbe76e903d",
};
const duty = {
  assignmentId: teacher.assignmentId,
  branchId: teacher.branchId,
  actions: ["library.view" as const],
};
const catalog: Catalog = {
  roles: defaultRoleTemplates
    .filter((t) => t.context === "SCHOOL")
    .map((t) => ({ key: t.key, name: t.key, accounts: 0 })),
  features: Object.values(featureGroups)
    .flat()
    .map((key) => ({ key, name: key, eligible: true })),
  teachers: [teacher],
};
describe("school plan selection", () => {
  it("covers the active school templates exactly once", () => {
    expect(Object.values(roleGroups).flat().sort()).toEqual(catalog.roles.map((r) => r.key).sort());
  });
  it.each([1, 8, 17, 26])("starts from %i roles without assigning a duty", (size) => {
    const plan = preset(size, catalog);
    expect(plan.roles).toHaveLength(size);
    expect(plan.roles).toContain("SCHOOL_OWNER");
    expect(plan.duties).toEqual([]);
    expect(selectionSchema.safeParse(plan).success).toBe(true);
  });
  it("supports teacher circulation without a librarian, and removes duties when Library or Teacher is off", () => {
    const plan = preset(8, catalog);
    plan.duties.push(duty);
    expect(plan.features).toHaveLength(7);
    expect(plan.roles).not.toContain("LIBRARIAN");
    expect(validSelection(plan, catalog)).toBe(true);
    expect(prune({ ...plan, roles: ["SCHOOL_OWNER"] }, catalog).duties).toEqual([]);
    const reduced = prune(plan, {
      ...catalog,
      features: catalog.features.filter((f) => f.key !== "library"),
    });
    expect(reduced.duties).toEqual([]);
    expect(reduced.roles).toContain("TEACHER");
  });
  it("rejects unknown roles, duplicate duties, foreign branches and disabled features", () => {
    const plan = preset(26, catalog);
    expect(validSelection({ ...plan, roles: [...plan.roles, "SUPER_ADMIN"] }, catalog)).toBe(false);
    expect(validSelection({ ...plan, duties: [duty, duty] }, catalog)).toBe(false);
    expect(
      validSelection({ ...plan, duties: [{ ...duty, branchId: teacher.assignmentId }] }, catalog),
    ).toBe(false);
    const limited = {
      ...catalog,
      features: catalog.features.map((f) => ({ ...f, eligible: f.key !== "library" })),
    };
    expect(validSelection(plan, limited)).toBe(false);
    expect(preset(26, limited).roles).not.toContain("LIBRARIAN");
  });
  it("protects owner, catalog access and domain dependencies", () => {
    const plan = preset(8, catalog);
    expect(
      validSelection({ ...plan, features: ["custom-domains"], roles: ["SCHOOL_OWNER"] }, catalog),
    ).toBe(false);
    expect(selectionSchema.safeParse({ ...plan, roles: ["TEACHER"] }).success).toBe(false);
    for (const actions of [["library.issue"], ["library.view", "library.manage_fines"]]) {
      expect(selectionSchema.safeParse({ ...plan, duties: [{ ...duty, actions }] }).success).toBe(
        false,
      );
    }
  });
  it("rechecks active, trial and grace windows", () => {
    const start = new Date(1),
      end = new Date(10);
    const sub = {
      status: "ACTIVE",
      currentPeriodStart: start,
      currentPeriodEnd: end,
      trialEndsAt: end,
      graceEndsAt: end,
    };
    for (const status of ["ACTIVE", "GRACE_PERIOD", "TRIALING"]) {
      expect(subscriptionEligible({ ...sub, status }, start)).toBe(true);
      expect(subscriptionEligible({ ...sub, status }, new Date(0))).toBe(false);
      expect(subscriptionEligible({ ...sub, status }, end)).toBe(false);
    }
    expect(subscriptionEligible({ ...sub, status: "PENDING_PAYMENT" }, start)).toBe(false);
  });
});

describe("role seats", () => {
  const staff = [
    { membershipId: "a", branchId: "1" },
    { membershipId: "a", branchId: "2" },
    { membershipId: "b", branchId: "1" },
  ].map((p) => ({ ...p, name: "Staff", branch: "Campus", hasTwoFactor: false, existing: [] }));
  const scope = {
    ...catalog,
    staff,
    roles: catalog.roles.map((r) => ({ ...r, assignable: true })),
  };
  const duties = staff.map((s, i) => ({
    id: String(i),
    membershipId: s.membershipId,
    branchId: s.branchId,
    role: "TEACHER",
  }));
  const draft = {
    ...preset(26, scope),
    roleLimits: { TEACHER: 1 },
    responsibilities: duties.slice(0, 2),
  };
  it("counts distinct employees within each role including existing assignments", () => {
    expect(seatUsage(draft, scope).get("TEACHER")).toBe(1);
    expect(responsibilityIssue(draft, scope)).toBe("");
    const withOthers = { ...draft, responsibilities: duties };
    expect(responsibilityIssue(withOthers, scope)).toMatch(/2 assigned/);
    expect(
      seatUsage(
        {
          ...draft,
          responsibilities: [
            ...draft.responsibilities,
            { ...duties[0]!, id: "4", role: "LIBRARIAN" },
          ],
        },
        scope,
      ).get("LIBRARIAN"),
    ).toBe(1);
    const existing = {
      ...scope,
      staff: staff.map((p) => ({ ...p, existing: [{ role: "TEACHER", branchId: "other" }] })),
      roles: scope.roles.map((r) => ({ ...r, fixedSeats: 1 })),
    };
    expect(seatUsage(draft, existing).get("TEACHER")).toBe(1);
  });
  it("checks branch, duplicate, two-factor and user limits", () => {
    expect(
      responsibilityIssue({ ...draft, responsibilities: [duties[0]!, duties[0]!] }, scope),
    ).toMatch(/already/);
    expect(responsibilityIssue(draft, { ...scope, staff: [] })).toMatch(/active staff/);
    expect(
      responsibilityIssue(draft, {
        ...scope,
        roles: scope.roles.map((r) => ({ ...r, requiresTwoFactor: true })),
      }),
    ).toMatch(/two-factor/);
    for (const cap of [0, -1, 1.1, 1000001]) {
      expect(
        selectionSchema.safeParse({ ...preset(1, catalog), roleLimits: { SCHOOL_OWNER: cap } })
          .success,
      ).toBe(false);
    }
  });
});
