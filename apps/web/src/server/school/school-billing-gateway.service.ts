import { storageSubscription } from "./storage-orders";
import "server-only";
import { randomUUID } from "node:crypto";
import { getPrismaClient, type Prisma } from "@arclivo/database/client";
import { withTenantTransaction } from "@arclivo/database/tenant";
import { authorizeSchoolPermissionInTransaction, type VerifiedSchoolActor } from "@arclivo/permissions/server";
import {
  createRazorpayOrder,
  fetchRazorpayPayment,
  parseRazorpayPaymentSnapshot,
  verifyRazorpayCheckoutSignature,
  type RazorpayPaymentSnapshot,
} from "@arclivo/billing/providers/razorpay";
import { z } from "zod";
import { SchoolBillingError } from "./school-billing.service";
import { recordSalesPartnerCollection } from "@/server/billing/sales-partner-commission.service";

const paymentReferenceSchema = z.object({
  paymentId: z.string().regex(/^pay_[A-Za-z0-9]+$/),
  orderId: z.string().regex(/^order_[A-Za-z0-9]+$/),
  signature: z.string().regex(/^[a-f0-9]{64}$/i),
}).strict();

function requireTestGateway() {
  if (process.env.BILLING_GATEWAY_ENABLED !== "true" || process.env.BILLING_MODE !== "test") {
    throw new SchoolBillingError("Online checkout is unavailable until an authorized test gateway is configured.", 503, "GATEWAY_UNAVAILABLE");
  }
  const keyId = process.env.RAZORPAY_KEY_ID?.trim();
  const keySecret = process.env.RAZORPAY_KEY_SECRET?.trim();
  if (!keyId || !keySecret) {
    throw new SchoolBillingError("Online checkout is unavailable because the test gateway configuration is incomplete.", 503, "GATEWAY_UNAVAILABLE");
  }
  return { keyId, keySecret };
}

function schoolContext(actor: VerifiedSchoolActor) {
  if (!actor.schoolId || !actor.membershipId) {
    throw new SchoolBillingError("A verified school context is required.", 403, "FORBIDDEN");
  }
  return { schoolId: actor.schoolId, actorId: actor.userId, actorMembershipId: actor.membershipId };
}

