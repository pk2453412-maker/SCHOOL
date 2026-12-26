import { createHash } from "node:crypto";
import Redis from "ioredis";
import { z } from "zod";
import { errorResponse, successResponse } from "@/server/api-response";
import { requirePlatformSalesActor, respondSalesApiError } from "@/server/marketing/sales-api-handler";
import { getSalesPartnerProfile } from "@/server/marketing/sales-partner-profile.service";

const subscription = z.object({
  endpoint:z.url().max(2048).refine(value=>{
    const url = new URL(value);
    return url.protocol === "https:" && !url.port && !url.username && !url.password &&
      (["fcm.googleapis.com","updates.push.services.mozilla.com","web.push.apple.com"].includes(url.hostname)
        || url.hostname.endsWith(".notify.windows.com") || url.hostname.endsWith(".push.apple.com"));
  }),
  keys:z.object({p256dh:z.string().regex(/^[a-zA-Z0-9_-]{87}$/),auth:z.string().regex(/^[a-zA-Z0-9_-]{22}$/)}),
});

export async function POST(request: Request) {
  const { actor,unauthorizedResponse } = await requirePlatformSalesActor();
  if (!actor) return unauthorizedResponse;
  if (!process.env.REDIS_URL) return errorResponse("UNAVAILABLE","Reminder storage is unavailable.",503);
  const parsed = subscription.safeParse(await request.json().catch(()=>null));
  if (!parsed.success) return errorResponse("INVALID_INPUT","Unsupported push subscription.",400);
  const redis = new Redis(process.env.REDIS_URL,{ lazyConnect:true,connectTimeout:2000,maxRetriesPerRequest:1 });
  redis.on("error",()=>{});
  try {
    const profile = await getSalesPartnerProfile(actor);
    if (profile.status !== "ACTIVE") return errorResponse("FORBIDDEN","This profile is inactive.",403);
    const id = createHash("sha256").update(parsed.data.endpoint).digest("hex");
    const key = "partner:reminder:device:" + id;
    if (request.headers.get("x-reminder-action") === "disable") {
      await redis.eval("local v=redis.call('GET',KEYS[1]); if v and cjson.decode(v).userId==ARGV[1] then return redis.call('DEL',KEYS[1]) end; return 0",1,key,actor.userId);
    } else {
      if (request.headers.get("x-partner-owner") !== actor.userId) return errorResponse("FORBIDDEN","Your account changed. Reload the page.",403);
      if (process.env.COMMUNICATION_LIVE_DELIVERY_ENABLED !== "true" || !process.env.VAPID_PUBLIC_KEY || !process.env.VAPID_PRIVATE_KEY) return errorResponse("UNAVAILABLE","Push notifications are not configured.",503);
      await redis.set(key,JSON.stringify({...parsed.data,userId:actor.userId,platformMembershipId:actor.platformMembershipId}),"EX",90*86400);
    }
    return successResponse({ saved:true });
  } catch (error) { return respondSalesApiError(error,"REMINDERS_FAILED","Could not update reminders."); }
  finally { redis.disconnect(); }
}
