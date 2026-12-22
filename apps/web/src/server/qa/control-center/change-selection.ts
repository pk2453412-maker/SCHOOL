import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { QA_PROFILE_IDS, type QaProfileId } from "./profile-registry";

const execFileAsync = promisify(execFile);

export const QA_EXECUTION_LEVELS = ["QUICK_SMOKE", "CHANGED_MODULE", "FUNCTIONAL_REGRESSION", "VISUAL_DOCUMENT", "FULL_RELEASE"] as const;
export type QaExecutionLevel = (typeof QA_EXECUTION_LEVELS)[number];

export interface QaChangeRule {
  id: string;
  matches: readonly string[];
  modules: readonly string[];
  dependencies: readonly string[];
  profiles: readonly QaProfileId[];
  rationale: string;
  unavailableSuites: readonly string[];
}

// Reviewed path-to-feature map. Only profile IDs from the fixed Phase 4 registry
// may be returned to the queue. Gaps are surfaced instead of being implied covered.
export const QA_CHANGE_RULES: readonly QaChangeRule[] = [
  {
    id: "students",
    matches: ["packages/students/", "apps/web/src/features/self-service/Student", "tests/phase17/"],
    modules: ["students.directory", "students.admissions", "students.guardians", "students.transfers"],
    dependencies: ["guardian authorization", "student document rendering"],
    profiles: ["visual-primitives", "student-documents", "website-builder", "accessibility-source"],
    rationale: "Student source changes broaden to every registered source suite because student workflow behavior has no module-specific executable profile.",
    unavailableSuites: ["student-workflows", "admissions-workflows", "guardian-access-contracts"],
  },
  {
    id: "finance",
    matches: ["packages/finance/", "packages/billing/", "packages/payroll/", "tests/phase21/"],
    modules: ["finance.fee_collection", "finance.accounts", "finance.reconciliation", "hr.payroll"],
    dependencies: ["fee and ledger consistency", "payroll posting"],
    profiles: [],
    rationale: "Financial logic requires controlled regression, but no approved finance integration profile exists yet.",
    unavailableSuites: ["fee-consistency", "ledger-integrity", "payroll-finance-integration"],
  },
  {
    id: "attendance",
    matches: ["packages/attendance/", "tests/phase20/"],
    modules: ["attendance.students", "attendance.teachers", "attendance.employees", "attendance.reports"],
    dependencies: ["attendance policy", "leave approvals", "analytics and reporting"],
    profiles: [],
    rationale: "Attendance changes have no registered executable module profile; broaden to every wired source suite and report the coverage gap.",
    unavailableSuites: ["attendance-workflows", "attendance-reporting"],
  },
  {
    id: "hr",
    matches: ["packages/hrms/", "packages/leave/", "tests/phase18/", "tests/phase20/"],
    modules: ["hr.employees", "hr.staff_attendance", "hr.leave", "hr.payroll"],
    dependencies: ["payroll", "employee documents", "attendance"],
    profiles: [],
    rationale: "HR changes have no registered executable module profile; use the broad wired source regression set and report the coverage gap.",
    unavailableSuites: ["employee-workflows", "leave-approvals", "payroll-workflows"],
  },
  {
    id: "website",
    matches: ["packages/website-builder/", "apps/web/src/components/website-builder/", "apps/web/src/features/website-builder/", "tests/e2e/website-designer/"],
    modules: ["website.pages", "website.templates", "website.media"],
    dependencies: ["responsive layouts", "shared UI accessibility", "website preview parity"],
    profiles: ["website-builder", "accessibility-source", "visual-primitives"],
    rationale: "Website source and template registry changes select the registered builder, accessibility-source, and visual-foundation suites.",
    unavailableSuites: ["browser-template-screenshots", "real-viewport-regression"],
  },
  {
    id: "documents",
    matches: ["packages/students/src/documents/", "packages/students/qa/", "apps/web/src/server/qa/documents/"],
    modules: ["students.id_cards", "students.certificates", "hr.id_cards", "exams.report_cards", "finance.fee_collection"],
    dependencies: ["PDF/PNG rendering", "fonts and print dimensions", "QR verification"],
    profiles: ["student-documents"],
    rationale: "Document renderer changes select the existing fictional student-document output suite.",
    unavailableSuites: ["employee-documents", "financial-documents", "qr-decoding", "physical-printing"],
  },
  {
    id: "accessibility",
    matches: ["packages/ui/", "apps/web/src/components/", "apps/web/src/features/", "vitest.accessibility.config.ts"],
    modules: ["workspace.overview", "administration", "website.pages"],
    dependencies: ["shared UI consumers", "keyboard interaction", "screen-reader semantics"],
    profiles: ["accessibility-source", "visual-primitives"],
    rationale: "Shared UI changes select source accessibility and visual-foundation tests; browser accessibility remains unconfigured.",
    unavailableSuites: ["page-level-accessibility-scans", "keyboard-browser-journeys"],
  },
  {
    id: "database",
    matches: ["packages/database/prisma/", "packages/database/src/", "packages/database/scripts/"],
    modules: ["administration", "school_configuration"],
    dependencies: ["tenant row security", "migration chain", "financial consistency"],
    profiles: [],
    rationale: "Schema and database changes require a verified disposable QA database; no database integration profile is approved for the QA worker.",
    unavailableSuites: ["isolated-migration-chain", "database-integration", "fixture-repeatability"],
  },
  {
    id: "authorization",
    matches: ["packages/permissions/", "packages/auth/", "apps/web/src/server/authorization", "apps/web/src/server/authorization-context"],
    modules: ["administration", "workspace.overview"],
    dependencies: ["all role-scoped routes", "tenant data visibility", "platform permissions"],
    profiles: [],
    rationale: "Authentication and permission changes require contract tests for every role; those are not registered as an executable QA profile.",
    unavailableSuites: ["authorization-contracts", "role-acceptance"],
  },
  {
    id: "worker-and-qa",
    matches: ["apps/worker/src/qa/", "apps/web/src/server/qa/", "apps/web/src/app/api/platform/qa/", "apps/web/src/features/platform/qa/", "vitest.qa-control.config.ts"],
    modules: ["administration"],
    dependencies: ["queue isolation", "QA permission boundaries", "release evaluation"],
    profiles: ["visual-primitives", "student-documents", "website-builder", "accessibility-source"],
    rationale: "QA infrastructure changes select source-level validation; persistence, worker jobs, scheduling, and permission execution require isolated service acceptance.",
    unavailableSuites: ["qa-worker-integration", "qa-api-contracts", "schedule-lifecycle"],
  },
  {
    id: "librarian",
    matches: [
      "packages/library/",
      "apps/web/src/server/library/",
      "apps/web/src/features/library/",
      "apps/web/src/features/librarian-portal/",
      "apps/web/src/features/self-service/Librarian",
      "apps/web/src/app/(portal)/portal/library/",
      "apps/web/src/app/api/v1/school/library/",
      "apps/web/src/app/api/v1/school/self-service/student/library/",
      "apps/web/src/app/api/v1/school/self-service/parent/library/",
      "apps/mobile/app/(librarian)/",
      "apps/mobile/src/features/librarian/",
      "apps/mobile/src/features/operations/library-desk",
      "apps/mobile/tests/mobile-librarian",
      "vitest.librarian.config.ts",
    ],
    modules: ["library"],
    dependencies: ["school and branch permissions", "linked readers", "physical copy and loan state"],
    profiles: ["librarian"],
    rationale: "Library Desk changes require the fixed web, domain, and mobile source regression suite.",
    unavailableSuites: ["library-erp-integration", "library-browser-journey", "physical-scanner"],
  },
  {
    id: "mobile-student",
    matches: [
      "apps/mobile/app/(student)/",
      "apps/mobile/src/features/student/",
      "apps/web/src/app/api/v1/school/self-service/student/",
      "apps/web/src/server/workspace/student-portal.service.ts",
    ],
    modules: ["mobile.student", "students.academics", "students.homework", "students.attendance"],
    dependencies: ["student record linking", "published content visibility", "submission ownership"],
    profiles: ["mobile-student"],
    rationale: "Student mobile changes select the dedicated Student workflow and security regression suite.",
    unavailableSuites: ["physical-android-device-e2e"],
  },
  {
    id: "mobile-parent",
    matches: [
      "apps/mobile/app/(parent)/",
      "apps/mobile/src/features/parent/",
      "apps/web/src/app/api/v1/school/self-service/parent/",
      "apps/web/src/server/workspace/parent-portal.service.ts",
      "apps/web/src/server/workspace/parent-meetings.service.ts",
      "apps/web/src/app/api/v1/school/payments/sandbox/",
    ],
    modules: ["mobile.parent", "parents.attendance", "parents.academics", "parents.fees"],
    dependencies: ["guardian relationship verification", "multi-child isolation", "sandbox payment verification"],
    profiles: ["mobile-parent"],
    rationale: "Parent mobile and portal API changes select the dedicated Parent workflow and permission regression suite.",
    unavailableSuites: ["physical-android-device-e2e"],
  },
  {
    id: "mobile-teacher",
    matches: [
      "apps/mobile/app/(teacher)/",
      "apps/mobile/app/(employee)/",
      "apps/mobile/src/features/teacher/",
      "apps/web/src/app/api/v1/school/self-service/teacher/",
      "apps/web/src/app/api/v1/school/self-service/employee/",
      "apps/web/src/server/workspace/teacher-portal.service.ts",
      "apps/web/src/server/workspace/teacher-meetings.service.ts",
    ],
    modules: ["mobile.teacher", "teachers.attendance", "teachers.homework", "teachers.marks"],
    dependencies: ["assigned class/subject scoping", "class-teacher isolation", "employee self-service"],
    profiles: ["mobile-teacher"],
    rationale: "Teacher and employee self-service changes select the dedicated Teacher workflow, permission, and cross-role suite.",
    unavailableSuites: ["physical-android-device-e2e"],
  },
  {
    id: "mobile",
    matches: ["apps/mobile/", "apps/web/src/server/mobile/", "packages/api-client/", "packages/portal-core/"],
    modules: ["mobile.auth", "mobile.directory", "mobile.approvals", "mobile.reports"],
    dependencies: ["mobile bearer session lifecycle", "tenant API contracts", "school RBAC capabilities"],
    profiles: ["mobile-foundation"],
    rationale: "Mobile app and contract changes select the registered mobile architecture, session, and RBAC test profile.",
    unavailableSuites: ["physical-android-device-e2e"],
  },
];

