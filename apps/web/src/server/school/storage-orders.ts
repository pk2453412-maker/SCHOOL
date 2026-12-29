import "server-only";
import { storageSalesEnabled } from "./storage-rollout";
import { createHash } from "node:crypto";
import { z } from "zod";
import type { Prisma } from "@arclivo/database/client";
import { writeAuditEvent } from "@arclivo/database/audit";
import { storageQuote, type StorageOffer } from "@/features/platform/storage-quote";
import { invoiceTaxSettings } from "@/server/billing/invoice-tax";
import { SchoolBillingError } from "./school-billing-error";
import { lockSchoolStorage, readStorageCapacity } from "./storage-quota";

type Transaction = Prisma.TransactionClient;
type Context = { schoolId: string; actorId: string; actorMembershipId: string };
type CatalogRow = StorageOffer & { company: Record<string, string | null> };

async function catalog(tx: Transaction, currency: string, code: string | null) {
  const rows = await tx.$queryRaw<CatalogRow[]>`
    SELECT * FROM school_storage_offers()
    WHERE currency=${currency} AND (${code}::text IS NULL OR code=${code}::text)
    ORDER BY gib, cycle, code`;
  return rows.map((row) => ({ ...row, tax: invoiceTaxSettings.nullable().parse(row.tax) }));
}

export async function getStorageOffers(
  tx: Transaction,
  schoolId: string,
  currency: string,
): Promise<StorageOffer[]> {
  if (!storageSalesEnabled(schoolId)) return [];
  const rows = await catalog(tx, currency, null);
  return rows.map(({ company: _company, ...pack }) => pack).filter((pack) => storageQuote(pack, 1));
}

function conflict(message: string): never {
  throw new SchoolBillingError(message, 409, "CONFLICT");
}

export async function storageSubscription(
  tx: Transaction,
  schoolId: string,
  id: string,
  currency: string,
) {
  const { subscription, eligible, limitBytes } = await readStorageCapacity(
    tx,
    schoolId,
    SchoolBillingError,
  );
  if (
    !eligible ||
    limitBytes == null ||
    subscription?.status !== "ACTIVE" ||
    subscription.id !== id ||
    subscription.currency !== currency
  ) {
    return conflict("Storage packs require the current active subscription with a finite limit.");
  }
  return subscription;
}

const order = z
  .object({
    code: z.string().regex(/^[A-Z][A-Z0-9_]{1,39}$/),
    subscriptionId: z.uuid(),
    currency: z.string().regex(/^[A-Z]{3}$/),
    quantity: z.number().int().min(1).max(1000),
    expectedTotalMinor: z.string().regex(/^[1-9]\d{0,18}$/),
    requestId: z.uuid(),
    confirm: z.literal(true),
  })
  .strict();

