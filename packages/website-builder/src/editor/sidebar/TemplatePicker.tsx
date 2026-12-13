"use client";

import { AlertTriangle, Check, Lock } from "lucide-react";
import { useState } from "react";
import { websiteTemplateRegistry, type WebsiteTemplateDefinition } from "../../templates/template-definitions";
import type { WebsiteTemplateKey } from "../../types";
import { useWebsiteEditorStore } from "../store/editor-context";

export function TemplatePicker({
  onApplyTemplate,
}: {
  onApplyTemplate?: (payload: {
    templateKey: WebsiteTemplateKey;
    preserveCustomText: boolean;
  }) => Promise<void>;
}) {
  const activeTemplateKey = useWebsiteEditorStore((s) => s.document.templateKey);
  const entitlements = useWebsiteEditorStore((s) => s.entitlements);
  const permissions = useWebsiteEditorStore((s) => s.permissions);

  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [confirmTarget, setConfirmTarget] = useState<WebsiteTemplateDefinition | null>(null);
  const [preserveCustomText, setPreserveCustomText] = useState(false);
  const [applying, setApplying] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const filtered = websiteTemplateRegistry.filter(
    (tpl) => categoryFilter === "all" || tpl.category === categoryFilter,
  );

  const isAllowed = (tpl: WebsiteTemplateDefinition) => {
    if (!entitlements.allowedTemplateKeys) return true;
    return entitlements.allowedTemplateKeys.includes(tpl.key);
  };

  const confirmAndApply = async () => {
    if (!confirmTarget || !onApplyTemplate) return;
    setApplying(true);
    setError(null);
    try {
      await onApplyTemplate({
        templateKey: confirmTarget.key,
        preserveCustomText,
      });
      setConfirmTarget(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to apply template.");
    } finally {
      setApplying(false);
    }
  };

  return (
    <div style={{ display: "grid", gap: 10 }}>
      <div style={{ fontWeight: 600 }}>School Website Templates</div>

      <select
        aria-label="Filter templates by category"
        className="wb-select"
        value={categoryFilter}
        onChange={(e) => setCategoryFilter(e.target.value)}
      >
        <option value="all">All Categories</option>
        <option value="premium">Modern Premium</option>
        <option value="kindergarten">Kindergarten</option>
        <option value="academic">Classic Academic</option>
        <option value="modern">Modern Minimal</option>
      </select>

      <div style={{ display: "grid", gap: 8 }}>
        {filtered.map((tpl) => {
          const isCurrent = tpl.key === activeTemplateKey;
          const entitled = isAllowed(tpl);
          return (
            <div
              key={tpl.key}
              className="wb-card"
              style={{
                display: "grid",
                gap: 6,
                borderColor: isCurrent ? "var(--wb-accent)" : undefined,
              }}
            >
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 6 }}>
                <div style={{ fontWeight: 600 }}>{tpl.name}</div>
                {isCurrent ? (
                  <span style={{ fontSize: 10.5, color: "var(--wb-accent)", fontWeight: 700, display: "inline-flex", alignItems: "center", gap: 3 }}>
                    <Check size={11} aria-hidden="true" /> Active
                  </span>
                ) : null}
              </div>
              <p style={{ margin: 0, fontSize: 11.5, color: "var(--wb-muted)" }}>
                {tpl.description}
              </p>
              <div style={{ display: "flex", gap: 4, alignItems: "center" }}>
                <span
                  style={{
                    width: 14,
                    height: 14,
                    borderRadius: 99,
                    background: tpl.theme.colors?.primary ?? "#172554",
                    border: "1px solid var(--wb-border-strong)",
                  }}
                  title="Primary"
                />
                <span
                  style={{
                    width: 14,
                    height: 14,
                    borderRadius: 99,
                    background: tpl.theme.colors?.accent ?? "#d4a72c",
                    border: "1px solid var(--wb-border-strong)",
                  }}
                  title="Accent"
                />
                <span style={{ fontSize: 10.5, color: "var(--wb-muted)", marginLeft: 4 }}>
                  {tpl.headerVariant} header · {tpl.pages.length} pages
                </span>
              </div>
              {permissions.canApplyTemplate ? (
                <button
                  type="button"
                  className="wb-btn wb-btn-primary"
                  disabled={!entitled || !onApplyTemplate}
                  onClick={() => setConfirmTarget(tpl)}
                  data-testid={`apply-template-${tpl.key}`}
                >
                  {entitled ? (isCurrent ? "Re-Apply Template to Draft" : "Apply to Draft") : (
                    <>
                      <Lock size={12} aria-hidden="true" /> Plan Upgrade Required
                    </>
                  )}
                </button>
              ) : null}
            </div>
          );
        })}
      </div>

      {confirmTarget ? (
        <div className="wb-modal-backdrop" role="dialog" aria-modal="true" aria-label="Confirm template application">
          <div className="wb-modal" style={{ display: "grid", gap: 12 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8, color: "var(--wb-warn)" }}>
              <AlertTriangle size={18} aria-hidden="true" />
              <h3 style={{ margin: 0, fontSize: 15 }}>Apply &ldquo;{confirmTarget.name}&rdquo; to Draft?</h3>
            </div>
            <p style={{ margin: 0, fontSize: 12.5, color: "var(--wb-muted)" }}>
              Applying this template will update your draft theme tokens, header ({confirmTarget.headerVariant}),
              footer ({confirmTarget.footerVariant}), navigation, and default page blueprints.
              Your currently live published website will NOT be changed, and an automatic recoverable checkpoint will be created first.
            </p>
            <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 12.5 }}>
              <input
                type="checkbox"
                checked={preserveCustomText}
                onChange={(e) => setPreserveCustomText(e.target.checked)}
              />
              <span>Preserve existing school custom headlines &amp; pages where slugs match</span>
            </label>
            {error ? (
              <div role="alert" style={{ fontSize: 12, color: "var(--wb-danger)" }}>{error}</div>
            ) : null}
            <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
              <button
                type="button"
                className="wb-btn"
                disabled={applying}
                onClick={() => setConfirmTarget(null)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="wb-btn wb-btn-primary"
                disabled={applying}
                onClick={() => void confirmAndApply()}
                data-testid="confirm-apply-template-btn"
              >
                {applying ? "Creating Checkpoint & Applying…" : "Confirm Apply Template"}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
