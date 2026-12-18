import "server-only";
import { Queue } from "bullmq";
import Redis from "ioredis";
import type { VerifiedPlatformActor } from "@arclivo/permissions/server";
import { requireQaExecutionEnvironment } from "./qa-environment";

export const QA_EXECUTION_QUEUE = "arclivo-qa-control-runs";

export interface QaRunJobPayload {
  runId: string;
  actor: {
    userId: string;
    platformMembershipId: string;
  };
}

export interface QaScheduledJobPayload {
  scheduleId: string;
  profileId: string;
  actor: { userId: string; platformMembershipId: string };
}

export type QaQueueJobPayload = QaRunJobPayload | QaScheduledJobPayload;

const queueGlobal = globalThis as typeof globalThis & {
  arclivoQaQueue?: Queue<QaQueueJobPayload>;
  arclivoQaQueueRedis?: Redis;
};

export async function getQaExecutionQueue(): Promise<Queue<QaQueueJobPayload>> {
  if (queueGlobal.arclivoQaQueue) return queueGlobal.arclivoQaQueue;
  const environment = await requireQaExecutionEnvironment();
  const connection = new Redis(environment.redisUrl, {
    lazyConnect: true,
    connectTimeout: 2_000,
    maxRetriesPerRequest: null,
    enableOfflineQueue: false,
  });
  connection.on("error", () => {
    // Do not print Redis URLs, command arguments, or connection errors into app logs.
    console.error("Dedicated QA queue Redis connection reported an error.");
  });
  const queue = new Queue<QaQueueJobPayload>(QA_EXECUTION_QUEUE, {
    connection,
    prefix: "arclivo:qa",
    defaultJobOptions: {
      attempts: 1,
      removeOnComplete: { age: 60 * 60, count: 500 },
      removeOnFail: { age: 24 * 60 * 60, count: 500 },
    },
  });
  await queue.waitUntilReady();
  queueGlobal.arclivoQaQueueRedis = connection;
  queueGlobal.arclivoQaQueue = queue;
  return queue;
}

export async function syncQaSchedule(input: {
  scheduleId: string;
  enabled: boolean;
  cronExpression?: string;
  timezone?: string;
  profileId?: string;
  actor?: { userId: string; platformMembershipId: string };
}): Promise<void> {
  const queue = await getQaExecutionQueue();
  const schedulerId = `qa-schedule:${input.scheduleId}`;
  if (!input.enabled) {
    await queue.removeJobScheduler(schedulerId);
    return;
  }
  if (!input.cronExpression || !input.timezone || !input.profileId || !input.actor)
    throw new Error("A complete approved QA schedule is required to enable its scheduler.");
  await queue.upsertJobScheduler(
    schedulerId,
    { pattern: input.cronExpression, tz: input.timezone },
    {
      name: "scheduled-profile",
      data: {
        scheduleId: input.scheduleId,
        profileId: input.profileId,
        actor: input.actor,
      },
      opts: { attempts: 1, removeOnComplete: { age: 60 * 60, count: 500 }, removeOnFail: { age: 24 * 60 * 60, count: 500 } },
    },
  );
}

export async function enqueueQaRun(input: {
  runId: string;
  actor: VerifiedPlatformActor;
}): Promise<void> {
  if (!input.actor.platformMembershipId) throw new Error("A verified platform membership is required to queue QA work.");
  const queue = await getQaExecutionQueue();
  await queue.add(
    "approved-profile",
    {
      runId: input.runId,
      actor: {
        userId: input.actor.userId,
        platformMembershipId: input.actor.platformMembershipId,
      },
    },
    { jobId: input.runId },
  );
}
