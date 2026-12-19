import "dotenv/config";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import fs from "node:fs";
import fsp from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { PrismaPg } from "@prisma/adapter-pg";
import pg from "pg";
import { PrismaClient } from "@arclivo/database/client";
import {
  getStorageRoot,
  resolveExaminationsPrivateStoragePath,
  resolveLmsPrivateStoragePath,
  resolveStudentPrivateStoragePath,
} from "../../storage/src/index.ts";
import { hashPassword, verifyPassword } from "../src/services/password.service";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "../../..");

function sha256Hex(seed: string): string {
  return createHash("sha256").update(seed).digest("hex");
}

function assertDevelopmentSafety(): void {
  if (process.env.NODE_ENV !== "development" || process.env.ALLOW_DEVELOPMENT_SEED !== "true") {
    throw new Error("Requires NODE_ENV=development and ALLOW_DEVELOPMENT_SEED=true");
  }
  const url = new URL(process.env.DATABASE_URL ?? "");
  if (!["127.0.0.1", "localhost"].includes(url.hostname)) {
    throw new Error(`Refusing non-local database host: ${url.hostname}`);
  }
}

function buildMinimalPdf(title: string): Buffer {
  const escaped = title.replace(/[()\\]/g, "\\$&");
  const content = `BT /F1 16 Tf 72 720 Td (${escaped}) Tj ET`;
  const pdf = `%PDF-1.4
1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj
2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj
3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >> endobj
4 0 obj << /Length ${content.length} >> stream
${content}
endstream endobj
5 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj
xref
0 6
0000000000 65535 f 
0000000009 00000 n 
0000000058 00000 n 
0000000115 00000 n 
0000000241 00000 n 
0000000338 00000 n 
trailer << /Size 6 /Root 1 0 R >>
startxref
406
%%EOF`;
  return Buffer.from(pdf, "utf8");
}

function parseEnvFile(filePath: string): Record<string, string> {
  if (!fs.existsSync(filePath)) return {};
  const map: Record<string, string> = {};
  for (const line of fs.readFileSync(filePath, "utf8").split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = line.indexOf("=");
    if (eq > 0) map[line.slice(0, eq).trim()] = line.slice(eq + 1).trim();
  }
  return map;
}

function upsertEnvKeys(filePath: string, updates: Record<string, string>): void {
  const existing = fs.existsSync(filePath) ? fs.readFileSync(filePath, "utf8") : "";
  const lines = existing ? existing.split(/\r?\n/) : [];
  const seen = new Set<string>();
  const nextLines = lines.map((line) => {
    const eq = line.indexOf("=");
    if (eq <= 0 || line.trim().startsWith("#")) return line;
    const k = line.slice(0, eq).trim();
    seen.add(k);
    return Object.prototype.hasOwnProperty.call(updates, k) ? `${k}=${updates[k]}` : line;
  });
  for (const [k, v] of Object.entries(updates)) {
    if (!seen.has(k)) nextLines.push(`${k}=${v}`);
  }
  fs.writeFileSync(filePath, `${nextLines.join("\n").replace(/\n+$/, "")}\n`, { mode: 0o600 });
}

async function writeFileSafe(absPath: string, data: Buffer): Promise<void> {
  await fsp.mkdir(path.dirname(absPath), { recursive: true });
  await fsp.writeFile(absPath, data);
}

