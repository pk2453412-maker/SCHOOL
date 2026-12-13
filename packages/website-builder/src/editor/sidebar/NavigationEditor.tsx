"use client";

import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import { EDITOR_LIMITS } from "../../policies/editor-limits";
import type { WebsiteNavigationItem } from "../../types";
import { isSafeHref } from "../../utils/safety";
import { useWebsiteEditorStore } from "../store/editor-context";

export function NavigationEditor() {
  const navigation = useWebsiteEditorStore((s) => s.document.navigation);
  const pages = useWebsiteEditorStore((s) => s.document.pages);
  const updateNavigation = useWebsiteEditorStore((s) => s.updateNavigation);
  const permissions = useWebsiteEditorStore((s) => s.permissions);

  const canEdit = permissions.canManageNavigation;

  const commit = (next: WebsiteNavigationItem[]) => {
    if (!canEdit) return;
    updateNavigation(next.map((item, idx) => ({ ...item, order: idx })));
  };

  const addItem = () => {
    if (!canEdit || navigation.length >= EDITOR_LIMITS.MAX_NAVIGATION_ITEMS) return;
    commit([
      ...navigation,
      {
        label: "New Link",
        href: "/",
        kind: "internal",
        enabled: true,
        order: navigation.length,
      },
    ]);
  };

  const updateItem = (idx: number, patch: Partial<WebsiteNavigationItem>) => {
    commit(navigation.map((item, i) => (i === idx ? { ...item, ...patch } : item)));
  };

  const moveItem = (idx: number, delta: -1 | 1) => {
    const target = idx + delta;
    if (target < 0 || target >= navigation.length) return;
    const copy = [...navigation];
    const [moved] = copy.splice(idx, 1);
    if (!moved) return;
    copy.splice(target, 0, moved);
    commit(copy);
  };

  return (
    <div style={{ display: "grid", gap: 10 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <span style={{ fontWeight: 600 }}>Main Navigation ({navigation.length})</span>
        {canEdit ? (
          <button
            type="button"
            className="wb-btn wb-btn-primary"
            style={{ height: 26, padding: "0 8px", fontSize: 11 }}
            onClick={addItem}
            disabled={navigation.length >= EDITOR_LIMITS.MAX_NAVIGATION_ITEMS}
          >
            <Plus size={12} aria-hidden="true" />
            <span>Add Item</span>
          </button>
        ) : null}
      </div>

      <div style={{ display: "grid", gap: 8 }}>
        {navigation.map((item, idx) => {
          const unsafeHref = item.href.length > 0 && !isSafeHref(item.href);
          return (
            <div key={`${idx}-${item.label}`} className="wb-card" style={{ display: "grid", gap: 6 }}>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 4 }}>
                <input
                  type="text"
                  aria-label="Menu label"
                  className="wb-input"
                  value={item.label}
                  disabled={!canEdit}
                  onChange={(e) => updateItem(idx, { label: e.target.value })}
                />
                {canEdit ? (
                  <div style={{ display: "flex", gap: 2 }}>
                    <button
                      type="button"
                      className="wb-btn wb-btn-icon"
                      style={{ width: 24, height: 24 }}
                      disabled={idx === 0}
                      onClick={() => moveItem(idx, -1)}
                      aria-label={`Move ${item.label} up`}
                    >
                      <ArrowUp size={11} aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      className="wb-btn wb-btn-icon"
                      style={{ width: 24, height: 24 }}
                      disabled={idx === navigation.length - 1}
                      onClick={() => moveItem(idx, 1)}
                      aria-label={`Move ${item.label} down`}
                    >
                      <ArrowDown size={11} aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      className="wb-btn wb-btn-icon wb-btn-danger"
                      style={{ width: 24, height: 24 }}
                      onClick={() => commit(navigation.filter((_, i) => i !== idx))}
                      aria-label={`Remove ${item.label}`}
                    >
                      <Trash2 size={11} aria-hidden="true" />
                    </button>
                  </div>
                ) : null}
              </div>

              <div style={{ display: "flex", gap: 6 }}>
                <select
                  aria-label="Link kind"
                  className="wb-select"
                  style={{ width: 100 }}
                  value={item.kind ?? "internal"}
                  disabled={!canEdit}
                  onChange={(e) =>
                    updateItem(idx, { kind: e.target.value as WebsiteNavigationItem["kind"] })
                  }
                >
                  <option value="internal">Internal</option>
                  <option value="external">External</option>
                  <option value="cta">CTA</option>
                  <option value="login">Login</option>
                </select>
                <input
                  type="text"
                  aria-label="Destination path or URL"
                  className="wb-input"
                  value={item.href}
                  disabled={!canEdit}
                  onChange={(e) => updateItem(idx, { href: e.target.value })}
                  list="wb-nav-pages"
                />
              </div>
              {unsafeHref ? (
                <div role="alert" style={{ fontSize: 11, color: "var(--wb-danger)" }}>
                  Rejected unsafe URL scheme. Use `/slug` or `https://`.
                </div>
              ) : null}
            </div>
          );
        })}
      </div>

      <datalist id="wb-nav-pages">
        {pages.map((p) => (
          <option key={p.id} value={p.slug ? `/${p.slug}` : "/"} label={p.title} />
        ))}
      </datalist>
    </div>
  );
}
