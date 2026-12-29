import { eligibleRoleKeys, roleRequirements, type Selection } from "@arclivo/database/school-plan";

export const roleGroups: Record<string, string[]> = {
  Leadership: [
    "SCHOOL_OWNER",
    "SCHOOL_ADMIN",
    "PRINCIPAL",
    "VICE_PRINCIPAL",
    "BRANCH_ADMIN",
    "ACADEMIC_COORDINATOR",
  ],
  Academics: ["TEACHER", "CLASS_TEACHER", "EXAMINATION_CONTROLLER", "LIBRARIAN"],
  "Office & finance": [
    "ACCOUNTANT",
    "HR_MANAGER",
    "RECEPTIONIST",
    "ADMISSION_MANAGER",
    "FRONT_OFFICE_STAFF",
    "WEBSITE_MANAGER",
  ],
  "Campus operations": [
    "TRANSPORT_MANAGER",
    "TRANSPORT_DRIVER",
    "BUS_ATTENDANT",
    "HOSTEL_WARDEN",
    "INVENTORY_MANAGER",
    "INVENTORY_CLERK",
    "PROCUREMENT_MANAGER",
    "ASSET_MANAGER",
  ],
  "Student & parent portals": ["STUDENT", "PARENT"],
};
export const featureGroups: Record<string, string[]> = {
  "Teaching & learning": [
    "student-management",
    "teacher-management",
    "attendance",
    "timetable",
    "homework",
    "examinations",
    "library",
  ],
  "School operations": [
    "admissions",
    "fees",
    "hr",
    "payroll",
    "front-office",
    "transport",
    "hostel",
    "inventory",
    "procurement",
    "assets",
  ],
  "Platform & website": [
    "website-builder",
    "custom-domains",
    "multi-branch-management",
    "mobile-app",
    "advanced-reports",
    "automation",
  ],
};
export const featureLabels: Record<string, string> = {
  "student-management": "Student records",
  "teacher-management": "Teacher records",
  "custom-domains": "Custom domain",
  "multi-branch-management": "Multiple branches",
  "website-builder": "Website builder",
  "mobile-app": "Mobile app",
  "advanced-reports": "Advanced reports",
};
export const actionLabels: Record<string, string> = {
  "library.view": "View catalog",
  "library.issue": "Issue books",
  "library.return": "Return books",
  "library.manage_books": "Manage books",
};
export type Teacher = { assignmentId: string; branchId: string; name: string; branch: string };
export type StaffBranch = {
  membershipId: string;
  branchId: string;
  name: string;
  branch: string;
  hasTwoFactor: boolean;
  existing: { role: string; branchId: string | null }[];
};
export type RoleOption = {
  key: string;
  name: string;
  accounts: number;
  fixedSeats?: number;
  assignable?: boolean;
  requiresTwoFactor?: boolean;
  custom?: boolean;
  managed?: boolean;
  featureKeys?: string[];
};
export type Catalog = {
  staff?: StaffBranch[];
  permissions?: { key: string; name: string; feature: string }[];
  customRoleLimit?: number | null;
  features: { key: string; name: string; eligible: boolean }[];
  roles: RoleOption[];
  teachers: Teacher[];
};
export const dutyKey = (person: Pick<Teacher, "assignmentId" | "branchId">) =>
  person.assignmentId + "/" + person.branchId;
