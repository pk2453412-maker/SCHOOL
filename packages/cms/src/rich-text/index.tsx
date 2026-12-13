import type { ReactNode } from "react";
import { isSafeExternalHttpsHref, isSafeInternalHref } from "@arclivo/website-builder";
import { richTextDocumentSchema } from "../schemas";
import type { RichTextBlock, RichTextDocument, RichTextTextSpan } from "../types";

export function stripUnsafeHtmlMarkup(raw: string): string {
  return raw
    .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, "")
    .replace(/<iframe[\s\S]*?>[\s\S]*?<\/iframe>/gi, "")
    .replace(/<style[\s\S]*?>[\s\S]*?<\/style>/gi, "")
    .replace(/\son[a-z]+\s*=\s*(['"]).*?\1/gi, "")
    .replace(/javascript\s*:/gi, "")
    .replace(/vbscript\s*:/gi, "")
    .replace(/data\s*:\s*text\/html/gi, "")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function plainTextToRichTextDocument(rawText: string): RichTextDocument {
  const sanitized = stripUnsafeHtmlMarkup(rawText);
  if (!sanitized) {
    return { schemaVersion: 1, blocks: [] };
  }
  const preCleaned = rawText
    .replace(/<(script|iframe|style)[\s\S]*?>[\s\S]*?<\/\1>/gi, "")
    .replace(/<[^>]+>/g, "");
  const paragraphs = preCleaned
    .split(/\r?\n\s*\r?\n/)
    .map((p) => p.trim())
    .filter(Boolean)
    .slice(0, 60);

  const blocks: RichTextBlock[] = paragraphs.map((paragraph) => {
    if (paragraph.startsWith("## ")) {
      return {
        type: "heading",
        level: 2,
        spans: [{ text: stripUnsafeHtmlMarkup(paragraph.slice(3)) }],
      };
    }
    if (paragraph.startsWith("### ")) {
      return {
        type: "heading",
        level: 3,
        spans: [{ text: stripUnsafeHtmlMarkup(paragraph.slice(4)) }],
      };
    }
    if (paragraph.startsWith("> ")) {
      return {
        type: "blockquote",
        spans: [{ text: stripUnsafeHtmlMarkup(paragraph.slice(2)) }],
      };
    }
    if (paragraph.split(/\r?\n/).every((line) => line.trim().startsWith("- "))) {
      return {
        type: "bullet-list",
        items: paragraph
          .split(/\r?\n/)
          .map((line) => [{ text: stripUnsafeHtmlMarkup(line.trim().slice(2)) }]),
      };
    }
    return {
      type: "paragraph",
      spans: [{ text: stripUnsafeHtmlMarkup(paragraph) }],
    };
  });

  return richTextDocumentSchema.parse({ schemaVersion: 1, blocks });
}

function renderSpan(span: RichTextTextSpan, key: number): ReactNode {
  let content: ReactNode = span.text;
  if (span.bold) content = <strong>{content}</strong>;
  if (span.italic) content = <em>{content}</em>;

  if (span.href) {
    const safeInternal = isSafeInternalHref(span.href);
    const safeExternal = isSafeExternalHttpsHref(span.href);
    if (safeInternal || safeExternal) {
      return (
        <a
          key={key}
          href={span.href}
          className="underline underline-offset-2 hover:opacity-80"
          {...(safeExternal ? { target: "_blank", rel: "noopener noreferrer" } : {})}
        >
          {content}
        </a>
      );
    }
  }
  return <span key={key}>{content}</span>;
}

export function RichTextSafeRenderer({
  document,
  schoolId,
}: {
  document: RichTextDocument;
  schoolId?: string;
}) {
  const alignClass = (align?: RichTextBlock["align"]) =>
    align === "center" ? "text-center" : align === "right" ? "text-right" : "text-left";

  return (
    <div className="space-y-3 text-sm leading-relaxed">
      {document.blocks.map((block, index) => {
        const align = alignClass(block.align);
        if (block.type === "heading") {
          const Tag = block.level === 2 ? "h2" : block.level === 4 ? "h4" : "h3";
          return (
            <Tag key={index} className={`font-semibold tracking-tight ${block.level === 2 ? "text-xl" : "text-lg"} ${align}`}>
              {(block.spans ?? []).map(renderSpan)}
            </Tag>
          );
        }
        if (block.type === "blockquote") {
          return (
            <blockquote key={index} className={`border-l-2 border-primary/50 pl-4 italic text-muted-foreground ${align}`}>
              {(block.spans ?? []).map(renderSpan)}
            </blockquote>
          );
        }
        if (block.type === "bullet-list") {
          return (
            <ul key={index} className="list-disc space-y-1 pl-5">
              {(block.items ?? []).map((itemSpans, i) => (
                <li key={i}>{itemSpans.map(renderSpan)}</li>
              ))}
            </ul>
          );
        }
        if (block.type === "ordered-list") {
          return (
            <ol key={index} className="list-decimal space-y-1 pl-5">
              {(block.items ?? []).map((itemSpans, i) => (
                <li key={i}>{itemSpans.map(renderSpan)}</li>
              ))}
            </ol>
          );
        }
        if (block.type === "table" && block.rows && block.rows.length > 0) {
          return (
            <div key={index} className="overflow-x-auto rounded border border-border">
              <table className="w-full text-left text-xs">
                <tbody>
                  {block.rows.map((row, rIdx) => (
                    <tr key={rIdx} className={rIdx === 0 ? "border-b border-border bg-muted/40 font-semibold" : "border-b border-border/50"}>
                      {row.map((cell, cIdx) => (
                        <td key={cIdx} className="px-3 py-2">{cell}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          );
        }
        if (block.type === "image" && block.imageAssetId && schoolId) {
          return (
            <figure key={index} className="space-y-1">
              <img
                src={`/api/public/website-media/${encodeURIComponent(schoolId)}/${encodeURIComponent(block.imageAssetId)}`}
                alt={block.alt ?? block.caption ?? "Approved campus image"}
                className="max-h-96 w-auto rounded-lg border border-border object-cover"
                loading="lazy"
              />
              {block.caption ? <figcaption className="text-xs text-muted-foreground">{block.caption}</figcaption> : null}
            </figure>
          );
        }
        return (
          <p key={index} className={align}>
            {(block.spans ?? []).map(renderSpan)}
          </p>
        );
      })}
    </div>
  );
}
