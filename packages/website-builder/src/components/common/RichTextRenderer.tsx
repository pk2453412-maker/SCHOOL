import { Fragment } from "react";
import { parseSafeRichText, type RichTextInlineRun } from "../../utils/rich-text";
import { WebsiteLink } from "./WebsiteLink";

function renderInlineRuns(runs: readonly RichTextInlineRun[]) {
  return runs.map((run, idx) => {
    if (run.type === "strong") {
      return <strong key={idx}>{run.text}</strong>;
    }
    if (run.type === "em") {
      return <em key={idx}>{run.text}</em>;
    }
    if (run.type === "link" && run.href) {
      return (
        <WebsiteLink key={idx} href={run.href} className="underline underline-offset-4">
          {run.text}
        </WebsiteLink>
      );
    }
    return <Fragment key={idx}>{run.text}</Fragment>;
  });
}

export function RichTextRenderer({
  content,
  className = "",
}: {
  content: string;
  className?: string;
}) {
  const blocks = parseSafeRichText(content);
  if (blocks.length === 0) return null;

  return (
    <div className={className} style={{ display: "grid", gap: "1rem", maxWidth: "74ch" }}>
      {blocks.map((block, index) => {
        if (block.type === "heading") {
          return block.level === 2 ? (
            <h2 key={index} style={{ fontSize: "1.5rem", marginTop: "0.75rem" }}>
              {renderInlineRuns(block.runs)}
            </h2>
          ) : (
            <h3 key={index} style={{ fontSize: "1.2rem", marginTop: "0.5rem" }}>
              {renderInlineRuns(block.runs)}
            </h3>
          );
        }
        if (block.type === "list") {
          return (
            <ul key={index} style={{ margin: 0, paddingLeft: "1.35rem", display: "grid", gap: "0.45rem" }}>
              {block.items.map((itemRuns, itemIdx) => (
                <li key={itemIdx}>{renderInlineRuns(itemRuns)}</li>
              ))}
            </ul>
          );
        }
        return (
          <p key={index} style={{ margin: 0 }}>
            {renderInlineRuns(block.runs)}
          </p>
        );
      })}
    </div>
  );
}
