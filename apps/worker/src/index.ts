import "dotenv/config";
import { deliverPartnerReminders } from "./partner-reminders";
import Redis from "ioredis";
import { z } from "zod";
import { spawn } from "node:child_process";
import { createHash, randomUUID } from "node:crypto";
import { schoolAppConfigSchema } from "@arclivo/app-generator/configuration";
import { computeConfigurationSnapshotHash } from "@arclivo/app-generator/repositories";
import { sanitizeBuildLogMessage } from "@arclivo/app-generator/builds";
import { readFile, stat } from "node:fs/promises";
import path from "node:path";
import { Queue, Worker, type Job } from "bullmq";
import { getPrismaClient } from "@arclivo/database/client";
import { withTenantTransaction } from "@arclivo/database/tenant";
import { ACADEMICS_QUEUE_NAME, executeAcademicsBackgroundJob } from "@arclivo/academics/jobs";
import { ANALYTICS_QUEUE_NAME, executeAnalyticsBackgroundJob } from "@arclivo/analytics/jobs";
import { ATTENDANCE_QUEUE_NAME, executeAttendanceBackgroundJob } from "@arclivo/attendance/jobs";
import {
  AUTOMATION_QUEUE_NAME,
  executeAutomationBackgroundJob,
} from "@arclivo/automation/jobs";
import { CMS_QUEUE_NAME, executeCmsBackgroundJob } from "@arclivo/cms/jobs";
import {
  COMMUNICATION_QUEUE_NAME,
  executeCommunicationBackgroundJob,
} from "@arclivo/communication/jobs";
import { EXAMINATIONS_QUEUE_NAME, executeExaminationsBackgroundJob } from "@arclivo/examinations/jobs";
import { FINANCE_QUEUE_NAME, executeFinanceBackgroundJob } from "@arclivo/finance/jobs";
import { HRMS_QUEUE_NAME, executeHrmsBackgroundJob } from "@arclivo/hrms/jobs";
import { LMS_QUEUE_NAME, executeLmsBackgroundJob } from "@arclivo/lms/jobs";
import { PAYROLL_QUEUE_NAME, executePayrollBackgroundJob } from "@arclivo/payroll/jobs";
import { STUDENT_QUEUE_NAME, executeStudentBackgroundJob } from "@arclivo/students/jobs";
import {
  cleanupExpiredHistoricalArtifacts,
  dispatchQueuedSchoolRollouts,
  publishScheduledSchoolReleases,
  verifyPublishedAndroidArtifacts,
} from "./mobile-release-jobs";
import {
  WEBSITE_PUBLICATION_QUEUE_NAME,
  executeWebsitePublicationJob,
} from "@arclivo/website-builder/jobs";

const workerEnvironment = z.object({
  REDIS_URL: z.url().refine((value) => value.startsWith("redis://") || value.startsWith("rediss://")),
});

const { REDIS_URL } = workerEnvironment.parse(process.env);
const connection = new Redis(REDIS_URL, {
  lazyConnect: true,
  connectTimeout: 5000,
  maxRetriesPerRequest: null,
});

connection.on("error", () => {
  console.error("Worker Redis connection reported an error.");
});

