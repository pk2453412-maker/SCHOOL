import { config as loadEnv } from "dotenv";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { PrismaPg } from "@prisma/adapter-pg";
import pg from "pg";
import { PrismaClient } from "@arclivo/database/client";
import { defaultRoleTemplates } from "../../permissions/src/registry/role-registry";
import { permissionRegistry } from "../../permissions/src/registry/permission-registry";
import { hashPassword, verifyPassword } from "../src/services/password.service";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "../../..");
const qa = process.env.QA_ENVIRONMENT === "isolated-test";
if (!qa) loadEnv();
const credentialsFile = qa ? ".env.test.mobile-accounts" : ".env.local-demo-accounts";
const defaultSchoolCode = "SPS-DEMO-001";
const fixtureSchoolCode = qa ? process.env.QA_MOBILE_FIXTURE_SCHOOL_CODE ?? defaultSchoolCode : defaultSchoolCode;
if (!/^[A-Z0-9][A-Z0-9-]{1,31}$/.test(fixtureSchoolCode)) throw new Error("Invalid fictional school code.");
const isolatedSchool = fixtureSchoolCode !== defaultSchoolCode;
const fixtureDomain = isolatedSchool ? `${fixtureSchoolCode.toLowerCase()}.arclivo.invalid` : "sunrise-demo.local";
const parentEmail = `parent@${fixtureDomain}`;

function assertDevelopmentSafety(): void {
  if (process.env.NODE_ENV !== "development" || process.env.ALLOW_DEVELOPMENT_SEED !== "true") {
    throw new Error(
      "Refusing to run demo mobile school seed: set NODE_ENV=development and ALLOW_DEVELOPMENT_SEED=true.",
    );
  }
  const urls = [
    process.env.DATABASE_URL,
    process.env.AUTH_RESOLVER_DATABASE_URL,
    process.env.PLATFORM_ADMIN_DATABASE_URL,
  ].filter(Boolean) as string[];
  if (urls.length < 3) {
    throw new Error(
      "DATABASE_URL, AUTH_RESOLVER_DATABASE_URL, and PLATFORM_ADMIN_DATABASE_URL are required.",
    );
  }
  for (const url of urls) {
    const parsed = new URL(url);
    if (!["127.0.0.1", "localhost"].includes(parsed.hostname)) {
      throw new Error(`Refusing to seed non-local database host: ${parsed.hostname}`);
    }
    if (qa && (parsed.pathname !== "/arclivo_qa" || parsed.port !== process.env.QA_DATABASE_PORT)) {
      throw new Error("Mobile QA fixtures require the dedicated QA database and port");
    }
  }
}

function generateLocalDemoPassphrase(): string {
  return `Sps_${randomBytes(10).toString("base64url")}9!`;
}

function parseEnvFile(filePath: string): { lines: string[]; map: Record<string, string> } {
  if (!fs.existsSync(filePath)) {
    return { lines: [], map: {} };
  }
  const raw = fs.readFileSync(filePath, "utf8");
  const lines = raw.split(/\r?\n/);
  const map: Record<string, string> = {};
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = line.indexOf("=");
    if (eq > 0) {
      map[line.slice(0, eq).trim()] = line.slice(eq + 1).trim();
    }
  }
  return { lines, map };
}

function writeEnvAdditions(filePath: string, updates: Record<string, string>): void {
  const existing = fs.existsSync(filePath) ? fs.readFileSync(filePath, "utf8") : "";
  const lines = existing ? existing.split(/\r?\n/) : [];
  const presentKeys = new Set<string>();

  const nextLines = lines.map((line) => {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) return line;
    const eq = line.indexOf("=");
    if (eq <= 0) return line;
    const key = line.slice(0, eq).trim();
    presentKeys.add(key);
    if (Object.prototype.hasOwnProperty.call(updates, key)) {
      return `${key}=${updates[key]}`;
    }
    return line;
  });

  const missingEntries = Object.entries(updates).filter(([key]) => !presentKeys.has(key));
  if (missingEntries.length > 0) {
    if (nextLines.length > 0 && nextLines[nextLines.length - 1] !== "") {
      nextLines.push("");
    }
    nextLines.push(`# ${fixtureSchoolCode} fictional multi-role mobile accounts`);
    for (const [k, v] of missingEntries) {
      nextLines.push(`${k}=${v}`);
    }
  }

  fs.writeFileSync(filePath, `${nextLines.join("\n").replace(/\n+$/, "")}\n`, { mode: 0o600 });
}

interface PersonaSpec {
  envPrefix: string;
  email: string;
  username: string;
  firstName: string;
  lastName: string;
  displayName: string;
  membershipType: "SCHOOL_OWNER" | "SCHOOL_EMPLOYEE" | "STUDENT" | "PARENT";
  roleKeys: string[];
  employeeSpec?: {
    code: string;
    designationTitle: string;
    departmentName: string;
    isTeacher: boolean;
  };
}

