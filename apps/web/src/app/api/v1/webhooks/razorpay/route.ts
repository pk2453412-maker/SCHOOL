import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import {
  fetchRazorpayPayment,
  parseRazorpayPaymentSnapshot,
  verifyRazorpayWebhookSignature,
} from "@arclivo/billing/providers/razorpay";
import { getPrismaClient } from "@arclivo/database/client";
import { createHash, randomUUID } from "node:crypto";
import {
  markRazorpayWebhookEventProcessed,
  reconcileRazorpayPaymentLinkSnapshot,
  reconcileRazorpayPaymentLinkStatus,
  reconcileRazorpayWebhookSnapshot,
} from "@/server/school/school-billing-gateway.service";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  const gatewayEnabled = process.env.BILLING_GATEWAY_ENABLED === "true";
  const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET?.trim();
  if (!gatewayEnabled || process.env.BILLING_MODE !== "test" || !webhookSecret) {
    return NextResponse.json(
      { error: "Razorpay webhook processing is disabled." },
      { status: 503 },
    );
  }

  const rawBody = Buffer.from(await request.arrayBuffer());
  const signature = request.headers.get("x-razorpay-signature") ?? "";
  if (!verifyRazorpayWebhookSignature({ rawBody, signature, webhookSecret })) {
    return NextResponse.json({ error: "Invalid webhook signature." }, { status: 401 });
  }

  let event: unknown;
  try {
    event = JSON.parse(rawBody.toString("utf8"));
  } catch {
    return NextResponse.json({ error: "Invalid webhook JSON." }, { status: 400 });
  }
  if (!event || typeof event !== "object" || !("event" in event)) {
    return NextResponse.json({ error: "Invalid webhook event structure." }, { status: 400 });
  }
  const eventId = request.headers.get("x-razorpay-event-id")?.trim();
  if (!eventId || eventId.length > 128) {
    return NextResponse.json({ error: "A verified Razorpay event identifier is required." }, { status: 400 });
  }
  const eventName = (event as { event?: unknown }).event;
  if (typeof eventName !== "string" || eventName.length > 128) {
    return NextResponse.json({ error: "Invalid webhook event name." }, { status: 400 });
  }
  const payloadHash = createHash("sha256").update(rawBody).digest("hex");
  try {
    await getPrismaClient().$transaction(async (tx) => {
      await tx.$executeRaw`SELECT set_config('app.webhook_provider', 'razorpay', true)`;
      await tx.paymentWebhookEvent.createMany({
        data: [{
          id: randomUUID(),
          provider: "razorpay",
          providerEventId: eventId,
          eventName,
          payloadHash,
          payload: { event: eventName, accepted: true },
        }],
        skipDuplicates: true,
      });
    });
  } catch {
    return NextResponse.json({ error: "Webhook could not be durably accepted." }, { status: 503 });
  }
  const supportedEvents = new Set([
    "payment.authorized", "payment.captured", "payment.failed", "order.paid",
    "payment_link.paid", "payment_link.cancelled", "payment_link.expired",
  ]);
  if (!supportedEvents.has(eventName)) {
    await markRazorpayWebhookEventProcessed(eventId);
    return NextResponse.json({ accepted: true, reconciled: false });
  }
  const payload = event as { payload?: { payment?: { entity?: unknown }; order?: { entity?: unknown } } };
  if (eventName === "payment_link.cancelled" || eventName === "payment_link.expired") {
    const paymentLinkEntity = (event as { payload?: { payment_link?: { entity?: unknown } } }).payload?.payment_link?.entity;
    const linkId = paymentLinkEntity && typeof paymentLinkEntity === "object" && !Array.isArray(paymentLinkEntity)
      ? (paymentLinkEntity as { id?: unknown }).id : null;
    if (typeof linkId !== "string") return NextResponse.json({ error: "Payment link notification is incomplete." }, { status: 503 });
    await reconcileRazorpayPaymentLinkStatus(linkId, eventName === "payment_link.cancelled" ? "CANCELLED" : "EXPIRED");
    await markRazorpayWebhookEventProcessed(eventId);
    return NextResponse.json({ accepted: true, reconciled: true });
  }
  if (eventName === "payment_link.paid") {
    const entities = event as { payload?: { payment_link?: { entity?: unknown }; payment?: { entity?: unknown } } };
    const linkEntity = entities.payload?.payment_link?.entity;
    const paymentEntity = entities.payload?.payment?.entity;
    const linkId = linkEntity && typeof linkEntity === "object" && !Array.isArray(linkEntity)
      ? (linkEntity as { id?: unknown }).id : null;
    const paymentId = paymentEntity && typeof paymentEntity === "object" && !Array.isArray(paymentEntity)
      ? (paymentEntity as { id?: unknown; order_id?: unknown }).id : null;
    const notificationOrderId = paymentEntity && typeof paymentEntity === "object" && !Array.isArray(paymentEntity)
      ? (paymentEntity as { order_id?: unknown }).order_id : null;
    if (typeof linkId !== "string" || typeof paymentId !== "string") {
      return NextResponse.json({ error: "Paid payment link notification is incomplete." }, { status: 503 });
    }
    try {
      const fetched = await fetchRazorpayPayment(paymentId);
      if (!fetched.enabled) throw new Error("Razorpay test provider is unavailable.");
      const payment = parseRazorpayPaymentSnapshot(fetched.data);
      if (payment.status !== "CAPTURED") throw new Error("A paid payment link must resolve to a captured payment.");
      if (typeof notificationOrderId === "string" && notificationOrderId !== payment.orderId) {
        throw new Error("Razorpay payment order does not match its notification.");
      }
      const result = await reconcileRazorpayPaymentLinkSnapshot(linkId, payment);
      await markRazorpayWebhookEventProcessed(eventId);
      return NextResponse.json({ accepted: true, reconciled: result.status !== "IGNORED" });
    } catch {
      return NextResponse.json({ error: "Payment link reconciliation is pending provider verification." }, { status: 503 });
    }
  }
  const paymentEntity = payload.payload?.payment?.entity;
  if (!paymentEntity || typeof paymentEntity !== "object" || Array.isArray(paymentEntity) ||
      typeof (paymentEntity as { id?: unknown }).id !== "string") {
    await markRazorpayWebhookEventProcessed(eventId);
    return NextResponse.json({ accepted: true, reconciled: false });
  }
  try {
    const fetched = await fetchRazorpayPayment((paymentEntity as { id: string }).id);
    if (!fetched.enabled) throw new Error("Razorpay test provider is unavailable.");
    const payment = parseRazorpayPaymentSnapshot(fetched.data);
    const notificationOrderId = (paymentEntity as { order_id?: unknown }).order_id;
    if (typeof notificationOrderId === "string" && notificationOrderId !== payment.orderId) {
      throw new Error("Razorpay payment order does not match its notification.");
    }
    const result = await reconcileRazorpayWebhookSnapshot(payment);
    await markRazorpayWebhookEventProcessed(eventId);
    return NextResponse.json({ accepted: true, reconciled: result.status !== "IGNORED" });
  } catch {
    return NextResponse.json({ error: "Payment reconciliation is pending provider verification." }, { status: 503 });
  }
}