async function applyProviderSnapshot(
  tx: Prisma.TransactionClient,
  schoolId: string,
  snapshot: RazorpayPaymentSnapshot,
) {
  const locked = await tx.$queryRaw<Array<{ id: string; metadata: unknown }>>`
    SELECT p.id, p.metadata FROM payment_attempts pa
    JOIN billing_payments p ON p.id = pa.payment_id AND p.school_id = pa.school_id
    WHERE pa.school_id = ${schoolId}::uuid AND pa.provider_order_id = ${snapshot.orderId}
      AND p.provider = 'RAZORPAY'
    FOR UPDATE OF p, pa
  `;
  const paymentId = locked[0]?.id;
  if (!paymentId) throw new SchoolBillingError("The payment order is not associated with this school.", 404, "NOT_FOUND");
  const payment = await tx.billingPayment.findFirst({
    where: { id: paymentId, schoolId, provider: "RAZORPAY" },
    include: { allocations: true, attempts: true },
  });
  if (!payment) throw new SchoolBillingError("The payment order is unavailable.", 404, "NOT_FOUND");
  const metadata = z.object({ invoiceId: z.uuid() }).passthrough().safeParse(payment.metadata);
  if (!metadata.success) throw new SchoolBillingError("The payment invoice reference is invalid.", 409, "RECONCILIATION_REQUIRED");
  await tx.$queryRaw`SELECT id FROM billing_invoices WHERE id = ${metadata.data.invoiceId}::uuid
    AND school_id = ${schoolId}::uuid FOR UPDATE`;
  const invoice = await tx.billingInvoice.findFirst({ where: { id: metadata.data.invoiceId, schoolId } });
  if (!invoice) throw new SchoolBillingError("The invoice for this payment is unavailable.", 404, "NOT_FOUND");
  const attempt = payment.attempts.find((item) => item.providerOrderId === snapshot.orderId);
  if (!attempt) throw new SchoolBillingError("The payment attempt is unavailable.", 409, "RECONCILIATION_REQUIRED");

  if (snapshot.currency !== payment.currency || snapshot.currency !== invoice.currency ||
      snapshot.amountMinor > BigInt(payment.amountMinor)) {
    await tx.billingPayment.update({
      where: { id: payment.id },
      data: {
        status: snapshot.status,
        providerPaymentId: snapshot.id,
        ...(snapshot.status === "CAPTURED" ? { capturedAt: new Date() } : {}),
        metadata: { ...metadata.data, reconciliationRequired: true, reconciliationReason: "PROVIDER_AMOUNT_OR_CURRENCY_MISMATCH" },
      },
    });
    return { status: snapshot.status, invoiceStatus: invoice.status, reconciliationRequired: true };
  }

  if (snapshot.status !== "CAPTURED") {
    if (!payment.capturedAt) {
      await tx.billingPayment.update({ where: { id: payment.id }, data: { status: snapshot.status, method: snapshot.method } });
      await tx.paymentAttempt.update({ where: { id: attempt.id }, data: { status: snapshot.status } });
    }
    return { status: snapshot.status, invoiceStatus: invoice.status };
  }

  if (payment.capturedAt) {
    if (payment.providerPaymentId === snapshot.id) return { status: "CAPTURED", invoiceStatus: invoice.status };
    await tx.billingPayment.update({
      where: { id: payment.id },
      data: { metadata: { ...metadata.data, reconciliationRequired: true, reconciliationReason: "MULTIPLE_CAPTURED_PROVIDER_PAYMENTS" } },
    });
    return { status: "CAPTURED", invoiceStatus: invoice.status, reconciliationRequired: true };
  }
  if (!invoice.issueDate || !["ISSUED", "PARTIALLY_PAID", "OVERDUE"].includes(invoice.status)) {
    await tx.billingPayment.update({
      where: { id: payment.id },
      data: { status: "CAPTURED", providerPaymentId: snapshot.id, capturedAt: new Date(),
        metadata: { ...metadata.data, reconciliationRequired: true, reconciliationReason: "INVOICE_NOT_PAYABLE" } },
    });
    return { status: "CAPTURED", invoiceStatus: invoice.status, reconciliationRequired: true };
  }
  const outstanding = BigInt(invoice.totalMinor) - BigInt(invoice.paidMinor);
  if (snapshot.amountMinor > outstanding) {
    await tx.billingPayment.update({
      where: { id: payment.id },
      data: { status: "CAPTURED", providerPaymentId: snapshot.id, capturedAt: new Date(),
        metadata: { ...metadata.data, reconciliationRequired: true, reconciliationReason: "INVOICE_OUTSTANDING_BELOW_CAPTURE" } },
    });
    return { status: "CAPTURED", invoiceStatus: invoice.status, reconciliationRequired: true };
  }
  const paidMinor = BigInt(invoice.paidMinor) + snapshot.amountMinor;
  const invoiceStatus = paidMinor === BigInt(invoice.totalMinor) ? "PAID" : "PARTIALLY_PAID";
  const confirmedAt = new Date();
  await tx.billingPayment.update({ where: { id: payment.id }, data: {
    status: "CAPTURED", method: snapshot.method, amountMinor: snapshot.amountMinor.toString(),
    providerPaymentId: snapshot.id, capturedAt: confirmedAt,
  } });
  await tx.paymentAttempt.update({ where: { id: attempt.id }, data: { status: "CAPTURED" } });
  if (payment.allocations.length === 0) {
    await tx.paymentAllocation.create({ data: {
      id: randomUUID(), schoolId, paymentId: payment.id, invoiceId: invoice.id,
      amountMinor: snapshot.amountMinor.toString(),
    } });
  }
  await tx.billingInvoice.update({ where: { id: invoice.id }, data: { paidMinor: paidMinor.toString(), status: invoiceStatus } });
  await recordSalesPartnerCollection(tx, {
    schoolId,
    subscriptionId: invoice.subscriptionId,
    invoiceId: invoice.id,
    paymentId: payment.id,
    currency: invoice.currency,
    totalMinor: invoice.totalMinor,
    subtotalMinor: invoice.subtotalMinor,
    discountMinor: invoice.discountMinor,
    paidBeforeMinor: BigInt(invoice.paidMinor),
    collectedNowMinor: snapshot.amountMinor,
    confirmedAt,
    snapshot: invoice.snapshot,
  });
  return { status: "CAPTURED", invoiceStatus };
}

