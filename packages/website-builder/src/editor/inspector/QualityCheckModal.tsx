"use client";

import { AlertTriangle, CheckCircle2, Info, X } from "lucide-react";
import type { ReleaseSnapshot } from "../../schemas/page.schema";
import { auditWebsiteDocumentQuality } from "../../seo/quality-audit";
import { useWebsiteEditorStore } from "../store/editor-context";
import { buildPreviewSnapshotFromDocument } from "../store/editor-types";

export function QualityCheckModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const document = useWebsiteEditorStore((s) => s.document);
  const setActivePage = useWebsiteEditorStore((s) => s.setActivePage);
  const selectSection = useWebsiteEditorStore((s) => s.selectSection);

  if (!open) return null;

  const snapshot = buildPreviewSnapshotFromDocument(document) as unknown as ReleaseSnapshot;
  const report = auditWebsiteDocumentQuality({ snapshot });

  return (
    <div
      className="wb-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Website Quality & Responsive Audit"
      data-testid="quality-check-modal"
    >
      <div className="wb-modal" style={{ width: "min(720px, 100%)", display: "grid", gap: 14 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10 }}>
          <div>
            <h2 style={{ margin: 0, fontSize: 16 }}>Website Quality &amp; Responsive Audit</h2>
            <p className="wb-help" style={{ margin: 0 }}>
              Live factual inspection across {document.pages.length} draft pages, links, contrast, and responsive structure.
            </p>
          </div>
          <button
            type="button"
            className="wb-btn wb-btn-icon"
            onClick={onClose}
            aria-label="Close quality audit"
          >
            <X size={15} aria-hidden="true" />
          </button>
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "repeat(4, minmax(0, 1fr))", gap: 8 }}>
          <div className="wb-card">
            <div style={{ fontSize: 11, color: "var(--wb-muted)" }}>Checks Passed</div>
            <div style={{ fontSize: 18, fontWeight: 700, color: "#15803d" }}>
              {report.passedChecks} / {report.totalChecksExecuted}
            </div>
          </div>
          <div className="wb-card">
            <div style={{ fontSize: 11, color: "var(--wb-muted)" }}>Blocking Errors</div>
            <div style={{ fontSize: 18, fontWeight: 700, color: report.blockingCount > 0 ? "#b91c1c" : "#15803d" }}>
              {report.blockingCount}
            </div>
          </div>
          <div className="wb-card">
            <div style={{ fontSize: 11, color: "var(--wb-muted)" }}>Warnings</div>
            <div style={{ fontSize: 18, fontWeight: 700, color: report.warningCount > 0 ? "#b45309" : "#15803d" }}>
              {report.warningCount}
            </div>
          </div>
          <div className="wb-card">
            <div style={{ fontSize: 11, color: "var(--wb-muted)" }}>Contrast AA</div>
            <div style={{ fontSize: 18, fontWeight: 700, color: report.contrastPassed ? "#15803d" : "#b45309" }}>
              {report.contrastPassed ? "Pass" : "Review"}
            </div>
          </div>
        </div>

        {report.findings.length === 0 ? (
          <div className="wb-card" style={{ display: "flex", alignItems: "center", gap: 8, color: "#15803d" }}>
            <CheckCircle2 size={18} aria-hidden="true" />
            <span>All inspected quality, link, contrast, and responsive checks passed.</span>
          </div>
        ) : (
          <div style={{ display: "grid", gap: 8, maxHeight: "48vh", overflowY: "auto" }}>
            {report.findings.map((finding) => (
              <div
                key={finding.id}
                className="wb-card"
                style={{
                  display: "grid",
                  gap: 6,
                  borderLeft: `3px solid ${
                    finding.severity === "blocking"
                      ? "#dc2626"
                      : finding.severity === "warning"
                        ? "#d97706"
                        : "#2563eb"
                  }`,
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                  <div style={{ display: "inline-flex", alignItems: "center", gap: 6, fontWeight: 600, fontSize: 12.5 }}>
                    {finding.severity === "info" ? (
                      <Info size={14} aria-hidden="true" />
                    ) : (
                      <AlertTriangle size={14} aria-hidden="true" />
                    )}
                    <span>{finding.title}</span>
                  </div>
                  <span style={{ fontSize: 10.5, color: "var(--wb-muted)", textTransform: "uppercase" }}>
                    {finding.category} · {finding.viewportScope ?? "all"}
                  </span>
                </div>
                <div style={{ fontSize: 12 }}>{finding.message}</div>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                  <span className="wb-help" style={{ margin: 0 }}>{finding.remediation}</span>
                  {finding.pageId ? (
                    <button
                      type="button"
                      className="wb-btn"
                      style={{ height: 26, fontSize: 11, flexShrink: 0 }}
                      onClick={() => {
                        setActivePage(finding.pageId!);
                        if (finding.sectionId) {
                          selectSection(finding.sectionId);
                        }
                        onClose();
                      }}
                    >
                      Inspect Target
                    </button>
                  ) : null}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