const DEMO_PERSONAS: PersonaSpec[] = [
  {
    envPrefix: "SUNRISE_PRINCIPAL",
    email: "principal@sunrise-demo.local",
    username: "principal",
    firstName: "Meera",
    lastName: "Nair",
    displayName: "Dr. Meera Nair",
    membershipType: "SCHOOL_EMPLOYEE",
    roleKeys: ["PRINCIPAL"],
    employeeSpec: {
      code: "EMP-SPS-001",
      designationTitle: "Principal",
      departmentName: "Administration",
      isTeacher: false,
    },
  },
  {
    envPrefix: "SUNRISE_TEACHER",
    email: "teacher@sunrise-demo.local",
    username: "teacher",
    firstName: "Kavita",
    lastName: "Rao",
    displayName: "Kavita Rao",
    membershipType: "SCHOOL_EMPLOYEE",
    roleKeys: ["TEACHER", "CLASS_TEACHER"],
    employeeSpec: {
      code: "EMP-SPS-002",
      designationTitle: "Senior Mathematics Teacher",
      departmentName: "Academics",
      isTeacher: true,
    },
  },
  {
    envPrefix: "SUNRISE_EMPLOYEE",
    email: "employee@sunrise-demo.local",
    username: "employee",
    firstName: "Rajesh",
    lastName: "Verma",
    displayName: "Rajesh Verma",
    membershipType: "SCHOOL_EMPLOYEE",
    roleKeys: ["FRONT_OFFICE_STAFF"],
    employeeSpec: {
      code: "EMP-SPS-003",
      designationTitle: "Front Office Coordinator",
      departmentName: "Operations",
      isTeacher: false,
    },
  },
  {
    envPrefix: "SUNRISE_HR",
    email: "hr@sunrise-demo.local",
    username: "hr-manager",
    firstName: "Sunita",
    lastName: "Patel",
    displayName: "Sunita Patel",
    membershipType: "SCHOOL_EMPLOYEE",
    roleKeys: ["HR_MANAGER"],
    employeeSpec: {
      code: "EMP-SPS-004",
      designationTitle: "HR Manager",
      departmentName: "Human Resources",
      isTeacher: false,
    },
  },
  {
    envPrefix: "SUNRISE_ACCOUNTANT",
    email: "accountant@sunrise-demo.local",
    username: "accountant",
    firstName: "Vikram",
    lastName: "Mehta",
    displayName: "Vikram Mehta",
    membershipType: "SCHOOL_EMPLOYEE",
    roleKeys: ["ACCOUNTANT"],
    employeeSpec: {
      code: "EMP-SPS-005",
      designationTitle: "School Accountant",
      departmentName: "Finance",
      isTeacher: false,
    },
  },
  {
    envPrefix: "SUNRISE_LIBRARIAN",
    email: "librarian@sunrise-demo.local",
    username: "librarian",
    firstName: "Meenakshi",
    lastName: "Joshi",
    displayName: "Meenakshi Joshi",
    membershipType: "SCHOOL_EMPLOYEE",
    roleKeys: ["LIBRARIAN"],
    employeeSpec: {
      code: "EMP-SPS-006",
      designationTitle: "Chief Librarian",
      departmentName: "Library",
      isTeacher: false,
    },
  },
  {
    envPrefix: "SUNRISE_STUDENT",
    email: "student@sunrise-demo.local",
    username: "student",
    firstName: "Aarav",
    lastName: "Sharma",
    displayName: "Aarav Sharma",
    membershipType: "STUDENT",
    roleKeys: ["STUDENT"],
  },
  {
    envPrefix: "SUNRISE_PARENT",
    email: "parent@sunrise-demo.local",
    username: "parent",
    firstName: "Priya",
    lastName: "Sharma",
    displayName: "Priya Sharma",
    membershipType: "PARENT",
    roleKeys: ["PARENT"],
  },
];

const ENABLED_DEMO_FEATURES = [
  "student-management",
  "teacher-management",
  "attendance",
  "admissions",
  "fees",
  "examinations",
  "timetable",
  "homework",
  "library",
  "transport",
  "hostel",
  "inventory",
  "payroll",
  "mobile-app",
  "advanced-reports",
  "multi-branch-management",
  "automation",
  "website-builder",
] as const;

const QA_STAFF_ROLES = [
  ["RECEPTIONIST", "Receptionist"],
  ["ADMISSION_MANAGER", "Admissions Manager"],
  ["TRANSPORT_MANAGER", "Transport Manager"],
  ["HOSTEL_WARDEN", "Hostel Warden"],
  ["INVENTORY_MANAGER", "Inventory Manager"],
  ["EXAMINATION_CONTROLLER", "Examination Controller"],
  ["ACADEMIC_COORDINATOR", "Academic Coordinator"],
  ["VICE_PRINCIPAL", "Vice Principal"],
  ["BRANCH_ADMIN", "Branch Administrator"],
  ["WEBSITE_MANAGER", "Website Manager"],
  ["SCHOOL_OWNER", "School Owner"],
  ["TRANSPORT_DRIVER", "Transport Driver"],
  ["BUS_ATTENDANT", "Bus Attendant"],
  ["INVENTORY_CLERK", "Inventory Clerk"],
  ["PROCUREMENT_MANAGER", "Procurement Manager"],
  ["ASSET_MANAGER", "Asset Manager"],
  ...isolatedSchool ? [["SCHOOL_ADMIN", "School Administrator"] as const] : [],
] as const;

const qaPersonas: PersonaSpec[] = QA_STAFF_ROLES.map(([role, title], index) => {
  const username = `qa-${role.toLowerCase().replaceAll("_", "-")}`;
  return {
    envPrefix: `SUNRISE_${role}`,
    email: `${username}@sunrise-demo.local`,
    username,
    firstName: "Fictional",
    lastName: title,
    displayName: `Fictional QA ${title}`,
    membershipType: role === "SCHOOL_OWNER" ? "SCHOOL_OWNER" : "SCHOOL_EMPLOYEE",
    roleKeys: [role],
    employeeSpec: {
      code: `EMP-QA-${index + 101}`,
      designationTitle: title,
      departmentName: "QA Operations",
      isTeacher: false,
    },
  };
});

