export function sanitizeQaText(value: string | null | undefined, limit: number): string | null {
  if (!value) return null;
  return value
    .replace(/https?:\/\/[^\s/@:]+:[^\s/@]+@[^\s]+/gi, "https://[REDACTED]@host")
    .replace(/\bBearer\s+[A-Za-z0-9._~+/-]+=*/gi, "Bearer [REDACTED]")
    .replace(/\b(password|passwd|secret|token|authorization|api[_-]?key)(\s*[:=]\s*)[^\s,;]+/gi, "$1$2[REDACTED]")
    .slice(0, limit);
}
