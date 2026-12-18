"use client";

import { Palette, RotateCcw, Sparkles } from "lucide-react";
import { WEBSITE_GLOBAL_STYLE_PRESETS, applyGlobalStylePreset } from "../../themes/theme-presets";
import type { WebsiteFontKey } from "../../types";
import { ColorPicker } from "../inspector/ColorPicker";
import { useWebsiteEditorStore } from "../store/editor-context";
import { ThemeEditor } from "./ThemeEditor";

const FONT_OPTIONS: ReadonlyArray<{ value: WebsiteFontKey; label: string }> = [
  { value: "system-sans", label: "System Sans" },
  { value: "inter", label: "Inter" },
  { value: "geist", label: "Geist" },
  { value: "plus-jakarta", label: "Plus Jakarta Sans" },
  { value: "source-sans", label: "Source Sans 3" },
  { value: "merriweather", label: "Merriweather Serif" },
  { value: "system-serif", label: "System Serif" },
];

export function GlobalStylesPanel() {
  const theme = useWebsiteEditorStore((s) => s.document.theme);
  const updateTheme = useWebsiteEditorStore((s) => s.updateTheme);
  const resetThemeTo = useWebsiteEditorStore((s) => s.resetThemeTo);
  const header = useWebsiteEditorStore((s) => s.document.header);
  const footer = useWebsiteEditorStore((s) => s.document.footer);
  const updateHeader = useWebsiteEditorStore((s) => s.updateHeader);
  const updateFooter = useWebsiteEditorStore((s) => s.updateFooter);
  const setLastActionNotice = useWebsiteEditorStore((s) => s.setLastActionNotice);
  const canManageTheme = useWebsiteEditorStore(
    (s) => s.permissions.canManageTheme || s.permissions.canEditDesign,
  );

  const headingFont = (theme.typography?.headingFont ?? theme.fonts?.heading ?? "inter") as WebsiteFontKey;
  const bodyFont = (theme.typography?.bodyFont ?? theme.fonts?.body ?? "inter") as WebsiteFontKey;

  return (
    <div style={{ display: "grid", gap: 12 }} data-testid="global-styles-panel">
      <div className="wb-card" style={{ padding: 10, display: "grid", gap: 6 }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 6 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 12, fontWeight: 700 }}>
            <Sparkles size={13} style={{ color: "var(--wb-accent)" }} aria-hidden="true" />
            <span>School Design Presets</span>
          </div>
          <span style={{ fontSize: 10.5, color: "var(--wb-muted)" }}>School-scoped</span>
        </div>
        <p style={{ margin: 0, fontSize: 11, color: "var(--wb-muted)" }}>
          Apply a complete school palette, typography hierarchy, buttons, and spacing preset without affecting the ERP theme.
        </p>

        <div style={{ display: "grid", gap: 6 }}>
          {WEBSITE_GLOBAL_STYLE_PRESETS.map((preset) => (
            <button
              key={preset.key}
              type="button"
              disabled={!canManageTheme}
              className="wb-card"
              onClick={() => {
                resetThemeTo(applyGlobalStylePreset(theme, preset.key));
                setLastActionNotice(`Applied "${preset.name}" style preset`);
              }}
              style={{
                textAlign: "left",
                padding: 8,
                cursor: canManageTheme ? "pointer" : "not-allowed",
                display: "grid",
                gap: 4,
              }}
              data-testid={`style-preset-${preset.key}`}
            >
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 6 }}>
                <strong style={{ fontSize: 11.5 }}>{preset.name}</strong>
                <div style={{ display: "flex", gap: 3 }}>
                  {[preset.swatches.primary, preset.swatches.secondary, preset.swatches.accent, preset.swatches.surface].map(
                    (hex, i) => (
                      <span
                        key={i}
                        style={{
                          width: 12,
                          height: 12,
                          borderRadius: 99,
                          backgroundColor: hex,
                          border: "1px solid rgba(15,23,42,0.2)",
                        }}
                      />
                    ),
                  )}
                </div>
              </div>
              <span style={{ fontSize: 10.5, color: "var(--wb-muted)" }}>{preset.tagline}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="wb-card" style={{ padding: 10, display: "grid", gap: 10 }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 12, fontWeight: 700 }}>
            <Palette size={13} aria-hidden="true" />
            <span>Global Surfaces & Chrome</span>
          </div>
          <button
            type="button"
            className="wb-btn"
            style={{ height: 22, padding: "0 6px", fontSize: 10.5 }}
            onClick={() => {
              resetThemeTo(applyGlobalStylePreset(theme, "classic-academic"));
              setLastActionNotice("Reset global styles to Classic Academic baseline");
            }}
          >
            <RotateCcw size={10} aria-hidden="true" />
            <span>Reset</span>
          </button>
        </div>

        <ColorPicker
          id="gs-secondary-color"
          label="Secondary Brand Color"
          value={theme.colors?.secondary ?? "#1E3A8A"}
          onChange={(hex) => updateTheme({ colors: { secondary: hex } })}
        />
        <ColorPicker
          id="gs-header-bg"
          label="Header Background"
          value={theme.colors?.headerBg ?? "#FFFFFF"}
          contrastAgainst={theme.colors?.headerText ?? "#0F172A"}
          onChange={(hex) => updateTheme({ colors: { headerBg: hex } })}
        />
        <ColorPicker
          id="gs-footer-bg"
          label="Footer Background"
          value={theme.colors?.footerBg ?? "#0F172A"}
          contrastAgainst={theme.colors?.footerText ?? "#F8FAFC"}
          onChange={(hex) => updateTheme({ colors: { footerBg: hex } })}
        />

        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6 }}>
          <div>
            <label className="wb-label" htmlFor="gs-heading-font">Heading Font</label>
            <select
              id="gs-heading-font"
              className="wb-select"
              value={headingFont}
              onChange={(e) => {
                const font = e.target.value as WebsiteFontKey;
                updateTheme({ typography: { headingFont: font, heading: font }, fonts: { heading: font, headingFont: font } });
              }}
            >
              {FONT_OPTIONS.map((f) => (
                <option key={f.value} value={f.value}>{f.label}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="wb-label" htmlFor="gs-body-font">Body Font</label>
            <select
              id="gs-body-font"
              className="wb-select"
              value={bodyFont}
              onChange={(e) => {
                const font = e.target.value as WebsiteFontKey;
                updateTheme({ typography: { bodyFont: font, body: font }, fonts: { body: font, bodyFont: font } });
              }}
            >
              {FONT_OPTIONS.map((f) => (
                <option key={f.value} value={f.value}>{f.label}</option>
              ))}
            </select>
          </div>
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6 }}>
          <div>
            <label className="wb-label" htmlFor="gs-header-style">Header Style</label>
            <select
              id="gs-header-style"
              className="wb-select"
              value={header.variant}
              onChange={(e) => updateHeader({ variant: e.target.value as typeof header.variant })}
            >
              <option value="classic">Classic</option>
              <option value="modern">Modern Centered</option>
              <option value="academic">Academic Double-Row</option>
              <option value="minimal">Minimal</option>
              <option value="transparent">Hero Overlay</option>
              <option value="admission-focused">Admission Focused</option>
              <option value="top-contact">Top Contact Bar</option>
              <option value="split-nav">Split Navigation</option>
              <option value="kindergarten">Kindergarten</option>
              <option value="mega-menu">Mega Menu</option>
            </select>
          </div>
          <div>
            <label className="wb-label" htmlFor="gs-footer-style">Footer Style</label>
            <select
              id="gs-footer-style"
              className="wb-select"
              value={footer.variant}
              onChange={(e) => updateFooter({ variant: e.target.value as typeof footer.variant })}
            >
              <option value="classic">Classic</option>
              <option value="modern">Modern</option>
              <option value="academic">Academic Disclosures</option>
              <option value="contact">Contact Focused</option>
              <option value="large-premium">Large Premium</option>
              <option value="admission-cta">Admission CTA</option>
              <option value="social-focused">Social Focused</option>
              <option value="kindergarten">Kindergarten</option>
              <option value="newsletter-ready">Newsletter Ready</option>
              <option value="split-layout">Split Layout</option>
            </select>
          </div>
        </div>
      </div>

      {/* Preserve granular existing controls seamlessly below */}
      <ThemeEditor />
    </div>
  );
}