export async function issueStorageInvoice(tx: Transaction, context: Context, input: unknown) {
  const parsed = order.safeParse(input);
  if (!parsed.success)
    throw new SchoolBillingError(
      "Confirm a valid storage pack and quantity.",
      400,
      "INVALID_INPUT",
    );
  const { code, subscriptionId, currency, quantity, expectedTotalMinor, requestId } = parsed.data;
  const { schoolId } = context;
  await lockSchoolStorage(tx, schoolId);
  const invoiceNumber =
    "STG-" +
    createHash("sha256")
      .update(schoolId + "/" + requestId)
      .digest("hex")
      .slice(0, 32);
  const prior = await tx.billingInvoice.findFirst({
    where: { schoolId, invoiceNumber },
    select: { id: true, snapshot: true, currency: true, totalMinor: true, status: true },
  });
  if (prior) {
    const matches = z
      .object({
        purpose: z.literal("STORAGE_PACK"),
        subscriptionId: z.literal(subscriptionId),
        addOns: z.tuple([z.object({ code: z.literal(code), quantity: z.literal(quantity) })]),
      })
      .safeParse(prior.snapshot);
    if (
      !matches.success ||
      prior.currency !== currency ||
      prior.totalMinor !== expectedTotalMinor ||
      prior.status === "VOID"
    ) {
      return conflict("This request was already used. Refresh Billing to review your invoice.");
    }
    return { id: prior.id, status: prior.status };
  }
  if (!storageSalesEnabled(schoolId))
    return conflict("New storage purchases are paused for this school.");
  await storageSubscription(tx, schoolId, subscriptionId, currency);
  const [pack] = await catalog(tx, currency, code);
  const totals = pack && storageQuote(pack, quantity);
  if (!pack || !totals || totals.totalMinor.toString() !== expectedTotalMinor) {
    return conflict("The pack or total has changed. Refresh Billing before ordering.");
  }
  const pending = await tx.billingInvoice.findFirst({
    where: {
      schoolId,
      currency,
      status: { in: ["ISSUED", "PARTIALLY_PAID", "OVERDUE"] },
      AND: [
        { snapshot: { path: ["purpose"], equals: "STORAGE_PACK" } },
        { snapshot: { path: ["subscriptionId"], equals: subscriptionId } },
        { snapshot: { path: ["addOns", "0", "code"], equals: code } },
      ],
    },
    select: { id: true, status: true, totalMinor: true, snapshot: true },
  });
  if (pending) {
    const same = z
      .object({ addOns: z.tuple([z.object({ quantity: z.literal(quantity) })]) })
      .safeParse(pending.snapshot);
    if (!same.success || pending.totalMinor !== expectedTotalMinor)
      return conflict(
        "An unpaid invoice exists for this pack. Review it before changing the quantity.",
      );
    return { id: pending.id, status: pending.status };
  }
  const school = await tx.school.findUniqueOrThrow({
    where: { id: schoolId },
    select: {
      name: true,
      billingProfile: {
        select: {
          legalName: true,
          addressLine1: true,
          addressLine2: true,
          city: true,
          stateProvince: true,
          postalCode: true,
          countryCode: true,
          gstin: true,
        },
      },
    },
  });
  const profile = school.billingProfile;
  const { tax, company } = pack;
  const invoice = await tx.billingInvoice.create({
    data: {
      schoolId,
      invoiceNumber,
      currency,
      status: "ISSUED",
      issueDate: new Date(),
      // Separate from the base subscription invoice and its renewal period.
      snapshot: {
        purpose: "STORAGE_PACK",
        subscriptionId,
        billingCycle: pack.cycle,
        company,
        customer: {
          name: profile?.legalName ?? school.name,
          tax: profile?.gstin ?? null,
          address:
            [
              profile?.addressLine1,
              profile?.addressLine2,
              profile?.city,
              profile?.stateProvince,
              profile?.postalCode,
              profile?.countryCode,
            ]
              .filter(Boolean)
              .join(", ") || null,
        },
        addOns: [
          { code, name: pack.name, quantity, storage_gib: pack.gib, unit_minor: pack.price },
        ],
        ...(tax
          ? {
              tax,
              taxLines: totals.taxLines.map((line) => ({
                ...line,
                amountMinor: line.amountMinor.toString(),
              })),
            }
          : {}),
      },
      subtotalMinor: totals.subtotalMinor.toString(),
      taxMinor: totals.taxMinor.toString(),
      totalMinor: totals.totalMinor.toString(),
      paidMinor: "0",
      items: {
        create: totals.lines.map((line) => ({
          description: line.description,
          quantity,
          unitMinor: line.unitPriceMinor.toString(),
          lineMinor: line.lineTotalMinor.toString(),
        })),
      },
    },
    select: { id: true, status: true },
  });
  await writeAuditEvent(tx, context, {
    action: "billing.storage.ordered",
    entityType: "BillingInvoice",
    entityId: invoice.id,
    metadata: {
      code,
      quantity,
      currency,
      totalMinor: totals.totalMinor.toString(),
      gib: pack.gib * quantity,
    },
  });
  return invoice;
}
