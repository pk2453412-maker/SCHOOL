import { z } from "zod";

export const qrPurposeSchema = z.enum(["general", "android", "iphone"]);
export type QrPurpose = z.infer<typeof qrPurposeSchema>;

export const QR_INSTALL_PATHS: Record<QrPurpose, string> = {
  general: "/download-app",
  android: "/download-app/android",
  iphone: "/download-app/iphone",
};

export function buildSafeInstallationUrl(origin: string, purpose: QrPurpose): string {
  const base = new URL(origin);
  if (base.protocol !== "https:") {
    throw new Error("School installation QR codes require a verified HTTPS origin.");
  }
  if (base.username || base.password) {
    throw new Error("Credentials cannot be embedded inside public QR URLs.");
  }
  return new URL(QR_INSTALL_PATHS[purpose], base).toString();
}