export async function createSchoolInvoiceCheckout(actor: VerifiedSchoolActor, invoiceId: string) {
  const context = schoolContext(actor);
  if (!z.uuid().safeParse(invoiceId).success) throw new SchoolBillingError("Invalid invoice.", 400, "INVALID_INPUT");
  const { keyId } = requireTestGateway();
  return withTenantTransaction(getPrismaClient(), context, async (tx) => {
    const allowed = await authorizeSchoolPermissionInTransaction(tx, { actor, permission: "school.billing.pay" });
    if (!allowed.allowed) throw new SchoolBillingError("This billing action is not authorized.", 403, "FORBIDDEN");
    await tx.$queryRaw`SELECT id FROM billing_invoices WHERE id = ${invoiceId}::uuid AND school_id = ${context.schoolId}::uuid FOR UPDATE`;
    const invoice = await tx.billingInvoice.findFirst({ where: { id: invoiceId, schoolId: context.schoolId } });
    if (!invoice?.issueDate || !["ISSUED", "PARTIALLY_PAID", "OVERDUE"].includes(invoice.status)) {
      throw new SchoolBillingError("Only an issued invoice with a balance can be paid online.", 409, "CONFLICT");
    }
    const storage = z.object({ purpose: z.literal("STORAGE_PACK"), subscriptionId: z.uuid() }).safeParse(invoice.snapshot);
    if (storage.success) await storageSubscription(tx, context.schoolId, storage.data.subscriptionId, invoice.currency);
    const outstanding = BigInt(invoice.totalMinor) - BigInt(invoice.paidMinor);
    if (outstanding <= 0n) throw new SchoolBillingError("This invoice has no outstanding balance.", 409, "CONFLICT");
    if (outstanding > BigInt(Number.MAX_SAFE_INTEGER)) {
      throw new SchoolBillingError("This invoice amount is outside the provider checkout range.", 409, "CONFLICT");
    }
    const pending = await tx.paymentAttempt.findFirst({
      where: { schoolId: context.schoolId, status: { in: ["CREATED", "AUTHORIZED", "FAILED"] }, expiresAt: { gt: new Date() },
        payment: { is: { provider: "RAZORPAY", metadata: { path: ["invoiceId"], equals: invoice.id } } } },
      include: { payment: true }, orderBy: { createdAt: "desc" },
    });
    if (pending) {
      if (BigInt(pending.amountMinor) === outstanding && pending.currency === invoice.currency) {
        return { keyId, orderId: pending.providerOrderId, paymentId: pending.paymentId,
          amountMinor: pending.amountMinor, currency: pending.currency };
      }
      throw new SchoolBillingError("An earlier payment attempt is still open. Wait for it to expire or reconcile its payment before creating another.", 409, "CHECKOUT_PENDING");
    }
    const paymentId = randomUUID();
    let orderResult;
    try {
      orderResult = await createRazorpayOrder({ amountMinor: outstanding, currency: invoice.currency,
        internalReference: paymentId, notes: { invoiceId: invoice.id, paymentId, schoolId: context.schoolId } });
    } catch {
      throw new SchoolBillingError("The payment provider could not create an order.", 503, "GATEWAY_UNAVAILABLE");
    }
    if (!orderResult.enabled || !orderResult.data || typeof orderResult.data !== "object" ||
        typeof (orderResult.data as { id?: unknown }).id !== "string" ||
        !/^order_[A-Za-z0-9]+$/.test((orderResult.data as { id: string }).id)) {
      throw new SchoolBillingError("The payment provider is unavailable.", 503, "GATEWAY_UNAVAILABLE");
    }
    const orderId = (orderResult.data as { id: string }).id;
    await tx.billingPayment.create({ data: {
      id: paymentId, schoolId: context.schoolId, status: "CREATED", method: "RAZORPAY_CHECKOUT",
      currency: invoice.currency, amountMinor: outstanding.toString(), provider: "RAZORPAY", providerOrderId: orderId,
      metadata: { invoiceId: invoice.id, invoiceNumber: invoice.invoiceNumber, source: "SCHOOL_CHECKOUT" },
    } });
    await tx.paymentAttempt.create({ data: {
      id: randomUUID(), schoolId: context.schoolId, paymentId, providerOrderId: orderId,
      amountMinor: outstanding.toString(), currency: invoice.currency, status: "CREATED",
      expiresAt: new Date(Date.now() + 15 * 60_000),
    } });
    return { keyId, orderId, paymentId, amountMinor: outstanding.toString(), currency: invoice.currency };
  });
}

