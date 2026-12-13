import "server-only";
import { getServerEnv } from "@arclivo/config/server-env";

export const SESSION_COOKIE_NAME = "arclivo_session";
export const REFRESH_COOKIE_NAME = "arclivo_refresh";

export function sessionCookieOptions(maxAgeSeconds: number) {
  const env = getServerEnv();
  return {
    httpOnly: true,
    secure: env.NODE_ENV === "production",
    sameSite: "lax" as const,
    path: "/",
    maxAge: maxAgeSeconds,
  };
}
