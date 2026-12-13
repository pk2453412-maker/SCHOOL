import { sanitizeHref } from "./safety";

export interface RichTextInlineRun {
  type: "text" | "strong" | "em" | "link";
  text: string;
  href?: string;
}

export type RichTextBlock =
  | { type: "heading"; level: 2 | 3; runs: RichTextInlineRun[] }
  | { type: "paragraph"; runs: RichTextInlineRun[] }
  | { type: "list"; items: RichTextInlineRun[][] };

function stripUnsafeTags(input: string): string {
  return input
    .replace(/<[^>]*>/g, "")
    .replace(/javascript\s*:/gi, "")
    .replace(/vbscript\s*:/gi, "")
    .replace(/data\s*:\s*text\/html/gi, "");
}

function parseInlineRuns(line: string): RichTextInlineRun[] {
  const cleaned = stripUnsafeTags(line);
  const runs: RichTextInlineRun[] = [];
  const tokenRegex = /(\[([^\]]{1,120})\]\(([^)\s]{1,300})\)|\*\*([^*]{1,240})\*\*|\*([^*]{1,240})\*)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = tokenRegex.exec(cleaned)) !== null) {
    if (match.index > lastIndex) {
      runs.push({ type: "text", text: cleaned.slice(lastIndex, match.index) });
    }
    if (match[2] && match[3]) {
      const safeUrl = sanitizeHref(match[3], "");
      if (safeUrl) {
        runs.push({ type: "link", text: match[2], href: safeUrl });
      } else {
        runs.push({ type: "text", text: match[2] });
      }
    } else if (match[4]) {
      runs.push({ type: "strong", text: match[4] });
    } else if (match[5]) {
      runs.push({ type: "em", text: match[5] });
    }
    lastIndex = tokenRegex.lastIndex;
  }

  if (lastIndex < cleaned.length) {
    runs.push({ type: "text", text: cleaned.slice(lastIndex) });
  }
  return runs.length > 0 ? runs : [{ type: "text", text: cleaned }];
}

export function parseSafeRichText(input: string): RichTextBlock[] {
  const normalized = stripUnsafeTags(input.replace(/\r\n/g, "\n")).trim();
  if (!normalized) return [];

  const lines = normalized.split("\n");
  const blocks: RichTextBlock[] = [];
  let paragraphLines: string[] = [];
  let listItems: string[] = [];

  const flushParagraph = () => {
    if (paragraphLines.length === 0) return;
    blocks.push({ type: "paragraph", runs: parseInlineRuns(paragraphLines.join(" ")) });
    paragraphLines = [];
  };

  const flushList = () => {
    if (listItems.length === 0) return;
    blocks.push({ type: "list", items: listItems.map((item) => parseInlineRuns(item)) });
    listItems = [];
  };

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) {
      flushParagraph();
      flushList();
      continue;
    }
    if (line.startsWith("### ")) {
      flushParagraph();
      flushList();
      blocks.push({ type: "heading", level: 3, runs: parseInlineRuns(line.slice(4)) });
      continue;
    }
    if (line.startsWith("## ")) {
      flushParagraph();
      flushList();
      blocks.push({ type: "heading", level: 2, runs: parseInlineRuns(line.slice(3)) });
      continue;
    }
    if (/^[-*]\s+/.test(line)) {
      flushParagraph();
      listItems.push(line.replace(/^[-*]\s+/, ""));
      continue;
    }
    flushList();
    paragraphLines.push(line);
  }

  flushParagraph();
  flushList();
  return blocks;
}
