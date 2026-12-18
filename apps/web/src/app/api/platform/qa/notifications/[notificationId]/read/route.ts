import { z } from "zod";
import { withQaApi } from "@/server/qa/control-center/qa-api";
import { markQaNotificationRead } from "@/server/qa/control-center/notifications.service";

export const runtime = "nodejs";
export const POST = (request: Request, context: { params: Promise<{ notificationId: string }> }) => withQaApi(async (actor) => {
  const { notificationId } = await context.params;
  return markQaNotificationRead(actor, z.string().uuid().parse(notificationId));
}, request);