const allProfiles = [...QA_PROFILE_IDS];
const levelDetails: Record<QaExecutionLevel, { label: string; scope: string; expectedMinutes: number; available: boolean }> = {
  QUICK_SMOKE: { label: "Quick smoke", scope: "App startup and critical user journeys", expectedMinutes: 2, available: false },
  CHANGED_MODULE: { label: "Changed module", scope: "Reviewed path rules, dependencies, and all registered source profiles when mapping is incomplete", expectedMinutes: 12, available: true },
  FUNCTIONAL_REGRESSION: { label: "Functional regression", scope: "Role and ERP module workflows", expectedMinutes: 30, available: false },
  VISUAL_DOCUMENT: { label: "Visual and document", scope: "Registered source visual, website, accessibility, and student-document profiles", expectedMinutes: 11, available: true },
  FULL_RELEASE: { label: "Full release verification", scope: "All available profiles plus migration, browser, build, and manual release evidence", expectedMinutes: 20, available: false },
};

function normalizeFile(value: string): string | null {
  const file = value.replaceAll("\\", "/").replace(/^\.\//, "");
  if (!file || file.startsWith("/") || /^[a-z]:\//i.test(file) || file.startsWith("//") || file.split("/").includes("..")) return null;
  return file;
}

export function planQaChanges(files: readonly string[], level: QaExecutionLevel = "CHANGED_MODULE") {
  const normalizedFiles = [...new Set(files.map(normalizeFile).filter((file): file is string => Boolean(file)))].sort();
  const matchingRules = QA_CHANGE_RULES.filter((rule) => normalizedFiles.some((file) => rule.matches.some((prefix) => file.startsWith(prefix))));
  const unmatchedFiles = normalizedFiles.filter((file) => !QA_CHANGE_RULES.some((rule) => rule.matches.some((prefix) => file.startsWith(prefix))));
  const lowConfidence = matchingRules.length === 0 || unmatchedFiles.length > 0;
  const selected = new Set<QaProfileId>();
  for (const rule of matchingRules) for (const profileId of rule.profiles) selected.add(profileId);
  if (level === "FULL_RELEASE" || lowConfidence || (matchingRules.length > 0 && matchingRules.every((rule) => rule.profiles.length === 0))) {
    for (const profileId of allProfiles) selected.add(profileId);
  }
  if (level === "VISUAL_DOCUMENT") {
    for (const profileId of ["visual-primitives", "student-documents", "website-builder", "accessibility-source"] as const) selected.add(profileId);
  }
  const missing = new Set<string>(matchingRules.flatMap((rule) => [...rule.unavailableSuites]));
  if (unmatchedFiles.length) missing.add("changed-file-module-map");
  if (!levelDetails[level].available) missing.add(level === "QUICK_SMOKE" ? "application-startup-smoke" : level === "FUNCTIONAL_REGRESSION" ? "role-and-module-functional-regression" : "complete-release-verification");
  if (level === "FULL_RELEASE") {
    for (const suite of ["isolated-migrations", "playwright-browser-regression", "build-typecheck-lint-ingestion", "manual-verification-evidence"]) missing.add(suite);
  }
  const reasons = matchingRules.map((rule) => ({ ruleId: rule.id, rationale: rule.rationale, modules: [...rule.modules], dependencies: [...rule.dependencies] }));
  return {
    level,
    levelLabel: levelDetails[level].label,
    scope: levelDetails[level].scope,
    expectedMinutes: levelDetails[level].expectedMinutes,
    levelAvailable: levelDetails[level].available,
    changedFiles: normalizedFiles.slice(0, 500),
    omittedFileCount: Math.max(0, normalizedFiles.length - 500),
    affectedModules: [...new Set(matchingRules.flatMap((rule) => rule.modules))].sort(),
    dependencies: [...new Set(matchingRules.flatMap((rule) => rule.dependencies))].sort(),
    selectedProfileIds: [...selected],
    reasons,
    unmatchedFiles,
    confidence: lowConfidence ? "LOW" : matchingRules.length ? "REVIEWED_RULES" : "NO_CHANGES",
    broadenedToAllRegisteredProfiles: lowConfidence || level === "FULL_RELEASE" || (matchingRules.length > 0 && matchingRules.every((rule) => rule.profiles.length === 0)),
    unavailableSuites: [...missing].sort(),
    executionRequiresVerifiedQaEnvironment: true as const,
    note: "Profile selection is source-suite coverage, not proof of end-to-end module acceptance. Missing suites remain release blockers.",
  };
}

export type QaChangePlan = ReturnType<typeof planQaChanges>;

const reviewedFeatureKeysByModule: Readonly<Record<string, string>> = {
  library: "library",
  "students.directory": "student-management",
  "students.admissions": "student-management",
  "students.guardians": "student-management",
  "students.transfers": "student-management",
  "website.pages": "website-builder",
  "website.templates": "website-builder",
  "website.media": "website-builder",
  "finance.fee_collection": "fees",
  "attendance.students": "attendance",
};

export function getQaFeatureKeyForModule(moduleKey: string | null): string | null {
  return moduleKey ? reviewedFeatureKeysByModule[moduleKey] ?? null : null;
}

export async function discoverQaChangedFiles(input?: { baseSha?: string; headSha?: string }) {
  const options = { cwd: process.cwd(), timeout: 5_000, maxBuffer: 1_000_000, windowsHide: true } as const;
  if (input?.baseSha || input?.headSha) {
    if (!input.baseSha || !input.headSha || !/^[a-f0-9]{7,40}$/i.test(input.baseSha) || !/^[a-f0-9]{7,40}$/i.test(input.headSha)) {
      throw new Error("Both base and head must be hexadecimal Git commit IDs.");
    }
    const { stdout } = await execFileAsync("git", ["diff", "--name-only", "--diff-filter=ACMRT", `${input.baseSha}...${input.headSha}`], options);
    return stdout.split(/\r?\n/).map((file) => file.trim()).filter(Boolean);
  }
  const [tracked, untracked] = await Promise.all([
    execFileAsync("git", ["diff", "--name-only", "--diff-filter=ACMRT", "HEAD"], options),
    execFileAsync("git", ["ls-files", "--others", "--exclude-standard"], options),
  ]);
  return [...tracked.stdout.split(/\r?\n/), ...untracked.stdout.split(/\r?\n/)].map((file) => file.trim()).filter(Boolean);
}

export function isQaExecutionLevel(value: string): value is QaExecutionLevel {
  return QA_EXECUTION_LEVELS.includes(value as QaExecutionLevel);
}

