import { acceptCompanySchoolInvitation, consumeLoginRateLimit } from "@arclivo/auth";
import { getServerEnv } from "@arclivo/config/server-env";
import { errorResponse, successResponse } from "@/server/api-response";
import { getVerifiedRequestSession } from "@/server/authorization-context";
import { z } from "zod";

const input = z.object({ token: z.string().regex(/^[A-Za-z0-9_-]{43}$/), password: z.string().min(12).max(1024).optional() }).strict();

export async function POST(request: Request) {
  const origin = request.headers.get("origin");
  if (origin && origin !== new URL(request.url).origin) return errorResponse("FORBIDDEN", "Open the invitation on this website.", 403);
  const parsed = input.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return errorResponse("INVALID_INPUT", "Enter a valid invitation and a passphrase with at least 12 characters.", 400);
  const address = request.headers.get("x-real-ip") ?? request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  const limit = await consumeLoginRateLimit(getServerEnv().REDIS_URL, "school-invitation:address:" + address, 12, 900);
  if (!limit.allowed) return errorResponse("RATE_LIMITED", "Too many attempts. Try again later.", 429);
  const session = await getVerifiedRequestSession();
  try {
    const result = await acceptCompanySchoolInvitation(parsed.data.token, session?.session.userId ?? null, parsed.data.password);
    if (result === "ACCEPTED") return successResponse({ accepted: true });
    if (result === "SIGN_IN_REQUIRED") return errorResponse("SIGN_IN_REQUIRED", "Sign in with the existing account for this email, then reopen the invitation.", 409);
    if (result === "MEMBERSHIP_REVIEW") return errorResponse("MEMBERSHIP_REVIEW", "The school must review your existing membership before assigning this role.", 409);
    if (result === "PROFILE_REQUIRED") return errorResponse("PROFILE_REQUIRED", "Create a password for a new account. If another account is signed in, use a private window.", 400);
    return errorResponse("INVALID_INPUT", "This invitation is unavailable. Ask the school for a new link.", 400);
  } catch (error) {
    if (error instanceof RangeError) return errorResponse("INVALID_INPUT", error.message, 400);
    throw error;
  }
}
