import "server-only";
import { createHmac, randomBytes } from "node:crypto";
import { isIP } from "node:net";

// Explicit zero disables a channel. Invalid configuration must never remove a cap.
function cap(value: string | undefined, fallback: number) {
  if (value === undefined) return fallback;
  return /^\d{1,6}$/.test(value) && Number(value) <= 100000 ? Number(value) : 0;
}
export function visitorControls() {
  const mode = process.env.VISITOR_SUPPORT_MODE ?? "active";
  const resolved: "active" | "paused" | "faq" =
    mode === "active" || mode === "paused" ? mode : "faq";
  return {
    mode: resolved,
    tickets: cap(process.env.VISITOR_TICKET_DAILY_LIMIT, 200),
    notices: cap(process.env.VISITOR_EMAIL_DAILY_LIMIT, 0),
    preview: cap(process.env.VISITOR_GEMINI_DAILY_LIMIT, 20),
  } as const;
}
const developmentSecret = randomBytes(32);
export function visitorFingerprint(kind: string, value: string) {
  const key = process.env.AUTH_SECRET?.trim();
  if (!key && process.env.NODE_ENV === "production")
    throw new Error("Visitor rate limit secret unavailable");
  return createHmac("sha256", key || developmentSecret)
    .update("visitor/" + kind + "/" + value)
    .digest("hex");
}

export function visitorClient(headers: Headers) {
  // The deployment's Nginx overwrites X-Real-IP with remote_addr. Ignore forwarded chains.
  const address = headers.get("x-real-ip")?.trim() ?? "";
  if (!isIP(address) && process.env.NODE_ENV === "production") return null;
  return isIP(address) ? address : "loopback";
}
export function previewEnabled() {
  const controls = visitorControls();
  return (
    controls.mode === "active" &&
    controls.preview > 0 &&
    Boolean(process.env.ARCLIVO_ASSISTANT_GEMINI_KEY?.trim())
  );
}
