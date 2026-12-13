export interface SanitizedQrInput {
  valid: boolean;
  value: string;
  reason?: string;
}

const DISALLOWED_PATTERNS = [
  /^javascript:/i,
  /^data:/i,
  /^file:/i,
  /^vbscript:/i,
  /<script/i,
  /^https?:\/\//i,
];

/**
 * Treats scanned QR/barcodes strictly as untrusted identifier input.
 * Blocks executable schemes and external URLs so the app never auto-opens arbitrary URLs.
 */
export function sanitizeScannedCodeInput(raw: string): SanitizedQrInput {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { valid: false, value: "", reason: "Empty QR or barcode content." };
  }
  if (trimmed.length > 256) {
    return { valid: false, value: "", reason: "Scanned code exceeds maximum allowed length." };
  }
  for (const pattern of DISALLOWED_PATTERNS) {
    if (pattern.test(trimmed)) {
      return {
        valid: false,
        value: "",
        reason: "External URLs and executable scripts in scanned codes are blocked.",
      };
    }
  }
  if (!/^[a-zA-Z0-9:_./-]{2,256}$/.test(trimmed)) {
    return {
      valid: false,
      value: "",
      reason: "Scanned code contains unsupported characters.",
    };
  }
  return { valid: true, value: trimmed };
}
