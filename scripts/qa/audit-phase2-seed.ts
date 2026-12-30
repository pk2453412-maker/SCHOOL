import { createHash, randomBytes, randomUUID } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../../packages/database/generated/client/client";
import { runSalesDemoSeed, SALES_DEMO_ACCOUNTS } from "../../packages/database/prisma/seed-sales-demo-lib";
import { hashPassword, verifyPassword } from "../../packages/auth/src/services/password.service";
import { encryptTotpSecret } from "../../packages/auth/src/services/two-factor.service";
import { TOTP } from "otpauth";
import pg from "pg";
import { readQaConfigFiles, validateQaEnvironment, verifyPostgresIsolation, workspaceRoot } from "./core.mjs";

function parseEnvMap(filePath: string): Record<string, string> {
  if (!fs.existsSync(filePath)) return {};
  const map: Record<string, string> = {};
  for (const line of fs.readFileSync(filePath, "utf8").split(/\r?\n/)) {
    const t = line.trim();
    if (!t || t.startsWith("#")) continue;
    const i = line.indexOf("=");
    if (i <= 0) continue;
    let v = line.slice(i + 1).trim();
    if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) {
      v = v.slice(1, -1);
    }
    map[line.slice(0, i).trim()] = v;
  }
  return map;
}

function writeEnvMap(filePath: string, updates: Record<string, string>, header: string) {
  const current = parseEnvMap(filePath);
  const merged = { ...current, ...updates };
  const lines = [`# ${header}`];
  for (const [k, v] of Object.entries(merged).sort(([a], [b]) => a.localeCompare(b))) {
    lines.push(`${k}=${v}`);
  }
  fs.writeFileSync(filePath, lines.join("\n") + "\n", { mode: 0o600 });
}

function makePass(): string {
  return `Qa_${randomBytes(10).toString("base64url")}9!`;
}

