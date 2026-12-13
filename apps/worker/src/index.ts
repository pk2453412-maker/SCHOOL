import "dotenv/config";
import Redis from "ioredis";
import { z } from "zod";
import { Queue, Worker, type Job } from "bullmq";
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
  await billingQueue.waitUntilReady();
  await domainQueue.waitUntilReady();
  await supportQueue.waitUntilReady();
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
      const supported = new Set([
        "support.assign-ticket","support.evaluate-sla","support.escalate-ticket",
        "support.send-notification","support.request-feedback","support.cleanup-temp-attachments",
        "operations.collect-metrics","operations.evaluate-alerts","operations.check-backup-freshness",
        "operations.reconcile-service-health","announcements.publish-scheduled","maintenance.send-reminder",
      ]);
      if (!supported.has(job.name)) throw new Error(`Unsupported support operation: ${job.name}`);
      throw new Error(`Support job ${job.name} is not implemented; no notification or simulated success is reported.`);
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
  console.info("Worker runtime connected to Redis; CMS, website, student, HRMS, academics, attendance, finance, payroll, examinations, LMS, communication, automation, and analytics queues registered with bounded concurrency.");

  await new Promise<void>((resolve) => {
    let shuttingDown = false;
    const shutdown = async () => {
      if (shuttingDown) return;
      shuttingDown = true;
      try {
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
