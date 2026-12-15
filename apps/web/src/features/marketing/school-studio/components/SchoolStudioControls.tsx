"use client";

import { useRef, useState } from "react";
import { AlertTriangle, CheckCircle2, Palette, RotateCcw, Trash2, Upload } from "lucide-react";
import { cn } from "@arclivo/ui";
import { evaluateStudioContrast } from "../branding/studio-contrast";
import {
  STUDIO_CREST_PRESETS,
  STUDIO_PALETTES,
  STUDIO_SCHOOL_TYPES,
  STUDIO_TYPOGRAPHY_PRESETS,
  type PersistedSchoolStudioConfig,
  type SchoolStudioConfig,
} from "../schemas/studio-config";
import type { StudioTemplateMeta } from "../website-preview/buildStudioSnapshot";
import { renderSchoolCrestIcon } from "../mobile-preview/StudioMobilePreviews";

export function SchoolStudioControls({
  config,
  templates,
  logoStatus,
  onUpdate,
  onSelectPalette,
  onUploadLogo,
  onClearLogo,
  onReset,
  focusArea = "all",
}: {
  config: SchoolStudioConfig;
  templates: readonly StudioTemplateMeta[];
  logoStatus: { error: string | null; meta: { width: number; height: number; mime: string } | null };
  onUpdate: (patch: Partial<PersistedSchoolStudioConfig>) => void;
  onSelectPalette: (paletteId: (typeof STUDIO_PALETTES)[number]["id"]) => void;
  onUploadLogo: (file: File | null) => Promise<void>;
  onClearLogo: () => void;
  onReset: () => void;
  focusArea?: "all" | "website" | "mobile";
}) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [templateCategoryFilter, setTemplateCategoryFilter] = useState<string>("all");

  const contrast = evaluateStudioContrast({
    primaryColor: config.primaryColor,
    secondaryColor: config.secondaryColor,
    accentColor: config.accentColor,
  });

  const categories = Array.from(new Set(templates.map((t) => t.category)));
  const filteredTemplates =
    templateCategoryFilter === "all"
      ? templates
      : templates.filter((t) => t.category === templateCategoryFilter);

  return (
    <div className="space-y-6 rounded-[4px] border border-[#DCDCD5] bg-[#FFFFFF] p-5 text-sm">
      {/* Header */}
      <div className="flex items-center justify-between gap-2 border-b border-[#DCDCD5] pb-3.5">
        <div>
          <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-[#3156D8]">
            Studio Controls
          </span>
          <h2 className="marketing-font-display text-base font-semibold text-[#161B22]">
            Configure School Identity
          </h2>
        </div>
        <button
          type="button"
          onClick={onReset}
          className="cursor-pointer inline-flex items-center gap-1 rounded-[3px] border border-[#DCDCD5] bg-[#F5F3EE] px-2.5 py-1.5 text-xs font-medium text-[#161B22] hover:border-[#161B22]"
        >
          <RotateCcw className="size-3" aria-hidden="true" />
          Reset
        </button>
      </div>

      {/* 1. School Information */}
      <fieldset className="space-y-3">
        <legend className="font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-[#565D69]">
          01 · School Information
        </legend>

        <div>
          <label htmlFor="studio-school-name" className="block text-xs font-medium text-[#161B22]">
            School Name
          </label>
          <input
            id="studio-school-name"
            type="text"
            maxLength={64}
            value={config.schoolName}
            onChange={(e) => onUpdate({ schoolName: e.target.value })}
            className="mt-1 w-full rounded-[3px] border border-[#DCDCD5] bg-[#F5F3EE] px-3 py-2 text-xs text-[#161B22] focus:border-[#3156D8] focus:bg-white"
          />
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <div>
            <label htmlFor="studio-short-name" className="block text-xs font-medium text-[#161B22]">
              Short Name
            </label>
            <input
              id="studio-short-name"
              type="text"
              maxLength={18}
              value={config.shortName}
              onChange={(e) => onUpdate({ shortName: e.target.value })}
              className="mt-1 w-full rounded-[3px] border border-[#DCDCD5] bg-[#F5F3EE] px-2.5 py-1.5 text-xs text-[#161B22] focus:border-[#3156D8] focus:bg-white"
            />
          </div>

          <div>
            <label htmlFor="studio-school-type" className="block text-xs font-medium text-[#161B22]">
              Institution Type
            </label>
            <select
              id="studio-school-type"
              value={config.schoolType}
              onChange={(e) =>
                onUpdate({ schoolType: e.target.value as PersistedSchoolStudioConfig["schoolType"] })
              }
              className="mt-1 w-full rounded-[3px] border border-[#DCDCD5] bg-[#F5F3EE] px-2 py-1.5 text-xs text-[#161B22] focus:border-[#3156D8] focus:bg-white"
            >
              {STUDIO_SCHOOL_TYPES.map((typeOption) => (
                <option key={typeOption} value={typeOption}>
                  {typeOption}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label htmlFor="studio-tagline" className="block text-xs font-medium text-[#161B22]">
            School Tagline
          </label>
          <input
            id="studio-tagline"
            type="text"
            maxLength={110}
            value={config.tagline}
            onChange={(e) => onUpdate({ tagline: e.target.value })}
            className="mt-1 w-full rounded-[3px] border border-[#DCDCD5] bg-[#F5F3EE] px-3 py-1.5 text-xs text-[#161B22] focus:border-[#3156D8] focus:bg-white"
          />
        </div>

        {focusArea !== "website" ? (
          <div className="flex items-end justify-between gap-2.5 pt-1">
            <div className="flex-1">
              <label htmlFor="studio-app-name" className="block text-xs font-medium text-[#161B22]">
                Mobile App Name
              </label>
              <input
                id="studio-app-name"
                type="text"
                maxLength={36}
                value={config.appName}
                onChange={(e) => onUpdate({ appName: e.target.value })}
                className="mt-1 w-full rounded-[3px] border border-[#DCDCD5] bg-[#F5F3EE] px-2.5 py-1.5 text-xs text-[#161B22] focus:border-[#3156D8] focus:bg-white"
              />
            </div>
            <label className="flex cursor-pointer items-center gap-1.5 rounded-[3px] border border-[#DCDCD5] bg-[#F5F3EE] px-2.5 py-1.5 text-xs font-medium text-[#161B22]">
              <input
                type="checkbox"
                checked={config.darkMobilePreview}
                onChange={(e) => onUpdate({ darkMobilePreview: e.target.checked })}
                className="accent-[#3156D8]"
              />
              Dark App
            </label>
          </div>
        ) : null}
      </fieldset>

      {/* 2. Crest & Safe Temporary Logo Upload */}
      <fieldset className="space-y-3 border-t border-[#DCDCD5] pt-4">
        <legend className="font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-[#565D69]">
          02 · School Crest &amp; Logo Preview
        </legend>

        <div className="flex items-center gap-3 rounded-[3px] border border-[#DCDCD5] bg-[#FAF9F5] p-3">
          {renderSchoolCrestIcon(config, "size-11")}
          <div className="min-w-0 flex-1 text-xs">
            <p className="font-medium text-[#161B22]">
              {config.logoPreviewUrl ? "Custom raster logo active (local only)" : "Generated school crest"}
            </p>
            <p className="truncate text-[11px] text-[#565D69]">
              {logoStatus.meta
                ? `${logoStatus.meta.width}×${logoStatus.meta.height} · ${logoStatus.meta.mime}`
                : "PNG, JPEG, or WebP up to 2 MB · Never uploaded externally"}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-4 gap-1.5">
          {STUDIO_CREST_PRESETS.map((crest) => (
            <button
              key={crest.id}
              type="button"
              onClick={() => onUpdate({ crestId: crest.id })}
              className={cn(
                "cursor-pointer rounded-[3px] border px-2 py-1.5 text-[11px] font-medium transition-colors",
                config.crestId === crest.id
                  ? "border-[#3156D8] bg-[#E8EEFF] text-[#161B22]"
                  : "border-[#DCDCD5] bg-white text-[#565D69] hover:border-[#161B22]",
              )}
            >
              {crest.label.split(" ")[1] ?? crest.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={fileInputRef}
            id="studio-logo-upload"
            type="file"
            accept=".png,.jpg,.jpeg,.webp,image/png,image/jpeg,image/webp"
            onChange={(e) => {
              const file = e.target.files?.[0] ?? null;
              void onUploadLogo(file);
              e.target.value = "";
            }}
            className="sr-only"
          />
          <label
            htmlFor="studio-logo-upload"
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-[3px] border border-[#161B22] bg-[#FFFFFF] px-3 py-1.5 text-xs font-semibold text-[#161B22] hover:bg-[#161B22] hover:text-white"
          >
            <Upload className="size-3.5" aria-hidden="true" />
            Upload Temporary Logo
          </label>

          {config.logoPreviewUrl ? (
            <button
              type="button"
              onClick={onClearLogo}
              className="cursor-pointer inline-flex items-center gap-1 rounded-[3px] border border-[#DCDCD5] px-2.5 py-1.5 text-xs text-[#565D69] hover:text-[#B91C1C]"
            >
              <Trash2 className="size-3.5" aria-hidden="true" />
              Remove
            </button>
          ) : null}
        </div>

        {logoStatus.error ? (
          <p
            role="alert"
            className="flex items-start gap-2 rounded-[3px] border border-[#FECACA] bg-[#FEF2F2] p-2.5 text-xs text-[#991B1B]"
          >
            <AlertTriangle className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
            <span>{logoStatus.error}</span>
          </p>
        ) : null}
      </fieldset>

      {/* 3. Brand Color Palettes & Contrast */}
      <fieldset className="space-y-3 border-t border-[#DCDCD5] pt-4">
        <legend className="flex items-center gap-1.5 font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-[#565D69]">
          <Palette className="size-3.5 text-[#3156D8]" aria-hidden="true" />
          03 · Curated Color Palettes
        </legend>

        <div className="grid grid-cols-2 gap-1.5">
          {STUDIO_PALETTES.map((pal) => {
            const active = config.paletteId === pal.id;
            return (
              <button
                key={pal.id}
                type="button"
                onClick={() => onSelectPalette(pal.id)}
                className={cn(
                  "cursor-pointer flex items-center gap-2 rounded-[3px] border px-2.5 py-1.5 text-left text-xs transition-colors",
                  active
                    ? "border-[#161B22] bg-[#F5F3EE] font-semibold text-[#161B22]"
                    : "border-[#DCDCD5] bg-white text-[#565D69] hover:border-[#3156D8]",
                )}
              >
                <span
                  aria-hidden="true"
                  className="flex shrink-0 overflow-hidden rounded-[2px] border border-[#DCDCD5]"
                >
                  <span className="h-3.5 w-3.5" style={{ backgroundColor: pal.primaryColor }} />
                  <span className="h-3.5 w-2" style={{ backgroundColor: pal.accentColor }} />
                </span>
                <span className="truncate">{pal.label}</span>
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-3 gap-2">
          <label className="text-[11px] font-medium text-[#565D69]">
            Primary
            <div className="mt-1 flex items-center gap-1.5 rounded-[3px] border border-[#DCDCD5] bg-[#F5F3EE] px-1.5 py-1">
              <input
                type="color"
                aria-label="Primary brand color picker"
                value={config.primaryColor}
                onChange={(e) =>
                  onUpdate({ primaryColor: e.target.value, paletteId: "custom" })
                }
                className="h-5 w-5 cursor-pointer border-0 bg-transparent p-0"
              />
              <span className="font-mono text-[10px] text-[#161B22]">{config.primaryColor}</span>
            </div>
          </label>

          <label className="text-[11px] font-medium text-[#565D69]">
            Secondary
            <div className="mt-1 flex items-center gap-1.5 rounded-[3px] border border-[#DCDCD5] bg-[#F5F3EE] px-1.5 py-1">
              <input
                type="color"
                aria-label="Secondary brand color picker"
                value={config.secondaryColor}
                onChange={(e) =>
                  onUpdate({ secondaryColor: e.target.value, paletteId: "custom" })
                }
                className="h-5 w-5 cursor-pointer border-0 bg-transparent p-0"
              />
              <span className="font-mono text-[10px] text-[#161B22]">{config.secondaryColor}</span>
            </div>
          </label>

          <label className="text-[11px] font-medium text-[#565D69]">
            Accent
            <div className="mt-1 flex items-center gap-1.5 rounded-[3px] border border-[#DCDCD5] bg-[#F5F3EE] px-1.5 py-1">
              <input
                type="color"
                aria-label="Accent color picker"
                value={config.accentColor}
                onChange={(e) =>
                  onUpdate({ accentColor: e.target.value, paletteId: "custom" })
                }
                className="h-5 w-5 cursor-pointer border-0 bg-transparent p-0"
              />
              <span className="font-mono text-[10px] text-[#161B22]">{config.accentColor}</span>
            </div>
          </label>
        </div>

        {/* Contrast Audit Box */}
        {contrast.warnings.length > 0 ? (
          <div
            role="status"
            className="space-y-1 rounded-[3px] border border-[#E3B252] bg-[#FFCB70]/25 p-2.5 text-[11px] text-[#3D2800]"
          >
            <p className="flex items-center gap-1.5 font-semibold">
              <AlertTriangle className="size-3.5 shrink-0" aria-hidden="true" />
              Readability Warning ({contrast.primaryOnWhite}:1 on white)
            </p>
            <p>{contrast.warnings[0]}</p>
          </div>
        ) : (
          <p className="flex items-center gap-1.5 rounded-[3px] border border-[#BCE6CB] bg-[#ECFDF3] px-2.5 py-2 text-[11px] text-[#0F3B24]">
            <CheckCircle2 className="size-3.5 shrink-0" aria-hidden="true" />
            Contrast passes WCAG AA checks ({contrast.primaryOnWhite}:1 on light paper).
          </p>
        )}
      </fieldset>

      {/* 4. Website Template & Typography */}
      {focusArea !== "mobile" ? (
        <fieldset className="space-y-3 border-t border-[#DCDCD5] pt-4">
          <legend className="font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-[#565D69]">
            04 · Template &amp; Typography
          </legend>

          <div className="flex flex-wrap gap-1">
            {["all", ...categories].map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setTemplateCategoryFilter(cat)}
                className={cn(
                  "cursor-pointer rounded-[2px] border px-2 py-0.5 font-mono text-[10px] uppercase",
                  templateCategoryFilter === cat
                    ? "border-[#161B22] bg-[#161B22] text-white"
                    : "border-[#DCDCD5] bg-[#F5F3EE] text-[#565D69]",
                )}
              >
                {cat}
              </button>
            ))}
          </div>

          <div>
            <label htmlFor="studio-template-select" className="block text-xs font-medium text-[#161B22]">
              Website Template ({filteredTemplates.length} verified)
            </label>
            <select
              id="studio-template-select"
              value={config.templateId}
              onChange={(e) => onUpdate({ templateId: e.target.value })}
              className="mt-1 w-full rounded-[3px] border border-[#DCDCD5] bg-[#F5F3EE] px-2.5 py-2 text-xs text-[#161B22]"
            >
              {filteredTemplates.map((tpl) => (
                <option key={tpl.key} value={tpl.key}>
                  {tpl.name} ({tpl.category})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="studio-typography-select" className="block text-xs font-medium text-[#161B22]">
              Typography Pairing
            </label>
            <select
              id="studio-typography-select"
              value={config.typographyPreset}
              onChange={(e) =>
                onUpdate({
                  typographyPreset: e.target.value as PersistedSchoolStudioConfig["typographyPreset"],
                })
              }
              className="mt-1 w-full rounded-[3px] border border-[#DCDCD5] bg-[#F5F3EE] px-2.5 py-2 text-xs text-[#161B22]"
            >
              {STUDIO_TYPOGRAPHY_PRESETS.map((preset) => (
                <option key={preset.id} value={preset.id}>
                  {preset.label}
                </option>
              ))}
            </select>
          </div>
        </fieldset>
      ) : null}
    </div>
  );
}
