import "server-only";
import type { Prisma } from "@arclivo/database/client";
import type { VerifiedPlatformActor } from "@arclivo/permissions/server";
import { withQaPlatformTransaction } from "./qa-access";

const allowedStages = new Set([
  "QUEUED",
  "PREPARING",
  "VALIDATING",
  "EXECUTING",
  "COLLECTING",
  "GENERATING",
  "COMPLETED",
  "COMPLETED_WITH_FAILURES",
  "CANCEL_REQUESTED",
  "CANCELLED",
  "BLOCKED",
  "INTERRUPTED",
  "FAILED",
]);

export async function appendQaRunEvent(input: {
  actor: VerifiedPlatformActor;
  runId: string;
  stage: string;
  eventType: string;
  message: string;
  metadata?: Record<string, string | number | boolean | null>;
  runUpdate?: Prisma.QaTestRunUpdateInput;
}) {
  if (!allowedStages.has(input.stage)) throw new Error("Unsupported QA run stage.");
  const message = input.message.replace(/[\r\n\t]+/g, " ").slice(0, 500);
  const eventType = input.eventType.replace(/[^A-Z0-9_]/g, "").slice(0, 48);
  return withQaPlatformTransaction(input.actor, async (transaction) => {
    const run = await transaction.qaTestRun.update({
      where: { id: input.runId },
      data: {
        ...(input.runUpdate ?? {}),
        stage: input.stage,
        lastEventSequence: { increment: 1 },
      },
      select: { lastEventSequence: true },
    });
    return transaction.qaExecutionEvent.create({
      data: {
        runId: input.runId,
        sequence: run.lastEventSequence,
        stage: input.stage,
        eventType,
        message,
        metadata: input.metadata ?? {},
      },
    });
  });
}
