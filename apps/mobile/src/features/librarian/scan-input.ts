import { sanitizeScannedCodeInput } from "@/security/qr-validator";

export type LibraryScanKind = "copy" | "isbn" | "card";

function normalizeIsbn(code: string) {
  const isbn = code.replace(/[\s-]/g, "").toUpperCase();
  if (/^\d{9}[\dX]$/.test(isbn)) {
    const sum = [...isbn].reduce((total, digit, index) => total + (digit === "X" ? 10 : Number(digit)) * (10 - index), 0);
    return sum % 11 === 0 ? isbn : null;
  }
  if (!/^(978|979)\d{10}$/.test(isbn)) return null;
  const sum = [...isbn].reduce((total, digit, index) => total + Number(digit) * (index % 2 ? 3 : 1), 0);
  return sum % 10 === 0 ? isbn : null;
}

export function normalizeLibraryScan(raw: string, kind: LibraryScanKind): string | null {
  const code = raw.trim();
  if (kind === "card") {
    return code.length <= 512 && /^(?:https?:\/\/[^/?#\s]+)?\/api\/v1\/public\/id-cards\/verify\?[^\s#]+$/.test(code)
      ? code
      : null;
  }
  if (kind === "isbn") return normalizeIsbn(code);
  if (normalizeIsbn(code)) return null;
  const result = sanitizeScannedCodeInput(code.replace(/^LIB:/i, ""));
  return result.valid && result.value.length <= 100 && !result.value.includes(":") && !result.value.startsWith("/")
    ? result.value
    : null;
}
