import "server-only";
import { createHash, createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import {
  createSandboxGatewayAdapter,
  GatewayNotConfiguredError,
  validateWebhookAgainstOrder,
  type CurrencyCode,
} from "@arclivo/finance";
import { getPrismaClient } from "@arclivo/database/client";
import { withTenantTransaction } from "@arclivo/database/tenant";
import {
  assertLinkedStudentScope,
  FinanceServiceError,
  invalidateFinanceAndDashboardCaches,
  runFinanceTransaction,
  writeFinanceAudit,
} from "./finance-auth";
import { collectOrRecordStudentFeePaymentInTx } from "./fees.service";

function serializeBigIntFields<T>(value: T): T {
  return JSON.parse(
    JSON.stringify(value, (_k, v) => (typeof v === "bigint" ? v.toString() : v)),
  ) as T;
}

export async function createStudentFeeCheckoutOrder(
  input:
    | {
        studentId: string;
        invoiceId: string;
        provider: "RAZORPAY" | "CASHFREE";
        idempotencyKey: string;
        amountMinor?: string;
      }
    | { studentId: string; resumeOrderId: string },
) {
  return runFinanceTransaction(
    ["school.fees.collect", "school.fees.view", "fees.view"],
    async (tx, scope) => {
      assertLinkedStudentScope(scope, input.studentId);

      // A signed-in browser resumes the Android order. Never create a second order here.
      const resume = "resumeOrderId" in input;
      const requestedMinor =
        !resume && input.amountMinor !== undefined ? BigInt(input.amountMinor) : null;
      if (requestedMinor !== null && requestedMinor <= 0n) {
        throw new FinanceServiceError(
          "Payment amount must be greater than zero.",
          400,
          "INVALID_AMOUNT",
        );
      }

      const existing = await tx.paymentOrder.findFirst({
        where: {
          schoolId: scope.schoolId,
          ...(resume
            ? {
                id: input.resumeOrderId,
                studentId: input.studentId,
                initiatedByUserId: scope.actorId,
              }
            : { idempotencyKey: input.idempotencyKey }),
        },
        include: {
          gatewayAccount: {
            select: { provider: true, merchantAccountId: true, mode: true, enabled: true },
          },
        },
      });
      const savedIds =
        existing && Array.isArray(existing.invoiceIds) ? existing.invoiceIds.map(String) : [];
      const invoiceId = resume ? savedIds[0] : input.invoiceId;
      if (!invoiceId || (resume && !existing)) {
        throw new FinanceServiceError(
          "Payment order not found for this child.",
          404,
          "ORDER_NOT_FOUND",
        );
      }
      if (existing) {
        if (
          existing.studentId !== input.studentId ||
          existing.initiatedByUserId !== scope.actorId ||
          savedIds.length !== 1 ||
          savedIds[0] !== invoiceId ||
          (!resume &&
            (existing.gatewayAccount.provider !== input.provider ||
              (requestedMinor !== null && existing.amountMinor !== requestedMinor)))
        ) {
          throw new FinanceServiceError(
            "This checkout already belongs to a different payment.",
            409,
            "IDEMPOTENCY_KEY_CONFLICT",
          );
        }
        if (
          existing.status !== "CREATED" ||
          existing.expiresAt <= new Date() ||
          !existing.gatewayAccount.enabled ||
          !existing.providerOrderId ||
          existing.currency !== scope.currency ||
          (existing.gatewayAccount.mode === "LIVE" &&
            process.env.FINANCE_GATEWAY_ENABLED !== "true")
        ) {
          throw new FinanceServiceError(
            "This checkout is no longer available. Check payment history.",
            409,
            "ORDER_UNAVAILABLE",
          );
        }
      }

      const invoice = await tx.studentFeeInvoice.findFirst({
        where: {
          id: invoiceId,
          schoolId: scope.schoolId,
          studentId: input.studentId,
          status: { in: ["ISSUED", "PARTIALLY_PAID", "OVERDUE"] },
        },
        include: {
          student: true,
          paymentAllocations: { where: { payment: { is: { status: "VERIFIED" } } } },
          creditAllocations: true,
        },
      });
      if (!invoice)
        throw new FinanceServiceError("Payable fee invoice not found.", 404, "INVOICE_NOT_FOUND");

      const paid =
        invoice.paymentAllocations.reduce((s, a) => s + a.amountMinor, 0n) +
        invoice.creditAllocations.reduce((s, a) => s + a.amountMinor, 0n);
      const serverOutstandingMinor = invoice.totalMinor - paid;
      if (serverOutstandingMinor <= 0n) {
        throw new FinanceServiceError("Invoice already settled.", 409, "ALREADY_PAID");
      }
      if (requestedMinor !== null && requestedMinor > serverOutstandingMinor) {
        throw new FinanceServiceError(
          "Payment amount cannot exceed the outstanding invoice balance.",
          400,
          "AMOUNT_EXCEEDS_OUTSTANDING",
        );
      }
      if (existing) {
        if (
          existing.amountMinor > serverOutstandingMinor ||
          (!resume && requestedMinor === null && existing.amountMinor !== serverOutstandingMinor)
        ) {
          throw new FinanceServiceError(
            "The balance changed. Check the invoice before paying.",
            409,
            "BALANCE_CHANGED",
          );
        }
        return serializeBigIntFields({
          id: existing.id,
          amountMinor: existing.amountMinor,
          currency: existing.currency,
          providerOrderId: existing.providerOrderId,
          checkout: {
            provider: existing.gatewayAccount.provider,
            mode: existing.gatewayAccount.mode === "LIVE" ? "production" : "sandbox",
            localSandboxSimulation: existing.providerOrderId?.startsWith("sbx_") ?? false,
            providerOrderId: existing.providerOrderId,
            checkoutSessionId: existing.checkoutSessionId,
            checkoutKey:
              existing.gatewayAccount.provider === "RAZORPAY"
                ? existing.gatewayAccount.merchantAccountId
                : null,
          },
        });
      }
      if (resume) throw new FinanceServiceError("Checkout unavailable.", 404, "ORDER_NOT_FOUND");
      const checkoutAmountMinor = requestedMinor ?? serverOutstandingMinor;

      const gatewayAcc = await tx.paymentGatewayAccount.findFirst({
        where: { schoolId: scope.schoolId, provider: input.provider, enabled: true },
      });
      if (!gatewayAcc) {
        throw new FinanceServiceError(
          `School merchant gateway ${input.provider} is not configured/enabled for this school.`,
          400,
          "GATEWAY_NOT_CONFIGURED",
        );
      }

      const secretReference = gatewayAcc.credentialSecretRef;
      const secret =
        (secretReference ? process.env[secretReference] : undefined) ??
        process.env[
          input.provider === "RAZORPAY"
            ? "RAZORPAY_SCHOOL_API_SECRET"
            : "CASHFREE_SCHOOL_API_SECRET"
        ];
      const allowLocalSandbox =
        process.env.NODE_ENV !== "production" &&
        gatewayAcc.mode !== "LIVE" &&
        process.env.FINANCE_GATEWAY_ENABLED !== "true" &&
        (!secret || process.env.FINANCE_SANDBOX_LOCAL === "true");

      let checkoutResult: {
        providerOrderId: string;
        checkoutSessionId?: string;
        checkoutKey?: string;
      };
      if (allowLocalSandbox) {
        const suffix = randomUUID().replace(/-/g, "").slice(0, 14);
        checkoutResult = {
          providerOrderId: `sbx_${input.provider.toLowerCase()}_${suffix}`,
          checkoutSessionId: `sbx_sess_${suffix}`,
          checkoutKey: input.provider === "RAZORPAY" ? gatewayAcc.merchantAccountId : undefined,
        };
      } else {
        const adapter = createSandboxGatewayAdapter(input.provider);
        try {
          const customer = await tx.user.findUnique({
            where: { id: scope.actorId },
            select: { email: true, phone: true },
          });
          checkoutResult = await adapter.createCheckoutOrder({
            schoolId: scope.schoolId,
            merchantAccountId: gatewayAcc.merchantAccountId,
            internalOrderId: randomUUID(),
            amountMinor: checkoutAmountMinor,
            currency: scope.currency,
            studentAdmissionNumber: invoice.student.admissionNumber,
            receiptLabel: invoice.invoiceNumber,
            mode: gatewayAcc.mode === "LIVE" ? "LIVE" : "SANDBOX",
            credentialSecret: secret,
            customerEmail: customer?.email,
            customerPhone: customer?.phone,
            returnUrl: `${(process.env.APP_URL ?? "http://localhost:3000").replace(/\/$/, "")}/portal/parent/payments?cashfree_order_id={order_id}`,
          });
        } catch (err) {
          if (err instanceof GatewayNotConfiguredError) {
            throw new FinanceServiceError(err.message, 403, "LIVE_GATEWAY_DISABLED");
          }
          throw err;
        }
      }

      const order = await tx.paymentOrder.create({
        data: {
          schoolId: scope.schoolId,
          studentId: invoice.studentId,
          gatewayAccountId: gatewayAcc.id,
          invoiceIds: [invoice.id],
          amountMinor: checkoutAmountMinor,
          currency: scope.currency,
          idempotencyKey: input.idempotencyKey,
          providerOrderId: checkoutResult.providerOrderId,
          checkoutSessionId: checkoutResult.checkoutSessionId ?? null,
          status: "CREATED",
          initiatedByUserId: scope.actorId,
          expiresAt: new Date(Date.now() + 30 * 60_000),
        },
      });

      await writeFinanceAudit(tx, scope, {
        action: "finance.checkout_order.created",
        entityType: "PaymentOrder",
        entityId: order.id,
        metadata: {
          provider: input.provider,
          amountMinor: checkoutAmountMinor.toString(),
          localSandboxSimulation: allowLocalSandbox,
        },
      });

      return serializeBigIntFields({
        ...order,
        checkout: {
          provider: input.provider,
          mode: gatewayAcc.mode === "LIVE" ? "production" : "sandbox",
          localSandboxSimulation: allowLocalSandbox,
          providerOrderId: checkoutResult.providerOrderId,
          checkoutSessionId: checkoutResult.checkoutSessionId ?? null,
          checkoutKey: checkoutResult.checkoutKey ?? null,
        },
      });
    },
    { allowLinkedGuardianAccess: true },
  );
}

export async function verifyStudentFeeCheckout(input: {
  orderId?: string;
  providerOrderId?: string;
  provider: "RAZORPAY" | "CASHFREE";
  providerPaymentId?: string;
  signature?: string;
}) {
  return runFinanceTransaction(["school.fees.view", "fees.view"], async (tx, scope) => {
    const order = await tx.paymentOrder.findFirst({
      where: {
        schoolId: scope.schoolId,
        gatewayAccount: { provider: input.provider },
        ...(input.orderId ? { id: input.orderId } : { providerOrderId: input.providerOrderId }),
      },
      include: { gatewayAccount: true },
    });
    if (!order) throw new FinanceServiceError("Online payment order not found.", 404, "ORDER_NOT_FOUND");
    assertLinkedStudentScope(scope, order.studentId);
    if (order.status === "CAPTURED") {
      if (input.providerPaymentId && order.providerPaymentId !== input.providerPaymentId) throw new FinanceServiceError("This order is already linked to another payment.", 409, "PAYMENT_ID_CONFLICT");
      return { id: order.id, status: order.status };
    }
    if (order.status === "FAILED" || order.status === "MISMATCH") return { id: order.id, status: order.status };
    if (order.expiresAt < new Date()) throw new FinanceServiceError("This checkout has expired. Start a new payment attempt.", 409, "ORDER_EXPIRED");
    const secretRef = order.gatewayAccount.credentialSecretRef;
    const secret = (secretRef ? process.env[secretRef] : undefined) ?? process.env[input.provider === "RAZORPAY" ? "RAZORPAY_SCHOOL_API_SECRET" : "CASHFREE_SCHOOL_API_SECRET"];
    if (!secret) throw new FinanceServiceError("Payment verification is temporarily unavailable because gateway credentials are not configured.", 503, "GATEWAY_CREDENTIALS_MISSING");

    let verifiedPaymentId: string | null = null;
    let captured = false;
    let amountMinor = 0n;
    let currency = "";
    if (input.provider === "RAZORPAY") {
      if (!input.providerPaymentId || !input.signature || !order.providerOrderId || input.providerOrderId !== order.providerOrderId) {
        throw new FinanceServiceError("Razorpay checkout details do not match this order.", 400, "CHECKOUT_DETAILS_INVALID");
      }
      const expected = createHmac("sha256", secret).update(`${order.providerOrderId}|${input.providerPaymentId}`).digest("hex");
      const provided = input.signature.toLowerCase();
      const expectedBytes = Buffer.from(expected, "hex");
      const providedBytes = /^[a-f0-9]{64}$/i.test(provided) ? Buffer.from(provided, "hex") : Buffer.alloc(0);
      if (expectedBytes.length !== providedBytes.length || !timingSafeEqual(expectedBytes, providedBytes)) {
        throw new FinanceServiceError("Razorpay payment signature is invalid.", 401, "INVALID_PAYMENT_SIGNATURE");
      }
      const apiResponse = await fetch(`https://api.razorpay.com/v1/payments/${encodeURIComponent(input.providerPaymentId)}`, {
        headers: { authorization: `Basic ${Buffer.from(`${order.gatewayAccount.merchantAccountId}:${secret}`).toString("base64")}` },
        signal: AbortSignal.timeout(12_000),
      }).catch(() => null);
      if (!apiResponse?.ok) throw new FinanceServiceError("Razorpay payment status could not be verified. Retry shortly.", 503, "PROVIDER_UNAVAILABLE");
      const payment = await apiResponse.json() as { id?: string; order_id?: string; amount?: number; currency?: string; status?: string };
      if (payment.order_id !== order.providerOrderId || payment.id !== input.providerPaymentId) throw new FinanceServiceError("Razorpay payment reference does not match this order.", 409, "PROVIDER_ORDER_MISMATCH");
      amountMinor = BigInt(payment.amount ?? 0);
      currency = String(payment.currency ?? "").toUpperCase();
      captured = payment.status === "captured";
      verifiedPaymentId = payment.id ?? null;
    } else {
      if (!order.providerOrderId || (input.providerOrderId && input.providerOrderId !== order.providerOrderId)) throw new FinanceServiceError("Cashfree checkout order does not match.", 400, "CHECKOUT_DETAILS_INVALID");
      const baseUrl = order.gatewayAccount.mode === "LIVE" ? "https://api.cashfree.com/pg" : "https://sandbox.cashfree.com/pg";
      const response = await fetch(`${baseUrl}/orders/${encodeURIComponent(order.providerOrderId)}/payments`, {
        headers: { "x-client-id": order.gatewayAccount.merchantAccountId, "x-client-secret": secret, "x-api-version": "2025-01-01" },
        signal: AbortSignal.timeout(12_000),
      }).catch(() => null);
      if (!response?.ok) throw new FinanceServiceError("Cashfree payment status could not be verified. Retry shortly.", 503, "PROVIDER_UNAVAILABLE");
      const payments = await response.json() as Array<{ cf_payment_id?: string | number; payment_status?: string; payment_amount?: number; payment_currency?: string }>;
      const success = payments.find((payment) => payment.payment_status === "SUCCESS");
      if (success) {
        amountMinor = BigInt(Math.round(Number(success.payment_amount ?? 0) * 100));
        currency = String(success.payment_currency ?? "").toUpperCase();
        captured = true;
        verifiedPaymentId = String(success.cf_payment_id ?? "");
      } else if (payments.length > 0 && payments.every((payment) => ["FAILED", "USER_DROPPED"].includes(String(payment.payment_status)))) {
        await tx.paymentOrder.update({ where: { id: order.id }, data: { status: "FAILED" } });
        return { id: order.id, status: "FAILED" };
      }
    }

    if (!captured) return { id: order.id, status: "PENDING" };
    if (amountMinor !== order.amountMinor || currency !== order.currency) {
      await tx.paymentOrder.update({ where: { id: order.id }, data: { status: "MISMATCH" } });
      return { id: order.id, status: "MISMATCH" };
    }
    const student = await tx.student.findFirst({ where: { id: order.studentId, schoolId: order.schoolId }, select: { currentBranchId: true } });
    const branchId = student?.currentBranchId ?? (await tx.branch.findFirst({ where: { schoolId: order.schoolId }, select: { id: true } }))?.id;
    if (!branchId) throw new FinanceServiceError("A school branch is required to record the verified payment.", 409, "BRANCH_REQUIRED");
    const invoiceIds = Array.isArray(order.invoiceIds) ? order.invoiceIds.map(String) : [];
    await collectOrRecordStudentFeePaymentInTx(tx, {
      schoolId: order.schoolId,
      actorId: order.initiatedByUserId ?? scope.actorId,
      actorMembershipId: scope.actorMembershipId,
      currency: order.currency as CurrencyCode,
    }, {
      studentId: order.studentId,
      branchId,
      amountMinor,
      method: "CARD",
      externalReference: verifiedPaymentId ?? undefined,
      bankAccountId: null,
      paymentOrderId: order.id,
      idempotencyKey: `PAYMENT_ORDER:${order.id}`,
      allocations: invoiceIds.map((invoiceId) => ({ invoiceId })),
      verifyImmediately: true,
      collectorName: `${input.provider} Verified Gateway`,
    });
    await tx.paymentOrder.update({ where: { id: order.id }, data: { status: "CAPTURED", providerPaymentId: verifiedPaymentId } });
    await writeFinanceAudit(tx, scope, { action: "finance.checkout_order.verified", entityType: "PaymentOrder", entityId: order.id, metadata: { provider: input.provider, providerPaymentId: verifiedPaymentId } });
    const notificationRecipient = order.initiatedByUserId ?? scope.actorId;
    await tx.schoolNotification.upsert({
      where: { schoolId_recipientUserId_dedupeKey: { schoolId: order.schoolId, recipientUserId: notificationRecipient, dedupeKey: `payment-order-verified:${order.id}` } },
      create: {
        schoolId: order.schoolId, recipientUserId: notificationRecipient, category: "billing", severity: "SUCCESS",
        title: "Online fee payment verified", body: `Payment ${verifiedPaymentId ?? order.id} was verified and applied to the fee ledger.`,
        actionHref: "/portal/parent/payments", entityType: "PaymentOrder", entityId: order.id, dedupeKey: `payment-order-verified:${order.id}`,
      },
      update: {},
    });
    await invalidateFinanceAndDashboardCaches(order.schoolId);
    return { id: order.id, status: "CAPTURED" };
  }, { allowLinkedGuardianAccess: true });
}

/**
 * Verifies or rejects a local SANDBOX PaymentOrder server-side without relying on
 * client-supplied paid flags. Strictly disabled for LIVE gateway accounts.
 */
export async function processSandboxFeePaymentSimulation(input: {
  orderId: string;
  outcome: "SUCCEED" | "FAIL" | "PENDING";
}) {
  return runFinanceTransaction(
    ["school.fees.collect", "school.fees.view", "fees.view"],
    async (tx, scope) => {
      const order = await tx.paymentOrder.findFirst({
        where: { id: input.orderId, schoolId: scope.schoolId },
        include: { gatewayAccount: true },
      });
      if (!order) {
        throw new FinanceServiceError("Payment order not found.", 404, "ORDER_NOT_FOUND");
      }
      assertLinkedStudentScope(scope, order.studentId);
      if (process.env.NODE_ENV === "production" || order.gatewayAccount.mode === "LIVE" || process.env.FINANCE_GATEWAY_ENABLED === "true") {
        throw new FinanceServiceError(
          "Sandbox simulation is blocked for live merchant gateways.",
          403,
          "SANDBOX_SIMULATION_FORBIDDEN",
        );
      }
      if (!(order.providerOrderId ?? "").startsWith("sbx_")) {
        throw new FinanceServiceError(
          "Only local sandbox orders can be processed via sandbox simulation.",
          400,
          "NOT_A_SANDBOX_ORDER",
        );
      }
      if (order.status === "CAPTURED") {
        return { id: order.id, status: "CAPTURED", providerPaymentId: order.providerPaymentId };
      }
      if (order.expiresAt < new Date()) {
        await tx.paymentOrder.update({ where: { id: order.id }, data: { status: "FAILED" } });
        throw new FinanceServiceError("Sandbox payment order has expired.", 409, "ORDER_EXPIRED");
      }

      if (input.outcome === "PENDING") {
        return { id: order.id, status: order.status };
      }

      if (input.outcome === "FAIL") {
        await tx.paymentOrder.update({ where: { id: order.id }, data: { status: "FAILED" } });
        await writeFinanceAudit(tx, scope, {
          action: "finance.sandbox_order.failed",
          entityType: "PaymentOrder",
          entityId: order.id,
          metadata: { provider: order.gatewayAccount.provider },
        });
        return { id: order.id, status: "FAILED" };
      }

      const sandboxPaymentId = `sbx_pay_${randomUUID().replace(/-/g, "").slice(0, 14)}`;
      const student = await tx.student.findFirst({
        where: { id: order.studentId, schoolId: order.schoolId },
        select: { currentBranchId: true },
      });
      const branchId =
        student?.currentBranchId ??
        (await tx.branch.findFirst({ where: { schoolId: order.schoolId }, select: { id: true } }))?.id;
      if (!branchId) {
        throw new FinanceServiceError("A school branch is required to record payment.", 409, "BRANCH_REQUIRED");
      }

      const invoiceIds = Array.isArray(order.invoiceIds) ? order.invoiceIds.map(String) : [];
      const recorded = await collectOrRecordStudentFeePaymentInTx(
        tx,
        {
          schoolId: order.schoolId,
          actorId: order.initiatedByUserId ?? scope.actorId,
          actorMembershipId: scope.actorMembershipId,
          currency: order.currency as CurrencyCode,
        },
        {
          studentId: order.studentId,
          branchId,
          amountMinor: order.amountMinor,
          method: "CARD",
          externalReference: sandboxPaymentId,
          bankAccountId: null,
          paymentOrderId: order.id,
          idempotencyKey: `PAYMENT_ORDER:${order.id}`,
          allocations: invoiceIds.map((invoiceId) => ({ invoiceId })),
          verifyImmediately: true,
          collectorName: `${order.gatewayAccount.provider} Sandbox`,
        },
      );

      await tx.paymentOrder.update({
        where: { id: order.id },
        data: { status: "CAPTURED", providerPaymentId: sandboxPaymentId },
      });
      await writeFinanceAudit(tx, scope, {
        action: "finance.sandbox_order.captured",
        entityType: "PaymentOrder",
        entityId: order.id,
        metadata: {
          provider: order.gatewayAccount.provider,
          providerPaymentId: sandboxPaymentId,
          amountMinor: order.amountMinor.toString(),
        },
      });
      const notificationRecipient = order.initiatedByUserId ?? scope.actorId;
      await tx.schoolNotification.upsert({
        where: {
          schoolId_recipientUserId_dedupeKey: {
            schoolId: order.schoolId,
            recipientUserId: notificationRecipient,
            dedupeKey: `payment-order-verified:${order.id}`,
          },
        },
        create: {
          schoolId: order.schoolId,
          recipientUserId: notificationRecipient,
          category: "billing",
          severity: "SUCCESS",
          title: "Sandbox fee payment verified",
          body: `Sandbox payment ${sandboxPaymentId} was verified and applied to the fee ledger.`,
          actionHref: "/portal/parent/payments",
          entityType: "PaymentOrder",
          entityId: order.id,
          dedupeKey: `payment-order-verified:${order.id}`,
        },
        update: {},
      });
      await invalidateFinanceAndDashboardCaches(order.schoolId);
      return serializeBigIntFields({
        id: order.id,
        status: "CAPTURED",
        providerPaymentId: sandboxPaymentId,
        paymentId: recorded.payment.id,
        receiptId: recorded.receipt?.id ?? null,
        receiptNumber: recorded.receipt?.receiptNumber ?? null,
      });
    },
    { allowLinkedGuardianAccess: true },
  );
}

/**
 * Unauthenticated raw-body webhook entrypoint. Validates HMAC-SHA256 against the configured
 * school webhook endpoint, checks replay & merchant binding, and settles invoices transactionally.
 */
export async function handleSchoolPaymentWebhook(input: {
  provider: string;
  endpointId: string;
  rawBody: string;
  signatureHeader: string;
  webhookTimestamp?: string;
}) {
  const normalizedProvider = input.provider.toUpperCase();
  if (normalizedProvider !== "RAZORPAY" && normalizedProvider !== "CASHFREE") {
    throw new FinanceServiceError("Unsupported payment provider webhook.", 404, "PROVIDER_NOT_SUPPORTED");
  }

  const adapter = createSandboxGatewayAdapter(normalizedProvider);
  const bodySha256 = createHash("sha256").update(input.rawBody).digest("hex");

  // Locate gateway account securely without blindly trusting payload tenant fields
  const prisma = getPrismaClient();
  const gatewayLookup = await prisma.paymentGatewayAccount.findFirst({
    where: { id: input.endpointId, provider: normalizedProvider },
    select: { id: true, schoolId: true, merchantAccountId: true, webhookSecretRef: true, mode: true },
  });
  if (!gatewayLookup) {
    throw new FinanceServiceError("Webhook endpoint not registered.", 404, "ENDPOINT_NOT_FOUND");
  }

  const secretReference = gatewayLookup.webhookSecretRef;
  const webhookSecret =
    process.env[`FINANCE_WEBHOOK_SECRET_${gatewayLookup.id.replace(/-/g, "_")}`] ??
    (secretReference ? process.env[secretReference] : undefined) ??
    process.env[normalizedProvider === "RAZORPAY" ? "RAZORPAY_SCHOOL_WEBHOOK_SECRET" : "CASHFREE_SCHOOL_WEBHOOK_SECRET"] ??
    "";
  let signatureValid = false;
  if (webhookSecret && normalizedProvider === "CASHFREE" && input.webhookTimestamp && /^\d{10,16}$/.test(input.webhookTimestamp)) {
    const expected = createHmac("sha256", webhookSecret).update(`${input.webhookTimestamp}${input.rawBody}`).digest("base64");
    const expectedBytes = Buffer.from(expected);
    const receivedBytes = Buffer.from(input.signatureHeader.trim());
    signatureValid = expectedBytes.length === receivedBytes.length && timingSafeEqual(expectedBytes, receivedBytes);
  } else if (webhookSecret && normalizedProvider === "RAZORPAY") {
    signatureValid = adapter.verifyWebhookSignature(input.rawBody, input.signatureHeader, webhookSecret);
  }

  if (!signatureValid) {
    throw new FinanceServiceError("Invalid webhook signature.", 401, "INVALID_WEBHOOK_SIGNATURE");
  }

  const eventPayload = adapter.parseWebhookEvent(input.rawBody);
  if (!eventPayload.providerEventId || !eventPayload.providerOrderId || !eventPayload.providerPaymentId) {
    throw new FinanceServiceError("Webhook payload is missing its payment references.", 400, "WEBHOOK_REFERENCES_MISSING");
  }

  return withTenantTransaction(
    prisma,
    { schoolId: gatewayLookup.schoolId },
    async (tx) => {
      const existingEvent = await tx.schoolPaymentWebhookEvent.findUnique({
        where: {
          schoolId_provider_providerEventId: {
            schoolId: gatewayLookup.schoolId,
            provider: normalizedProvider,
            providerEventId: eventPayload.providerEventId,
          },
        },
      });
      if (existingEvent) {
        return { duplicate: true, status: existingEvent.processingStatus, eventId: existingEvent.id };
      }

      const webhookRow = await tx.schoolPaymentWebhookEvent.create({
        data: {
          schoolId: gatewayLookup.schoolId,
          gatewayAccountId: gatewayLookup.id,
          provider: normalizedProvider,
          providerEventId: eventPayload.providerEventId,
          bodySha256,
          eventType: eventPayload.eventType,
          processingStatus: "PROCESSING",
        },
      });

      const order = await tx.paymentOrder.findFirst({
        where: {
          schoolId: gatewayLookup.schoolId,
          gatewayAccountId: gatewayLookup.id,
          providerOrderId: eventPayload.providerOrderId,
        },
      });

      if (!order) {
        await tx.schoolPaymentWebhookEvent.update({
          where: { id: webhookRow.id },
          data: {
            processingStatus: "REJECTED",
            errorReason: "Matching payment order not found for tenant/gateway",
            processedAt: new Date(),
          },
        });
        return { duplicate: false, status: "REJECTED", reason: "Order not found" };
      }
      if (order.status === "CAPTURED") {
        const samePayment = order.providerPaymentId === eventPayload.providerPaymentId;
        await tx.schoolPaymentWebhookEvent.update({ where: { id: webhookRow.id }, data: {
          processingStatus: samePayment ? "PROCESSED" : "REJECTED",
          errorReason: samePayment ? null : "A captured order cannot be settled by a different payment reference",
          processedAt: new Date(),
        } });
        return { duplicate: samePayment, status: samePayment ? "ALREADY_CAPTURED" : "REJECTED" };
      }

      const check = validateWebhookAgainstOrder({
        webhook: eventPayload,
        expectedSchoolId: order.schoolId,
        actualSchoolId: gatewayLookup.schoolId,
        expectedAmountMinor: order.amountMinor,
        expectedCurrency: order.currency as CurrencyCode,
        expectedMerchantId: gatewayLookup.merchantAccountId,
      });

      if (!check.ok) {
        await tx.schoolPaymentWebhookEvent.update({
          where: { id: webhookRow.id },
          data: {
            processingStatus: "FAILED",
            errorReason: check.reason ?? "Validation mismatch",
            processedAt: new Date(),
          },
        });
        await tx.paymentOrder.update({ where: { id: order.id }, data: { status: "MISMATCH" } });
        return { duplicate: false, status: "FAILED", reason: check.reason };
      }

      if (eventPayload.eventType === "payment.failed") {
        await tx.paymentOrder.update({ where: { id: order.id }, data: { status: "FAILED" } });
        await tx.schoolPaymentWebhookEvent.update({
          where: { id: webhookRow.id },
          data: { processingStatus: "PROCESSED", processedAt: new Date() },
        });
        return { duplicate: false, status: "FAILED_RECORDED" };
      }

      if (eventPayload.eventType === "payment.captured") {
        const student = await tx.student.findFirst({ where: { id: order.studentId, schoolId: order.schoolId } });
        const branchId = student?.currentBranchId ?? (await tx.branch.findFirst({ where: { schoolId: order.schoolId }, select: { id: true } }))?.id;
        if (!branchId) throw new FinanceServiceError("A school branch is required to record the verified payment.", 409, "BRANCH_REQUIRED");
        const invoiceIds = Array.isArray(order.invoiceIds) ? order.invoiceIds.map(String) : [];

        // Reconcile concurrent offline payment: allocatePayment allocates up to remaining balance
        // and places any verified excess cleanly into StudentCredit instead of over-allocating!
        await collectOrRecordStudentFeePaymentInTx(
          tx,
          {
            schoolId: order.schoolId,
            actorId: order.initiatedByUserId ?? order.schoolId,
            actorMembershipId: order.initiatedByUserId ?? order.schoolId,
            currency: order.currency as CurrencyCode,
          },
          {
            studentId: order.studentId,
            branchId,
            amountMinor: eventPayload.amountMinor,
            method: "CARD",
            externalReference: eventPayload.providerPaymentId,
            bankAccountId: null,
            paymentOrderId: order.id,
            idempotencyKey: `PAYMENT_ORDER:${order.id}`,
            allocations: invoiceIds.map((invId) => ({ invoiceId: invId })),
            verifyImmediately: true,
            collectorName: `${normalizedProvider} Verified Gateway`,
          },
        );

        await tx.paymentOrder.update({
          where: { id: order.id },
          data: { status: "CAPTURED", providerPaymentId: eventPayload.providerPaymentId },
        });
        if (order.initiatedByUserId) await tx.schoolNotification.upsert({
          where: { schoolId_recipientUserId_dedupeKey: { schoolId: order.schoolId, recipientUserId: order.initiatedByUserId, dedupeKey: `payment-order-verified:${order.id}` } },
          create: {
            schoolId: order.schoolId, recipientUserId: order.initiatedByUserId, category: "billing", severity: "SUCCESS",
            title: "Online fee payment verified", body: `Payment ${eventPayload.providerPaymentId} was verified and applied to the fee ledger.`,
            actionHref: "/portal/parent/payments", entityType: "PaymentOrder", entityId: order.id, dedupeKey: `payment-order-verified:${order.id}`,
          },
          update: {},
        });
      }

      await tx.schoolPaymentWebhookEvent.update({
        where: { id: webhookRow.id },
        data: { processingStatus: "PROCESSED", processedAt: new Date() },
      });
      await invalidateFinanceAndDashboardCaches(gatewayLookup.schoolId);
      return { duplicate: false, status: "PROCESSED", eventId: webhookRow.id };
    },
  );
}