async function main(): Promise<void> {
  assertDevelopmentSafety();

  const authPool = new pg.Pool({ connectionString: process.env.AUTH_RESOLVER_DATABASE_URL });
  const appPool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
  const authPrisma = new PrismaClient({ adapter: new PrismaPg(authPool) });
  const appPrisma = new PrismaClient({ adapter: new PrismaPg(appPool) });

  try {
    const school = await authPrisma.school.findUnique({
      where: { schoolCode: "SPS-DEMO-001" },
      select: { id: true, name: true, schoolCode: true },
    });
    if (!school) throw new Error("Run seed-mobile-demo-school.ts first.");

    const now = new Date();
    const demoCredsPath = path.join(repoRoot, ".env.local-demo-accounts");
    const existingCreds = parseEnvFile(demoCredsPath);
    const student2Email = "student2@sunrise-demo.local";
    const student2Pass = existingCreds.SUNRISE_STUDENT_B_PASSWORD || `Sps_${randomBytes(10).toString("base64url")}9!`;

    let stu2User = await authPrisma.user.findUnique({ where: { normalizedEmail: student2Email } });
    if (!stu2User) {
      stu2User = await authPrisma.user.create({
        data: {
          id: randomUUID(),
          email: student2Email,
          normalizedEmail: student2Email,
          firstName: "Kabir",
          lastName: "Malhotra",
          displayName: "Kabir Malhotra",
          status: "ACTIVE",
          emailVerifiedAt: now,
          preferredLanguage: "en",
          timezone: "Asia/Kolkata",
          createdAt: now,
          updatedAt: now,
        },
      });
    }
    const existingCred2 = await authPrisma.authCredential.findFirst({ where: { userId: stu2User.id } });
    if (!existingCred2) {
      await authPrisma.authCredential.create({
        data: {
          id: randomUUID(),
          userId: stu2User.id,
          passwordHash: await hashPassword(student2Pass),
          passwordAlgorithm: "argon2id",
          credentialStatus: "ACTIVE",
          resetRequired: false,
          failedAttempts: 0,
          passwordChangedAt: now,
          createdAt: now,
          updatedAt: now,
        },
      });
    } else if (!(await verifyPassword(existingCred2.passwordHash, student2Pass))) {
      await authPrisma.authCredential.update({
        where: { id: existingCred2.id },
        data: { passwordHash: await hashPassword(student2Pass), credentialStatus: "ACTIVE", failedAttempts: 0 },
      });
    }
    let stu2Membership = await authPrisma.schoolMembership.findFirst({
      where: { schoolId: school.id, userId: stu2User.id },
    });
    if (!stu2Membership) {
      stu2Membership = await authPrisma.schoolMembership.create({
        data: {
          id: randomUUID(),
          userId: stu2User.id,
          schoolId: school.id,
          schoolUsername: "student2",
          normalizedSchoolUsername: "student2",
          membershipType: "STUDENT",
          status: "ACTIVE",
          joinedAt: now,
          createdAt: now,
          updatedAt: now,
        },
      });
    }

    const adminUser =
      (await authPrisma.user.findUnique({ where: { normalizedEmail: "school-admin@sunrise-demo.local" } })) ??
      (await authPrisma.user.findUnique({ where: { normalizedEmail: "principal@sunrise-demo.local" } }));
    const stu1User = await authPrisma.user.findUnique({ where: { normalizedEmail: "student@sunrise-demo.local" } });
    const teacherUser = await authPrisma.user.findUnique({ where: { normalizedEmail: "teacher@sunrise-demo.local" } });
    if (!adminUser || !stu1User || !teacherUser) throw new Error("Required demo users missing.");

    await appPrisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT set_config('app.current_school_id', ${school.id}, true)`;
      await tx.$executeRaw`SELECT set_config('app.current_actor_id', ${adminUser.id}, true)`;

      const studentRole = await tx.role.findFirst({ where: { context: "SCHOOL", key: "STUDENT" } });
      if (studentRole) {
        await tx.$executeRaw`SELECT set_config('app.current_actor_id', ${stu2User!.id}, true)`;
        const ra = await tx.schoolRoleAssignment.findFirst({
          where: { schoolId: school.id, membershipId: stu2Membership!.id, roleId: studentRole.id, status: "ACTIVE" },
        });
        if (!ra) {
          await tx.schoolRoleAssignment.create({
            data: {
              id: randomUUID(),
              schoolId: school.id,
              membershipId: stu2Membership!.id,
              roleId: studentRole.id,
              status: "ACTIVE",
              assignedByMembershipId: stu2Membership!.id,
              reason: "Phase 4 secondary student isolation fixture",
            },
          });
        }
        await tx.$executeRaw`SELECT set_config('app.current_actor_id', ${adminUser.id}, true)`;
      }

      const branch = await tx.branch.findFirstOrThrow({ where: { schoolId: school.id }, orderBy: { isPrimary: "desc" } });
      const session = await tx.academicSession.findFirstOrThrow({
        where: { schoolId: school.id, status: "ACTIVE" },
        orderBy: { startDate: "desc" },
      });
      const class8 = await tx.academicClass.findFirstOrThrow({ where: { schoolId: school.id, academicSessionId: session.id, code: "CLS-8" } });
      const section8A = await tx.classSection.findFirstOrThrow({ where: { schoolId: school.id, academicClassId: class8.id, code: "8-A" } });
      const aarav = await tx.student.findFirstOrThrow({ where: { schoolId: school.id, admissionNumber: "SPS-STU-001" } });
      const kabir = await tx.student.findFirstOrThrow({ where: { schoolId: school.id, admissionNumber: "SPS-STU-003" } });
      const aaravEnr = await tx.studentEnrollment.findFirstOrThrow({ where: { schoolId: school.id, studentId: aarav.id, academicSessionId: session.id } });
      const kabirEnr = await tx.studentEnrollment.findFirstOrThrow({ where: { schoolId: school.id, studentId: kabir.id, academicSessionId: session.id } });
      const teacherEmp = await tx.employee.findFirstOrThrow({ where: { schoolId: school.id, employeeCode: "EMP-SPS-002" } });
      const mathSub = await tx.subject.findFirstOrThrow({ where: { schoolId: school.id, code: "MATH" } });
      const classroomMath = await tx.digitalClassroom.findFirstOrThrow({ where: { schoolId: school.id, code: "CLS-8A-MATH" } });
      const courseMath = await tx.learningCourse.findFirstOrThrow({ where: { schoolId: school.id, code: "CRS-8A-MATH" } });
      const existingHw = await tx.assignment.findFirstOrThrow({
        where: { schoolId: school.id, title: "Practice Worksheet: Linear Equations in One Variable" },
      });

      const link2 = await tx.studentAccountLink.findFirst({
        where: { schoolId: school.id, studentId: kabir.id, userId: stu2User!.id },
      });
      if (!link2) {
        await tx.studentAccountLink.create({
          data: {
            id: randomUUID(),
            schoolId: school.id,
            studentId: kabir.id,
            userId: stu2User!.id,
            membershipId: stu2Membership!.id,
            status: "ACTIVE",
            linkedByUserId: adminUser.id,
          },
        });
      }

      if (existingHw.submissionMode !== "MULTI_ATTACHMENT") {
        await tx.assignment.update({ where: { id: existingHw.id }, data: { submissionMode: "MULTI_ATTACHMENT", allowResubmission: true } });
      }
      const existingAtt = await tx.assignmentAttachment.findFirst({ where: { schoolId: school.id, assignmentId: existingHw.id } });
      if (!existingAtt) {
        const hwPdfBuf = buildMinimalPdf("Sunrise Public School - Linear Equations Worksheet");
        const hwAssetId = randomUUID();
        const storageKey = `private/schools/${school.id}/lms/worksheets/${hwAssetId}`;
        await writeFileSafe(resolveLmsPrivateStoragePath(getStorageRoot(), school.id, "worksheets", hwAssetId), hwPdfBuf);
        await tx.fileAsset.create({
          data: {
            id: hwAssetId,
            schoolId: school.id,
            branchId: branch.id,
            storageKey,
            originalFilename: "linear-equations-worksheet.pdf",
            mimeType: "application/pdf",
            sizeBytes: BigInt(hwPdfBuf.length),
            checksumSha256: createHash("sha256").update(hwPdfBuf).digest("hex"),
            visibility: "PRIVATE",
            category: "LMS",
            lifecycleStatus: "ACTIVE",
          },
        });
        await tx.assignmentAttachment.create({
          data: { id: randomUUID(), schoolId: school.id, assignmentId: existingHw.id, fileAssetId: hwAssetId, label: "Worksheet PDF" },
        });
      }

      let archivedSession = await tx.academicSession.findFirst({ where: { schoolId: school.id, code: "2025-26" } });
      if (!archivedSession) {
        archivedSession = await tx.academicSession.create({
          data: {
            id: randomUUID(),
            schoolId: school.id,
            code: "2025-26",
            name: "2025-2026",
            startDate: new Date("2025-04-01T00:00:00Z"),
            endDate: new Date("2026-03-31T00:00:00Z"),
            status: "ARCHIVED",
            isCurrent: false,
            isLocked: true,
          },
        });
      }
      const histEnr = await tx.studentEnrollment.findFirst({
        where: { schoolId: school.id, studentId: aarav.id, academicSessionId: archivedSession.id },
      });
      if (!histEnr) {
        await tx.studentEnrollment.create({
          data: {
            id: randomUUID(),
            schoolId: school.id,
            studentId: aarav.id,
            branchId: branch.id,
            academicSessionId: archivedSession.id,
            className: "Grade 7",
            sectionName: "A",
            rollNumber: "7A-01",
            enrollmentDate: new Date("2025-04-01T00:00:00Z"),
            status: "COMPLETED",
            createdByUserId: adminUser.id,
          },
        });
      }

      let sciSub = await tx.subject.findFirst({ where: { schoolId: school.id, code: "SCI" } });
      if (!sciSub) {
        sciSub = await tx.subject.create({
          data: {
            id: randomUUID(),
            schoolId: school.id,
            code: "SCI",
            name: "Science",
            shortName: "Sci",
            category: "CORE",
            colorHex: "#059669",
            hasTheory: true,
            hasPractical: true,
            isActive: true,
          },
        });
      }
      let engSub = await tx.subject.findFirst({ where: { schoolId: school.id, code: "ENG" } });
      if (!engSub) {
        engSub = await tx.subject.create({
          data: {
            id: randomUUID(),
            schoolId: school.id,
            code: "ENG",
            name: "English",
            shortName: "Eng",
            category: "LANGUAGE",
            colorHex: "#7C3AED",
            hasTheory: true,
            hasPractical: false,
            isActive: true,
          },
        });
      }
      for (const sub of [mathSub, sciSub, engSub]) {
        for (const [stId, enrId] of [[aarav.id, aaravEnr.id], [kabir.id, kabirEnr.id]] as const) {
          const ex = await tx.studentSubjectEnrollment.findFirst({
            where: { schoolId: school.id, studentId: stId, subjectId: sub.id, academicSessionId: session.id },
          });
          if (!ex) {
            await tx.studentSubjectEnrollment.create({
              data: {
                id: randomUUID(),
                schoolId: school.id,
                branchId: branch.id,
                academicSessionId: session.id,
                studentId: stId,
                studentEnrollmentId: enrId,
                subjectId: sub.id,
                enrollmentRole: "COMPULSORY",
                approvalStatus: "APPROVED",
              },
            });
          }
        }
      }

      let room1 = await tx.classroom.findFirst({ where: { schoolId: school.id, code: "B-204" } });
      if (!room1) {
        room1 = await tx.classroom.create({
          data: { id: randomUUID(), schoolId: school.id, branchId: branch.id, code: "B-204", name: "Room B-204", capacity: 42, isActive: true },
        });
      }
      let shift1 = await tx.schoolShift.findFirst({ where: { schoolId: school.id, branchId: branch.id, code: "MORNING" } });
      if (!shift1) {
        shift1 = await tx.schoolShift.create({
          data: {
            id: randomUUID(),
            schoolId: school.id,
            branchId: branch.id,
            code: "MORNING",
            name: "Morning Shift",
            startTime: "08:00",
            endTime: "14:00",
            startMinute: 480,
            endMinute: 840,
            isActive: true,
          },
        });
      }
      let pTemplate = await tx.periodTemplate.findFirst({ where: { schoolId: school.id, name: "Middle School Schedule" } });
      if (!pTemplate) {
        pTemplate = await tx.periodTemplate.create({
          data: {
            id: randomUUID(),
            schoolId: school.id,
            branchId: branch.id,
            academicSessionId: session.id,
            shiftId: shift1.id,
            name: "Middle School Schedule",
            applicableDays: [1, 2, 3, 4, 5, 6],
            isDefault: true,
            isActive: true,
          },
        });
        const slots = [
          { order: 1, code: "P1", label: "Period 1", type: "TEACHING" as const, s: "08:30", e: "09:15", sm: 510, em: 555, teach: true },
          { order: 2, code: "BRK", label: "Short Break", type: "SHORT_BREAK" as const, s: "09:15", e: "09:30", sm: 555, em: 570, teach: false },
          { order: 3, code: "P2", label: "Period 2", type: "TEACHING" as const, s: "09:30", e: "10:15", sm: 570, em: 615, teach: true },
          { order: 4, code: "P3", label: "Period 3", type: "TEACHING" as const, s: "10:15", e: "11:00", sm: 615, em: 660, teach: true },
        ];
        for (const sl of slots) {
          await tx.periodSlot.create({
            data: {
              id: randomUUID(),
              schoolId: school.id,
              templateId: pTemplate.id,
              periodOrder: sl.order,
              code: sl.code,
              label: sl.label,
              slotType: sl.type,
              isSchedulableTeaching: sl.teach,
              startTime: sl.s,
              endTime: sl.e,
              startMinute: sl.sm,
              endMinute: sl.em,
              durationMinutes: sl.em - sl.sm,
            },
          });
        }
      }
      const teachingSlots = await tx.periodSlot.findMany({
        where: { schoolId: school.id, templateId: pTemplate.id, slotType: "TEACHING" },
        orderBy: { periodOrder: "asc" },
      });
      let timetable = await tx.timetable.findFirst({ where: { schoolId: school.id, academicSessionId: session.id, branchId: branch.id } });
      if (!timetable) {
        const ttId = randomUUID();
        const verId = randomUUID();
        timetable = await tx.timetable.create({
          data: {
            id: ttId,
            schoolId: school.id,
            branchId: branch.id,
            academicSessionId: session.id,
            shiftId: shift1.id,
            code: "TT-2026-MAIN",
            name: "Main Campus Timetable 2026-27",
            effectiveFrom: new Date("2026-04-01T00:00:00Z"),
            effectiveTo: new Date("2027-03-31T00:00:00Z"),
            lifecycleStatus: "PUBLISHED",
            approvedByUserId: adminUser.id,
            approvedAt: now,
            createdByUserId: adminUser.id,
          },
        });
        await tx.timetableVersion.create({
          data: {
            id: verId,
            schoolId: school.id,
            timetableId: ttId,
            versionNumber: 1,
            status: "PUBLISHED",
            publishedAt: now,
            publishedByUserId: adminUser.id,
          },
        });
        await tx.timetable.update({ where: { id: ttId }, data: { publishedVersionId: verId } });

        const subsOrder = [mathSub.id, sciSub.id, engSub.id];
        for (let weekday = 1; weekday <= 6; weekday += 1) {
          for (let sIdx = 0; sIdx < teachingSlots.length; sIdx += 1) {
            const sl = teachingSlots[sIdx];
            const subId = subsOrder[(weekday + sIdx) % subsOrder.length];
            await tx.timetableEntry.create({
              data: {
                id: randomUUID(),
                schoolId: school.id,
                branchId: branch.id,
                academicSessionId: session.id,
                timetableId: ttId,
                versionId: verId,
                shiftId: shift1.id,
                periodTemplateId: pTemplate.id,
                periodSlotId: sl.id,
                weekday,
                startTime: sl.startTime,
                endTime: sl.endTime,
                startMinute: sl.startMinute,
                endMinute: sl.endMinute,
                academicClassId: class8.id,
                sectionId: section8A.id,
                subjectId: subId,
                primaryTeacherEmployeeId: teacherEmp.id,
                classroomId: room1.id,
                roomPolicy: "FIXED_HOMEROOM",
                activityType: "THEORY",
                effectiveFrom: new Date("2026-04-01T00:00:00Z"),
                effectiveTo: new Date("2027-03-31T00:00:00Z"),
              },
            });
          }
        }
      }

      // Syllabus + Chapters + Topics + Digital Lessons + Material + Quiz
      let syllabus = await tx.syllabus.findFirst({ where: { schoolId: school.id, code: "SYL-8-MATH" } });
      if (!syllabus) {
        const sylId = randomUUID();
        const verId = randomUUID();
        const ch1Id = randomUUID();
        const ch2Id = randomUUID();
        syllabus = await tx.syllabus.create({
          data: {
            id: sylId,
            schoolId: school.id,
            branchId: branch.id,
            academicSessionId: session.id,
            academicClassId: class8.id,
            subjectId: mathSub.id,
            code: "SYL-8-MATH",
            title: "Grade 8 Mathematics NCERT Aligned Syllabus",
            status: "PUBLISHED",
          },
        });
        await tx.syllabusVersion.create({
          data: { id: verId, schoolId: school.id, syllabusId: sylId, versionNumber: 1, isActive: true },
        });
        await tx.syllabusChapter.createMany({
          data: [
            { id: ch1Id, schoolId: school.id, syllabusVersionId: verId, chapterNumber: 1, title: "Linear Equations in One Variable", description: "Solving single-variable algebraic equations." },
            { id: ch2Id, schoolId: school.id, syllabusVersionId: verId, chapterNumber: 2, title: "Understanding Quadrilaterals", description: "Angle sum property and polygons." },
          ],
        });
        const t1Id = randomUUID();
        const t2Id = randomUUID();
        await tx.syllabusTopic.createMany({
          data: [
            { id: t1Id, schoolId: school.id, chapterId: ch1Id, topicOrder: 1, title: "Transposition Method" },
            { id: t2Id, schoolId: school.id, chapterId: ch1Id, topicOrder: 2, title: "Word Problems" },
            { id: randomUUID(), schoolId: school.id, chapterId: ch2Id, topicOrder: 1, title: "Convex Polygons" },
          ],
        });
        await tx.syllabusProgress.create({
          data: {
            id: randomUUID(),
            schoolId: school.id,
            chapterId: ch1Id,
            teacherEmpId: teacherEmp.id,
            status: "IN_PROGRESS",
            completedTopics: 1,
            totalTopics: 2,
            completionPctBps: 5000,
          },
        });

        const les1Id = randomUUID();
        const rev1Id = randomUUID();
        await tx.digitalLesson.create({
          data: {
            id: les1Id,
            schoolId: school.id,
            courseId: courseMath.id,
            chapterId: ch1Id,
            topicId: t1Id,
            code: "LES-8M-01",
            title: "Solving Linear Equations Step-by-Step",
            summary: "Balanced transformations and verification.",
            displayOrder: 1,
            status: "PUBLISHED",
            publishedAt: now,
            createdByUserId: teacherUser.id,
          },
        });
        await tx.lessonRevision.create({
          data: {
            id: rev1Id,
            schoolId: school.id,
            lessonId: les1Id,
            revisionNumber: 1,
            isApproved: true,
            authoredById: teacherUser.id,
            approvedById: adminUser.id,
            blocksJson: [
              { id: "b1", type: "HEADING", title: "Core Principle" },
              { id: "b2", type: "PARAGRAPH", body: "Always perform the same inverse operation on both sides of the equation to isolate the unknown variable." },
              { id: "b3", type: "CALLOUT", title: "Worked Example", body: "2x + 5 = 15 => 2x = 10 => x = 5." },
            ],
          },
        });
        await tx.digitalLesson.update({ where: { id: les1Id }, data: { publishedRevisionId: rev1Id } });

        await tx.digitalLesson.create({
          data: {
            id: randomUUID(),
            schoolId: school.id,
            courseId: courseMath.id,
            chapterId: ch2Id,
            code: "LES-8M-DRAFT",
            title: "Unpublished Draft Geometry Lesson",
            summary: "Draft only — must stay hidden from students.",
            displayOrder: 99,
            status: "DRAFT",
            createdByUserId: teacherUser.id,
          },
        });

        const matPdf = buildMinimalPdf("Sunrise Public School - Linear Equations Notes");
        const matAssetId = randomUUID();
        await writeFileSafe(resolveLmsPrivateStoragePath(getStorageRoot(), school.id, "notes", matAssetId), matPdf);
        await tx.fileAsset.create({
          data: {
            id: matAssetId,
            schoolId: school.id,
            branchId: branch.id,
            storageKey: `private/schools/${school.id}/lms/notes/${matAssetId}`,
            originalFilename: "linear-equations-notes.pdf",
            mimeType: "application/pdf",
            sizeBytes: BigInt(matPdf.length),
            checksumSha256: createHash("sha256").update(matPdf).digest("hex"),
            visibility: "PRIVATE",
            category: "LMS",
            lifecycleStatus: "ACTIVE",
          },
        });
        await tx.learningMaterial.create({
          data: {
            id: randomUUID(),
            schoolId: school.id,
            branchId: branch.id,
            classroomId: classroomMath.id,
            subjectId: mathSub.id,
            chapterId: ch1Id,
            materialKind: "NOTES_PDF",
            title: "Chapter 1 Formula & Summary Sheet",
            description: "Concise study handout for linear equations.",
            fileAssetId: matAssetId,
            status: "PUBLISHED",
            publishedAt: now,
            uploadedByEmpId: teacherEmp.id,
          },
        });

        const bank = await tx.questionBank.create({
          data: {
            id: randomUUID(),
            schoolId: school.id,
            academicClassId: class8.id,
            subjectId: mathSub.id,
            chapterId: ch1Id,
            code: "QB-8-MATH-CH1",
            title: "Linear Equations Question Bank",
            createdByUserId: teacherUser.id,
          },
        });
        const question = await tx.question.create({
          data: {
            id: randomUUID(),
            schoolId: school.id,
            bankId: bank.id,
            topicId: t1Id,
            questionType: "SINGLE_CHOICE_MCQ",
            difficulty: "EASY",
            createdByUserId: teacherUser.id,
          },
        });
        const qVer = await tx.questionVersion.create({
          data: {
            id: randomUUID(),
            schoolId: school.id,
            questionId: question.id,
            versionNumber: 1,
            promptText: "If 3x + 4 = 19, what is the value of x?",
            maxMarks: 10,
            correctAnswerJson: { optionCode: "A" },
            explanationText: "Subtract 4 from both sides: 3x = 15 => x = 5.",
            createdByUserId: teacherUser.id,
          },
        });
        await tx.questionOption.createMany({
          data: [
            { id: randomUUID(), schoolId: school.id, questionVersionId: qVer.id, optionCode: "A", optionText: "5", isCorrect: true, displayOrder: 1 },
            { id: randomUUID(), schoolId: school.id, questionVersionId: qVer.id, optionCode: "B", optionText: "4", isCorrect: false, displayOrder: 2 },
            { id: randomUUID(), schoolId: school.id, questionVersionId: qVer.id, optionCode: "C", optionText: "6", isCorrect: false, displayOrder: 3 },
          ],
        });
        const quizId = randomUUID();
        const quizVerId = randomUUID();
        await tx.quiz.create({
          data: {
            id: quizId,
            schoolId: school.id,
            branchId: branch.id,
            academicSessionId: session.id,
            classroomId: classroomMath.id,
            courseId: courseMath.id,
            academicClassId: class8.id,
            subjectId: mathSub.id,
            chapterId: ch1Id,
            code: "QZ-8-MATH-CH1",
            title: "Linear Equations Quick Check",
            instructions: "Select the best answer for each question.",
            quizType: "PRACTICE",
            durationMinutes: 15,
            maxMarks: 10,
            attemptLimit: 3,
            status: "PUBLISHED",
            createdByUserId: teacherUser.id,
          },
        });
        await tx.quizVersion.create({
          data: { id: quizVerId, schoolId: school.id, quizId, versionNumber: 1, totalMarks: 10 },
        });
        await tx.quiz.update({ where: { id: quizId }, data: { publishedVersionId: quizVerId } });
        await tx.quizQuestion.create({
          data: { id: randomUUID(), schoolId: school.id, quizVersionId: quizVerId, questionVersionId: qVer.id, displayOrder: 1, isRequired: true },
        });

        await tx.assignment.create({
          data: {
            id: randomUUID(),
            schoolId: school.id,
            branchId: branch.id,
            academicSessionId: session.id,
            classroomId: classroomMath.id,
            academicClassId: class8.id,
            subjectId: mathSub.id,
            createdByEmployeeId: teacherEmp.id,
            assignmentType: "HOMEWORK",
            isDailyHomework: false,
            title: "Unpublished Draft Algebra Quiz Sheet",
            instructions: "Internal draft",
            submissionMode: "TEXT",
            assignedDate: now,
            dueAt: new Date(now.getTime() + 5 * 24 * 3600 * 1000),
            status: "DRAFT",
          },
        });
      }

      for (const offset of [1, 2]) {
        const dt = new Date();
        dt.setUTCHours(0, 0, 0, 0);
        dt.setUTCDate(dt.getUTCDate() - offset);
        if (dt.getUTCDay() === 0) continue;
        let sess = await tx.studentAttendanceSession.findFirst({
          where: { schoolId: school.id, academicClassId: class8.id, sectionId: section8A.id, attendanceDate: dt },
        });
        if (!sess) {
          sess = await tx.studentAttendanceSession.create({
            data: {
              id: randomUUID(),
              schoolId: school.id,
              branchId: branch.id,
              academicSessionId: session.id,
              attendanceDate: dt,
              academicClassId: class8.id,
              sectionId: section8A.id,
              recordingMode: "DAILY",
              submissionState: "FINALIZED",
              totalEligible: 2,
              markedCount: 2,
              submittedByUserId: teacherUser.id,
              submittedAt: dt,
              finalizedByUserId: teacherUser.id,
              finalizedAt: dt,
            },
          });
        }
        const exStu = await tx.studentDailyAttendance.findFirst({
          where: { schoolId: school.id, studentId: aarav.id, attendanceDate: dt },
        });
        if (!exStu) {
          await tx.studentDailyAttendance.create({
            data: {
              id: randomUUID(),
              schoolId: school.id,
              sessionId: sess.id,
              branchId: branch.id,
              academicSessionId: session.id,
              studentId: aarav.id,
              studentEnrollmentId: aaravEnr.id,
              attendanceDate: dt,
              status: offset === 2 ? "LATE" : "PRESENT",
              isLate: offset === 2,
              lateMinutes: offset === 2 ? 12 : 0,
              source: "MANUAL_TEACHER",
              markedByUserId: teacherUser.id,
            },
          });
        }
      }

      // Examinations: Published Result + Report Card, Upcoming Scheduled + Admit Card, Unpublished Result
      let examTerm = await tx.academicTerm.findFirst({ where: { schoolId: school.id, academicSessionId: session.id, code: "TERM-1" } });
      if (!examTerm) {
        examTerm = await tx.academicTerm.create({
          data: {
            id: randomUUID(),
            schoolId: school.id,
            academicSessionId: session.id,
            code: "TERM-1",
            name: "Term 1",
            startDate: new Date("2026-04-01T00:00:00Z"),
            endDate: new Date("2026-10-31T00:00:00Z"),
            displayOrder: 1,
          },
        });
      }
      let examType = await tx.examinationType.findFirst({ where: { schoolId: school.id, code: "UT" } });
      if (!examType) {
        examType = await tx.examinationType.create({
          data: { id: randomUUID(), schoolId: school.id, code: "UT", name: "Unit Assessment" },
        });
      }
      let rcTemplate = await tx.reportCardTemplate.findFirst({ where: { schoolId: school.id, templateKey: "STD-2026" } });
      if (!rcTemplate) {
        rcTemplate = await tx.reportCardTemplate.create({
          data: { id: randomUUID(), schoolId: school.id, templateKey: "STD-2026", name: "Standard Academic Report Card" },
        });
      }

      const existingPubExam = await tx.examination.findFirst({ where: { schoolId: school.id, code: "UT-2-2026" } });
      if (!existingPubExam) {
        const pubExamId = randomUUID();
        await tx.examination.create({
          data: {
            id: pubExamId,
            schoolId: school.id,
            branchId: branch.id,
            academicSessionId: session.id,
            termId: examTerm.id,
            examTypeId: examType.id,
            code: "UT-2-2026",
            name: "Mid-Term Unit Assessment 2026",
            startDate: new Date("2026-10-10T00:00:00Z"),
            endDate: new Date("2026-10-16T00:00:00Z"),
            status: "RESULT_PUBLISHED",
            rankingEnabled: false,
            instructions: "Compulsory summative term evaluation.",
            createdByUserId: adminUser.id,
          },
        });
        await tx.examinationClass.create({ data: { id: randomUUID(), schoolId: school.id, examinationId: pubExamId, academicClassId: class8.id } });
        const exSubMath = randomUUID();
        const exSubSci = randomUUID();
        await tx.examinationSubject.createMany({
          data: [
            { id: exSubMath, schoolId: school.id, examinationId: pubExamId, academicClassId: class8.id, subjectId: mathSub.id, maxMarks: 100, passingMarks: 35, displayOrder: 1 },
            { id: exSubSci, schoolId: school.id, examinationId: pubExamId, academicClassId: class8.id, subjectId: sciSub.id, maxMarks: 100, passingMarks: 35, displayOrder: 2 },
          ],
        });
        const calcRun = await tx.resultCalculationRun.create({
          data: {
            id: randomUUID(),
            schoolId: school.id,
            examinationId: pubExamId,
            runNumber: 1,
            status: "COMPLETED",
            idempotencyKey: "seed-calc-ut2-2026",
            inputSnapshotHash: sha256Hex("seed-calc-ut2-2026"),
            triggeredByUserId: adminUser.id,
            startedAt: now,
            completedAt: now,
          },
        });
        const rvId = randomUUID();
        await tx.resultVersion.create({
          data: {
            id: rvId,
            schoolId: school.id,
            examinationId: pubExamId,
            calculationRunId: calcRun.id,
            versionNumber: 1,
            versionHash: sha256Hex("seed-rv-ut2-2026"),
            status: "PUBLISHED",
            isPublished: true,
          },
        });
        const resId = randomUUID();
        await tx.studentExaminationResult.create({
          data: {
            id: resId,
            schoolId: school.id,
            academicSessionId: session.id,
            branchId: branch.id,
            examinationId: pubExamId,
            resultVersionId: rvId,
            studentId: aarav.id,
            studentEnrollmentId: aaravEnr.id,
            academicClassId: class8.id,
            obtainedMarksTotal: 178,
            maxMarksTotal: 200,
            percentage: 89.0,
            overallGrade: "A",
            status: "PASS",
            isPublished: true,
          },
        });
        await tx.studentSubjectResult.createMany({
          data: [
            { id: randomUUID(), schoolId: school.id, studentResultId: resId, examinationSubjectId: exSubMath, studentId: aarav.id, subjectId: mathSub.id, obtainedMarks: 92, maxMarks: 100, percentage: 92, grade: "A+", status: "PASS", isMissingAssessment: false },
            { id: randomUUID(), schoolId: school.id, studentResultId: resId, examinationSubjectId: exSubSci, studentId: aarav.id, subjectId: sciSub.id, obtainedMarks: 86, maxMarks: 100, percentage: 86, grade: "A", status: "PASS", isMissingAssessment: false },
          ],
        });
        await tx.studentAssessmentRemark.create({
          data: {
            id: randomUUID(),
            schoolId: school.id,
            examinationId: pubExamId,
            studentId: aarav.id,
            remarkRole: "CLASS_TEACHER",
            remarkText: "Strong analytical reasoning in algebraic problem-solving.",
            status: "APPROVED",
            authoredByEmpId: teacherEmp.id,
            approvedByUserId: adminUser.id,
            approvedAt: now,
          },
        });
        const rcPdf = buildMinimalPdf("Sunrise Public School Official Report Card - Aarav Sharma (89.0%)");
        const rcFileId = randomUUID();
        const rcKey = `schools/${school.id}/private/examinations/report-cards/${rcFileId}`;
        await writeFileSafe(resolveExaminationsPrivateStoragePath(getStorageRoot(), school.id, "report-cards", rcFileId), rcPdf);
        await tx.reportCard.create({
          data: {
            id: randomUUID(),
            schoolId: school.id,
            academicSessionId: session.id,
            branchId: branch.id,
            examinationId: pubExamId,
            resultVersionId: rvId,
            studentResultId: resId,
            templateId: rcTemplate.id,
            studentId: aarav.id,
            studentEnrollmentId: aaravEnr.id,
            reportCardNumber: "RC-SPS-2026-001",
            snapshotData: { studentName: "Aarav Sharma", percentage: 89.0 },
            snapshotHash: sha256Hex("RC-SPS-2026-001"),
            qrVerifyHash: sha256Hex("qr-RC-SPS-2026-001"),
            storageKey: rcKey,
            issuedAt: now,
          },
        });

        const kabirResId = randomUUID();
        await tx.studentExaminationResult.create({
          data: {
            id: kabirResId,
            schoolId: school.id,
            academicSessionId: session.id,
            branchId: branch.id,
            examinationId: pubExamId,
            resultVersionId: rvId,
            studentId: kabir.id,
            studentEnrollmentId: kabirEnr.id,
            academicClassId: class8.id,
            obtainedMarksTotal: 150,
            maxMarksTotal: 200,
            percentage: 75.0,
            overallGrade: "B+",
            status: "PASS",
            isPublished: true,
          },
        });
        const kabirRcPdf = buildMinimalPdf("Report Card - Kabir Malhotra");
        const kabirRcFileId = randomUUID();
        const kabirRcKey = `schools/${school.id}/private/examinations/report-cards/${kabirRcFileId}`;
        await writeFileSafe(resolveExaminationsPrivateStoragePath(getStorageRoot(), school.id, "report-cards", kabirRcFileId), kabirRcPdf);
        await tx.reportCard.create({
          data: {
            id: randomUUID(),
            schoolId: school.id,
            academicSessionId: session.id,
            branchId: branch.id,
            examinationId: pubExamId,
            resultVersionId: rvId,
            studentResultId: kabirResId,
            templateId: rcTemplate.id,
            studentId: kabir.id,
            studentEnrollmentId: kabirEnr.id,
            reportCardNumber: "RC-SPS-2026-003",
            snapshotData: { studentName: "Kabir Malhotra", percentage: 75.0 },
            snapshotHash: sha256Hex("RC-SPS-2026-003"),
            qrVerifyHash: sha256Hex("qr-RC-SPS-2026-003"),
            storageKey: kabirRcKey,
            issuedAt: now,
          },
        });
      }

      const existingUpExam = await tx.examination.findFirst({ where: { schoolId: school.id, code: "UT-3-2026" } });
      if (!existingUpExam) {
        const upExamId = randomUUID();
        const start = new Date(now.getTime() + 3 * 24 * 3600 * 1000);
        const end = new Date(now.getTime() + 8 * 24 * 3600 * 1000);
        await tx.examination.create({
          data: {
            id: upExamId,
            schoolId: school.id,
            branchId: branch.id,
            academicSessionId: session.id,
            termId: examTerm.id,
            examTypeId: examType.id,
            code: "UT-3-2026",
            name: "Pre-Annual Assessment 2026",
            startDate: start,
            endDate: end,
            status: "SCHEDULE_PUBLISHED",
            rankingEnabled: false,
            instructions: "Bring your school ID card and geometry box.",
            createdByUserId: adminUser.id,
          },
        });
        await tx.examinationClass.create({ data: { id: randomUUID(), schoolId: school.id, examinationId: upExamId, academicClassId: class8.id } });
        const exSubM = randomUUID();
        await tx.examinationSubject.create({
          data: { id: exSubM, schoolId: school.id, examinationId: upExamId, academicClassId: class8.id, subjectId: mathSub.id, maxMarks: 100, passingMarks: 35, displayOrder: 1 },
        });
        const svId = randomUUID();
        await tx.examinationScheduleVersion.create({
          data: { id: svId, schoolId: school.id, examinationId: upExamId, versionNumber: 1, status: "PUBLISHED", publishedAt: now, publishedByUserId: adminUser.id },
        });
        let examRoom = await tx.examinationRoom.findFirst({ where: { schoolId: school.id, branchId: branch.id, classroomId: room1.id } });
        if (!examRoom) {
          examRoom = await tx.examinationRoom.create({
            data: { id: randomUUID(), schoolId: school.id, branchId: branch.id, classroomId: room1.id, examCapacity: 30 },
          });
        }
        await tx.examinationSchedule.create({
          data: {
            id: randomUUID(),
            schoolId: school.id,
            branchId: branch.id,
            examinationId: upExamId,
            scheduleVersionId: svId,
            examinationSubjectId: exSubM,
            academicClassId: class8.id,
            classSectionId: section8A.id,
            subjectId: mathSub.id,
            examinationRoomId: examRoom.id,
            examDate: new Date(now.getTime() + 4 * 24 * 3600 * 1000),
            startMinute: 540,
            endMinute: 660,
            durationMinutes: 120,
            sessionSlot: "MORNING",
            instructions: "Report 15 minutes early.",
          },
        });
        const candidate = await tx.examinationCandidate.create({
          data: {
            id: randomUUID(),
            schoolId: school.id,
            examinationId: upExamId,
            studentId: aarav.id,
            studentEnrollmentId: aaravEnr.id,
            examRollNumber: "EX8A-01",
          },
        });
        await tx.examinationEligibility.create({
          data: { id: randomUUID(), schoolId: school.id, examinationId: upExamId, studentId: aarav.id, studentEnrollmentId: aaravEnr.id, eligible: true, attendancePctBps: 9400 },
        });
        await tx.examinationSeat.create({
          data: { id: randomUUID(), schoolId: school.id, examinationId: upExamId, roomId: examRoom.id, candidateId: candidate.id, studentId: aarav.id, rowIndex: 1, colIndex: 1, seatCode: "S-8A-01" },
        });
        const admPdf = buildMinimalPdf("Admit Card ADM-SPS-2026-001 - Aarav Sharma");
        const admFileId = randomUUID();
        const admKey = `schools/${school.id}/private/examinations/admit-cards/${admFileId}`;
        await writeFileSafe(resolveExaminationsPrivateStoragePath(getStorageRoot(), school.id, "admit-cards", admFileId), admPdf);
        await tx.examinationAdmitCard.create({
          data: {
            id: randomUUID(),
            schoolId: school.id,
            branchId: branch.id,
            examinationId: upExamId,
            candidateId: candidate.id,
            studentId: aarav.id,
            cardNumber: "ADM-SPS-2026-001",
            qrVerifyHash: sha256Hex("ADM-SPS-2026-001"),
            snapshotData: { studentName: "Aarav Sharma", cardNumber: "ADM-SPS-2026-001" },
            storageKey: admKey,
            issuedAt: now,
          },
        });

        const calcRun2 = await tx.resultCalculationRun.create({
          data: {
            id: randomUUID(),
            schoolId: school.id,
            examinationId: upExamId,
            runNumber: 1,
            status: "COMPLETED",
            idempotencyKey: "seed-calc-ut3-unpub",
            inputSnapshotHash: sha256Hex("seed-calc-ut3-unpub"),
            triggeredByUserId: adminUser.id,
          },
        });
        const unpubRvId = randomUUID();
        await tx.resultVersion.create({
          data: {
            id: unpubRvId,
            schoolId: school.id,
            examinationId: upExamId,
            calculationRunId: calcRun2.id,
            versionNumber: 1,
            versionHash: sha256Hex("seed-rv-ut3-unpub"),
            status: "CALCULATED",
            isPublished: false,
          },
        });
        await tx.studentExaminationResult.create({
          data: {
            id: randomUUID(),
            schoolId: school.id,
            academicSessionId: session.id,
            branchId: branch.id,
            examinationId: upExamId,
            resultVersionId: unpubRvId,
            studentId: aarav.id,
            studentEnrollmentId: aaravEnr.id,
            academicClassId: class8.id,
            obtainedMarksTotal: 95,
            maxMarksTotal: 100,
            percentage: 95.0,
            overallGrade: "A+",
            status: "PASS",
            isPublished: false,
          },
        });
      }

      const existingIdCard = await tx.studentIdentityCard.findFirst({ where: { schoolId: school.id, studentId: aarav.id, status: "ACTIVE" } });
      if (!existingIdCard) {
        const tmpl = await tx.identityCardTemplate.create({
          data: {
            id: randomUUID(),
            schoolId: school.id,
            name: "Standard Portrait Student Card",
            orientation: "PORTRAIT",
            isDefault: true,
            config: { primaryColorHex: "#1D4ED8", accentColorHex: "#0F172A", headerText: "Sunrise Public School · Student ID", footerText: "Return to School Office if found." },
          },
        });
        const idCardPdf = buildMinimalPdf("Sunrise Public School Student ID - Aarav Sharma (SPS-STU-001)");
        const idCardAssetId = randomUUID();
        const storageKey = `private/schools/${school.id}/students/${aarav.id}/id-cards/${idCardAssetId}`;
        await writeFileSafe(resolveStudentPrivateStoragePath(getStorageRoot(), school.id, aarav.id, "id-cards", idCardAssetId), idCardPdf);
        await tx.fileAsset.create({
          data: {
            id: idCardAssetId,
            schoolId: school.id,
            branchId: branch.id,
            storageKey,
            originalFilename: "aarav-sharma-id-card.pdf",
            mimeType: "application/pdf",
            sizeBytes: BigInt(idCardPdf.length),
            checksumSha256: createHash("sha256").update(idCardPdf).digest("hex"),
            visibility: "PRIVATE",
            category: "STUDENTS",
            lifecycleStatus: "ACTIVE",
          },
        });
        await tx.studentIdentityCard.create({
          data: {
            id: randomUUID(),
            schoolId: school.id,
            studentId: aarav.id,
            templateId: tmpl.id,
            cardNumber: "ID-SPS-2026-001",
            qrReferenceCode: "SPS-DEMO-001:SPS-STU-001:ACTIVE",
            qrTokenHash: sha256Hex("ID-SPS-2026-001"),
            status: "ACTIVE",
            issuedAt: now,
            expiresAt: new Date("2027-03-31T00:00:00Z"),
            pdfFileAssetId: idCardAssetId,
            issuedByUserId: adminUser.id,
          },
        });
      }

      const existingCert = await tx.studentCertificate.findFirst({ where: { schoolId: school.id, studentId: aarav.id, status: "ISSUED" } });
      if (!existingCert) {
        const certPdf = buildMinimalPdf("Bonafide Certificate - Aarav Sharma (Grade 8-A)");
        const certAssetId = randomUUID();
        const certKey = `private/schools/${school.id}/students/${aarav.id}/certificates/${certAssetId}`;
        await writeFileSafe(resolveStudentPrivateStoragePath(getStorageRoot(), school.id, aarav.id, "certificates", certAssetId), certPdf);
        await tx.fileAsset.create({
          data: {
            id: certAssetId,
            schoolId: school.id,
            branchId: branch.id,
            storageKey: certKey,
            originalFilename: "bonafide-certificate-sps-stu-001.pdf",
            mimeType: "application/pdf",
            sizeBytes: BigInt(certPdf.length),
            checksumSha256: createHash("sha256").update(certPdf).digest("hex"),
            visibility: "PRIVATE",
            category: "CERTIFICATES",
            lifecycleStatus: "ACTIVE",
          },
        });
        await tx.studentCertificate.create({
          data: {
            id: randomUUID(),
            schoolId: school.id,
            studentId: aarav.id,
            certificateNumber: "CERT-SPS-2026-001",
            certificateType: "BONAFIDE",
            status: "ISSUED",
            signatoryName: "Dr. Meera Nair",
            signatoryTitle: "Principal",
            issuedDate: now,
            issuedSnapshot: { studentName: "Aarav Sharma", admissionNumber: "SPS-STU-001", className: "Grade 8", sectionName: "A" },
            pdfFileAssetId: certAssetId,
            issuedByUserId: adminUser.id,
          },
        });

        const kabirCertPdf = buildMinimalPdf("Bonafide Certificate - Kabir Malhotra");
        const kabirCertAssetId = randomUUID();
        const kabirKey = `private/schools/${school.id}/students/${kabir.id}/certificates/${kabirCertAssetId}`;
        await writeFileSafe(resolveStudentPrivateStoragePath(getStorageRoot(), school.id, kabir.id, "certificates", kabirCertAssetId), kabirCertPdf);
        await tx.fileAsset.create({
          data: {
            id: kabirCertAssetId,
            schoolId: school.id,
            branchId: branch.id,
            storageKey: kabirKey,
            originalFilename: "bonafide-certificate-kabir.pdf",
            mimeType: "application/pdf",
            sizeBytes: BigInt(kabirCertPdf.length),
            checksumSha256: createHash("sha256").update(kabirCertPdf).digest("hex"),
            visibility: "PRIVATE",
            category: "CERTIFICATES",
            lifecycleStatus: "ACTIVE",
          },
        });
        await tx.studentCertificate.create({
          data: {
            id: randomUUID(),
            schoolId: school.id,
            studentId: kabir.id,
            certificateNumber: "CERT-SPS-2026-003",
            certificateType: "BONAFIDE",
            status: "ISSUED",
            signatoryName: "Dr. Meera Nair",
            signatoryTitle: "Principal",
            issuedDate: now,
            issuedSnapshot: { studentName: "Kabir Malhotra", admissionNumber: "SPS-STU-003", className: "Grade 8", sectionName: "A" },
            pdfFileAssetId: kabirCertAssetId,
            issuedByUserId: adminUser.id,
          },
        });
      }

      let lib = await tx.library.findFirst({ where: { schoolId: school.id } });
      if (!lib) {
        lib = await tx.library.create({
          data: { id: randomUUID(), schoolId: school.id, branchId: branch.id, code: "LIB-MAIN", name: "Sunrise Central Library", isActive: true },
        });
        await tx.libraryPolicy.create({
          data: {
            id: randomUUID(),
            schoolId: school.id,
            libraryId: lib.id,
            memberType: "STUDENT",
            maxLoans: 3,
            loanDays: 14,
            maxRenewals: 2,
            fineMinorPerDay: BigInt(500),
            fineCurrencyCode: "INR",
            isActive: true,
          },
        });
        const mem1 = await tx.libraryMember.create({
          data: {
            id: randomUUID(),
            schoolId: school.id,
            libraryId: lib.id,
            memberType: "STUDENT",
            studentId: aarav.id,
            membershipNo: "LIB-MEM-001",
            validFrom: new Date("2026-04-01T00:00:00Z"),
            status: "ACTIVE",
          },
        });
        const t1 = await tx.libraryBookTitle.create({
          data: { id: randomUUID(), schoolId: school.id, title: "Concepts of Physics - Foundations", description: "Foundational mechanics & optics reading.", language: "en" },
        });
        const e1 = await tx.libraryBookEdition.create({
          data: { id: randomUUID(), schoolId: school.id, titleId: t1.id, editionLabel: "2025 Edition", isbn13: "9780000000011" },
        });
        const c1 = await tx.libraryBookCopy.create({
          data: { id: randomUUID(), schoolId: school.id, libraryId: lib.id, editionId: e1.id, accessionNumber: "ACC-SPS-001", barcode: "BK-SPS-001", status: "ON_LOAN" },
        });
        await tx.libraryLoan.create({
          data: {
            id: randomUUID(),
            schoolId: school.id,
            libraryId: lib.id,
            memberId: mem1.id,
            copyId: c1.id,
            issueIdempotencyKey: "seed-loan-sps-001",
            status: "ACTIVE",
            issuedAt: new Date(now.getTime() - 3 * 24 * 3600 * 1000),
            dueAt: new Date(now.getTime() + 11 * 24 * 3600 * 1000),
            createdByUserId: adminUser.id,
          },
        });
        const t2 = await tx.libraryBookTitle.create({
          data: { id: randomUUID(), schoolId: school.id, title: "Mathematics Olympiad Problem Compendium", description: "Curated problem sets for Grade 8 learners.", language: "en" },
        });
        const e2 = await tx.libraryBookEdition.create({
          data: { id: randomUUID(), schoolId: school.id, titleId: t2.id, editionLabel: "1st Edition", isbn13: "9780000000028" },
        });
        await tx.libraryBookCopy.create({
          data: { id: randomUUID(), schoolId: school.id, libraryId: lib.id, editionId: e2.id, accessionNumber: "ACC-SPS-002", barcode: "BK-SPS-002", status: "AVAILABLE" },
        });
      }

      const existingAlloc = await tx.studentTransportAllocation.findFirst({ where: { schoolId: school.id, studentId: aarav.id } });
      if (!existingAlloc) {
        const veh = await tx.transportVehicle.create({
          data: {
            id: randomUUID(),
            schoolId: school.id,
            branchId: branch.id,
            vehicleNo: "BUS-04",
            registrationNo: "DL-01-SC-4014",
            name: "Sunrise Bus 04",
            vehicleType: "BUS",
            passengerCapacity: 40,
            fuelType: "DIESEL",
            status: "ASSIGNED",
          },
        });
        const route = await tx.transportRoute.create({
          data: {
            id: randomUUID(),
            schoolId: school.id,
            branchId: branch.id,
            code: "RT-04",
            name: "Route 4 - Vasant Kunj Express",
            vehicleId: veh.id,
            version: 1,
            serviceDays: [1, 2, 3, 4, 5, 6],
            effectiveFrom: new Date("2026-04-01T00:00:00Z"),
            isActive: true,
          },
        });
        const stop = await tx.transportStop.create({
          data: { id: randomUUID(), schoolId: school.id, branchId: branch.id, code: "STP-GK2", name: "Sector B Gate 2" },
        });
        const routeStop = await tx.transportRouteStop.create({
          data: { id: randomUUID(), schoolId: school.id, routeId: route.id, stopId: stop.id, stopOrder: 1, pickupTime: "07:40", dropTime: "14:25" },
        });
        await tx.studentTransportAllocation.create({
          data: {
            id: randomUUID(),
            schoolId: school.id,
            branchId: branch.id,
            studentId: aarav.id,
            academicSessionId: session.id,
            routeId: route.id,
            pickupRouteStopId: routeStop.id,
            dropRouteStopId: routeStop.id,
            serviceMode: "BOTH",
            effectiveFrom: new Date("2026-04-01T00:00:00Z"),
            idempotencyKey: "seed-transport-sps-stu-001",
            status: "ACTIVE",
            createdByUserId: adminUser.id,
          },
        });
        await tx.transportTrip.create({
          data: {
            id: randomUUID(),
            schoolId: school.id,
            branchId: branch.id,
            routeId: route.id,
            vehicleId: veh.id,
            tripDate: now,
            direction: "PICKUP",
            scheduledDepartAt: new Date(now.getTime() - 2 * 3600 * 1000),
            status: "COMPLETED",
            idempotencyKey: "seed-trip-sps-001",
            createdByUserId: adminUser.id,
          },
        });
      }

      const existingAckNotice = await tx.schoolAnnouncement.findFirst({ where: { schoolId: school.id, title: "Winter Term PTM & Exam Instructions" } });
      if (!existingAckNotice) {
        const annId = randomUUID();
        await tx.schoolAnnouncement.create({
          data: {
            id: annId,
            schoolId: school.id,
            branchId: branch.id,
            academicSessionId: session.id,
            title: "Winter Term PTM & Exam Instructions",
            content: "Students must download their Pre-Annual Assessment admit card and bring their Digital/Physical ID card.",
            priority: "NORMAL",
            requiresAck: true,
            status: "PUBLISHED",
            publishedAt: now,
            createdByUserId: adminUser.id,
          },
        });
        await tx.announcementAudience.create({
          data: { id: randomUUID(), schoolId: school.id, announcementId: annId, audienceKind: "CLASS", targetId: class8.id },
        });
      }
      const existingEvent = await tx.schoolEvent.findFirst({ where: { schoolId: school.id, slug: "annual-science-exhibition-2026" } });
      if (!existingEvent) {
        await tx.schoolEvent.create({
          data: {
            id: randomUUID(),
            schoolId: school.id,
            branchId: branch.id,
            slug: "annual-science-exhibition-2026",
            title: "Annual STEM & Science Exhibition",
            summary: "Grade 6 to 10 project showcase in the Main Auditorium.",
            description: { text: "All Grade 8 students participate in Physics, Chemistry, and Mathematics demonstrations." },
            category: "ACADEMIC",
            venue: "Main Auditorium",
            startAt: new Date(now.getTime() + 10 * 24 * 3600 * 1000),
            endAt: new Date(now.getTime() + 10 * 24 * 3600 * 1000 + 4 * 3600 * 1000),
            status: "APPROVED",
            featured: true,
          },
        });
      }
    });

    upsertEnvKeys(demoCredsPath, {
      SUNRISE_STUDENT_B_EMAIL: student2Email,
      SUNRISE_STUDENT_B_USERNAME: "student2",
      SUNRISE_STUDENT_B_PASSWORD: student2Pass,
    });

    console.log(JSON.stringify({ ok: true, schoolCode: school.schoolCode, phase: 4, studentPrimary: "SPS-STU-001", studentSecondary: "SPS-STU-003" }));
  } finally {
    await Promise.all([
      authPrisma.$disconnect().catch(() => undefined),
      appPrisma.$disconnect().catch(() => undefined),
      authPool.end().catch(() => undefined),
      appPool.end().catch(() => undefined),
    ]);
  }
}

main().catch((err) => {
  console.error("Phase 4 student seed failed:", err instanceof Error ? err.message : err);
  process.exit(1);
});