async function main(): Promise<void> {
  assertDevelopmentSafety();

  const platPool = new pg.Pool({ connectionString: process.env.PLATFORM_ADMIN_DATABASE_URL });
  const authPool = new pg.Pool({ connectionString: process.env.AUTH_RESOLVER_DATABASE_URL });
  const appPool = new pg.Pool({ connectionString: process.env.DATABASE_URL });

  const platPrisma = new PrismaClient({ adapter: new PrismaPg(platPool) });
  const authPrisma = new PrismaClient({ adapter: new PrismaPg(authPool) });
  const appPrisma = new PrismaClient({ adapter: new PrismaPg(appPool) });

  try {
    if (qa) {
      for (const pool of [platPool, authPool, appPool]) {
        const marker = (await pool.query(
          "SELECT marker, instance_id FROM qa_control.environment_marker WHERE marker_name = 'environment'",
        )).rows[0];
        if (marker?.marker !== "ARCLIVO_QA_ISOLATED_V1" || marker.instance_id !== process.env.QA_DATABASE_INSTANCE_ID) {
          throw new Error("The PostgreSQL instance is missing the expected QA marker");
        }
      }
    }
    // 1. Audit permission & role alignment (protected system role grants are immutable outside migrations)
    const dbPerms = await platPrisma.permission.findMany({ select: { id: true, key: true } });
    const permIdByKey = new Map(dbPerms.map((p) => [p.key, p.id]));
    const dbRoles = await platPrisma.role.findMany({
      where: { schoolId: null },
      select: { id: true, key: true, context: true, isProtected: true },
    });
    const existingRolePerms = await platPrisma.rolePermission.findMany({
      where: { roleId: { in: dbRoles.map((r) => r.id) } },
      select: { roleId: true, permissionId: true },
    });
    const existingGrantPairs = new Set(existingRolePerms.map((rp) => `${rp.roleId}:${rp.permissionId}`));

    const missingProtectedRoles: string[] = [];
    for (const tpl of defaultRoleTemplates) {
      const roleRow = dbRoles.find((r) => r.key === tpl.key && r.context === tpl.context);
      if (!roleRow) continue;
      const grants = tpl.permissions
        .map((grant) => {
          const def = permissionRegistry.find((p) => p.key === grant.permissionKey);
          const permissionId = permIdByKey.get(grant.permissionKey);
          if (!def || !permissionId || def.status !== "IMPLEMENTED") return undefined;
          if (existingGrantPairs.has(`${roleRow.id}:${permissionId}`)) return undefined;
          return {
            id: randomUUID(),
            roleId: roleRow.id,
            permissionId,
            allowedScopes: [...grant.scopes],
          };
        })
        .filter((g): g is NonNullable<typeof g> => Boolean(g));
      if (grants.length > 0) {
        if (roleRow.isProtected || tpl.protected) {
          missingProtectedRoles.push(`${tpl.key}(+${grants.length})`);
        } else {
          await platPrisma.rolePermission.createMany({ data: grants, skipDuplicates: true });
        }
      }
    }

    const school = await authPrisma.school.findUnique({
      where: { schoolCode: fixtureSchoolCode },
      select: { id: true, name: true, schoolCode: true, slug: true },
    });
    if (!school) {
      throw new Error(`Fictional school ${fixtureSchoolCode} was not found.`);
    }

    // 2. Enable full ERP features for SPS-DEMO-001 (dev showcase & mobile integration)
    const featureDefs = await platPrisma.featureDefinition.findMany({
      select: { id: true, key: true },
    });
    const enabledSet = new Set<string>(ENABLED_DEMO_FEATURES);
    for (const feat of featureDefs) {
      const enabled = enabledSet.has(feat.key);
      await platPrisma.schoolFeatureOverride.upsert({
        where: {
          schoolId_featureId: {
            schoolId: school.id,
            featureId: feat.id,
          },
        },
        update: {
          enabled,
          reason: enabled
            ? "Development ERP & Mobile 2.0 full demo enablement"
            : "Development fixture optional module disabled",
        },
        create: {
          id: randomUUID(),
          schoolId: school.id,
          featureId: feat.id,
          enabled,
          reason: enabled
            ? "Development ERP & Mobile 2.0 full demo enablement"
            : "Development fixture optional module disabled",
        },
      });
    }

    // 3. Provision fictional multi-role demo accounts via AUTH_RESOLVER_DATABASE_URL
    const demoCredsPath = path.join(repoRoot, credentialsFile);
    const parsedCreds = parseEnvFile(demoCredsPath);
    const credUpdates: Record<string, string> = {};
    const provisionedAccounts: Array<{
      persona: PersonaSpec;
      userId: string;
      membershipId: string;
    }> = [];

    for (const sample of qa ? [...DEMO_PERSONAS, ...qaPersonas] : DEMO_PERSONAS) {
      const persona = { ...sample, email: `${sample.email.split("@")[0]}@${fixtureDomain}` };
      const accountPrefix = isolatedSchool ? `QA_${fixtureSchoolCode.replaceAll("-", "_")}_${persona.envPrefix.slice("SUNRISE_".length)}` : persona.envPrefix;
      const emailKey = `${accountPrefix}_EMAIL`;
      const usernameKey = `${accountPrefix}_USERNAME`;
      const passwordKey = `${accountPrefix}_PASSWORD`;
      const codeKey = `${accountPrefix}_CODE`;

      const passphrase = parsedCreds.map[passwordKey] || generateLocalDemoPassphrase();
      credUpdates[emailKey] = persona.email;
      credUpdates[usernameKey] = persona.username;
      credUpdates[passwordKey] = passphrase;
      credUpdates[codeKey] = school.schoolCode;

      const normalizedEmail = persona.email.toLowerCase();
      let user = await authPrisma.user.findFirst({
        where: { normalizedEmail },
        select: { id: true },
      });

      const now = new Date();
      if (!user) {
        const passwordHash = await hashPassword(passphrase);
        user = await authPrisma.user.create({
          data: {
            id: randomUUID(),
            email: persona.email,
            normalizedEmail,
            firstName: persona.firstName,
            lastName: persona.lastName,
            displayName: persona.displayName,
            status: "ACTIVE",
            emailVerifiedAt: now,
            preferredLanguage: "en",
            timezone: "Asia/Kolkata",
            createdAt: now,
            updatedAt: now,
          },
          select: { id: true },
        });
        await authPrisma.authCredential.create({
          data: {
            id: randomUUID(),
            userId: user.id,
            passwordHash,
            passwordAlgorithm: "argon2id",
            credentialStatus: "ACTIVE",
            resetRequired: false,
            failedAttempts: 0,
            passwordChangedAt: now,
            createdAt: now,
            updatedAt: now,
          },
        });
      } else {
        const existingCred = await authPrisma.authCredential.findFirst({
          where: { userId: user.id },
          select: { id: true, passwordHash: true },
        });
        if (!existingCred) {
          const passwordHash = await hashPassword(passphrase);
          await authPrisma.authCredential.create({
            data: {
              id: randomUUID(),
              userId: user.id,
              passwordHash,
              passwordAlgorithm: "argon2id",
              credentialStatus: "ACTIVE",
              resetRequired: false,
              failedAttempts: 0,
              passwordChangedAt: now,
              createdAt: now,
              updatedAt: now,
            },
          });
        } else {
          const matchesExistingHash = await verifyPassword(existingCred.passwordHash, passphrase);
          await authPrisma.authCredential.update({
            where: { id: existingCred.id },
            data: {
              ...(matchesExistingHash
                ? {}
                : { passwordHash: await hashPassword(passphrase), passwordChangedAt: now }),
              credentialStatus: "ACTIVE",
              failedAttempts: 0,
              lockedUntil: null,
              updatedAt: now,
            },
          });
        }
      }

      let membership = await authPrisma.schoolMembership.findFirst({
        where: { schoolId: school.id, userId: user.id },
        select: { id: true },
      });
      if (!membership) {
        membership = await authPrisma.schoolMembership.create({
          data: {
            id: randomUUID(),
            userId: user.id,
            schoolId: school.id,
            schoolUsername: persona.username,
            normalizedSchoolUsername: persona.username.toLowerCase(),
            membershipType: persona.membershipType,
            status: "ACTIVE",
            joinedAt: now,
            createdAt: now,
            updatedAt: now,
          },
          select: { id: true },
        });
      }

      provisionedAccounts.push({
        persona,
        userId: user.id,
        membershipId: membership.id,
      });
    }

    // 4. Seed linked tenant ERP entities inside withTenantTransaction RLS context
    const adminUser = await authPrisma.user.findFirst({
      where: { normalizedEmail: isolatedSchool ? `owner@${school.slug}.invalid` : "school-admin@sunrise-demo.local" },
      select: { id: true },
    });
    const adminMembership = adminUser
      ? await authPrisma.schoolMembership.findFirst({
          where: { schoolId: school.id, userId: adminUser.id },
          select: { id: true },
        })
      : null;

    await appPrisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT set_config('app.current_school_id', ${school.id}, true)`;

      const branch = await tx.branch.findFirst({
        where: { schoolId: school.id },
        orderBy: [{ isPrimary: "desc" }, { name: "asc" }],
      });
      const session = await tx.academicSession.findFirst({
        where: { schoolId: school.id, status: "ACTIVE" },
        orderBy: { startDate: "desc" },
      });
      if (!branch || !session) {
        throw new Error("Fictional school is missing a primary branch or active academic session.");
      }

      const actorUserId = adminUser?.id ?? provisionedAccounts[0].userId;

      // Mobile School Policy
      const existingMobilePolicy = await tx.mobileSchoolPolicy.findFirst({
        where: { schoolId: school.id },
      });
      if (!existingMobilePolicy) {
        await tx.mobileSchoolPolicy.create({
          data: {
            id: randomUUID(),
            schoolId: school.id,
            accentColorHex: "#4F46E5",
            darkAccentColorHex: "#818CF8",
            enabledModulesJson: {},
            biometricLockAllowed: true,
            offlineDraftsEnabled: true,
            lowBandwidthDefault: false,
            pushNotificationsEnabled: true,
            defaultLanguage: "en",
            updatedByUserId: actorUserId,
          },
        });
      }

      // Role assignments
      const roles = await tx.role.findMany({
        where: { context: "SCHOOL", schoolId: null },
        select: { id: true, key: true },
      });
      const roleIdByKey = new Map(roles.map((r) => [r.key, r.id]));
      for (const acc of provisionedAccounts) {
        await tx.$executeRaw`SELECT set_config('app.current_actor_id', ${acc.userId}, true)`;
        for (const roleKey of acc.persona.roleKeys) {
          const roleId = roleIdByKey.get(roleKey);
          if (!roleId) continue;

          const exists = await tx.schoolRoleAssignment.findFirst({
            where: {
              schoolId: school.id,
              membershipId: acc.membershipId,
              roleId,
              status: "ACTIVE",
            },
          });
          if (!exists) {
            await tx.schoolRoleAssignment.create({
              data: {
                id: randomUUID(),
                schoolId: school.id,
                membershipId: acc.membershipId,
                roleId,
                branchId: null,
                status: "ACTIVE",
                assignedByMembershipId: adminMembership?.id ?? acc.membershipId,
                reason: "Fictional Phase 1 mobile demo role provisioning",
              },
            });
          }
        }
      }

      // Grade Levels, Classes, Sections, Subjects
      let grade8 = await tx.gradeLevel.findFirst({ where: { schoolId: school.id, code: "G8" } });
      if (!grade8) {
        grade8 = await tx.gradeLevel.create({
          data: {
            id: randomUUID(),
            schoolId: school.id,
            code: "G8",
            name: "Grade 8",
            stage: "MIDDLE",
            displayOrder: 8,
            defaultCapacity: 40,
            isActive: true,
          },
        });
      }

      let grade5 = await tx.gradeLevel.findFirst({ where: { schoolId: school.id, code: "G5" } });
      if (!grade5) {
        grade5 = await tx.gradeLevel.create({
          data: {
            id: randomUUID(),
            schoolId: school.id,
            code: "G5",
            name: "Grade 5",
            stage: "PRIMARY",
            displayOrder: 5,
            defaultCapacity: 40,
            isActive: true,
          },
        });
      }

      let class8 = await tx.academicClass.findFirst({
        where: { schoolId: school.id, academicSessionId: session.id, code: "CLS-8" },
      });
      if (!class8) {
        class8 = await tx.academicClass.create({
          data: {
            id: randomUUID(),
            schoolId: school.id,
            branchId: branch.id,
            academicSessionId: session.id,
            gradeLevelId: grade8.id,
            code: "CLS-8",
            name: "Grade 8",
            displayOrder: 8,
            maxCapacity: 40,
            status: "ACTIVE",
          },
        });
      }

      let class5 = await tx.academicClass.findFirst({
        where: { schoolId: school.id, academicSessionId: session.id, code: "CLS-5" },
      });
      if (!class5) {
        class5 = await tx.academicClass.create({
          data: {
            id: randomUUID(),
            schoolId: school.id,
            branchId: branch.id,
            academicSessionId: session.id,
            gradeLevelId: grade5.id,
            code: "CLS-5",
            name: "Grade 5",
            displayOrder: 5,
            maxCapacity: 40,
            status: "ACTIVE",
          },
        });
      }

      let section8A = await tx.classSection.findFirst({
        where: { schoolId: school.id, academicClassId: class8.id, code: "8-A" },
      });
      if (!section8A) {
        section8A = await tx.classSection.create({
          data: {
            id: randomUUID(),
            schoolId: school.id,
            branchId: branch.id,
            academicSessionId: session.id,
            academicClassId: class8.id,
            code: "8-A",
            name: "A",
            maxCapacity: 40,
            status: "ACTIVE",
          },
        });
      }

      let section5A = await tx.classSection.findFirst({
        where: { schoolId: school.id, academicClassId: class5.id, code: "5-A" },
      });
      if (!section5A) {
        section5A = await tx.classSection.create({
          data: {
            id: randomUUID(),
            schoolId: school.id,
            branchId: branch.id,
            academicSessionId: session.id,
            academicClassId: class5.id,
            code: "5-A",
            name: "A",
            maxCapacity: 40,
            status: "ACTIVE",
          },
        });
      }

      let mathSubject = await tx.subject.findFirst({ where: { schoolId: school.id, code: "MATH" } });
      if (!mathSubject) {
        mathSubject = await tx.subject.create({
          data: {
            id: randomUUID(),
            schoolId: school.id,
            code: "MATH",
            name: "Mathematics",
            shortName: "Math",
            category: "CORE",
            colorHex: "#2563EB",
            hasTheory: true,
            hasPractical: false,
            isActive: true,
          },
        });
      }

      // Employees & Account Links
      const employeeByEnvPrefix = new Map<string, string>();
      for (const acc of provisionedAccounts) {
        const spec = acc.persona.employeeSpec;
        if (!spec) continue;
        let emp = await tx.employee.findFirst({
          where: { schoolId: school.id, employeeCode: spec.code },
          select: { id: true },
        });
        if (!emp) {
          emp = await tx.employee.create({
            data: {
              id: randomUUID(),
              schoolId: school.id,
              employeeCode: spec.code,
              firstName: acc.persona.firstName,
              lastName: acc.persona.lastName,
              displayName: acc.persona.displayName,
              normalizedName: acc.persona.displayName.toLowerCase(),
              officialEmail: acc.persona.email,
              normalizedOfficialEmail: acc.persona.email.toLowerCase(),
              isTeacher: spec.isTeacher,
              employmentType: "PERMANENT",
              joiningDate: new Date("2024-06-01T00:00:00Z"),
              status: "ACTIVE",
              currentBranchId: branch.id,
              createdByUserId: actorUserId,
            },
            select: { id: true },
          });
        }
        employeeByEnvPrefix.set(acc.persona.envPrefix, emp.id);

        const existingLink = await tx.employeeAccountLink.findFirst({
          where: { schoolId: school.id, employeeId: emp.id, userId: acc.userId },
        });
        if (!existingLink) {
          await tx.employeeAccountLink.create({
            data: {
              id: randomUUID(),
              schoolId: school.id,
              employeeId: emp.id,
              userId: acc.userId,
              membershipId: acc.membershipId,
              status: "ACTIVE",
              linkedByUserId: actorUserId,
            },
          });
        }
      }

      const teacherEmpId = employeeByEnvPrefix.get("SUNRISE_TEACHER")!;
      const staffEmpId = employeeByEnvPrefix.get("SUNRISE_EMPLOYEE")!;
      const teacherUserId = provisionedAccounts.find((a) => a.persona.envPrefix === "SUNRISE_TEACHER")!.userId;
      const staffUserId = provisionedAccounts.find((a) => a.persona.envPrefix === "SUNRISE_EMPLOYEE")!.userId;
      const studentAccount = provisionedAccounts.find((a) => a.persona.envPrefix === "SUNRISE_STUDENT")!;
      const parentAccount = provisionedAccounts.find((a) => a.persona.envPrefix === "SUNRISE_PARENT")!;

      // Link Kavita Rao as Class Teacher + Subject Teacher of Grade 8-A
      if (section8A.classTeacherEmployeeId !== teacherEmpId) {
        await tx.classSection.update({
          where: { id: section8A.id },
          data: { classTeacherEmployeeId: teacherEmpId },
        });
      }
      const existingClassTeacher = await tx.classTeacherAssignment.findFirst({
        where: { schoolId: school.id, sectionId: section8A.id, isActive: true },
      });
      if (!existingClassTeacher) {
        await tx.classTeacherAssignment.create({
          data: {
            id: randomUUID(),
            schoolId: school.id,
            branchId: branch.id,
            academicSessionId: session.id,
            sectionId: section8A.id,
            employeeId: teacherEmpId,
            role: "PRIMARY",
            effectiveFrom: session.startDate,
            isActive: true,
          },
        });
      }
      const existingTeacherAcad = await tx.teacherAcademicAssignment.findFirst({
        where: { schoolId: school.id, employeeId: teacherEmpId, academicClassId: class8.id, subjectId: mathSubject.id },
      });
      if (!existingTeacherAcad) {
        await tx.teacherAcademicAssignment.create({
          data: {
            id: randomUUID(),
            schoolId: school.id,
            branchId: branch.id,
            academicSessionId: session.id,
            employeeId: teacherEmpId,
            academicClassId: class8.id,
            sectionId: section8A.id,
            subjectId: mathSubject.id,
            assignmentRole: "SUBJECT_TEACHER",
            requiredWeeklyPeriods: 6,
            status: "ACTIVE",
            createdByUserId: actorUserId,
          },
        });
      }
      const existingLegacyTca = await tx.teacherClassAssignment.findFirst({
        where: { schoolId: school.id, employeeId: teacherEmpId, className: "Grade 8", sectionName: "A" },
      });
      if (!existingLegacyTca) {
        await tx.teacherClassAssignment.create({
          data: {
            id: randomUUID(),
            schoolId: school.id,
            employeeId: teacherEmpId,
            academicSessionId: session.id,
            branchId: branch.id,
            className: "Grade 8",
            sectionName: "A",
            subjectName: "Mathematics",
            assignmentType: "CLASS_TEACHER",
            status: "ACTIVE",
            effectiveFrom: session.startDate,
          },
        });
      }

      // Fictional Students + Enrollments + Student Link + Parent Guardian Link
      const fictionalStudents = [
        {
          admissionNumber: "SPS-STU-001",
          firstName: "Aarav",
          lastName: "Sharma",
          displayName: "Aarav Sharma",
          className: "Grade 8",
          sectionName: "A",
          rollNumber: "8A-01",
          gender: "MALE",
        },
        {
          admissionNumber: "SPS-STU-002",
          firstName: "Ananya",
          lastName: "Sharma",
          displayName: "Ananya Sharma",
          className: "Grade 5",
          sectionName: "A",
          rollNumber: "5A-01",
          gender: "FEMALE",
        },
        {
          admissionNumber: "SPS-STU-003",
          firstName: "Kabir",
          lastName: "Malhotra",
          displayName: "Kabir Malhotra",
          className: "Grade 8",
          sectionName: "A",
          rollNumber: "8A-02",
          gender: "MALE",
        },
      ];

      const studentIds = new Map<string, { id: string; enrollmentId: string }>();
      for (const st of fictionalStudents) {
        let studentRow = await tx.student.findFirst({
          where: { schoolId: school.id, admissionNumber: st.admissionNumber },
          select: { id: true },
        });
        if (!studentRow) {
          studentRow = await tx.student.create({
            data: {
              id: randomUUID(),
              schoolId: school.id,
              admissionNumber: st.admissionNumber,
              firstName: st.firstName,
              lastName: st.lastName,
              preferredDisplayName: st.displayName,
              normalizedName: st.displayName.toLowerCase(),
              gender: st.gender,
              admissionDate: new Date("2025-04-01T00:00:00Z"),
              status: "ACTIVE",
              currentBranchId: branch.id,
              createdByUserId: actorUserId,
            },
            select: { id: true },
          });
        }
        let enrollment = await tx.studentEnrollment.findFirst({
          where: { schoolId: school.id, studentId: studentRow.id, academicSessionId: session.id },
          select: { id: true },
        });
        if (!enrollment) {
          enrollment = await tx.studentEnrollment.create({
            data: {
              id: randomUUID(),
              schoolId: school.id,
              studentId: studentRow.id,
              branchId: branch.id,
              academicSessionId: session.id,
              className: st.className,
              sectionName: st.sectionName,
              rollNumber: st.rollNumber,
              enrollmentDate: new Date("2026-04-01T00:00:00Z"),
              status: "ACTIVE",
              createdByUserId: actorUserId,
            },
            select: { id: true },
          });
        }
        studentIds.set(st.admissionNumber, { id: studentRow.id, enrollmentId: enrollment.id });
      }

      const aarav = studentIds.get("SPS-STU-001")!;
      const ananya = studentIds.get("SPS-STU-002")!;
      const kabir = studentIds.get("SPS-STU-003")!;

      const existingStudentLink = await tx.studentAccountLink.findFirst({
        where: { schoolId: school.id, studentId: aarav.id, userId: studentAccount.userId },
      });
      if (!existingStudentLink) {
        await tx.studentAccountLink.create({
          data: {
            id: randomUUID(),
            schoolId: school.id,
            studentId: aarav.id,
            userId: studentAccount.userId,
            membershipId: studentAccount.membershipId,
            status: "ACTIVE",
            linkedByUserId: actorUserId,
          },
        });
      }

      // Guardian + Links for both Aarav and Ananya
      let guardian = await tx.studentGuardian.findFirst({
        where: { schoolId: school.id, normalizedEmail: parentEmail },
      });
      if (!guardian) {
        guardian = await tx.studentGuardian.create({
          data: {
            id: randomUUID(),
            schoolId: school.id,
            fullName: "Priya Sharma",
            normalizedName: "priya sharma",
            phone: "+91-9800000101",
            normalizedPhone: "919800000101",
            email: parentEmail,
            normalizedEmail: parentEmail,
            preferredContactMethod: "EMAIL",
            status: "ACTIVE",
          },
        });
      }
      const existingGuardianLink = await tx.guardianAccountLink.findFirst({
        where: { schoolId: school.id, guardianId: guardian.id, userId: parentAccount.userId },
      });
      if (!existingGuardianLink) {
        await tx.guardianAccountLink.create({
          data: {
            id: randomUUID(),
            schoolId: school.id,
            guardianId: guardian.id,
            userId: parentAccount.userId,
            membershipId: parentAccount.membershipId,
            status: "ACTIVE",
            linkedByUserId: actorUserId,
          },
        });
      }
      for (const child of [aarav.id, ananya.id]) {
        const rel = await tx.studentGuardianRelationship.findFirst({
          where: { schoolId: school.id, studentId: child, guardianId: guardian.id },
        });
        if (!rel) {
          await tx.studentGuardianRelationship.create({
            data: {
              id: randomUUID(),
              schoolId: school.id,
              studentId: child,
              guardianId: guardian.id,
              relationshipType: "MOTHER",
              isPrimaryContact: true,
              isEmergencyContact: true,
              isAuthorizedPickup: true,
              canAccessAcademics: true,
              canAccessAttendance: true,
              canAccessFees: true,
              canAccessDocuments: true,
              canReceiveNotifications: true,
              status: "ACTIVE",
              verifiedAt: new Date(),
              verifiedByUserId: actorUserId,
            },
          });
        }
      }

      // LMS Digital Classroom, Course, Enrollment, and Daily Homework
      let classroom = await tx.digitalClassroom.findFirst({
        where: { schoolId: school.id, code: "CLS-8A-MATH" },
      });
      if (!classroom) {
        classroom = await tx.digitalClassroom.create({
          data: {
            id: randomUUID(),
            schoolId: school.id,
            branchId: branch.id,
            academicSessionId: session.id,
            academicClassId: class8.id,
            classSectionId: section8A.id,
            subjectId: mathSubject.id,
            primaryTeacherEmpId: teacherEmpId,
            code: "CLS-8A-MATH",
            title: "Grade 8A Mathematics",
            description: "Fictional sample Grade 8 Section A Mathematics workspace",
            isActive: true,
          },
        });
      }

      let course = await tx.learningCourse.findFirst({
        where: { schoolId: school.id, code: "CRS-8A-MATH" },
      });
      if (!course) {
        course = await tx.learningCourse.create({
          data: {
            id: randomUUID(),
            schoolId: school.id,
            branchId: branch.id,
            academicSessionId: session.id,
            classroomId: classroom.id,
            academicClassId: class8.id,
            subjectId: mathSubject.id,
            createdByEmployeeId: teacherEmpId,
            code: "CRS-8A-MATH",
            title: "Grade 8 Mathematics — Algebra & Geometry",
            description: "Structured foundational modules for Grade 8 Mathematics.",
            objectives: ["Understand linear equations", "Solve geometric congruence proofs"],
            completionPolicy: { minLessonCompletionPct: 80 },
            status: "PUBLISHED",
            publishedAt: new Date(),
          },
        });
      }

      for (const st of [aarav, kabir]) {
        const ce = await tx.courseEnrollment.findFirst({
          where: { schoolId: school.id, courseId: course.id, studentId: st.id },
        });
        if (!ce) {
          await tx.courseEnrollment.create({
            data: {
              id: randomUUID(),
              schoolId: school.id,
              courseId: course.id,
              studentId: st.id,
              studentEnrollmentId: st.enrollmentId,
              status: "ACTIVE",
            },
          });
        }
      }

      const existingAssignment = await tx.assignment.findFirst({
        where: { schoolId: school.id, title: "Practice Worksheet: Linear Equations in One Variable" },
      });
      if (!existingAssignment) {
        const today = new Date();
        const dueAt = new Date(today.getTime() + 4 * 24 * 3600 * 1000);
        const assignment = await tx.assignment.create({
          data: {
            id: randomUUID(),
            schoolId: school.id,
            branchId: branch.id,
            academicSessionId: session.id,
            classroomId: classroom.id,
            academicClassId: class8.id,
            subjectId: mathSubject.id,
            createdByEmployeeId: teacherEmpId,
            assignmentType: "HOMEWORK",
            isDailyHomework: true,
            title: "Practice Worksheet: Linear Equations in One Variable",
            instructions: "Solve questions 1 to 10 in your notebook and submit your written steps.",
            submissionMode: "TEXT",
            maxMarks: 20,
            assignedDate: today,
            dueAt,
            status: "PUBLISHED",
            publishedAt: today,
          },
        });
        await tx.assignmentAudience.create({
          data: {
            id: randomUUID(),
            schoolId: school.id,
            assignmentId: assignment.id,
            audienceType: "CLASS",
            targetId: class8.id,
          },
        });
      }

      // Attendance & Leave Approvals Data
      let leaveType = await tx.leaveType.findFirst({
        where: { schoolId: school.id, code: "CL" },
      });
      if (!leaveType) {
        leaveType = await tx.leaveType.create({
          data: {
            id: randomUUID(),
            schoolId: school.id,
            code: "CL",
            name: "Casual Leave",
            description: "Standard paid casual leave",
            isPaid: true,
            applicableAudience: "EMPLOYEE",
            minDaysHundredths: 50,
            maxDaysHundredths: 500,
            allowHalfDay: true,
            isActive: true,
          },
        });
      }

      const existingLeave = await tx.leaveApplication.findFirst({
        where: { schoolId: school.id, employeeId: staffEmpId },
      });
      if (!existingLeave) {
        const start = new Date();
        start.setDate(start.getDate() + 2);
        const end = new Date(start);
        end.setDate(end.getDate() + 1);
        await tx.leaveApplication.create({
          data: {
            id: randomUUID(),
            schoolId: school.id,
            branchId: branch.id,
            academicSessionId: session.id,
            applicantKind: "EMPLOYEE",
            employeeId: staffEmpId,
            leaveTypeId: leaveType.id,
            startDate: start,
            endDate: end,
            unitDuration: "FULL_DAY",
            calculatedDaysHundredths: 200,
            workingDaysCount: 2,
            generalReason: "Family medical appointment in Jaipur (demo sample request).",
            status: "PENDING_APPROVAL",
            currentStep: 1,
            totalSteps: 1,
            submittedByUserId: staffUserId,
          },
        });
      }

      const attendanceDate = new Date();
      attendanceDate.setUTCHours(0, 0, 0, 0);
      let empDaily = await tx.employeeDailyAttendance.findFirst({
        where: { schoolId: school.id, employeeId: staffEmpId, attendanceDate },
      });
      if (!empDaily) {
        empDaily = await tx.employeeDailyAttendance.create({
          data: {
            id: randomUUID(),
            schoolId: school.id,
            branchId: branch.id,
            employeeId: staffEmpId,
            attendanceDate,
            status: "HALF_DAY",
            scheduledMinutes: 480,
            workedMinutes: 260,
            source: "MANUAL_HR",
          },
        });
      }

      const existingCorrection = await tx.attendanceCorrectionRequest.findFirst({
        where: { schoolId: school.id, targetRecordId: empDaily.id },
      });
      if (!existingCorrection) {
        await tx.attendanceCorrectionRequest.create({
          data: {
            id: randomUUID(),
            schoolId: school.id,
            branchId: branch.id,
            targetDomain: "EMPLOYEE",
            targetRecordId: empDaily.id,
            attendanceDate,
            previousStatus: "HALF_DAY",
            requestedStatus: "PRESENT",
            reason: "Biometric gate reader synced late after morning admission desk duty (demo).",
            status: "PENDING",
            requestedByUserId: staffUserId,
          },
        });
      }

      // Today's student attendance sample so Student/Parent analytics have real data
      let stuAttSession = await tx.studentAttendanceSession.findFirst({
        where: {
          schoolId: school.id,
          academicClassId: class8.id,
          sectionId: section8A.id,
          attendanceDate,
        },
      });
      if (!stuAttSession) {
        stuAttSession = await tx.studentAttendanceSession.create({
          data: {
            id: randomUUID(),
            schoolId: school.id,
            branchId: branch.id,
            academicSessionId: session.id,
            attendanceDate,
            academicClassId: class8.id,
            sectionId: section8A.id,
            recordingMode: "DAILY",
            submissionState: "FINALIZED",
            totalEligible: 2,
            markedCount: 2,
            submittedByUserId: teacherUserId,
            submittedAt: new Date(),
            finalizedByUserId: teacherUserId,
            finalizedAt: new Date(),
          },
        });
      }
      for (const st of [aarav, kabir]) {
        const dailyStu = await tx.studentDailyAttendance.findFirst({
          where: { schoolId: school.id, studentId: st.id, attendanceDate },
        });
        if (!dailyStu) {
          await tx.studentDailyAttendance.create({
            data: {
              id: randomUUID(),
              schoolId: school.id,
              sessionId: stuAttSession.id,
              branchId: branch.id,
              academicSessionId: session.id,
              studentId: st.id,
              studentEnrollmentId: st.enrollmentId,
              attendanceDate,
              status: "PRESENT",
              source: "MANUAL_TEACHER",
              markedByUserId: teacherUserId,
            },
          });
        }
      }

      // Saved BI Reports for Reports tab
      const sampleReports = [
        {
          code: "sps-student-headcount",
          name: "Student Headcount by Class and Section",
          description: "Live enrollment count grouped by Grade & Section for Sunrise Public School.",
          datasetKey: "students",
          category: "STUDENT_ADMISSION",
          spec: {
            dataset: "students",
            dimensions: ["class", "section"],
            measures: [{ field: "student_count", aggregation: "COUNT", alias: "student_count" }],
            filters: [],
            limit: 100,
          },
          chartType: "BAR_VERTICAL" as const,
        },
        {
          code: "sps-staff-directory-summary",
          name: "Faculty & Staff Distribution Report",
          description: "Active employees across teaching and non-teaching operations.",
          datasetKey: "employees",
          category: "HR_PAYROLL",
          spec: {
            dataset: "employees",
            dimensions: ["department"],
            measures: [{ field: "employee_count", aggregation: "COUNT", alias: "employee_count" }],
            filters: [],
            limit: 100,
          },
          chartType: "DONUT" as const,
        },
      ];

      for (const rpt of sampleReports) {
        const existingRpt = await tx.savedReport.findFirst({
          where: { schoolId: school.id, code: rpt.code },
        });
        if (!existingRpt) {
          const rptId = randomUUID();
          const verId = randomUUID();
          const hash = createHash("sha256").update(JSON.stringify(rpt.spec)).digest("hex");
          await tx.savedReport.create({
            data: {
              id: rptId,
              schoolId: school.id,
              code: rpt.code,
              name: rpt.name,
              description: rpt.description,
              datasetKey: rpt.datasetKey,
              category: rpt.category,
              isFavorite: true,
              ownerUserId: actorUserId,
              latestVersionNumber: 1,
            },
          });
          await tx.savedReportVersion.create({
            data: {
              id: verId,
              schoolId: school.id,
              reportId: rptId,
              versionNumber: 1,
              querySpecJson: rpt.spec,
              calculatedJson: [],
              chartType: rpt.chartType,
              isPublished: true,
              definitionSha256: hash,
              createdByUserId: actorUserId,
              publishedAt: new Date(),
            },
          });
          await tx.savedReport.update({
            where: { id: rptId },
            data: { publishedVersionId: verId },
          });
        }
      }

      // School announcement & sample non-sensitive notifications
      const existingAnnouncement = await tx.schoolAnnouncement.findFirst({
        where: { schoolId: school.id, title: "Sunrise Public School Academic Term 2026-27 Kickoff" },
      });
      if (!existingAnnouncement) {
        const ann = await tx.schoolAnnouncement.create({
          data: {
            id: randomUUID(),
            schoolId: school.id,
            branchId: branch.id,
            academicSessionId: session.id,
            title: "Sunrise Public School Academic Term 2026-27 Kickoff",
            content: "Welcome to the 2026-27 session. Timetables, homework, and attendance tracking are now active.",
            priority: "NORMAL",
            requiresAck: false,
            status: "PUBLISHED",
            publishedAt: new Date(),
            createdByUserId: actorUserId,
          },
        });
        await tx.announcementAudience.create({
          data: {
            id: randomUUID(),
            schoolId: school.id,
            announcementId: ann.id,
            audienceKind: "ALL_SCHOOL",
          },
        });
      }

      if (qa) {
        const pendingApplication = await tx.admissionApplication.findFirst({
          where: { schoolId: school.id, referenceNumber: { startsWith: "QA-MOBILE-" }, status: "SUBMITTED" },
          select: { id: true },
        });
        if (!pendingApplication) {
          await tx.admissionApplication.create({
            data: {
              schoolId: school.id,
              preferredBranchId: branch.id,
              referenceNumber: `QA-MOBILE-${randomUUID().slice(0, 8).toUpperCase()}`,
              trackingTokenHash: createHash("sha256").update(randomBytes(32)).digest("hex"),
              trackingExpiresAt: new Date(Date.now() + 86400000),
              idempotencyHash: createHash("sha256").update(randomBytes(32)).digest("hex"),
              academicSession: "2026-27",
              applyingClass: "Grade 8",
              studentName: "Fictional Mobile Applicant",
              dateOfBirth: new Date("2013-06-01T00:00:00.000Z"),
              guardianName: "Fictional Mobile Guardian",
              relationship: "PARENT",
              guardianPhone: "0000000000",
              guardianEmail: "mobile-qa@example.invalid",
              addressSummary: "Fictional QA campus address",
            },
          });
        }
      }

      const existingAdminNotif = await tx.schoolNotification.findFirst({
        where: { schoolId: school.id, recipientUserId: actorUserId },
      });
      if (!existingAdminNotif) {
        await tx.schoolNotification.createMany({
          data: [
            {
              id: randomUUID(),
              schoolId: school.id,
              branchId: branch.id,
              recipientUserId: actorUserId,
              category: "APPROVAL",
              severity: "INFO",
              title: "Pending staff leave & attendance approvals",
              body: "Review pending leave and attendance correction requests in Approvals.",
              actionHref: "/approvals",
              entityType: "LeaveApplication",
              dedupeKey: `sps-demo-notif-admin-${actorUserId}`,
            },
            {
              id: randomUUID(),
              schoolId: school.id,
              branchId: branch.id,
              recipientUserId: studentAccount.userId,
              category: "ACADEMIC",
              severity: "INFO",
              title: "New Mathematics homework posted",
              body: "Practice Worksheet: Linear Equations in One Variable is open for submission.",
              actionHref: "/homework",
              entityType: "LmsAssignment",
              dedupeKey: `sps-demo-notif-stu-${studentAccount.userId}`,
            },
            {
              id: randomUUID(),
              schoolId: school.id,
              branchId: branch.id,
              recipientUserId: parentAccount.userId,
              category: "ATTENDANCE",
              severity: "INFO",
              title: "Daily attendance updated",
              body: "Open Family Academics to view today's attendance status.",
              actionHref: "/academics",
              entityType: "StudentDailyAttendance",
              dedupeKey: `sps-demo-notif-par-${parentAccount.userId}`,
            },
          ],
          skipDuplicates: true,
        });
      }
    });

    writeEnvAdditions(demoCredsPath, credUpdates);
    console.log(
      JSON.stringify({
        ok: true,
        schoolCode: school.schoolCode,
        featuresEnabled: ENABLED_DEMO_FEATURES.length,
        missingProtectedRoles,
        provisionedRoles: provisionedAccounts.map((a) => ({
          email: a.persona.email,
          roles: a.persona.roleKeys,
        })),
        credentialsFile,
      }),
    );
  } finally {
    await Promise.all([
      platPrisma.$disconnect().catch(() => undefined),
      authPrisma.$disconnect().catch(() => undefined),
      appPrisma.$disconnect().catch(() => undefined),
      platPool.end().catch(() => undefined),
      authPool.end().catch(() => undefined),
      appPool.end().catch(() => undefined),
    ]);
  }
}

main().catch((err) => {
  console.error("Failed to seed mobile demo school:", err instanceof Error ? err.message : err);
  process.exit(1);
});