export function roleAvailable(role: RoleOption, features: string[]) {
  return !role.featureKeys || role.featureKeys.some((key) => features.includes(key));
}
export function prune(selection: Selection, catalog: Catalog): Selection {
  const features = selection.features.filter((k) =>
    catalog.features.some((f) => f.key === k && f.eligible),
  );
  if (!features.includes("website-builder") && features.includes("custom-domains"))
    features.splice(features.indexOf("custom-domains"), 1);
  const roles = eligibleRoleKeys(selection, features).filter((k) =>
    catalog.roles.some((r) => r.key === k && roleAvailable(r, features)),
  );
  const duties =
    features.includes("library") && roles.includes("TEACHER")
      ? selection.duties.filter((d) => catalog.teachers.some((t) => dutyKey(t) === dutyKey(d)))
      : [];
  const responsibilities = selection.responsibilities?.filter(
    (r) =>
      roles.includes(r.role) &&
      catalog.staff?.some((p) => p.membershipId === r.membershipId && p.branchId === r.branchId),
  );
  return {
    ...selection,
    features,
    roles,
    duties,
    ...(responsibilities ? { responsibilities } : {}),
  };
}
const small = [
  "SCHOOL_OWNER",
  "SCHOOL_ADMIN",
  "PRINCIPAL",
  "TEACHER",
  "CLASS_TEACHER",
  "ACCOUNTANT",
  "STUDENT",
  "PARENT",
];
const medium = [
  ...small,
  "VICE_PRINCIPAL",
  "ACADEMIC_COORDINATOR",
  "EXAMINATION_CONTROLLER",
  "HR_MANAGER",
  "RECEPTIONIST",
  "ADMISSION_MANAGER",
  "LIBRARIAN",
  "TRANSPORT_MANAGER",
  "TRANSPORT_DRIVER",
];
export function preset(size: number, catalog: Catalog) {
  const roles =
    size === 26
      ? Object.values(roleGroups).flat()
      : size === 17
        ? medium
        : size === 8
          ? small
          : ["SCHOOL_OWNER"];
  const features =
    size === 26
      ? catalog.features.map((f) => f.key)
      : size === 1
        ? []
        : [
            ...new Set([
              "attendance",
              "mobile-app",
              "library",
              "timetable",
              ...roles.flatMap((key) => roleRequirements[key] ?? []),
            ]),
          ];
  return prune({ roles, features, duties: [] }, catalog);
}
export function validSelection(s: Selection, catalog: Catalog) {
  const normalized = prune(s, catalog);
  return (
    normalized.roles.length === s.roles.length &&
    normalized.features.length === s.features.length &&
    normalized.duties.length === s.duties.length &&
    (normalized.responsibilities?.length ?? 0) === (s.responsibilities?.length ?? 0) &&
    new Set(s.duties.map(dutyKey)).size === s.duties.length
  );
}

export function withPlanRoles(catalog: Catalog, selection: Selection): Catalog {
  const roles = catalog.roles.filter((r) => !r.managed);
  for (const role of selection.customRoles ?? []) {
    const existing = catalog.roles.find((r) => r.key === role.id);
    roles.push({
      accounts: 0,
      fixedSeats: 0,
      ...existing,
      key: role.id,
      name: role.name,
      custom: true,
      managed: true,
      featureKeys: catalog.permissions
        ?.filter((p) => role.permissions.includes(p.key))
        .map((p) => p.feature),
      assignable: true,
    });
  }
  return { ...catalog, roles };
}

export function seatUsage(selection: Selection, catalog: Catalog) {
  const staff = new Map((catalog.staff ?? []).map((s) => [s.membershipId, s]));
  const extra = new Map<string, Set<string>>();
  for (const item of selection.responsibilities ?? []) {
    if (staff.get(item.membershipId)?.existing.some((a) => a.role === item.role)) continue;
    const members = extra.get(item.role) ?? new Set<string>();
    members.add(item.membershipId);
    extra.set(item.role, members);
  }
  return new Map(
    catalog.roles.map((r) => [r.key, (r.fixedSeats ?? r.accounts) + (extra.get(r.key)?.size ?? 0)]),
  );
}

export function responsibilityIssue(draft: Selection, catalog: Catalog) {
  const assigned = new Set<string>();
  const ids = new Set<string>();
  const staff = new Map((catalog.staff ?? []).map((p) => [p.membershipId + "/" + p.branchId, p]));
  for (const item of draft.responsibilities ?? []) {
    const key = item.membershipId + "/" + item.branchId;
    const person = staff.get(key);
    const role = catalog.roles.find((r) => r.key === item.role);
    if (!person || !role?.assignable || !draft.roles.includes(item.role))
      return "Choose an active staff member, branch and eligible role.";
    if (role.requiresTwoFactor && !person.hasTwoFactor)
      return person.name + " needs two-factor authentication for " + role.name + ".";
    if (
      ids.has(item.id) ||
      assigned.has(key + "/" + item.role) ||
      person.existing.some(
        (r) => r.role === item.role && (!r.branchId || r.branchId === item.branchId),
      )
    )
      return "This person already has the selected role at this branch.";
    ids.add(item.id);
    assigned.add(key + "/" + item.role);
  }
  const usage = seatUsage(draft, catalog);
  for (const [key, limit] of Object.entries(draft.roleLimits ?? {})) {
    const role = catalog.roles.find((r) => r.key === key);
    if (!role || !Number.isInteger(limit) || limit < 1 || limit > 1000000)
      return "Enter a whole user limit between 1 and 1,000,000 or leave it blank.";
    const used = usage.get(key) ?? 0;
    if (used > limit)
      return (
        role.name + " has " + used + " assigned users. Increase the limit or remove an assignment."
      );
  }
  const activeCustom = catalog.roles.filter((r) => r.custom && draft.roles.includes(r.key)).length;
  if (catalog.customRoleLimit != null && activeCustom > catalog.customRoleLimit)
    return "This subscription allows " + catalog.customRoleLimit + " custom roles.";
  return "";
}
