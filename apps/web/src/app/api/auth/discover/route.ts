import { NextResponse, type NextRequest } from "next/server";
import { consumeLoginRateLimit, discoverPublicSchool, discoveryInputSchema } from "@arclivo/auth";
import { getServerEnv } from "@arclivo/config/server-env";

export async function POST(request: NextRequest) {
  try {
    const parsed = discoveryInputSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid discovery request" }, { status: 400 });
    }
    const env = getServerEnv();
    const clientAddress =
      request.headers.get("x-real-ip")?.trim() ||
      request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      "unknown";
    const limit = await consumeLoginRateLimit(
      env.REDIS_URL,
      `school-discovery:${clientAddress}`,
      env.AUTH_LOGIN_RATE_LIMIT_MAX,
      env.AUTH_LOGIN_RATE_LIMIT_WINDOW_SECONDS,
    );
    if (!limit.allowed) {
      return NextResponse.json(
        { school: null, error: "Too many lookup attempts. Please try again later." },
        {
          status: 429,
          headers: { "Retry-After": String(limit.retryAfterSeconds) },
        },
      );
    }
    const school = await discoverPublicSchool(parsed.data);
    return NextResponse.json({ school }, { status: school ? 200 : 404 });
  } catch {
    return NextResponse.json({ error: "School discovery is unavailable" }, { status: 503 });
  }
}