async function runWorkerRuntime() {
  await connection.connect();
  await connection.ping();
  const billingQueue = new Queue("arclivo-billing", { connection });
  const partnerFinancialQueue = new Queue("arclivo-partner-financial", { connection });
  const companyFinanceQueue = new Queue("arclivo-company-finance", { connection });
  const domainQueue = new Queue("arclivo-domains", { connection });
  const supportQueue = new Queue("arclivo-support", { connection });
  const cmsQueue = new Queue(CMS_QUEUE_NAME, { connection });
  const websiteQueue = new Queue(WEBSITE_PUBLICATION_QUEUE_NAME, { connection });
  const studentQueue = new Queue(STUDENT_QUEUE_NAME, { connection });
  const hrmsQueue = new Queue(HRMS_QUEUE_NAME, { connection });
  const academicsQueue = new Queue(ACADEMICS_QUEUE_NAME, { connection });
  const attendanceQueue = new Queue(ATTENDANCE_QUEUE_NAME, { connection });
  const financeQueue = new Queue(FINANCE_QUEUE_NAME, { connection });
  const payrollQueue = new Queue(PAYROLL_QUEUE_NAME, { connection });
  const examinationsQueue = new Queue(EXAMINATIONS_QUEUE_NAME, { connection });
  const lmsQueue = new Queue(LMS_QUEUE_NAME, { connection });
  const communicationQueue = new Queue(COMMUNICATION_QUEUE_NAME, { connection });
  const automationQueue = new Queue(AUTOMATION_QUEUE_NAME, { connection });
  const analyticsQueue = new Queue(ANALYTICS_QUEUE_NAME, { connection });
  const mobileBuildQueue = new Queue("arclivo-mobile-app-builds", { connection });
  await billingQueue.waitUntilReady();
  await partnerFinancialQueue.waitUntilReady();
  await companyFinanceQueue.waitUntilReady();
  await domainQueue.waitUntilReady();
  await supportQueue.waitUntilReady();
  await supportQueue.upsertJobScheduler("visitor-support-maintenance", { every: 3_600_000 }, {
    name: "support.visitor-maintenance", data: {},
    opts: { attempts: 3, backoff: { type: "exponential", delay: 30_000 }, removeOnComplete: 48, removeOnFail: 100 },
  });
  const [supportJobFunctions] = await getPrismaClient().$queryRaw<Array<{ slaProcessor: string | null; announcementPublisher: string | null }>>`
    SELECT to_regprocedure('public.evaluate_due_support_slas(timestamp with time zone)')::text AS "slaProcessor",
      to_regprocedure('public.publish_due_platform_announcements(timestamp with time zone)')::text AS "announcementPublisher"`;
  if (supportJobFunctions?.slaProcessor && supportJobFunctions.announcementPublisher) {
    await supportQueue.upsertJobScheduler("support-evaluate-sla", { every: 60_000 }, {
      name: "support.evaluate-sla", data: {},
      opts: { attempts: 4, backoff: { type: "exponential", delay: 15_000 }, removeOnComplete: 2_000, removeOnFail: 5_000 },
    });
    await supportQueue.upsertJobScheduler("support-publish-announcements", { every: 60_000 }, {
      name: "announcements.publish-scheduled", data: {},
      opts: { attempts: 4, backoff: { type: "exponential", delay: 15_000 }, removeOnComplete: 2_000, removeOnFail: 5_000 },
    });
  } else {
    console.error("Support background schedules are disabled until the support background job migration is applied.");
  }
  await cmsQueue.waitUntilReady();
  await websiteQueue.waitUntilReady();
  await studentQueue.waitUntilReady();
  await hrmsQueue.waitUntilReady();
  await academicsQueue.waitUntilReady();
  await attendanceQueue.waitUntilReady();
  await financeQueue.waitUntilReady();
  await payrollQueue.waitUntilReady();
  await examinationsQueue.waitUntilReady();
  await lmsQueue.waitUntilReady();
  await communicationQueue.waitUntilReady();
  await automationQueue.waitUntilReady();
  await analyticsQueue.waitUntilReady();
  await mobileBuildQueue.waitUntilReady();
  const releaseQueue = new Queue("arclivo-mobile-app-releases", { connection });
  await releaseQueue.upsertJobScheduler("reconcile-school-app-releases", { every: 60_000 }, { name: "mobile-app.reconcile-releases", data: {} });
  await releaseQueue.upsertJobScheduler("maintain-school-app-artifacts", { every: 21_600_000 }, { name: "mobile-app.maintain-artifacts", data: {} });
  const releaseWorker = new Worker("arclivo-mobile-app-releases", async (job: Job) => {
    if (job.name === "mobile-app.maintain-artifacts") {
      await verifyPublishedAndroidArtifacts();
      await cleanupExpiredHistoricalArtifacts();
      return;
    }
    await publishScheduledSchoolReleases();
    await dispatchQueuedSchoolRollouts(mobileBuildQueue);
  }, { connection, concurrency: 1 });
  releaseWorker.on("error", () => console.error("School app release worker reported an error."));
  await partnerFinancialQueue.upsertJobScheduler(
    "release-matured-partner-commissions",
    { every: 60_000 },
    { name: "partner-financial.release-matured-commissions", data: {} },
  );
  await partnerFinancialQueue.upsertJobScheduler(
    "evaluate-partner-target-bonuses",
    { every: 3_600_000 },
    { name: "partner-financial.evaluate-target-bonuses", data: {} },
  );
  const reminderQueue = new Queue("arclivo-partner-reminders", { connection });
  await reminderQueue.upsertJobScheduler("partner-reminders", { every: 120000 }, {
    name: "partner-reminders", data: {}, opts: { removeOnComplete: 100, removeOnFail: 100 },
  });
  const reminderWorker = new Worker("arclivo-partner-reminders", async () => deliverPartnerReminders(connection), { connection, concurrency: 1 });
  reminderWorker.on("error", () => console.error("Partner reminder worker reported an error."));
  const partnerFinancialWorker = new Worker("arclivo-partner-financial", async (job: Job) => {
    const prisma = getPrismaClient();
    if (job.name === "partner-financial.release-matured-commissions") {
      const [released] = await prisma.$queryRaw<Array<{ released_minor: string; released_events: number }>>`
        SELECT released_minor, released_events
        FROM public.release_matured_sales_partner_commissions(NULL::uuid)`;
      return { releasedMinor: released?.released_minor ?? "0", releasedEvents: released?.released_events ?? 0 };
    }
    if (job.name === "partner-financial.evaluate-target-bonuses") {
      const [result] = await prisma.$queryRaw<Array<{ grants_created: number }>>`
        SELECT public.grant_eligible_sales_partner_target_bonuses() AS grants_created`;
      return { grantsCreated: result?.grants_created ?? 0 };
    }
    throw new Error(`Unsupported partner financial job: ${job.name}`);
  }, { connection, concurrency: 1 });
  partnerFinancialWorker.on("error", () => console.error("Partner financial worker reported an error."));
  await companyFinanceQueue.upsertJobScheduler("generate-company-recurring-expenses", { every: 3_600_000 }, {
    name: "company-finance.generate-recurring-expenses", data: {},
    opts: { attempts: 5, backoff: { type: "exponential", delay: 30_000 }, removeOnComplete: 2_000, removeOnFail: 5_000 },
  });
  const companyFinanceWorker = new Worker("arclivo-company-finance", async (job: Job) => {
    if (job.name !== "company-finance.generate-recurring-expenses") throw new Error(`Unsupported company finance job: ${job.name}`);
    const [result] = await getPrismaClient().$queryRaw<Array<{ generated: number }>>`
      SELECT public.generate_due_company_recurring_expenses() AS generated`;
    return { generatedExpenses: result?.generated ?? 0 };
  }, { connection, concurrency: 1 });
  companyFinanceWorker.on("error", () => console.error("Company finance worker reported an error."));
  const worker = new Worker(
    "arclivo-billing",
    async (job: Job) => {
      const supported = new Set([
        "trial-expiration",
        "renewal-invoice-generation",
        "subscription-expiration",
        "grace-period-processing",
        "billing-reminders",
        "payment-reconciliation",
        "webhook-processing",
        "refund-reconciliation",
        "usage-snapshot",
        "usage-reservation-cleanup",
        "revenue-snapshot",
        "invoice-pdf-generation",
      ]);
      if (!supported.has(job.name)) throw new Error(`Unsupported billing job: ${job.name}`);
      throw new Error(`Billing job ${job.name} is not implemented; no simulated success will be reported.`);
    },
    {
      connection,
      concurrency: 2,
      limiter: { max: 10, duration: 60_000 },
    },
  );
  const domainWorker = new Worker(
    "arclivo-domains",
    async (job: Job) => {
      const supported = new Set([
        "domain.verify-ownership",
        "domain.verify-dns",
        "domain.provision-certificate",
        "domain.apply-routing",
        "domain.check-health",
        "domain.reconcile",
        "domain.disconnect",
        "domain.cleanup-expired-challenges",
      ]);
      if (!supported.has(job.name)) throw new Error(`Unsupported domain job: ${job.name}`);
      throw new Error(`Domain job ${job.name} is not implemented; no infrastructure operation or simulated success is reported.`);
    },
    {
      connection,
      concurrency: 2,
      limiter: { max: 10, duration: 60_000 },
    },
  );
  const supportWorker = new Worker(
    "arclivo-support",
    async (job: Job) => {
      if (job.name === "support.visitor-maintenance") {
        // The queue payload never determines deletion scope or retention.
        const purge = process.env.VISITOR_PURGE_CLOSED === "true";
        const [result] = await getPrismaClient().$queryRaw<Array<{ removed: number }>>`
          SELECT public.visitor_maintenance(${purge}) AS removed`;
        return { removedClosedTickets: result?.removed ?? 0 };
      }
      if (job.name === "support.evaluate-sla") {
        const [result] = await getPrismaClient().$queryRaw<Array<{ updated: number }>>`
          SELECT public.evaluate_due_support_slas() AS updated`;
        return { updatedSlaRecords: result?.updated ?? 0 };
      }
      if (job.name === "announcements.publish-scheduled") {
        const [result] = await getPrismaClient().$queryRaw<Array<{ published: number }>>`
          SELECT public.publish_due_platform_announcements() AS published`;
        return { processedAnnouncements: result?.published ?? 0 };
      }
      throw new Error(`Unsupported or unimplemented support operation: ${job.name}`);
    },
    { connection, concurrency: 2, limiter: { max: 10, duration: 60_000 } },
  );
  const cmsWorker = new Worker(
    CMS_QUEUE_NAME,
    async (job: Job) => executeCmsBackgroundJob(job.name, job.data),
    { connection, concurrency: 3, limiter: { max: 30, duration: 60_000 } },
  );
  const websiteWorker = new Worker(
    WEBSITE_PUBLICATION_QUEUE_NAME,
    async (job: Job) => executeWebsitePublicationJob(job.name, job.data),
    { connection, concurrency: 3, limiter: { max: 20, duration: 60_000 } },
  );
  const studentWorker = new Worker(
    STUDENT_QUEUE_NAME,
    async (job: Job) => executeStudentBackgroundJob(job.name, job.data),
    { connection, concurrency: 3, limiter: { max: 30, duration: 60_000 } },
  );
  const hrmsWorker = new Worker(
    HRMS_QUEUE_NAME,
    async (job: Job) => executeHrmsBackgroundJob(job.name, job.data),
    { connection, concurrency: 3, limiter: { max: 30, duration: 60_000 } },
  );
  const academicsWorker = new Worker(
    ACADEMICS_QUEUE_NAME,
    async (job: Job) => executeAcademicsBackgroundJob(job.name, job.data),
    { connection, concurrency: 2, limiter: { max: 20, duration: 60_000 } },
  );
  const attendanceWorker = new Worker(
    ATTENDANCE_QUEUE_NAME,
    async (job: Job) => executeAttendanceBackgroundJob(job.name, job.data),
    { connection, concurrency: 3, limiter: { max: 30, duration: 60_000 } },
  );
  const financeWorker = new Worker(
    FINANCE_QUEUE_NAME,
    async (job: Job) => executeFinanceBackgroundJob(job.name, job.data),
    { connection, concurrency: 2, limiter: { max: 20, duration: 60_000 } },
  );
  const payrollWorker = new Worker(
    PAYROLL_QUEUE_NAME,
    async (job: Job) => executePayrollBackgroundJob(job.name, job.data),
    { connection, concurrency: 2, limiter: { max: 10, duration: 60_000 } },
  );
  const examinationsWorker = new Worker(
    EXAMINATIONS_QUEUE_NAME,
    async (job: Job) => executeExaminationsBackgroundJob(job.name, job.data),
    { connection, concurrency: 2, limiter: { max: 10, duration: 60_000 } },
  );
  const lmsWorker = new Worker(
    LMS_QUEUE_NAME,
    async (job: Job) => executeLmsBackgroundJob(job.name, job.data),
    { connection, concurrency: 2, limiter: { max: 15, duration: 60_000 } },
  );
  const communicationWorker = new Worker(
    COMMUNICATION_QUEUE_NAME,
    async (job: Job) => executeCommunicationBackgroundJob(job.name, job.data),
    { connection, concurrency: 4, limiter: { max: 60, duration: 60_000 } },
  );
  const automationWorker = new Worker(
    AUTOMATION_QUEUE_NAME,
    async (job: Job) => executeAutomationBackgroundJob(job.name, job.data),
    {
      connection,
      concurrency: Number(process.env.AUTOMATION_QUEUE_CONCURRENCY || 4),
      limiter: { max: 60, duration: 60_000 },
    },
  );
  const analyticsWorker = new Worker(
    ANALYTICS_QUEUE_NAME,
    async (job: Job) => executeAnalyticsBackgroundJob(job.name, job.data),
    {
      connection,
      concurrency: Number(process.env.ANALYTICS_EXPORT_CONCURRENCY || 3),
      limiter: { max: 30, duration: 60_000 },
    },
  );
  const mobileBuildWorker = process.env.MOBILE_RUN_ANDROID_BUILDS === "true" ? new Worker(
    "arclivo-mobile-app-builds",
    async (job: Job) => {
      if (job.name !== "mobile-app.build-android") {
        throw new Error(`Unsupported mobile application build job: ${job.name}`);
      }
      const payload = z
        .object({
          schoolId: z.string().uuid(),
          applicationId: z.string().uuid(),
          buildId: z.string().uuid(),
          versionId: z.string().uuid(),
          jobId: z.string().uuid(),
        })
        .parse(job.data);

      const buildInputs = await withTenantTransaction(
        getPrismaClient(),
        { schoolId: payload.schoolId },
        async (tx) => {
          const build = await tx.androidBuild.findFirst({
            where: { id: payload.buildId, applicationId: payload.applicationId, versionId: payload.versionId },
            include: { version: true },
          });
          const jobRecord = await tx.applicationBuildJob.findFirst({
            where: { id: payload.jobId, applicationId: payload.applicationId, androidBuildId: payload.buildId },
          });
          if (!build || !jobRecord || !["QUEUED", "FAILED"].includes(build.status) ||
              !["QUEUED", "FAILED"].includes(jobRecord.status)) return null;
          const snapshotHashLegacy = createHash("sha256").update(JSON.stringify(build.version.snapshot)).digest("hex");
          const snapshotHashCanonical = computeConfigurationSnapshotHash(
            (build.version.snapshot ?? {}) as Record<string, unknown>,
          );
          if (snapshotHashLegacy !== build.snapshotHash && snapshotHashCanonical !== build.snapshotHash) {
            throw new Error("Build snapshot failed integrity verification.");
          }
          const config = schoolAppConfigSchema.parse(build.version.snapshot);
          const domain = await tx.domain.findFirst({
            where: { schoolId: payload.schoolId, isPrimary: true, isActive: true, verificationStatus: "VERIFIED",
              lifecycleStatus: "ACTIVE", routingStatus: "ACTIVE", certificateStatus: { in: ["ISSUED", "ACTIVE", "RENEWING", "EXPIRING"] } },
            select: { normalizedHostname: true },
          });
          if (!config.apiBaseUrl.startsWith("https://")) {
            throw new Error("Verified HTTPS API base URL is required for release APK builds.");
          }
          const resolvedOrigin = domain
            ? `https://${domain.normalizedHostname}`
            : new URL(config.apiBaseUrl).origin;
          const claimed = await tx.androidBuild.updateMany({
            where: { id: payload.buildId, status: build.status },
            data: { status: "PREPARING", buildStartedAt: new Date() },
          });
          if (claimed.count !== 1) return null;
          await tx.applicationBuildJob.update({
            where: { id: payload.jobId },
            data: { status: "PREPARING", bullJobId: String(job.id), startedAt: new Date(), attemptCount: { increment: 1 } },
          });
          await tx.applicationBuildLog.create({
            data: {
              id: randomUUID(),
              schoolId: payload.schoolId,
              applicationId: payload.applicationId,
              buildId: payload.buildId,
              stage: "PREPARING",
              level: "INFO",
              message: "Isolated Android build workspace preparation started.",
            },
          });
          return { config, origin: resolvedOrigin, revision: build.sourceCommit };
        },
      );
      if (!buildInputs) return;

      const scriptPath =
        process.env.MOBILE_BUILD_SCRIPT_PATH ??
        path.resolve(process.cwd(), "../../infrastructure/mobile-build/scripts/build-apk.sh");
      const result = await new Promise<{ code: number | null; output: string }>((resolve) => {
        const child = spawn("bash", [scriptPath, payload.buildId, payload.schoolId, payload.applicationId], {
          env: {
            ...Object.fromEntries([
              "PATH", "HOME", "JAVA_HOME", "ANDROID_HOME", "ANDROID_SDK_ROOT", "MOBILE_MASTER_ROOT", "MOBILE_BUILD_WORK_ROOT",
              "MOBILE_ARTIFACT_ROOT", "MOBILE_ARTIFACT_SCHOOL_QUOTA_BYTES", "MOBILE_ARTIFACT_MAX_BYTES",
              "MOBILE_BRANDING_ROOT", "MOBILE_SIGNING_ROOT", "MOBILE_MASTER_SOURCE_REVISION",
              "ANDROID_KEYSTORE_PASSWORD", "ANDROID_KEY_ALIAS", "ANDROID_KEY_PASSWORD",
            ].map(name => [name, process.env[name]])),
            EXPO_PUBLIC_APP_ENV: "production",
            EXPO_PUBLIC_APP_NAME: buildInputs.config.appName,
            EXPO_PUBLIC_APP_SHORT_NAME: buildInputs.config.shortName,
            EXPO_PUBLIC_ANDROID_PACKAGE: buildInputs.config.androidPackage,
            EXPO_PUBLIC_APP_VERSION: buildInputs.config.version,
            EXPO_PUBLIC_APP_VERSION_CODE: String(buildInputs.config.versionCode),
            EXPO_PUBLIC_PRIMARY_COLOR: buildInputs.config.primaryColor,
            EXPO_PUBLIC_SECONDARY_COLOR: buildInputs.config.secondaryColor,
            EXPO_PUBLIC_BACKGROUND_COLOR: buildInputs.config.backgroundColor,
            EXPO_PUBLIC_API_BASE_URL: buildInputs.config.apiBaseUrl,
            EXPO_PUBLIC_SCHOOL_ID: buildInputs.config.schoolId,
            EXPO_PUBLIC_SCHOOL_CODE: buildInputs.config.schoolCode,
            EXPO_PUBLIC_SCHOOL_NAME: buildInputs.config.schoolName,
            EXPO_PUBLIC_SCHOOL_DISTRIBUTION_ORIGIN: buildInputs.origin,
            MOBILE_BUILD_SOURCE_REVISION: buildInputs.revision ?? process.env.MOBILE_MASTER_SOURCE_REVISION,
          },
          stdio: ["ignore", "pipe", "pipe"],
        });
        let output = "";
        child.stdout.on("data", (chunk) => {
          output = `${output}${String(chunk)}`.slice(-12000);
        });
        child.stderr.on("data", (chunk) => {
          output = `${output}${String(chunk)}`.slice(-12000);
        });
        child.on("close", (code) => resolve({ code, output }));
        child.on("error", (error) => resolve({ code: null, output: error.message }));
      });

      await withTenantTransaction(
        getPrismaClient(),
        { schoolId: payload.schoolId },
        async (tx) => {
          const current = await tx.androidBuild.findUnique({ where: { id: payload.buildId }, select: { status: true } });
          if (current?.status !== "PREPARING") return;
          if (result.code === 0) {
            const application = await tx.schoolApplication.findUnique({
              where: { id: payload.applicationId },
              include: { identifier: true, configuration: true },
            });
            const metadataPath = path.join(
              process.env.MOBILE_ARTIFACT_ROOT ?? "/workspace/storage/app-artifacts",
              payload.schoolId,
              "android",
              payload.buildId,
              "artifact-metadata.json",
            );
            const metadata = JSON.parse(await readFile(metadataPath, "utf8")) as {
              sha256: string;
              certificateFingerprint: string;
              androidPackage: string;
              version: string;
              versionCode: number;
            };
            const apkPath = path.join(
              process.env.MOBILE_ARTIFACT_ROOT ?? "/workspace/storage/app-artifacts",
              payload.schoolId,
              "android",
              payload.buildId,
              "school-app.apk",
            );
            const apkStat = await stat(apkPath);
            const signingIdentity = await tx.androidSigningKeyReference.findUnique({ where: { applicationId: payload.applicationId } });
            const generatedPlaceholder = Boolean(signingIdentity &&
              (signingIdentity.encryptedSecretKeyRef.startsWith("vps-keystore://") ||
                signingIdentity.encryptedSecretKeyRef.startsWith("hsm://arclivo-signing/")));
            if (signingIdentity && !generatedPlaceholder && signingIdentity.certificateFingerprint !== metadata.certificateFingerprint) {
              throw new Error("APK certificate does not match the established signing identity.");
            }
            if (!apkStat.isFile() || !apkStat.size || metadata.androidPackage !== buildInputs.config.androidPackage ||
                metadata.version !== buildInputs.config.version || metadata.versionCode !== buildInputs.config.versionCode) {
              throw new Error("APK metadata does not match the selected build version.");
            }
            await tx.androidBuild.update({
              where: { id: payload.buildId },
              data: { status: "COMPLETED", signatureVerified: true, buildCompletedAt: new Date() },
            });
            await tx.androidSigningKeyReference.upsert({
              where: { applicationId: payload.applicationId },
              create: {
                id: randomUUID(),
                schoolId: payload.schoolId,
                applicationId: payload.applicationId,
                provider: "LOCAL_VPS",
                encryptedSecretKeyRef: `vps://signing-keys/${payload.applicationId}/release.keystore`,
                certificateFingerprint: metadata.certificateFingerprint,
              },
              update: generatedPlaceholder
                ? {
                    provider: "LOCAL_VPS",
                    encryptedSecretKeyRef: `vps://signing-keys/${payload.applicationId}/release.keystore`,
                    certificateFingerprint: metadata.certificateFingerprint,
                    ownershipDocumented: false,
                  }
                : {},
            });
            await tx.androidBuildArtifact.create({
              data: {
                id: randomUUID(),
                schoolId: payload.schoolId,
                buildId: payload.buildId,
                relativePath: `app-artifacts/${payload.schoolId}/android/${payload.buildId}/school-app.apk`,
                fileSizeBytes: BigInt(apkStat.size),
                sha256: metadata.sha256,
                certificateFingerprint: metadata.certificateFingerprint,
                versionName: metadata.version,
                versionCode: metadata.versionCode,
                androidPackage: metadata.androidPackage,
              },
            });
            await tx.applicationBuildJob.update({
              where: { id: payload.jobId },
              data: { status: "COMPLETED", completedAt: new Date() },
            });
            await tx.schoolApplication.update({
              where: { id: payload.applicationId },
              data: { status: "READY" },
            });
            await tx.applicationBuildLog.create({
              data: {
                id: randomUUID(),
                schoolId: payload.schoolId,
                applicationId: payload.applicationId,
                buildId: payload.buildId,
                stage: "COMPLETED",
                level: "INFO",
              message: "Build worker verified the signed APK and recorded its metadata.",
              },
            });
            if (!application?.identifier || !application.configuration) {
              throw new Error("Build completed but immutable application configuration is incomplete.");
            }
          } else {
            const sanitized = sanitizeBuildLogMessage(result.output);
            await tx.androidBuild.update({
              where: { id: payload.buildId },
              data: { status: "FAILED", failureReason: sanitized || "Android build failed.", buildCompletedAt: new Date() },
            });
            await tx.applicationBuildJob.update({
              where: { id: payload.jobId },
              data: { status: "FAILED", completedAt: new Date() },
            });
            await tx.applicationBuildLog.create({
              data: {
                id: randomUUID(),
                schoolId: payload.schoolId,
                applicationId: payload.applicationId,
                buildId: payload.buildId,
                stage: "FAILED",
                level: "ERROR",
                message: sanitized || "Android build failed.",
              },
            });
          }
        },
      );

      if (result.code !== 0) throw new Error("Android build failed; sanitized failure details were recorded in PostgreSQL.");
    },
    {
      connection,
      concurrency: 1,
      limiter: { max: 2, duration: 60_000 },
    },
  ) : undefined;
  mobileBuildWorker?.on("error", () => console.error("Android build worker reported an error."));
  mobileBuildWorker?.on("failed", job => {
    if (!job?.data) return;
    const payload = z.object({ schoolId: z.uuid(), buildId: z.uuid(), jobId: z.uuid() }).safeParse(job.data);
    if (!payload.success) return;
    const { schoolId, buildId, jobId } = payload.data;
    void withTenantTransaction(getPrismaClient(), { schoolId }, async tx => {
      await tx.androidBuild.updateMany({ where: { id: buildId, status: { in: ["PREPARING", "BUILDING", "SIGNING", "VERIFYING"] } },
        data: { status: "FAILED", failureReason: "Build worker could not complete verification.", buildCompletedAt: new Date() } });
      await tx.applicationBuildJob.updateMany({ where: { id: jobId, status: { in: ["PREPARING", "BUILDING", "SIGNING", "VERIFYING"] } },
        data: { status: "FAILED", completedAt: new Date() } });
    }).catch(() => console.error("Failed to persist Android build outcome."));
  });
  console.info("Worker runtime, company finance and school app release queues registered.");

  await new Promise<void>((resolve) => {
    let shuttingDown = false;
    const shutdown = async () => {
      if (shuttingDown) return;
      shuttingDown = true;
      try {
        await reminderWorker.close();
        await reminderQueue.close();
        await partnerFinancialWorker.close();
        await companyFinanceWorker.close();
        await partnerFinancialQueue.close();
        await companyFinanceQueue.close();
        await releaseWorker.close();
        await releaseQueue.close();
        await worker.close();
        await domainWorker.close();
        await supportWorker.close();
        await cmsWorker.close();
        await websiteWorker.close();
        await studentWorker.close();
        await hrmsWorker.close();
        await academicsWorker.close();
        await attendanceWorker.close();
        await financeWorker.close();
        await payrollWorker.close();
        await examinationsWorker.close();
        await lmsWorker.close();
        await communicationWorker.close();
        await automationWorker.close();
        await analyticsWorker.close();
        await mobileBuildWorker?.close();
        await billingQueue.close();
        await domainQueue.close();
        await supportQueue.close();
        await cmsQueue.close();
        await websiteQueue.close();
        await studentQueue.close();
        await hrmsQueue.close();
        await academicsQueue.close();
        await attendanceQueue.close();
        await financeQueue.close();
        await payrollQueue.close();
        await examinationsQueue.close();
        await lmsQueue.close();
        await communicationQueue.close();
        await automationQueue.close();
        await analyticsQueue.close();
        await mobileBuildQueue.close();
        await connection.quit();
      } finally {
        resolve();
      }
    };

    process.once("SIGINT", shutdown);
    process.once("SIGTERM", shutdown);
  });
}

runWorkerRuntime().catch(() => {
  console.error("Worker runtime could not connect to Redis.");
  connection.disconnect();
  process.exitCode = 1;
});
