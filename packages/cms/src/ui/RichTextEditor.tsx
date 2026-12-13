"use client";

import { useState } from "react";
import { Bold, Heading2, List, Quote, Redo2, Undo2 } from "lucide-react";
import { plainTextToRichTextDocument, RichTextSafeRenderer } from "../rich-text";
import type { RichTextDocument } from "../types";

function documentToEditableText(doc: RichTextDocument): string {
  return doc.blocks
    .map((block) => {
      if (block.type === "heading") {
        const prefix = block.level === 3 ? "### " : "## ";
        return `${prefix}${(block.spans ?? []).map((s) => s.text).join("")}`;
      }
      if (block.type === "blockquote") {
        return `> ${(block.spans ?? []).map((s) => s.text).join("")}`;
      }
      if (block.type === "bullet-list") {
        return (block.items ?? []).map((item) => `- ${item.map((s) => s.text).join("")}`).join("\n");
      }
      return (block.spans ?? []).map((s) => s.text).join("");
    })
    .join("\n\n");
}

export function RichTextEditor({
  value,
  onChange,
  label = "Structured Rich Content",
  schoolId,
}: {
  value: RichTextDocument;
  onChange: (next: RichTextDocument) => void;
  label?: string;
  schoolId?: string;
}) {
  const [text, setText] = useState(() => documentToEditableText(value));
  const [undoStack, setUndoStack] = useState<string[]>([]);
  const [redoStack, setRedoStack] = useState<string[]>([]);
  const [showPreview, setShowPreview] = useState(false);

  function commitText(nextText: string) {
    setUndoStack((prev) => [...prev.slice(-19), text]);
    setRedoStack([]);
    setText(nextText);
    onChange(plainTextToRichTextDocument(nextText));
  }

  function appendSnippet(snippet: string) {
    const nextText = text ? `${text}\n\n${snippet}` : snippet;
    commitText(nextText);
  }

  function handleUndo() {
    const last = undoStack[undoStack.length - 1];
    if (last === undefined) return;
    setUndoStack((prev) => prev.slice(0, -1));
    setRedoStack((prev) => [...prev, text]);
    setText(last);
    onChange(plainTextToRichTextDocument(last));
  }

  function handleRedo() {
    const next = redoStack[redoStack.length - 1];
    if (next === undefined) return;
    setRedoStack((prev) => prev.slice(0, -1));
    setUndoStack((prev) => [...prev, text]);
    setText(next);
    onChange(plainTextToRichTextDocument(next));
  }

  return (
    <div className="space-y-2 rounded-lg border border-border bg-card p-3">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-2">
        <span className="text-xs font-semibold">{label}</span>
        <div className="flex flex-wrap items-center gap-1">
          <button
            type="button"
            onClick={() => appendSnippet("## Section Heading")}
            className="inline-flex h-7 items-center gap-1 rounded border border-border px-2 text-[11px] hover:bg-muted"
            title="Insert Heading"
          >
            <Heading2 className="h-3.5 w-3.5" /> Heading
          </button>
          <button
            type="button"
            onClick={() => appendSnippet("- Key bullet point")}
            className="inline-flex h-7 items-center gap-1 rounded border border-border px-2 text-[11px] hover:bg-muted"
            title="Insert List"
          >
            <List className="h-3.5 w-3.5" /> List
          </button>
          <button
            type="button"
            onClick={() => appendSnippet("> Highlighted school statement")}
            className="inline-flex h-7 items-center gap-1 rounded border border-border px-2 text-[11px] hover:bg-muted"
            title="Insert Quote"
          >
            <Quote className="h-3.5 w-3.5" /> Quote
          </button>
          <button
            type="button"
            disabled={undoStack.length === 0}
            onClick={handleUndo}
            className="inline-flex h-7 items-center rounded border border-border px-1.5 text-[11px] disabled:opacity-40"
            aria-label="Undo rich text change"
          >
            <Undo2 className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            disabled={redoStack.length === 0}
            onClick={handleRedo}
            className="inline-flex h-7 items-center rounded border border-border px-1.5 text-[11px] disabled:opacity-40"
            aria-label="Redo rich text change"
          >
            <Redo2 className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setShowPreview((p) => !p)}
            className="inline-flex h-7 items-center gap-1 rounded border border-primary/40 px-2 text-[11px] font-medium text-primary hover:bg-primary/5"
          >
            <Bold className="h-3 w-3" /> {showPreview ? "Edit Text" : "Preview"}
          </button>
        </div>
      </div>

      {showPreview ? (
        <ContentPreview document={value} schoolId={schoolId} />
      ) : (
        <textarea
          rows={6}
          value={text}
          onChange={(e) => commitText(e.target.value)}
          placeholder="Write structured paragraphs. Use '## ' for headings, '> ' for quotes, and '- ' for bullet lists. Script/HTML tags are sanitized automatically."
          aria-label={label}
          className="w-full rounded-md border border-border bg-background p-2.5 text-sm outline-none focus:ring-2 focus:ring-primary"
        />
      )}
    </div>
  );
}

export function ContentPreview({
  title,
  document,
  schoolId,
}: {
  title?: string;
  document: RichTextDocument;
  schoolId?: string;
}) {
  return (
    <div className="space-y-2 rounded-md border border-border bg-muted/20 p-4">
      {title ? <h3 className="text-base font-semibold">{title}</h3> : null}
      {document.blocks.length === 0 ? (
        <p className="text-xs text-muted-foreground">No content blocks yet.</p>
      ) : (
        <RichTextSafeRenderer document={document} schoolId={schoolId} />
      )}
    </div>
  );
}
