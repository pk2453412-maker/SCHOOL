export function sanitizeSupportText(input: string, maxLength = 20_000): string {
  if (typeof input !== "string") throw new TypeError("Support text must be a string");
  if (input.length > maxLength) throw new RangeError("Support text exceeds the allowed length");
  return input
    .replace(/<\s*(script|iframe|object|embed|style)[^>]*>[\s\S]*?<\s*\/\s*\1\s*>/gi, "")
    .replace(/<[^>]*>/g, " ")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/\bon[a-z]+\s*=\s*(["']).*?\1/gi, "")
    .replace(/javascript\s*:/gi, "")
    .replace(/\s+/g, " ")
    .replace(/\s+$/gm, "")
    .trim();
}
