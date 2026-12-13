import type { LessonBlock } from "../types/index";

const DANGEROUS_HTML_BLOCK_REGEX = /<\s*(script|style|svg)\b[^>]*>[\s\S]*?<\s*\/\s*\1\s*>/gi;
const DANGEROUS_HTML_TAG_REGEX =
  /<\s*\/?\s*(script|style|iframe|object|embed|form|input|button|meta|link|base|svg)\b[^>]*>/gi;
const EVENT_HANDLER_ATTR_REGEX = /\s+on[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi;
const UNSAFE_PROTOCOL_REGEX = /(javascript|vbscript|data\s*:\s*text\/html)\s*:/gi;

export function sanitizeLmsRichText(raw: string | null | undefined): string {
  if (!raw) return "";
  return raw
    .replace(DANGEROUS_HTML_BLOCK_REGEX, "")
    .replace(DANGEROUS_HTML_TAG_REGEX, "")
    .replace(EVENT_HANDLER_ATTR_REGEX, "")
    .replace(UNSAFE_PROTOCOL_REGEX, "blocked:")
    .trim();
}

export function sanitizeExternalResourceUrl(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith("/")) return trimmed.startsWith("//") ? null : trimmed.slice(0, 1000);
  try {
    const parsed = new URL(trimmed);
    if (
      (parsed.protocol !== "https:" && parsed.protocol !== "http:") ||
      parsed.username ||
      parsed.password
    ) {
      return null;
    }
    return parsed.toString().slice(0, 1000);
  } catch {
    return null;
  }
}

export function sanitizeLessonBlocks(blocks: readonly LessonBlock[]): LessonBlock[] {
  return [...blocks]
    .sort((a, b) => a.order - b.order)
    .map((block, index) => ({
      ...block,
      order: index + 1,
      title: block.title ? sanitizeLmsRichText(block.title).slice(0, 300) : undefined,
      content: block.content ? sanitizeLmsRichText(block.content).slice(0, 50000) : undefined,
      caption: block.caption ? sanitizeLmsRichText(block.caption).slice(0, 500) : undefined,
      url: block.url ? (sanitizeExternalResourceUrl(block.url) ?? undefined) : undefined,
      rows: block.rows
        ? block.rows.map((row) => row.map((cell) => sanitizeLmsRichText(cell).slice(0, 1000)))
        : undefined,
    }));
}
