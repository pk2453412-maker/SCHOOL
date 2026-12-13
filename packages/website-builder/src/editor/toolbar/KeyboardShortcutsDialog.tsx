"use client";

import { Keyboard, X } from "lucide-react";
import { useWebsiteEditorStore } from "../store/editor-context";

const SHORTCUT_ITEMS = [
  { keys: "Ctrl / Cmd + S", description: "Save draft to PostgreSQL" },
  { keys: "Ctrl / Cmd + Z", description: "Undo last edit" },
  { keys: "Ctrl / Cmd + Shift + Z", description: "Redo last undone edit" },
  { keys: "Ctrl / Cmd + D", description: "Duplicate selected section" },
  { keys: "Delete / Backspace", description: "Remove selected section (outside text fields)" },
  { keys: "Ctrl / Cmd + K", description: "Focus component library search" },
  { keys: "Escape", description: "Exit inline editing, preview, or clear selection" },
];

export function KeyboardShortcutsDialog() {
  const isOpen = useWebsiteEditorStore((s) => s.isShortcutsOpen);
  const setShortcutsOpen = useWebsiteEditorStore((s) => s.setShortcutsOpen);

  if (!isOpen) return null;

  return (
    <div className="wb-modal-backdrop" role="dialog" aria-modal="true" aria-label="Keyboard shortcuts">
      <div className="wb-modal">
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            marginBottom: 12,
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <Keyboard size={16} aria-hidden="true" />
            <h2 style={{ margin: 0, fontSize: 15, fontWeight: 600 }}>Editor Keyboard Shortcuts</h2>
          </div>
          <button
            type="button"
            className="wb-btn wb-btn-icon"
            onClick={() => setShortcutsOpen(false)}
            aria-label="Close shortcuts dialog"
          >
            <X size={14} aria-hidden="true" />
          </button>
        </div>

        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12.5 }}>
          <tbody>
            {SHORTCUT_ITEMS.map((item) => (
              <tr key={item.keys} style={{ borderTop: "1px solid var(--wb-border)" }}>
                <td style={{ padding: "8px 4px", fontWeight: 600 }}>
                  <kbd
                    style={{
                      padding: "2px 6px",
                      borderRadius: 4,
                      border: "1px solid var(--wb-border-strong)",
                      background: "var(--wb-panel-alt)",
                      fontFamily: "monospace",
                      fontSize: 11.5,
                    }}
                  >
                    {item.keys}
                  </kbd>
                </td>
                <td style={{ padding: "8px 4px", color: "var(--wb-muted)" }}>{item.description}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
