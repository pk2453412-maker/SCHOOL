import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { verifyRazorpayWebhookSignature } from "@arclivo/billing/providers/razorpay";
import { getPrismaClient } from "@arclivo/database/client";
import { createHash, randomUUID } from "node:crypto";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  const gatewayEnabled = process.env.BILLING_GATEWAY_ENABLED === "true";
  const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET?.trim();
  if (!gatewayEnabled || !webhookSecret) {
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
      await tx.paymentWebhookEvent.upsert({
        where: { provider_providerEventId: { provider: "razorpay", providerEventId: eventId } },
        create: {
          id: randomUUID(),
          provider: "razorpay",
          providerEventId: eventId,
          eventName,
          payloadHash,
          payload: { event: eventName, accepted: true },
        },
        update: {},
      });
    });
  } catch {
    return NextResponse.json({ error: "Webhook could not be durably accepted." }, { status: 503 });
  }
  return NextResponse.json({ accepted: true });
}
