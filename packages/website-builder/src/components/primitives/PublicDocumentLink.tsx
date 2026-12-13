import { FileDown } from "lucide-react";
import { sanitizeHref } from "../../utils/safety";
import { ContentCard } from "../common/ContentCard";

export function PublicDocumentLink({
  title,
  href,
  fileMeta,
  category,
}: {
  title: string;
  href?: string;
  fileMeta?: string;
  category?: string;
}) {
  const safeTarget = href ? sanitizeHref(href, "") : "";
  return (
    <ContentCard style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: "0.75rem" }}>
      <div style={{ display: "grid", gap: "0.2rem" }}>
        {category ? (
          <span style={{ fontSize: "0.75rem", fontWeight: 700, color: "var(--website-primary)" }}>
            {category}
          </span>
        ) : null}
        <strong style={{ color: "var(--website-heading)" }}>{title}</strong>
        {fileMeta ? <span style={{ fontSize: "0.8125rem", color: "var(--website-muted)" }}>{fileMeta}</span> : null}
      </div>
      {safeTarget ? (
        <a
          href={safeTarget}
          className="ws-btn ws-btn-secondary"
          target={safeTarget.startsWith("https://") ? "_blank" : undefined}
          rel={safeTarget.startsWith("https://") ? "noopener noreferrer" : undefined}
        >
          <FileDown size={15} aria-hidden="true" />
          <span>View Document</span>
        </a>
      ) : (
        <span style={{ fontSize: "0.8125rem", color: "var(--website-muted)" }}>
          Published document pending
        </span>
      )}
    </ContentCard>
  );
}
