import { z } from "zod";

export const QA_PROFILE_IDS = [
  "visual-primitives",
  "student-documents",
  "website-builder",
  "accessibility-source",
  "mobile-foundation",
  "mobile-student",
  "mobile-parent",
  "mobile-teacher",
  "librarian",
] as const;

export type QaProfileId = (typeof QA_PROFILE_IDS)[number];

export interface QaExecutionProfile {
  id: QaProfileId;
  name: string;
  description: string;
  testType:
    | "VISUAL_FOUNDATION"
    | "DOCUMENT"
    | "WEBSITE_SOURCE"
    | "ACCESSIBILITY_SOURCE"
    | "MOBILE_SOURCE"
    | "LIBRARY_SOURCE";
  configPath: string;
  expectedArtifactTypes: readonly string[];
  resourceProfile: "standard" | "document-rendering";
  expectedDurationMinutes: number;
  requiresIsolatedEnvironment: true;
}

const profiles: readonly QaExecutionProfile[] = [
  {
    id: "visual-primitives",
    name: "Visual QA foundations",
    description:
      "Layout inspection, viewport registry, screenshot comparison, and baseline policy checks.",
    testType: "VISUAL_FOUNDATION",
    configPath: "vitest.visual.config.ts",
    expectedArtifactTypes: ["JSON"],
    resourceProfile: "standard",
    expectedDurationMinutes: 2,
    requiresIsolatedEnvironment: true,
  },
  {
    id: "student-documents",
    name: "Fictional student documents",
    description:
      "Generate and structurally validate the registered student ID and certificate PDFs and PNG previews.",
    testType: "DOCUMENT",
    configPath: "vitest.documents.config.ts",
    expectedArtifactTypes: ["PDF", "PNG", "JSON"],
    resourceProfile: "document-rendering",
    expectedDurationMinutes: 3,
    requiresIsolatedEnvironment: true,
  },
  {
    id: "website-builder",
    name: "Website builder source suite",
    description:
      "Run the existing website builder registry, renderer, responsive, and accessibility source tests.",
    testType: "WEBSITE_SOURCE",
    configPath: "packages/website-builder/vitest.config.ts",
    expectedArtifactTypes: ["JSON"],
    resourceProfile: "standard",
    expectedDurationMinutes: 4,
    requiresIsolatedEnvironment: true,
  },
  {
    id: "accessibility-source",
    name: "Accessibility source checks",
    description: "Run the existing automated renderer and accessibility source test file.",
    testType: "ACCESSIBILITY_SOURCE",
    configPath: "vitest.accessibility.config.ts",
    expectedArtifactTypes: ["JSON"],
    resourceProfile: "standard",
    expectedDurationMinutes: 2,
    requiresIsolatedEnvironment: true,
  },
  {
    id: "librarian",
    name: "Librarian Library Desk regression",
    description:
      "Exercise catalog, lending, reservations, notifications, label and report generation, web navigation, and mobile scan and role contracts. Device and live ERP checks run separately.",
    testType: "LIBRARY_SOURCE",
    configPath: "vitest.librarian.config.ts",
    expectedArtifactTypes: ["JSON"],
    resourceProfile: "document-rendering",
    expectedDurationMinutes: 3,
    requiresIsolatedEnvironment: true,
  },
  {
    id: "mobile-foundation",
    name: "Mobile app architecture and security suite",
    description:
      "Run the Expo mobile environment, API client, session state machine, RBAC navigation, cache isolation, and localization tests.",
    testType: "MOBILE_SOURCE",
    configPath: "apps/mobile/vitest.config.ts",
    expectedArtifactTypes: ["JSON"],
    resourceProfile: "standard",
    expectedDurationMinutes: 2,
    requiresIsolatedEnvironment: true,
  },
  {
    id: "mobile-student",
    name: "Student mobile application suite",
    description:
      "Run Phase 4 Student app workflow contracts, privacy boundaries, local draft isolation, RBAC navigation, and Hindi/English localization tests.",
    testType: "MOBILE_SOURCE",
    configPath: "apps/mobile/vitest.student.config.ts",
    expectedArtifactTypes: ["JSON"],
    resourceProfile: "standard",
    expectedDurationMinutes: 2,
    requiresIsolatedEnvironment: true,
  },
  {
    id: "mobile-parent",
    name: "Parent mobile application suite",
    description:
      "Run Phase 5 Parent app workflows, multi-child cache isolation, finance/sandbox verification, permissions, and EN/HI localization checks.",
    testType: "MOBILE_SOURCE",
    configPath: "apps/mobile/vitest.parent.config.ts",
    expectedArtifactTypes: ["JSON"],
    resourceProfile: "standard",
    expectedDurationMinutes: 2,
    requiresIsolatedEnvironment: true,
  },
  {
    id: "mobile-teacher",
    name: "Teacher mobile application suite",
    description:
      "Run Phase 5 Teacher & Employee workflows, attendance marking, homework/marks entry, class-teacher scope boundaries, and cross-role sync tests.",
    testType: "MOBILE_SOURCE",
    configPath: "apps/mobile/vitest.teacher.config.ts",
    expectedArtifactTypes: ["JSON"],
    resourceProfile: "standard",
    expectedDurationMinutes: 2,
    requiresIsolatedEnvironment: true,
  },
];

const byId = new Map(profiles.map((profile) => [profile.id, profile]));

export const qaProfileRequestSchema = z
  .object({
    profileId: z.enum(QA_PROFILE_IDS),
    idempotencyKey: z.string().uuid(),
  })
  .strict();

export function listQaExecutionProfiles() {
  return profiles.map((profile) => ({ ...profile, knownTestCount: null as number | null }));
}

export function getQaExecutionProfile(value: string): QaExecutionProfile | null {
  return byId.get(value as QaProfileId) ?? null;
}

export function isQaProfileId(value: string): value is QaProfileId {
  return byId.has(value as QaProfileId);
}
