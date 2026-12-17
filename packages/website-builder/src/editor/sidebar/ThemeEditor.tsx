"use client";

import { RotateCcw } from "lucide-react";
import { footerRegistry } from "../../registry/footer-registry";
import { headerRegistry } from "../../registry/header-registry";
import { getWebsiteTemplate } from "../../templates/template-definitions";
import type {
  AnimationPreset,
  FooterVariant,
  HeaderVariant,
  WebsiteFontKey,
} from "../../types";
import { ColorPicker } from "../inspector/ColorPicker";
import { useWebsiteEditorStore } from "../store/editor-context";

export function ThemeEditor() {
  const theme = useWebsiteEditorStore((s) => s.document.theme);
  const templateKey = useWebsiteEditorStore((s) => s.document.templateKey);
  const header = useWebsiteEditorStore((s) => s.document.header);
  const footer = useWebsiteEditorStore((s) => s.document.footer);
  const updateTheme = useWebsiteEditorStore((s) => s.updateTheme);
  const resetThemeTo = useWebsiteEditorStore((s) => s.resetThemeTo);
  const updateHeader = useWebsiteEditorStore((s) => s.updateHeader);
  const updateFooter = useWebsiteEditorStore((s) => s.updateFooter);
  const permissions = useWebsiteEditorStore((s) => s.permissions);

  const colors = theme.colors ?? {};
  const typography = theme.typography ?? {};
  const layout = theme.layout ?? {};
  const appearance = theme.appearance ?? {};

  const handleResetTheme = () => {
    const tpl = getWebsiteTemplate(templateKey);
    if (tpl) {
      resetThemeTo(tpl.theme);
    }
  };

  return (
    <div style={{ display: "grid", gap: 12 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <span style={{ fontWeight: 600 }}>Theme, Header &amp; Footer</span>
        <button
          type="button"
          className="wb-btn"
          style={{ height: 24, padding: "0 8px", fontSize: 11 }}
          disabled={!permissions.canManageTheme && !permissions.canEditDesign}
          onClick={handleResetTheme}
        >
          <RotateCcw size={11} aria-hidden="true" />
          <span>Reset Theme</span>
        </button>
      </div>

      <div className="wb-card" style={{ display: "grid", gap: 10 }}>
        <div style={{ fontSize: 11, fontWeight: 700, color: "var(--wb-muted)" }}>
          BRAND &amp; SURFACE COLORS
        </div>
        <ColorPicker
          id="theme-primary"
          label="Primary Color"
          value={colors.primary ?? "#172554"}
          contrastAgainst={colors.background ?? "#FFFFFF"}
          onChange={(hex) =>
            updateTheme({ colors: { primary: hex } }, { groupKey: "theme-primary" })
          }
        />
        <ColorPicker
          id="theme-accent"
          label="Accent Color"
          value={colors.accent ?? "#D4A72C"}
          onChange={(hex) =>
            updateTheme({ colors: { accent: hex } }, { groupKey: "theme-accent" })
          }
        />
        <ColorPicker
          id="theme-bg"
          label="Page Background"
          value={colors.background ?? "#FFFFFF"}
          onChange={(hex) =>
            updateTheme({ colors: { background: hex } }, { groupKey: "theme-bg" })
          }
        />
        <ColorPicker
          id="theme-surface"
          label="Surface Band"
          value={colors.surface ?? "#F8FAFC"}
          onChange={(hex) =>
            updateTheme({ colors: { surface: hex } }, { groupKey: "theme-surface" })
          }
        />
        <ColorPicker
          id="theme-heading"
          label="Heading Text Color"
          value={colors.heading ?? "#101828"}
          contrastAgainst={colors.background ?? "#FFFFFF"}
          onChange={(hex) =>
            updateTheme({ colors: { heading: hex } }, { groupKey: "theme-heading" })
          }
        />
        <ColorPicker
          id="theme-body"
          label="Body Text Color"
          value={colors.text ?? "#334155"}
          contrastAgainst={colors.background ?? "#FFFFFF"}
          onChange={(hex) =>
            updateTheme({ colors: { text: hex } }, { groupKey: "theme-text" })
          }
        />
      </div>

      <div className="wb-card" style={{ display: "grid", gap: 8 }}>
        <div style={{ fontSize: 11, fontWeight: 700, color: "var(--wb-muted)" }}>
          TYPOGRAPHY &amp; APPEARANCE
        </div>
        <div>
          <label className="wb-label" htmlFor="th-hfont">Heading Font (Allowlisted)</label>
          <select
            id="th-hfont"
            className="wb-select"
            value={typography.headingFont ?? "geist"}
            onChange={(e) =>
              updateTheme({ typography: { headingFont: e.target.value as WebsiteFontKey } })
            }
          >
            <option value="geist">Geist</option>
            <option value="inter">Inter</option>
            <option value="plus-jakarta">Plus Jakarta Sans</option>
            <option value="merriweather">Merriweather Serif</option>
            <option value="source-sans">Source Sans 3</option>
            <option value="system-sans">System Sans</option>
            <option value="system-serif">System Serif</option>
          </select>
        </div>
        <div>
          <label className="wb-label" htmlFor="th-bfont">Body Font</label>
          <select
            id="th-bfont"
            className="wb-select"
            value={typography.bodyFont ?? "inter"}
            onChange={(e) =>
              updateTheme({ typography: { bodyFont: e.target.value as WebsiteFontKey } })
            }
          >
            <option value="inter">Inter</option>
            <option value="geist">Geist</option>
            <option value="source-sans">Source Sans 3</option>
            <option value="plus-jakarta">Plus Jakarta Sans</option>
            <option value="system-sans">System Sans</option>
          </select>
        </div>
        <div>
          <label className="wb-label" htmlFor="th-radius">Border Radius</label>
          <select
            id="th-radius"
            className="wb-select"
            value={layout.borderRadius ?? "medium"}
            onChange={(e) =>
              updateTheme({
                layout: { borderRadius: e.target.value as "none" | "small" | "medium" | "large" },
              })
            }
          >
            <option value="none">Sharp</option>
            <option value="small">Small</option>
            <option value="medium">Medium</option>
            <option value="large">Large</option>
          </select>
        </div>
        <div>
          <label className="wb-label" htmlFor="th-btn">Button Appearance</label>
          <select
            id="th-btn"
            className="wb-select"
            value={appearance.buttonStyle ?? "solid"}
            onChange={(e) =>
              updateTheme({
                appearance: { buttonStyle: e.target.value as "solid" | "outline" | "soft" },
              })
            }
          >
            <option value="solid">Solid Fill</option>
            <option value="outline">Outline</option>
            <option value="soft">Soft Accent</option>
          </select>
        </div>
        <div>
          <label className="wb-label" htmlFor="th-anim">Global Motion Preset</label>
          <select
            id="th-anim"
            className="wb-select"
            value={appearance.animation ?? "fade-up"}
            onChange={(e) =>
              updateTheme({
                appearance: { animation: e.target.value as AnimationPreset },
              })
            }
          >
            <option value="none">None</option>
            <option value="fade">Fade</option>
            <option value="fade-up">Fade Up</option>
            <option value="slide-in">Slide In</option>
            <option value="scale">Subtle Scale</option>
            <option value="stagger">Stagger</option>
          </select>
        </div>
      </div>

      <div className="wb-card" style={{ display: "grid", gap: 8 }}>
        <div style={{ fontSize: 11, fontWeight: 700, color: "var(--wb-warn)" }}>
          GLOBAL HEADER &amp; FOOTER (SHARED ACROSS ALL PAGES)
        </div>
        <div>
          <label className="wb-label" htmlFor="hdr-variant">Header Variant</label>
          <select
            id="hdr-variant"
            className="wb-select"
            value={header.variant}
            onChange={(e) => updateHeader({ variant: e.target.value as HeaderVariant })}
          >
            {headerRegistry.map((h) => (
              <option key={h.key} value={h.key}>
                {h.displayName}
              </option>
            ))}
          </select>
        </div>
        <label style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 12 }}>
          <input
            type="checkbox"
            checked={
              header.config.sticky ??
              (header.variant === "modern" || header.variant === "mega-menu")
            }
            onChange={(e) => updateHeader({ config: { sticky: e.target.checked } })}
          />
          <span>Sticky Header</span>
        </label>
        <div>
          <label className="wb-label" htmlFor="ftr-variant">Footer Variant</label>
          <select
            id="ftr-variant"
            className="wb-select"
            value={footer.variant}
            onChange={(e) => updateFooter({ variant: e.target.value as FooterVariant })}
          >
            {footerRegistry.map((f) => (
              <option key={f.key} value={f.key}>
                {f.displayName}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="wb-label" htmlFor="ftr-desc">Footer Summary</label>
          <textarea
            id="ftr-desc"
            rows={2}
            className="wb-textarea"
            value={footer.config.description ?? ""}
            onChange={(e) => updateFooter({ config: { description: e.target.value } })}
          />
        </div>
      </div>
    </div>
  );
}
