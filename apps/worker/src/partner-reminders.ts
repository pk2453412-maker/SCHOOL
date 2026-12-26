import type Redis from "ioredis";
import { createHash } from "node:crypto";
import { WebPushProvider } from "@arclivo/communication/channels/web-push";
import { withPlatformTransaction } from "@arclivo/database/tenant";
import { getPrismaClient } from "@arclivo/database/client";

type Device = { userId:string; platformMembershipId:string; endpoint:string; keys:{auth:string;p256dh:string} };

export async function deliverPartnerReminders(redis: Redis) {
  const { VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT } = process.env;
  if (process.env.COMMUNICATION_LIVE_DELIVERY_ENABLED !== "true" || !VAPID_PUBLIC_KEY || !VAPID_PRIVATE_KEY) return;
  const provider = new WebPushProvider({vapidSubject:VAPID_SUBJECT || "mailto:notifications@arclivo.local",
    vapidPrivateKeyPem:VAPID_PRIVATE_KEY, vapidPublicKey:VAPID_PUBLIC_KEY, simulateSandbox:false});
  let cursor = "0";
  let failed = 0;
  do {
    const [next, devices] = await redis.scan(cursor, "MATCH", "partner:reminder:device:*", "COUNT", 250);
    cursor = next;
    for (const key of devices) {
      try {
        const raw = await redis.get(key);
        if (!raw) continue;
        const { userId,platformMembershipId,endpoint,keys }: Device = JSON.parse(raw);
        const due = await withPlatformTransaction(getPrismaClient(),{ userId,platformMembershipId }, async tx => {
          const [active] = await tx.$queryRaw<Array<{ok:boolean}>>`SELECT EXISTS (
            SELECT 1 FROM sales_partner_profiles p
            JOIN platform_role_assignments a ON a.membership_id=${platformMembershipId}::uuid
            JOIN roles r ON r.id=a.role_id
            WHERE p.user_id=${userId}::uuid AND p.status='ACTIVE' AND a.status='ACTIVE'
              AND a.starts_at <= CURRENT_TIMESTAMP AND (a.expires_at IS NULL OR a.expires_at>CURRENT_TIMESTAMP)
              AND r.context='PLATFORM' AND r.key='SALES_EXECUTIVE' AND r.is_active AND r.is_system AND r.archived_at IS NULL
          ) AS ok`;
          if (!active?.ok) return [];
          const scope = {assignedToUserId:userId,lead:{assignedToUserId:userId}};
          const window = {gte:new Date(Date.now()-5*60000),lte:new Date(Date.now()+10*60000)};
          const tasks = await tx.salesFollowUpTask.findMany({where:{...scope,status:"PENDING",dueAt:window},select:{id:true,dueAt:true}});
          const demos = await tx.salesDemoRequest.findMany({where:{...scope,status:{in:["CONFIRMED","RESCHEDULED"]},confirmedAt:window},select:{id:true,confirmedAt:true}});
          return [...tasks.map(t=>({id:t.id, time:t.dueAt, kind:"Follow-up",url:"/partner/follow-ups"})),
            ...demos.map(d=>({id:d.id,time:d.confirmedAt!,kind:"Demo",url:"/partner/demos"}))];
        });
        for (const item of due) {
          const id = createHash("sha256").update(key+item.id+item.time.toISOString()).digest("hex");
          const lock = "partner:reminder:sent:" + id;
          if (await redis.get(key) !== raw || !await redis.set(lock,"sending","EX",120,"NX")) continue;
          const result = await provider.sendMessage({
            schoolId:"",messageId:id,idempotencyKey:id,channel:"WEB_PUSH",purpose:"GENERAL_SUPPORT",
            subject:"Arclivo Partner",recipientAddress:endpoint, metadata:{...keys,targetUrl:item.url},
            bodyText:item.kind + " at " + item.time.toLocaleTimeString("en-IN",{timeZone:"Asia/Kolkata",timeStyle:"short"}) + " IST. Open your schedule for details.",
          });
          if (result.status === "EXPIRED") {
            if (await redis.get(key) === raw) await redis.del(key);
            break;
          }
          if (result.accepted && !result.simulated) await redis.set(lock,"sent","EX",86400);
          else failed++;
        }
      } catch { failed++; }
    }
  } while (cursor !== "0");
  if (failed) console.warn("Partner reminders could not be delivered", { failed });
}