export async function verifySchoolInvoiceCheckout(actor: VerifiedSchoolActor, input: unknown) {
  const context = schoolContext(actor);
  const parsed = paymentReferenceSchema.safeParse(input);
  if (!parsed.success) throw new SchoolBillingError("The provider payment reference is invalid.", 400, "INVALID_INPUT");
  const { keySecret } = requireTestGateway();
  if (!verifyRazorpayCheckoutSignature({ serverOrderId: parsed.data.orderId,
    paymentId: parsed.data.paymentId, signature: parsed.data.signature, keySecret })) {
    throw new SchoolBillingError("The provider signature is invalid.", 401, "INVALID_SIGNATURE");
  }
  let providerPayment: RazorpayPaymentSnapshot;
  try {
    const response = await fetchRazorpayPayment(parsed.data.paymentId);
    if (!response.enabled) throw new Error();
    providerPayment = parseRazorpayPaymentSnapshot(response.data);
  } catch {
    throw new SchoolBillingError("The payment provider could not confirm this payment yet. It can be checked again from the invoice.", 503, "RECONCILIATION_PENDING");
  }
  if (providerPayment.id !== parsed.data.paymentId || providerPayment.orderId !== parsed.data.orderId) {
    throw new SchoolBillingError("The provider payment does not match this checkout.", 409, "RECONCILIATION_REQUIRED");
  }
  return withTenantTransaction(getPrismaClient(), context, async (tx) => {
    const allowed = await authorizeSchoolPermissionInTransaction(tx, { actor, permission: "school.billing.pay" });
    if (!allowed.allowed) throw new SchoolBillingError("This billing action is not authorized.", 403, "FORBIDDEN");
    return applyProviderSnapshot(tx, context.schoolId, providerPayment);
  });
}

export async function reconcileRazorpayWebhookSnapshot(snapshot: RazorpayPaymentSnapshot) {
  return getPrismaClient().$transaction(async (tx) => {
    await tx.$executeRaw`SELECT set_config('app.webhook_provider', 'razorpay', true)`;
    const [resolved] = await tx.$queryRaw<Array<{ school_id: string | null }>>`
      SELECT public.billing_webhook_school_for_order(${snapshot.orderId}) AS school_id`;
    if (!resolved?.school_id) return { status: "IGNORED" as const };
    await tx.$executeRaw`SELECT set_config('app.current_school_id', ${resolved.school_id}, true)`;
    const result = await applyProviderSnapshot(tx, resolved.school_id, snapshot);
    return { ...result, status: result.status as "AUTHORIZED" | "FAILED" | "CAPTURED" };
  });
}