async function ensureUserWithCreds(
  authPrisma: PrismaClient,
  input: {
    email: string;
    firstName: string;
    lastName: string;
    displayName: string;
    password: string;
  },
) {
  const now = new Date();
  const normalizedEmail = input.email.trim().toLowerCase();
  let user = await authPrisma.user.findUnique({
    where: { normalizedEmail },
    select: { id: true },
  });
  if (!user) {
    user = await authPrisma.user.create({
      data: {
        id: randomUUID(),
        email: normalizedEmail,
        normalizedEmail,
        firstName: input.firstName,
        lastName: input.lastName,
        displayName: input.displayName,
        status: "ACTIVE",
        emailVerifiedAt: now,
        preferredLanguage: "en",
        timezone: "Asia/Kolkata",
        createdAt: now,
        updatedAt: now,
      },
      select: { id: true },
    });
  } else {
    await authPrisma.user.update({
      where: { id: user.id },
      data: { status: "ACTIVE", emailVerifiedAt: now, archivedAt: null },
    });
  }

  const cred = await authPrisma.authCredential.findUnique({
    where: { userId: user.id },
    select: { id: true, passwordHash: true },
  });
  if (!cred) {
    await authPrisma.authCredential.create({
      data: {
        id: randomUUID(),
        userId: user.id,
        passwordHash: await hashPassword(input.password),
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
    const ok = await verifyPassword(cred.passwordHash, input.password).catch(() => false);
    await authPrisma.authCredential.update({
      where: { id: cred.id },
      data: {
        ...(ok ? {} : { passwordHash: await hashPassword(input.password), passwordChangedAt: now }),
        credentialStatus: "ACTIVE",
        resetRequired: false,
        failedAttempts: 0,
        lockedUntil: null,
        updatedAt: now,
      },
    });
  }
  return user.id;
}

async function main() {
  const qaEnv = { ...process.env, ...(await readQaConfigFiles(workspaceRoot)) };
  const validation = validateQaEnvironment(qaEnv, {
    requireDatabase: true,
    requireRedis: true,
    requireApplication: true,
    requireStorage: true,
  });
  if (!validation.safe) throw new Error(`QA env check failed: ${validation.errors.join("; ")}`);

  const iso = await verifyPostgresIsolation(qaEnv);
  if (!iso.safe) throw new Error(`QA Postgres isolation failed: ${(iso.errors || []).join("; ")}`);

  // Populate runtime env needed by internal auth/seed helpers after QA isolation passed
  process.env.NODE_ENV = "development";
  process.env.ALLOW_DEVELOPMENT_SEED = "true";
  process.env.AUTH_SECRET = qaEnv.QA_AUTH_SECRET;
  process.env.DATABASE_URL = qaEnv.QA_DATABASE_URL;
  process.env.PLATFORM_ADMIN_DATABASE_URL = qaEnv.QA_PLATFORM_DATABASE_URL;
  process.env.AUTH_RESOLVER_DATABASE_URL = qaEnv.QA_AUTH_DATABASE_URL;

  const bootstrap = new URL(qaEnv.QA_DATABASE_URL!);
  if (bootstrap.hostname !== "127.0.0.1" || bootstrap.pathname !== "/arclivo_qa") {
    throw new Error("Refusing to run Phase 2 QA seeder against non-QA database.");
  }
  bootstrap.username = "arclivo_qa_bootstrap";
  bootstrap.password = qaEnv.QA_POSTGRES_BOOTSTRAP_PASSWORD!;

  const bootPool = new pg.Pool({ connectionString: bootstrap.href, max: 3 });
  const platPool = new pg.Pool({ connectionString: qaEnv.QA_PLATFORM_DATABASE_URL!, max: 3 });
  const authPool = new pg.Pool({ connectionString: qaEnv.QA_AUTH_DATABASE_URL!, max: 3 });
  const appPool = new pg.Pool({ connectionString: qaEnv.QA_DATABASE_URL!, max: 3 });

  const bootPrisma = new PrismaClient({ adapter: new PrismaPg(bootPool) });
  const platPrisma = new PrismaClient({ adapter: new PrismaPg(platPool) });
  const authPrisma = new PrismaClient({ adapter: new PrismaPg(authPool) });
  const appPrisma = new PrismaClient({ adapter: new PrismaPg(appPool) });

  const qaAccountsPath = path.resolve(workspaceRoot, ".env.test.qa-accounts");
  const existingQaAccounts = parseEnvMap(qaAccountsPath);
  const existingMobileAccounts = parseEnvMap(path.resolve(workspaceRoot, ".env.test.mobile-accounts"));
  const existingPlatformAccounts = parseEnvMap(path.resolve(workspaceRoot, ".env.test.platform-accounts"));
  const qaAccountUpdates: Record<string, string> = {};

  try {
    // 1. Verify marker via bootstrap
    const markerRows = await bootPool.query(
      "SELECT marker, instance_id FROM qa_control.environment_marker WHERE marker_name = 'environment'",
    );
    if (markerRows.rows[0]?.marker !== "ARCLIVO_QA_ISOLATED_V1") {
      throw new Error("Missing ARCLIVO_QA_ISOLATED_V1 marker");
    }

    // 2. Ensure SUPER_ADMIN account (2FA TOTP)
    const superEmail = (existingPlatformAccounts.PLATFORM_SUPER_ADMIN_DEMO_EMAIL || "phase15-super-admin@arclivo.invalid").toLowerCase();
    const superPass = existingPlatformAccounts.PLATFORM_SUPER_ADMIN_DEMO_PASSWORD || makePass();
    const superTotp = existingPlatformAccounts.PLATFORM_SUPER_ADMIN_DEMO_TOTP_SECRET || new TOTP({ issuer: "Arclivo QA", label: superEmail }).secret.base32;
    const superUserId = await ensureUserWithCreds(bootPrisma, {
      email: superEmail,
      firstName: "QA",
      lastName: "Super Admin",
      displayName: "QA Super Admin",
      password: superPass,
    });
    const encryptedTotp = await encryptTotpSecret(superTotp);
    await bootPrisma.twoFactorMethod.upsert({
      where: { userId: superUserId },
      create: { id: randomUUID(), userId: superUserId, encryptedSecret: encryptedTotp, isEnabled: true, lastVerifiedAt: new Date() },
      update: { encryptedSecret: encryptedTotp, isEnabled: true, lastVerifiedAt: new Date() },
    });
    const superMembership = await bootPrisma.platformMembership.upsert({
      where: { userId_type: { userId: superUserId, type: "PLATFORM_ADMIN" } },
      create: { id: randomUUID(), userId: superUserId, type: "PLATFORM_ADMIN", status: "ACTIVE" },
      update: { status: "ACTIVE" },
    });
    const superRole = await bootPrisma.role.findFirstOrThrow({
      where: { key: "SUPER_ADMIN", context: "PLATFORM", schoolId: null, isActive: true },
    });
    const existingSuperAssign = await bootPrisma.platformRoleAssignment.findFirst({
      where: { membershipId: superMembership.id, roleId: superRole.id, status: "ACTIVE" },
    });
    if (!existingSuperAssign) {
      await bootPrisma.platformRoleAssignment.create({
        data: {
          id: randomUUID(),
          membershipId: superMembership.id,
          roleId: superRole.id,
          assignedByMembershipId: superMembership.id,
          reason: "Phase 2 QA audit Super Admin provisioning",
        },
      });
    }
    qaAccountUpdates.PLATFORM_SUPER_ADMIN_EMAIL = superEmail;
    qaAccountUpdates.PLATFORM_SUPER_ADMIN_PASSWORD = superPass;
    qaAccountUpdates.PLATFORM_SUPER_ADMIN_TOTP_SECRET = superTotp;

    // 3. Ensure SALES_EXECUTIVE accounts + Sales CRM demo records via runSalesDemoSeed
    const salesPassA = existingQaAccounts.PLATFORM_SALES_EXEC_A_PASSWORD || makePass();
    const salesPassB = existingQaAccounts.PLATFORM_SALES_EXEC_B_PASSWORD || makePass();
    await runSalesDemoSeed({
      authPrisma: bootPrisma,
      adminPrisma: bootPrisma,
      appPrisma,
      bootstrapPgQuery: async (sql, values) => {
        await bootPool.query(sql, values);
      },
      hashPassword: (pw) => hashPassword(pw),
      accountPasswords: { A: salesPassA, B: salesPassB },
    });
    qaAccountUpdates.PLATFORM_SALES_EXEC_A_EMAIL = SALES_DEMO_ACCOUNTS[0].email;
    qaAccountUpdates.PLATFORM_SALES_EXEC_A_PASSWORD = salesPassA;
    qaAccountUpdates.PLATFORM_SALES_EXEC_B_EMAIL = SALES_DEMO_ACCOUNTS[1].email;
    qaAccountUpdates.PLATFORM_SALES_EXEC_B_PASSWORD = salesPassB;

    // 4. Copy existing SPS-DEMO-001 credentials into qaAccountUpdates + provision missing SCHOOL_ADMIN & standalone CLASS_TEACHER
    for (const [k, v] of Object.entries(existingMobileAccounts)) {
      if (k.startsWith("SUNRISE_")) qaAccountUpdates[k] = v;
    }

    const allDbRoles = await bootPrisma.role.findMany({
      where: { context: "SCHOOL", schoolId: null, isActive: true },
      select: { id: true, key: true },
    });
    const roleIdByKey = new Map(allDbRoles.map((r) => [r.key, r.id]));
    const allFeatureDefs = await bootPrisma.featureDefinition.findMany({ select: { id: true, key: true } });

    const threeSchools = [
      {
        code: "SPS-DEMO-001",
        envPrefix: "SUNRISE",
        domain: "sunrise-demo.local",
        currency: "INR",
        extraRolesOnly: ["SCHOOL_ADMIN", "CLASS_TEACHER"],
        students: [
          { adm: "SPS-STU-001", first: "Aarav", last: "Sharma", gender: "MALE", cls: "CLS-8", clsName: "Grade 8", sec: "8-A", secName: "A", roll: "8A-01" },
          { adm: "SPS-STU-002", first: "Ananya", last: "Sharma", gender: "FEMALE", cls: "CLS-5", clsName: "Grade 5", sec: "5-A", secName: "A", roll: "5A-01" },
        ],
      },
      {
        code: "DEMO-GREENVALLEY",
        envPrefix: "GREENVALLEY",
        domain: "greenvalley-qa.arclivo.invalid",
        currency: "INR",
        extraRolesOnly: ["SCHOOL_OWNER", "SCHOOL_ADMIN", "PRINCIPAL", "TEACHER", "ACCOUNTANT", "LIBRARIAN", "HR_MANAGER", "EXAMINATION_CONTROLLER", "TRANSPORT_MANAGER", "STUDENT", "PARENT"],
        students: [
          { adm: "GV-STU-001", first: "Rohan", last: "Verma", gender: "MALE", cls: "CLS-8", clsName: "Grade 8", sec: "8-A", secName: "A", roll: "8A-01" },
          { adm: "GV-STU-002", first: "Isha", last: "Verma", gender: "FEMALE", cls: "CLS-5", clsName: "Grade 5", sec: "5-A", secName: "A", roll: "5A-01" },
        ],
      },
      {
        code: "DEMO-NATIONAL",
        envPrefix: "NATIONAL",
        domain: "national-qa.arclivo.invalid",
        currency: "INR",
        extraRolesOnly: ["SCHOOL_OWNER", "SCHOOL_ADMIN", "PRINCIPAL", "TEACHER", "ACCOUNTANT", "LIBRARIAN", "HR_MANAGER", "EXAMINATION_CONTROLLER", "TRANSPORT_MANAGER", "STUDENT", "PARENT"],
        students: [
          { adm: "NAT-STU-001", first: "Vivaan", last: "Kapoor", gender: "MALE", cls: "CLS-8", clsName: "Grade 8", sec: "8-A", secName: "A", roll: "8A-01" },
          { adm: "NAT-STU-002", first: "Diya", last: "Kapoor", gender: "FEMALE", cls: "CLS-5", clsName: "Grade 5", sec: "5-A", secName: "A", roll: "5A-01" },
        ],
      },
    ];

    for (const sc of threeSchools) {
      const school = await bootPrisma.school.findUniqueOrThrow({ where: { schoolCode: sc.code } });
      await bootPrisma.school.update({
        where: { id: school.id },
        data: { status: "ACTIVE", defaultCurrency: sc.currency, defaultTimezone: "Asia/Kolkata" },
      });

      // Enable all 19 seeded feature definitions on each of the 3 QA schools
      for (const f of allFeatureDefs) {
        await bootPrisma.schoolFeatureOverride.upsert({
          where: { schoolId_featureId: { schoolId: school.id, featureId: f.id } },
          create: { id: randomUUID(), schoolId: school.id, featureId: f.id, enabled: true, reason: "Phase 2 QA full ERP audit fixture" },
          update: { enabled: true, reason: "Phase 2 QA full ERP audit fixture" },
        });
      }

      const branch = await bootPrisma.branch.findFirstOrThrow({
        where: { schoolId: school.id, isActive: true },
        orderBy: [{ isPrimary: "desc" }, { createdAt: "asc" }],
      });

      // Ensure active + historical academic sessions
      const session = await bootPrisma.academicSession.upsert({
        where: { schoolId_code: { schoolId: school.id, code: "2026-27" } },
        create: {
          id: randomUUID(),
          schoolId: school.id,
          code: "2026-27",
          name: "2026-2027",
          startDate: new Date("2026-04-01T00:00:00Z"),
          endDate: new Date("2027-03-31T00:00:00Z"),
          isCurrent: true,
          status: "ACTIVE",
          isLocked: false,
        },
        update: { isCurrent: true, status: "ACTIVE" },
      });
      await bootPrisma.academicSession.upsert({
        where: { schoolId_code: { schoolId: school.id, code: "2025-26" } },
        create: {
          id: randomUUID(),
          schoolId: school.id,
          code: "2025-26",
          name: "2025-2026",
          startDate: new Date("2025-04-01T00:00:00Z"),
          endDate: new Date("2026-03-31T00:00:00Z"),
          isCurrent: false,
          status: "ARCHIVED",
          isLocked: true,
        },
        update: {},
      });

      // Provision requested role accounts for this school
      const schoolAccountsByRole = new Map<string, { userId: string; membershipId: string; email: string }>();
      for (const roleKey of sc.extraRolesOnly) {
        const slug = roleKey.toLowerCase().replaceAll("_", "-");
        const email = `qa-${slug}@${sc.domain}`;
        const username = `qa-${slug}`;
        const envKeyBase = `${sc.envPrefix}_${roleKey}`;
        const password = existingQaAccounts[`${envKeyBase}_PASSWORD`] || makePass();
        const membershipType =
          roleKey === "SCHOOL_OWNER"
            ? "SCHOOL_OWNER"
            : roleKey === "STUDENT"
              ? "STUDENT"
              : roleKey === "PARENT"
                ? "PARENT"
                : "SCHOOL_EMPLOYEE";

        const userId = await ensureUserWithCreds(bootPrisma, {
          email,
          firstName: sc.envPrefix,
          lastName: roleKey.replaceAll("_", " "),
          displayName: `${sc.envPrefix} ${roleKey.replaceAll("_", " ")}`,
          password,
        });

        const membership = await bootPrisma.schoolMembership.upsert({
          where: { userId_schoolId: { userId, schoolId: school.id } },
          create: {
            id: randomUUID(),
            userId,
            schoolId: school.id,
            schoolUsername: username,
            normalizedSchoolUsername: username,
            membershipType,
            status: "ACTIVE",
            joinedAt: new Date(),
          },
          update: { status: "ACTIVE", membershipType },
        });
        await bootPrisma.branchMembership.upsert({
          where: { membershipId_branchId: { membershipId: membership.id, branchId: branch.id } },
          create: { id: randomUUID(), userId, schoolId: school.id, membershipId: membership.id, branchId: branch.id, isPrimary: true, isActive: true },
          update: { isActive: true },
        });
        const roleId = roleIdByKey.get(roleKey);
        if (roleId) {
          const existingRoleAssign = await bootPrisma.schoolRoleAssignment.findFirst({
            where: { schoolId: school.id, membershipId: membership.id, roleId, status: "ACTIVE" },
          });
          if (!existingRoleAssign) {
            await bootPrisma.schoolRoleAssignment.create({
              data: {
                id: randomUUID(),
                schoolId: school.id,
                membershipId: membership.id,
                roleId,
                branchId: null,
                status: "ACTIVE",
                assignedByMembershipId: membership.id,
                reason: "Phase 2 QA role fixture",
              },
            });
          }
        }
        qaAccountUpdates[`${envKeyBase}_EMAIL`] = email;
        qaAccountUpdates[`${envKeyBase}_USERNAME`] = username;
        qaAccountUpdates[`${envKeyBase}_PASSWORD`] = password;
        qaAccountUpdates[`${envKeyBase}_CODE`] = sc.code;
        schoolAccountsByRole.set(roleKey, { userId, membershipId: membership.id, email });
      }

      // Bump authorization version so cached RBAC refreshes cleanly
      await bootPrisma.authorizationVersion.upsert({
        where: { schoolId: school.id },
        create: { id: randomUUID(), context: "SCHOOL", scopeKey: school.id, schoolId: school.id, version: 2 },
        update: { version: { increment: 1 } },
      });

      // Resolve primary actor & teacher/student/parent accounts for this school
      const actorMembership = await bootPrisma.schoolMembership.findFirstOrThrow({
        where: { schoolId: school.id, status: "ACTIVE", membershipType: { in: ["SCHOOL_OWNER", "SCHOOL_EMPLOYEE"] } },
        orderBy: { createdAt: "asc" },
      });
      const actorUserId = actorMembership.userId;

      // Run tenant-scoped fixture inserts under RLS using appPrisma + set_config
      await appPrisma.$transaction(async (tx) => {
        await tx.$executeRaw`SELECT set_config('app.current_school_id', ${school.id}, true)`;
        await tx.$executeRaw`SELECT set_config('app.current_actor_id', ${actorUserId}, true)`;

        // A. Departments & Designations
        const deptAcad = await tx.hrDepartment.upsert({
          where: { schoolId_code: { schoolId: school.id, code: "ACAD" } },
          create: { id: randomUUID(), schoolId: school.id, branchId: branch.id, code: "ACAD", name: "Academics", description: "Teaching & Curriculum", isActive: true },
          update: { isActive: true },
        });
        const deptAdmin = await tx.hrDepartment.upsert({
          where: { schoolId_code: { schoolId: school.id, code: "ADMIN" } },
          create: { id: randomUUID(), schoolId: school.id, branchId: branch.id, code: "ADMIN", name: "Administration", description: "Operations & Finance", isActive: true },
          update: { isActive: true },
        });
        const desigTeacher = await tx.hrDesignation.upsert({
          where: { schoolId_code: { schoolId: school.id, code: "TCH" } },
          create: { id: randomUUID(), schoolId: school.id, code: "TCH", name: "Senior Teacher", categoryKey: "TEACHING", hierarchyLevel: 2, isTeachingRole: true, isActive: true },
          update: { isActive: true },
        });
        const desigStaff = await tx.hrDesignation.upsert({
          where: { schoolId_code: { schoolId: school.id, code: "STF" } },
          create: { id: randomUUID(), schoolId: school.id, code: "STF", name: "Operations Officer", categoryKey: "NON_TEACHING", hierarchyLevel: 3, isTeachingRole: false, isActive: true },
          update: { isActive: true },
        });

        // B. Ensure Employees & EmployeeAccountLinks for all staff memberships in this school
        const staffMemberships = await bootPrisma.schoolMembership.findMany({
          where: { schoolId: school.id, membershipType: { in: ["SCHOOL_OWNER", "SCHOOL_EMPLOYEE"] }, status: "ACTIVE" },
          include: { user: true },
        });
        let teacherEmployeeId: string | null = null;
        let empCounter = 1;
        for (const sm of staffMemberships) {
          let link = await tx.employeeAccountLink.findFirst({
            where: { schoolId: school.id, userId: sm.userId, status: "ACTIVE" },
          });
          if (!link) {
            const empCode = `${sc.envPrefix.slice(0, 3)}-EMP-${String(empCounter).padStart(3, "0")}`;
            empCounter += 1;
            const isTch = sm.schoolUsername?.includes("teacher") || sm.user.email.includes("teacher");
            let emp = await tx.employee.findFirst({
              where: { schoolId: school.id, normalizedOfficialEmail: sm.user.normalizedEmail },
            });
            if (!emp) {
              emp = await tx.employee.create({
                data: {
                  id: randomUUID(),
                  schoolId: school.id,
                  employeeCode: empCode,
                  firstName: sm.user.firstName,
                  lastName: sm.user.lastName,
                  displayName: sm.user.displayName,
                  normalizedName: sm.user.displayName.toLowerCase(),
                  officialEmail: sm.user.email,
                  normalizedOfficialEmail: sm.user.normalizedEmail,
                  isTeacher: Boolean(isTch),
                  employmentType: "PERMANENT",
                  joiningDate: new Date("2024-06-01T00:00:00Z"),
                  status: "ACTIVE",
                  currentBranchId: branch.id,
                  currentDepartmentId: isTch ? deptAcad.id : deptAdmin.id,
                  currentDesignationId: isTch ? desigTeacher.id : desigStaff.id,
                  createdByUserId: actorUserId,
                },
              });
            }
            link = await tx.employeeAccountLink.create({
              data: {
                id: randomUUID(),
                schoolId: school.id,
                employeeId: emp.id,
                userId: sm.userId,
                membershipId: sm.id,
                status: "ACTIVE",
                linkedByUserId: actorUserId,
              },
            });
          } else {
            await tx.employee.updateMany({
              where: { id: link.employeeId, schoolId: school.id, currentDepartmentId: null },
              data: { currentDepartmentId: deptAdmin.id, currentDesignationId: desigStaff.id },
            });
          }
          if (sm.schoolUsername?.includes("teacher") || sm.user.email.includes("teacher")) {
            teacherEmployeeId = link.employeeId;
          }
        }

        // C. Academic Structure (Grades, Classes, Sections, Subjects, Teacher Assignments)
        const grade8 = await tx.gradeLevel.upsert({
          where: { schoolId_code: { schoolId: school.id, code: "G8" } },
          create: { id: randomUUID(), schoolId: school.id, code: "G8", name: "Grade 8", stage: "MIDDLE", displayOrder: 8, defaultCapacity: 40, isActive: true },
          update: {},
        });
        const grade5 = await tx.gradeLevel.upsert({
          where: { schoolId_code: { schoolId: school.id, code: "G5" } },
          create: { id: randomUUID(), schoolId: school.id, code: "G5", name: "Grade 5", stage: "PRIMARY", displayOrder: 5, defaultCapacity: 40, isActive: true },
          update: {},
        });
        let class8 = await tx.academicClass.findFirst({ where: { schoolId: school.id, academicSessionId: session.id, code: "CLS-8" } });
        if (!class8) {
          class8 = await tx.academicClass.create({
            data: { id: randomUUID(), schoolId: school.id, branchId: branch.id, academicSessionId: session.id, gradeLevelId: grade8.id, code: "CLS-8", name: "Grade 8", displayOrder: 8, maxCapacity: 40, status: "ACTIVE" },
          });
        }
        let class5 = await tx.academicClass.findFirst({ where: { schoolId: school.id, academicSessionId: session.id, code: "CLS-5" } });
        if (!class5) {
          class5 = await tx.academicClass.create({
            data: { id: randomUUID(), schoolId: school.id, branchId: branch.id, academicSessionId: session.id, gradeLevelId: grade5.id, code: "CLS-5", name: "Grade 5", displayOrder: 5, maxCapacity: 40, status: "ACTIVE" },
          });
        }
        let sec8A = await tx.classSection.findFirst({ where: { schoolId: school.id, academicClassId: class8.id, code: "8-A" } });
        if (!sec8A) {
          sec8A = await tx.classSection.create({
            data: { id: randomUUID(), schoolId: school.id, branchId: branch.id, academicSessionId: session.id, academicClassId: class8.id, code: "8-A", name: "A", maxCapacity: 40, status: "ACTIVE", classTeacherEmployeeId: teacherEmployeeId },
          });
        }
        let sec5A = await tx.classSection.findFirst({ where: { schoolId: school.id, academicClassId: class5.id, code: "5-A" } });
        if (!sec5A) {
          sec5A = await tx.classSection.create({
            data: { id: randomUUID(), schoolId: school.id, branchId: branch.id, academicSessionId: session.id, academicClassId: class5.id, code: "5-A", name: "A", maxCapacity: 40, status: "ACTIVE" },
          });
        }
        const mathSubject = await tx.subject.upsert({
          where: { schoolId_code: { schoolId: school.id, code: "MATH" } },
          create: { id: randomUUID(), schoolId: school.id, code: "MATH", name: "Mathematics", shortName: "Math", category: "CORE", colorHex: "#2563EB", hasTheory: true, hasPractical: false, isActive: true },
          update: {},
        });
        const sciSubject = await tx.subject.upsert({
          where: { schoolId_code: { schoolId: school.id, code: "SCI" } },
          create: { id: randomUUID(), schoolId: school.id, code: "SCI", name: "Science", shortName: "Sci", category: "CORE", colorHex: "#16A34A", hasTheory: true, hasPractical: true, isActive: true },
          update: {},
        });

        if (teacherEmployeeId) {
          const existingTaa = await tx.teacherAcademicAssignment.findFirst({
            where: { schoolId: school.id, employeeId: teacherEmployeeId, academicClassId: class8.id, subjectId: mathSubject.id },
          });
          if (!existingTaa) {
            await tx.teacherAcademicAssignment.create({
              data: { id: randomUUID(), schoolId: school.id, branchId: branch.id, academicSessionId: session.id, employeeId: teacherEmployeeId, academicClassId: class8.id, sectionId: sec8A.id, subjectId: mathSubject.id, assignmentRole: "SUBJECT_TEACHER", requiredWeeklyPeriods: 6, status: "ACTIVE", createdByUserId: actorUserId },
            });
          }
          const existingCta = await tx.classTeacherAssignment.findFirst({
            where: { schoolId: school.id, sectionId: sec8A.id, isActive: true },
          });
          if (!existingCta) {
            await tx.classTeacherAssignment.create({
              data: { id: randomUUID(), schoolId: school.id, branchId: branch.id, academicSessionId: session.id, sectionId: sec8A.id, employeeId: teacherEmployeeId, role: "PRIMARY", effectiveFrom: session.startDate, isActive: true },
            });
          }
        }

        // D. Students, Enrollments, Guardians & Account Links
        const seededStudents: Array<{ id: string; enrollmentId: string; classId: string; sectionId: string; name: string; adm: string }> = [];
        for (const st of sc.students) {
          let sRow = await tx.student.findFirst({ where: { schoolId: school.id, admissionNumber: st.adm } });
          if (!sRow) {
            sRow = await tx.student.create({
              data: {
                id: randomUUID(),
                schoolId: school.id,
                admissionNumber: st.adm,
                firstName: st.first,
                lastName: st.last,
                preferredDisplayName: `${st.first} ${st.last}`,
                normalizedName: `${st.first} ${st.last}`.toLowerCase(),
                gender: st.gender as "MALE" | "FEMALE",
                admissionDate: new Date("2025-04-01T00:00:00Z"),
                status: "ACTIVE",
                currentBranchId: branch.id,
                createdByUserId: actorUserId,
              },
            });
          }
          let enr = await tx.studentEnrollment.findFirst({
            where: { schoolId: school.id, studentId: sRow.id, academicSessionId: session.id },
          });
          if (!enr) {
            enr = await tx.studentEnrollment.create({
              data: {
                id: randomUUID(),
                schoolId: school.id,
                studentId: sRow.id,
                branchId: branch.id,
                academicSessionId: session.id,
                className: st.clsName,
                sectionName: st.secName,
                rollNumber: st.roll,
                enrollmentDate: new Date("2026-04-01T00:00:00Z"),
                status: "ACTIVE",
                createdByUserId: actorUserId,
              },
            });
          }
          seededStudents.push({
            id: sRow.id,
            enrollmentId: enr.id,
            classId: st.cls === "CLS-8" ? class8.id : class5.id,
            sectionId: st.cls === "CLS-8" ? sec8A.id : sec5A.id,
            name: `${st.first} ${st.last}`,
            adm: st.adm,
          });
        }

        const primaryStudent = seededStudents[0];
        const stuAcc = schoolAccountsByRole.get("STUDENT");
        if (stuAcc && primaryStudent) {
          const link = await tx.studentAccountLink.findFirst({ where: { schoolId: school.id, studentId: primaryStudent.id, userId: stuAcc.userId } });
          if (!link) {
            await tx.studentAccountLink.create({
              data: { id: randomUUID(), schoolId: school.id, studentId: primaryStudent.id, userId: stuAcc.userId, membershipId: stuAcc.membershipId, status: "ACTIVE", linkedByUserId: actorUserId },
            });
          }
        }
        const parAcc = schoolAccountsByRole.get("PARENT");
        if (parAcc && primaryStudent) {
          let guardian = await tx.studentGuardian.findFirst({ where: { schoolId: school.id, normalizedEmail: parAcc.email } });
          if (!guardian) {
            guardian = await tx.studentGuardian.create({
              data: { id: randomUUID(), schoolId: school.id, fullName: `${sc.envPrefix} Parent`, normalizedName: `${sc.envPrefix.toLowerCase()} parent`, phone: "+91-9800000202", normalizedPhone: "919800000202", email: parAcc.email, normalizedEmail: parAcc.email, preferredContactMethod: "EMAIL", status: "ACTIVE" },
            });
          }
          const gl = await tx.guardianAccountLink.findFirst({ where: { schoolId: school.id, guardianId: guardian.id, userId: parAcc.userId } });
          if (!gl) {
            await tx.guardianAccountLink.create({
              data: { id: randomUUID(), schoolId: school.id, guardianId: guardian.id, userId: parAcc.userId, membershipId: parAcc.membershipId, status: "ACTIVE", linkedByUserId: actorUserId },
            });
          }
          for (const st of seededStudents) {
            const rel = await tx.studentGuardianRelationship.findFirst({ where: { schoolId: school.id, studentId: st.id, guardianId: guardian.id } });
            if (!rel) {
              await tx.studentGuardianRelationship.create({
                data: { id: randomUUID(), schoolId: school.id, studentId: st.id, guardianId: guardian.id, relationshipType: "MOTHER", isPrimaryContact: true, isEmergencyContact: true, isAuthorizedPickup: true, canAccessAcademics: true, canAccessAttendance: true, canAccessFees: true, canAccessDocuments: true, canReceiveNotifications: true, status: "ACTIVE", verifiedAt: new Date(), verifiedByUserId: actorUserId },
              });
            }
          }
        }

        // E. Attendance (Student & Employee)
        const today = new Date();
        today.setUTCHours(0, 0, 0, 0);
        let attSess = await tx.studentAttendanceSession.findFirst({
          where: { schoolId: school.id, academicClassId: class8.id, sectionId: sec8A.id, attendanceDate: today },
        });
        if (!attSess) {
          attSess = await tx.studentAttendanceSession.create({
            data: { id: randomUUID(), schoolId: school.id, branchId: branch.id, academicSessionId: session.id, attendanceDate: today, academicClassId: class8.id, sectionId: sec8A.id, recordingMode: "DAILY", submissionState: "FINALIZED", totalEligible: 1, markedCount: 1, submittedByUserId: actorUserId, submittedAt: new Date(), finalizedByUserId: actorUserId, finalizedAt: new Date() },
          });
        }
        const dailyStu = await tx.studentDailyAttendance.findFirst({
          where: { schoolId: school.id, studentId: primaryStudent.id, attendanceDate: today },
        });
        if (!dailyStu) {
          await tx.studentDailyAttendance.create({
            data: { id: randomUUID(), schoolId: school.id, sessionId: attSess.id, branchId: branch.id, academicSessionId: session.id, studentId: primaryStudent.id, studentEnrollmentId: primaryStudent.enrollmentId, attendanceDate: today, status: "PRESENT", source: "MANUAL_TEACHER", markedByUserId: actorUserId },
          });
        }

        // F. Homework & LMS
        let classroom = await tx.digitalClassroom.findFirst({ where: { schoolId: school.id, code: "CLS-8A-MATH" } });
        if (!classroom) {
          classroom = await tx.digitalClassroom.create({
            data: { id: randomUUID(), schoolId: school.id, branchId: branch.id, academicSessionId: session.id, academicClassId: class8.id, classSectionId: sec8A.id, subjectId: mathSubject.id, primaryTeacherEmpId: teacherEmployeeId, code: "CLS-8A-MATH", title: "Grade 8A Mathematics", description: "Fictional classroom", isActive: true },
          });
        }
        let hw = await tx.assignment.findFirst({ where: { schoolId: school.id, title: `${sc.envPrefix} Algebra Homework 1` } });
        if (!hw) {
          hw = await tx.assignment.create({
            data: { id: randomUUID(), schoolId: school.id, branchId: branch.id, academicSessionId: session.id, classroomId: classroom.id, academicClassId: class8.id, subjectId: mathSubject.id, createdByEmployeeId: teacherEmployeeId, assignmentType: "HOMEWORK", isDailyHomework: true, title: `${sc.envPrefix} Algebra Homework 1`, instructions: "Complete problems 1-5.", submissionMode: "TEXT", maxMarks: 20, assignedDate: new Date(), dueAt: new Date(Date.now() + 5 * 86400000), status: "PUBLISHED", publishedAt: new Date() },
          });
          await tx.assignmentAudience.create({
            data: { id: randomUUID(), schoolId: school.id, assignmentId: hw.id, audienceType: "CLASS", targetId: class8.id },
          });
        }

        // G. Examinations (GradingScale, ExaminationType, Examination, Class, Subject, Candidate, Schedule)
        let gradingScale = await tx.gradingScale.findFirst({ where: { schoolId: school.id, code: "STD-100" } });
        if (!gradingScale) {
          gradingScale = await tx.gradingScale.create({
            data: { id: randomUUID(), schoolId: school.id, code: "STD-100", name: "Standard Percentage Scale", scaleKind: "PERCENTAGE", isDefault: true, isActive: true },
          });
          const bands = [
            ["A+", 90, 100.01, 10, true, 1],
            ["A", 80, 90, 9, true, 2],
            ["B", 60, 80, 8, true, 3],
            ["C", 40, 60, 6, true, 4],
            ["F", 0, 40, 0, false, 5],
          ] as const;
          for (const [label, min, max, gp, pass, order] of bands) {
            await tx.gradeBand.create({
              data: { id: randomUUID(), schoolId: school.id, gradingScaleId: gradingScale.id, gradeLabel: label, minScore: min, maxScore: max, gradePoint: gp, isPassing: pass, displayOrder: order },
            });
          }
        }
        const examType = await tx.examinationType.upsert({
          where: { schoolId_code: { schoolId: school.id, code: "MIDTERM" } },
          create: { id: randomUUID(), schoolId: school.id, code: "MIDTERM", name: "Mid-Term Examination", defaultPattern: "MARKS_BASED", isActive: true },
          update: {},
        });
        let exam = await tx.examination.findFirst({ where: { schoolId: school.id, academicSessionId: session.id, code: "MID-2026" } });
        if (!exam) {
          exam = await tx.examination.create({
            data: { id: randomUUID(), schoolId: school.id, branchId: branch.id, academicSessionId: session.id, examTypeId: examType.id, gradingScaleId: gradingScale.id, code: "MID-2026", name: "Mid-Term Assessment 2026", pattern: "MARKS_BASED", status: "SCHEDULE_PUBLISHED", startDate: new Date("2026-10-10T00:00:00Z"), endDate: new Date("2026-10-20T00:00:00Z"), createdByUserId: actorUserId },
          });
          await tx.examinationClass.create({
            data: { id: randomUUID(), schoolId: school.id, examinationId: exam.id, academicClassId: class8.id, classSectionId: sec8A.id, gradeLevelId: grade8.id },
          });
          const examSubj = await tx.examinationSubject.create({
            data: { id: randomUUID(), schoolId: school.id, examinationId: exam.id, academicClassId: class8.id, subjectId: mathSubject.id, gradingScaleId: gradingScale.id, maxMarks: 100, passingMarks: 35, isCompulsory: true, displayOrder: 1 },
          });
          await tx.examinationCandidate.create({
            data: { id: randomUUID(), schoolId: school.id, examinationId: exam.id, studentId: primaryStudent.id, studentEnrollmentId: primaryStudent.enrollmentId, examRollNumber: `${sc.envPrefix.slice(0, 3)}-EX-101` },
          });
          const schedVer = await tx.examinationScheduleVersion.create({
            data: { id: randomUUID(), schoolId: school.id, examinationId: exam.id, versionNumber: 1, status: "PUBLISHED", publishedByUserId: actorUserId, publishedAt: new Date() },
          });
          await tx.examinationSchedule.create({
            data: { id: randomUUID(), schoolId: school.id, branchId: branch.id, examinationId: exam.id, scheduleVersionId: schedVer.id, examinationSubjectId: examSubj.id, academicClassId: class8.id, classSectionId: sec8A.id, subjectId: mathSubject.id, examDate: new Date("2026-10-12T00:00:00Z"), startMinute: 540, endMinute: 720, durationMinutes: 180, sessionSlot: "MORNING" },
          });
        }

        // H. Fees & Sandbox Payment Gateway
        const feeCat = await tx.feeCategory.upsert({
          where: { schoolId_code: { schoolId: school.id, code: "TUITION" } },
          create: { id: randomUUID(), schoolId: school.id, code: "TUITION", name: "Annual Tuition Fee", frequency: "TERMLY", isCompulsory: true, isActive: true },
          update: {},
        });
        let feeStruct = await tx.feeStructure.findFirst({ where: { schoolId: school.id, academicSessionId: session.id, name: "Grade 8 Standard Fee" } });
        if (!feeStruct) {
          feeStruct = await tx.feeStructure.create({
            data: { id: randomUUID(), schoolId: school.id, academicSessionId: session.id, branchId: branch.id, gradeLevelId: grade8.id, academicClassId: class8.id, name: "Grade 8 Standard Fee", version: 1, currency: sc.currency, effectiveFrom: new Date("2026-04-01T00:00:00Z"), status: "ACTIVE", approvedByUserId: actorUserId, approvedAt: new Date(), createdByUserId: actorUserId },
          });
          const fsv = await tx.feeStructureVersion.create({
            data: { id: randomUUID(), schoolId: school.id, structureId: feeStruct.id, versionNumber: 1, snapshotPayload: { name: "Grade 8 Standard Fee" }, createdByUserId: actorUserId },
          });
          await tx.feeStructureItem.create({
            data: { id: randomUUID(), schoolId: school.id, structureId: feeStruct.id, structureVersionId: fsv.id, feeCategoryId: feeCat.id, amountMinor: 1500000n },
          });
        }
        let feeAssign = await tx.studentFeeAssignment.findFirst({ where: { schoolId: school.id, studentId: primaryStudent.id, structureId: feeStruct.id } });
        if (!feeAssign) {
          feeAssign = await tx.studentFeeAssignment.create({
            data: { id: randomUUID(), schoolId: school.id, studentId: primaryStudent.id, enrollmentId: primaryStudent.enrollmentId, academicSessionId: session.id, branchId: branch.id, structureId: feeStruct.id, structureVersion: 1, status: "ACTIVE", idempotencyKey: `qa-fee-assign-${primaryStudent.id}`, assignedByUserId: actorUserId },
          });
        }
        let inv = await tx.studentFeeInvoice.findFirst({ where: { schoolId: school.id, studentId: primaryStudent.id, billingPeriodKey: "2026-Q1" } });
        if (!inv) {
          inv = await tx.studentFeeInvoice.create({
            data: { id: randomUUID(), schoolId: school.id, studentId: primaryStudent.id, assignmentId: feeAssign.id, academicSessionId: session.id, branchId: branch.id, invoiceNumber: `INV-${sc.envPrefix.slice(0, 3)}-2026-001`, billingPeriodKey: "2026-Q1", currency: sc.currency, issueDate: new Date("2026-04-05T00:00:00Z"), dueDate: new Date("2027-01-15T00:00:00Z"), subtotalMinor: 1500000n, discountMinor: 0n, adjustmentMinor: 0n, totalMinor: 1500000n, status: "ISSUED", issuedSnapshot: { items: [{ name: "Annual Tuition Fee", amountMinor: "1500000" }] }, issuedByUserId: actorUserId, issuedAt: new Date() },
          });
          await tx.studentFeeInvoiceItem.create({
            data: { id: randomUUID(), schoolId: school.id, invoiceId: inv.id, feeCategoryId: feeCat.id, description: "Term 1 Tuition Fee", quantity: 1, unitAmountMinor: 1500000n, amountMinor: 1500000n },
          });
        }
        await tx.paymentGatewayAccount.upsert({
          where: { schoolId_provider_merchantAccountId: { schoolId: school.id, provider: "RAZORPAY", merchantAccountId: `rzp_test_${sc.code.toLowerCase()}` } },
          create: { id: randomUUID(), schoolId: school.id, provider: "RAZORPAY", merchantAccountId: `rzp_test_${sc.code.toLowerCase()}`, mode: "TEST", enabled: true },
          update: { mode: "TEST", enabled: true },
        });

        // I. Library (Library, Category, Author, BookTitle, Edition, Copies, Policy, Member)
        const lib = await tx.library.upsert({
          where: { schoolId_code: { schoolId: school.id, code: "MAIN-LIB" } },
          create: { id: randomUUID(), schoolId: school.id, branchId: branch.id, code: "MAIN-LIB", name: `${sc.envPrefix} Central Library`, isActive: true },
          update: { isActive: true },
        });
        await tx.libraryPolicy.upsert({
          where: { schoolId_libraryId_memberType: { schoolId: school.id, libraryId: lib.id, memberType: "STUDENT" } },
          create: { id: randomUUID(), schoolId: school.id, libraryId: lib.id, memberType: "STUDENT", maxLoans: 4, loanDays: 14, maxRenewals: 2, graceDays: 2, fineMinorPerDay: 500n, fineCurrencyCode: sc.currency, isActive: true },
          update: {},
        });
        const libCat = await tx.libraryCategory.upsert({
          where: { schoolId_code: { schoolId: school.id, code: "SCI-REF" } },
          create: { id: randomUUID(), schoolId: school.id, code: "SCI-REF", name: "Science & Reference", isActive: true },
          update: {},
        });
        let libTitle = await tx.libraryBookTitle.findFirst({ where: { schoolId: school.id, title: `${sc.envPrefix} Foundations of Physics` } });
        if (!libTitle) {
          const author = await tx.libraryAuthor.create({
            data: { id: randomUUID(), schoolId: school.id, name: "Dr. H. C. Mehta", normalizedName: "dr. h. c. mehta" },
          });
          libTitle = await tx.libraryBookTitle.create({
            data: { id: randomUUID(), schoolId: school.id, title: `${sc.envPrefix} Foundations of Physics`, language: "English", recommendedGrade: "Grade 8", keywords: ["physics", "science"] },
          });
          await tx.libraryBookTitleAuthor.create({
            data: { id: randomUUID(), schoolId: school.id, titleId: libTitle.id, authorId: author.id, sortOrder: 1 },
          });
          const edition = await tx.libraryBookEdition.create({
            data: { id: randomUUID(), schoolId: school.id, titleId: libTitle.id, categoryId: libCat.id, publisherName: "Academic Press QA", editionLabel: "2nd Edition", publicationYear: 2024, isbn13: `9780000${String(sc.code.length).padStart(6, "1")}` },
          });
          for (const idx of [1, 2]) {
            await tx.libraryBookCopy.create({
              data: { id: randomUUID(), schoolId: school.id, libraryId: lib.id, editionId: edition.id, accessionNumber: `ACC-${sc.envPrefix.slice(0, 3)}-00${idx}`, barcode: `BC-${sc.envPrefix.slice(0, 3)}-00${idx}`, shelf: "S-1", rack: "R-2", condition: "GOOD", status: "AVAILABLE" },
            });
          }
        }
        const existingLibMember = await tx.libraryMember.findFirst({ where: { schoolId: school.id, libraryId: lib.id, studentId: primaryStudent.id } });
        if (!existingLibMember) {
          await tx.libraryMember.create({
            data: { id: randomUUID(), schoolId: school.id, libraryId: lib.id, studentId: primaryStudent.id, memberType: "STUDENT", membershipNo: `LIB-${sc.envPrefix.slice(0, 3)}-001`, status: "ACTIVE", validFrom: new Date("2026-04-01T00:00:00Z") },
          });
        }

        // J. Transport (Vehicle, Stops, Route, RouteStops, StudentAllocation)
        const veh = await tx.transportVehicle.upsert({
          where: { schoolId_vehicleNo: { schoolId: school.id, vehicleNo: `${sc.envPrefix.slice(0, 3)}-BUS-01` } },
          create: { id: randomUUID(), schoolId: school.id, branchId: branch.id, vehicleNo: `${sc.envPrefix.slice(0, 3)}-BUS-01`, registrationNo: `QA-${sc.envPrefix.slice(0, 3)}-1001`, name: "Campus Express Bus 1", vehicleType: "BUS", passengerCapacity: 40, approvedStudentCapacity: 38, fuelType: "DIESEL", status: "AVAILABLE" },
          update: {},
        });
        const stop1 = await tx.transportStop.upsert({
          where: { schoolId_code: { schoolId: school.id, code: "STP-1" } },
          create: { id: randomUUID(), schoolId: school.id, branchId: branch.id, code: "STP-1", name: "Central Park Square", landmark: "North Gate", isActive: true },
          update: {},
        });
        const stop2 = await tx.transportStop.upsert({
          where: { schoolId_code: { schoolId: school.id, code: "STP-2" } },
          create: { id: randomUUID(), schoolId: school.id, branchId: branch.id, code: "STP-2", name: "School Main Campus", landmark: "Main Porch", isActive: true },
          update: {},
        });
        let route = await tx.transportRoute.findFirst({ where: { schoolId: school.id, code: "RT-NORTH-01" } });
        if (!route) {
          route = await tx.transportRoute.create({
            data: { id: randomUUID(), schoolId: school.id, branchId: branch.id, vehicleId: veh.id, code: "RT-NORTH-01", name: "North Sector Express", routeType: "BOTH", academicSessionId: session.id, startLocation: "Central Park Square", destinationLocation: "School Main Campus", departureTime: "07:30", expectedArrivalTime: "08:15", serviceDays: [1, 2, 3, 4, 5, 6], effectiveFrom: new Date("2026-04-01T00:00:00Z"), isActive: true },
          });
          const rs1 = await tx.transportRouteStop.create({
            data: { id: randomUUID(), schoolId: school.id, routeId: route.id, stopId: stop1.id, stopOrder: 1, pickupTime: "07:35", dropTime: "14:40" },
          });
          const rs2 = await tx.transportRouteStop.create({
            data: { id: randomUUID(), schoolId: school.id, routeId: route.id, stopId: stop2.id, stopOrder: 2, pickupTime: "08:10", dropTime: "14:05" },
          });
          await tx.studentTransportAllocation.create({
            data: { id: randomUUID(), schoolId: school.id, branchId: branch.id, studentId: primaryStudent.id, academicSessionId: session.id, routeId: route.id, pickupRouteStopId: rs1.id, dropRouteStopId: rs2.id, serviceMode: "BOTH", status: "ACTIVE", effectiveFrom: new Date("2026-04-01T00:00:00Z"), idempotencyKey: `qa-trans-${primaryStudent.id}`, createdByUserId: actorUserId },
          });
        }

        // K. Notices (SchoolNotice)
        await tx.schoolNotice.upsert({
          where: { schoolId_slug: { schoolId: school.id, slug: "term-2026-welcome-notice" } },
          create: { id: randomUUID(), schoolId: school.id, branchId: branch.id, title: `${sc.envPrefix} Academic Session 2026-27 Welcome Notice`, slug: "term-2026-welcome-notice", summary: "Welcome circular for students, guardians, and faculty.", content: { body: "All academic schedules and bus routes are active." }, category: "GENERAL", priority: "NORMAL", featured: true, isVisible: true, status: "APPROVED", locale: "en" },
          update: { status: "APPROVED", isVisible: true },
        });

        // L. Salaries & Payroll (SalaryStructure, EmployeeCompensation, PayrollPeriod)
        const salStruct = await tx.salaryStructure.upsert({
          where: { schoolId_code: { schoolId: school.id, code: "STD-FACULTY" } },
          create: { id: randomUUID(), schoolId: school.id, code: "STD-FACULTY", name: "Standard Faculty Compensation", paymentFrequency: "MONTHLY", currency: sc.currency, components: [{ code: "BASIC", name: "Basic Pay", kind: "EARNING", amountMinor: "4500000" }], isActive: true },
          update: { isActive: true },
        });
        if (teacherEmployeeId) {
          const comp = await tx.employeeCompensation.findFirst({ where: { schoolId: school.id, employeeId: teacherEmployeeId, status: "ACTIVE" } });
          if (!comp) {
            await tx.employeeCompensation.create({
              data: { id: randomUUID(), schoolId: school.id, employeeId: teacherEmployeeId, salaryStructureId: salStruct.id, effectiveFrom: new Date("2026-04-01T00:00:00Z"), paymentFrequency: "MONTHLY", currency: sc.currency, earningsTotalMinor: "4500000", deductionsTotalMinor: "250000", employerContribMinor: "180000", estimatedNetMinor: "4250000", componentsSnapshot: [{ code: "BASIC", amountMinor: "4500000" }], revisionReason: "Phase 2 QA initial compensation fixture", status: "ACTIVE", approvedByUserId: actorUserId },
            });
          }
        }
        const existingPeriod = await tx.payrollPeriod.findFirst({ where: { schoolId: school.id, code: "2026-12" } });
        if (!existingPeriod) {
          await tx.payrollPeriod.create({
            data: { id: randomUUID(), schoolId: school.id, branchId: branch.id, code: "2026-12", name: "December 2026", frequency: "MONTHLY", startDate: new Date("2026-12-01T00:00:00Z"), endDate: new Date("2026-12-31T00:00:00Z"), paymentDate: new Date("2027-01-01T00:00:00Z"), status: "OPEN", createdByUserId: actorUserId },
          });
        }
      });
    }

    writeEnvMap(qaAccountsPath, qaAccountUpdates, "Isolated QA audit role credentials (gitignored)");
    console.log("Phase 2 QA multi-school + 28-role + 17-domain fixture seed completed.");
  } finally {
    await Promise.all([
      bootPrisma.$disconnect().catch(() => undefined),
      platPrisma.$disconnect().catch(() => undefined),
      authPrisma.$disconnect().catch(() => undefined),
      appPrisma.$disconnect().catch(() => undefined),
      bootPool.end().catch(() => undefined),
      platPool.end().catch(() => undefined),
      authPool.end().catch(() => undefined),
      appPool.end().catch(() => undefined),
    ]);
  }
}

main().catch((err) => {
  console.error("Phase 2 QA seed error:", err);
  process.exit(1);
});
