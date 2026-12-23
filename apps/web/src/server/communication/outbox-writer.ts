import "server-only";
import { randomUUID } from "node:crypto";
import type { ErpOutboxEventType } from "@arclivo/communication/policies";
import type { Prisma } from "@arclivo/database/client";

/**
 * Dependency-light transactional outbox writer for ERP domain services
 * (Attendance, Fees, Examinations, Inventory, LMS, Transport, Hostel, Library, Admissions).
 * Uses only runtime Prisma types so earlier module test harnesses remain isolated.
 */
export async function enqueueCommunicationOutboxEventInTx(
  tx: Prisma.TransactionClient,
  input: {
    schoolId: string;
    branchId?: string | null;
    aggregateType: string;
    aggregateId: string;
    eventName: ErpOutboxEventType;
    idempotencyKey: string;
    payload: Record<string, unknown>;
  },
) {
  const delegate = (
    tx as unknown as {
      communicationOutboxEvent?: {
        upsert?: typeof tx.communicationOutboxEvent.upsert;
      };
    }
  ).communicationOutboxEvent;

  if (!delegate || typeof delegate.upsert !== "function") {
    return null;
  }

  return delegate.upsert({
    where: {
      schoolId_idempotencyKey: {
        schoolId: input.schoolId,
        idempotencyKey: input.idempotencyKey,
      },
    },
    create: {
      id: randomUUID(),
      schoolId: input.schoolId,
      branchId: input.branchId ?? null,
      aggregateType: input.aggregateType,
      aggregateId: input.aggregateId,
      eventName: input.eventName,
      idempotencyKey: input.idempotencyKey,
      payloadJson: input.payload as Prisma.InputJsonValue,
      status: "PENDING",
    },
    update: {},
  });
}
