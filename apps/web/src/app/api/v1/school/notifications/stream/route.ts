import { type NextRequest } from "next/server";
import Redis from "ioredis";
import { getVerifiedSchoolActor } from "@/server/authorization-context";
import { errorResponse } from "@/server/api-response";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const actor = await getVerifiedSchoolActor();
  if (!actor || !actor.schoolId) {
    return errorResponse("UNAUTHENTICATED", "Authentication required.", 401);
  }

  const encoder = new TextEncoder();
  const channel = `arclivo:comm:realtime:${actor.schoolId}`;

  const stream = new ReadableStream({
    start(controller) {
      let closed = false;
      const sendFrame = (event: string, data: unknown) => {
        if (closed) return;
        controller.enqueue(
          encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`),
        );
      };

      sendFrame("connected", {
        schoolId: actor.schoolId,
        userId: actor.userId,
        timestampIso: new Date().toISOString(),
      });

      const heartbeat = setInterval(() => {
        sendFrame("ping", { timestampIso: new Date().toISOString() });
      }, 25_000);

      let subscriber: Redis | null = null;
      const redisUrl = process.env.REDIS_URL;
      if (redisUrl) {
        try {
          subscriber = new Redis(redisUrl, {
            lazyConnect: true,
            connectTimeout: 500,
            maxRetriesPerRequest: 1,
          });
          subscriber.on("message", (_chan, message) => {
            try {
              const parsed = JSON.parse(message) as { userId?: string };
              if (!parsed.userId || parsed.userId === actor.userId) {
                sendFrame("communication", parsed);
              }
            } catch {
              // ignore malformed transient pubsub payload
            }
          });
          void subscriber
            .connect()
            .then(() => subscriber?.subscribe(channel))
            .catch(() => {
              subscriber?.disconnect();
              subscriber = null;
            });
        } catch {
          subscriber = null;
        }
      }

      const cleanup = () => {
        if (closed) return;
        closed = true;
        clearInterval(heartbeat);
        if (subscriber) {
          subscriber.disconnect();
          subscriber = null;
        }
        try {
          controller.close();
        } catch {
          // ignore already closed stream
        }
      };

      request.signal.addEventListener("abort", cleanup);
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}
