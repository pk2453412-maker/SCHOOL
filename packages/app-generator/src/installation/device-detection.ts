export type InstallationDevice = "android" | "iphone" | "ipad" | "desktop" | "unknown";

export function detectInstallationDevice(userAgent: string): InstallationDevice {
  const ua = userAgent.toLowerCase();
  if (!ua) return "unknown";
  if (ua.includes("android")) return "android";
  if (ua.includes("iphone")) return "iphone";
  if (ua.includes("ipad") || (ua.includes("macintosh") && ua.includes("mobile"))) return "ipad";
  if (/(windows nt|macintosh|x11|linux x86_64)/.test(ua)) return "desktop";
  return "unknown";
}
