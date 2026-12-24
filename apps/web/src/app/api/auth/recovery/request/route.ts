import { NextResponse, type NextRequest } from "next/server";
import { consumeLoginRateLimit, requestPasswordRecovery } from "@arclivo/auth";
import { getServerEnv } from "@arclivo/config/server-env";
import { z } from "zod";

const recoverySchema = z.object({ email: z.email().max(254), context: z.literal("platform").optional() }).strict();

export async function POST(request: NextRequest) {
  const parsed = recoverySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ accepted: true });
  }
  try {
    const env = getServerEnv();
    const address = request.headers.get("x-real-ip") ?? request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
    const email = parsed.data.email.toLowerCase();
    const [byAccount, byAddress] = await Promise.all([
      consumeLoginRateLimit(env.REDIS_URL, "recovery:email:" + email, 3, 900),
      consumeLoginRateLimit(env.REDIS_URL, "recovery:address:" + address, 10, 900),
    ]);
    if (byAccount.allowed && byAddress.allowed) await requestPasswordRecovery(parsed.data);
  } catch {
    // Keep recovery responses indistinguishable from an account lookup miss.
  }
  return NextResponse.json({ accepted: true });
}