export async function reconcileRazorpayPaymentLinkSnapshot(
  providerLinkId: string,
  snapshot: RazorpayPaymentSnapshot,
) {
  if (!/^plink_[A-Za-z0-9]+$/.test(providerLinkId)) throw new SchoolBillingError("The payment link reference is invalid.", 400, "INVALID_INPUT");
  return getPrismaClient().$transaction(async (tx) => {
    await tx.$executeRaw`SELECT set_config('app.webhook_provider', 'razorpay', true)`;
    const [resolved] = await tx.$queryRaw<Array<{ school_id: string | null }>>`
      SELECT public.billing_webhook_school_for_payment_link(${providerLinkId}) AS school_id`;
    if (!resolved?.school_id) return { status: "IGNORED" as const };
    await tx.$executeRaw`SELECT set_config('app.current_school_id', ${resolved.school_id}, true)`;
    const [locked] = await tx.$queryRaw<Array<{
      id: string; invoice_id: string; payment_id: string | null; status: string;
      amount_minor: string; currency: string;
    }>>`SELECT id, invoice_id, payment_id, status, amount_minor, currency
      FROM billing_payment_links WHERE provider_link_id = ${providerLinkId} FOR UPDATE`;
    if (!locked) return { status: "IGNORED" as const };
    if (snapshot.status !== "CAPTURED") return { status: snapshot.status };
    if (locked.status === "RECONCILIATION_REQUIRED" && locked.payment_id) {
      return { status: "CAPTURED" as const, reconciliationRequired: true };
    }

    let paymentId = locked.payment_id;
    const exactTerms = snapshot.amountMinor === BigInt(locked.amount_minor) && snapshot.currency === locked.currency;
    if (!paymentId) {
      paymentId = randomUUID();
      await tx.billingPayment.create({ data: {
        id: paymentId, schoolId: resolved.school_id, status: "CREATED", method: "RAZORPAY_PAYMENT_LINK",
        currency: snapshot.currency, amountMinor: snapshot.amountMinor.toString(), provider: "RAZORPAY",
        providerPaymentId: snapshot.id, providerOrderId: snapshot.orderId,
        metadata: { invoiceId: locked.invoice_id, paymentLinkId: locked.id, source: "RAZORPAY_PAYMENT_LINK",
          ...(!exactTerms ? { reconciliationRequired: true, reconciliationReason: "PAYMENT_LINK_AMOUNT_OR_CURRENCY_MISMATCH" } : {}) },
      } });
      await tx.paymentAttempt.create({ data: {
        id: randomUUID(), schoolId: resolved.school_id, paymentId, providerOrderId: snapshot.orderId,
        amountMinor: snapshot.amountMinor.toString(), currency: snapshot.currency, status: "CAPTURED",
        expiresAt: new Date(Date.now() + 180 * 86_400_000),
      } });
      await tx.$executeRaw`UPDATE billing_payment_links SET payment_id = ${paymentId}::uuid,
        status = ${exactTerms ? "CREATED" : "RECONCILIATION_REQUIRED"}, updated_at = CURRENT_TIMESTAMP
        WHERE id = ${locked.id}::uuid`;
    }

    if (!exactTerms) {
      await tx.billingPayment.update({ where: { id: paymentId }, data: { status: "CAPTURED", capturedAt: new Date() } });
      await tx.paymentAttempt.updateMany({ where: { paymentId, schoolId: resolved.school_id }, data: { status: "CAPTURED" } });
      return { status: "CAPTURED" as const, reconciliationRequired: true };
    }

    const result = await applyProviderSnapshot(tx, resolved.school_id, snapshot);
    const reconciliationRequired = "reconciliationRequired" in result && result.reconciliationRequired === true;
    await tx.$executeRaw`UPDATE billing_payment_links SET
      status = ${reconciliationRequired ? "RECONCILIATION_REQUIRED" : "PAID"},
      paid_at = ${reconciliationRequired ? null : new Date()}, updated_at = CURRENT_TIMESTAMP
      WHERE id = ${locked.id}::uuid`;
    return { ...result, reconciliationRequired };
  });
}

export async function reconcileRazorpayPaymentLinkStatus(providerLinkId: string, status: "CANCELLED" | "EXPIRED") {
  if (!/^plink_[A-Za-z0-9]+$/.test(providerLinkId)) return { status: "IGNORED" as const };
  return getPrismaClient().$transaction(async (tx) => {
    await tx.$executeRaw`SELECT set_config('app.webhook_provider', 'razorpay', true)`;
    const [resolved] = await tx.$queryRaw<Array<{ school_id: string | null }>>`
      SELECT public.billing_webhook_school_for_payment_link(${providerLinkId}) AS school_id`;
    if (!resolved?.school_id) return { status: "IGNORED" as const };
    await tx.$executeRaw`SELECT set_config('app.current_school_id', ${resolved.school_id}, true)`;
    const updated = await tx.$queryRaw<Array<{ id: string }>>`UPDATE billing_payment_links
      SET status = ${status}, cancelled_at = ${status === "CANCELLED" ? new Date() : null}, updated_at = CURRENT_TIMESTAMP
      WHERE provider_link_id = ${providerLinkId} AND school_id = ${resolved.school_id}::uuid AND status = 'CREATED'
      RETURNING id`;
    return { status: updated.length ? status : "UNCHANGED" as const };
  });
}

export async function markRazorpayWebhookEventProcessed(providerEventId: string) {
  await getPrismaClient().$transaction(async (tx) => {
    await tx.$executeRaw`SELECT set_config('app.webhook_provider', 'razorpay', true)`;
    await tx.$queryRaw`SELECT public.mark_razorpay_webhook_event_processed(${providerEventId})`;
  });
}
