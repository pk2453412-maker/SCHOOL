"use client";

import Link from "next/link";
import { useState } from "react";
import { Check, Copy, Download, Shield } from "lucide-react";
import { cn } from "@arclivo/ui";
import { ArclivoBrandMark } from "@/features/marketing/brand/ArclivoBrandMark";
import { useMarketingLocale } from "@/features/marketing/localization";
import { MarketingBreadcrumb } from "@/features/marketing/shared/MarketingBreadcrumb";
import { verifiedCompanyRegistry } from "@/features/marketing/company/company-registry";

interface DownloadableLogoSpec {
  id: "wordmark-light" | "wordmark-dark" | "symbol-color" | "wordmark-mono";
  title: string;
  usage: string;
  bgClass: string;
  variant: "light-bg" | "dark-bg" | "mono";
  compact?: boolean;
  fileName: string;
}

const BRAND_LOGOS: readonly DownloadableLogoSpec[] = [
  {
    id: "wordmark-light",
    title: "Primary Horizontal Wordmark (Light Paper)",
    usage: "Default placement on #F5F3EE ivory or #FFFFFF white paper surfaces.",
    bgClass: "bg-[#FFFFFF] border-[#DCDCD5]",
    variant: "light-bg",
    fileName: "arclivo-wordmark-light.svg",
  },
  {
    id: "wordmark-dark",
    title: "Reversed Horizontal Wordmark (Ink Dark)",
    usage: "Placement on #161B22 deep ink headers, dark presentations, or footers.",
    bgClass: "bg-[#161B22] border-[#2C3442]",
    variant: "dark-bg",
    fileName: "arclivo-wordmark-dark.svg",
  },
  {
    id: "symbol-color",
    title: "Campus Twin-Wing Crest Symbol",
    usage: "Square app tiles, favicon marks, and compact technical badges (>= 24px width).",
    bgClass: "bg-[#F5F3EE] border-[#DCDCD5]",
    variant: "light-bg",
    compact: true,
    fileName: "arclivo-crest-symbol.svg",
  },
  {
    id: "wordmark-mono",
    title: "Monochrome Ink Lockup",
    usage: "High-contrast black/white official institutional circulars and print forms.",
    bgClass: "bg-[#FFFFFF] border-[#161B22]",
    variant: "mono",
    fileName: "arclivo-wordmark-monochrome.svg",
  },
] as const;

const BRAND_COLORS = [
  { name: "Campus Ivory", hex: "#F5F3EE", role: "Primary marketing canvas background", textDark: true },
  { name: "Paper Surface", hex: "#FFFFFF", role: "Cards, document sheets, interactive controls", textDark: true },
  { name: "Deep Ink", hex: "#161B22", role: "Primary headings, borders, high-contrast dark surfaces", textDark: false },
  { name: "Architectural Cobalt", hex: "#3156D8", role: "Primary CTA actions, focus rings, key active markers", textDark: false },
  { name: "Classroom Mint", hex: "#BCE6CB", role: "Verified status indicators & calm highlights", textDark: true },
  { name: "Brass Amber", hex: "#FFCB70", role: "Editorial accents & preview disclosure markers", textDark: true },
  { name: "Drafting Slate", hex: "#565D69", role: "Secondary metadata & body descriptions", textDark: false },
] as const;

function buildBrandSvgMarkup(spec: DownloadableLogoSpec): string {
  const isDark = spec.variant === "dark-bg";
  const isMono = spec.variant === "mono";
  const leftPillar = isDark ? "#F5F3EE" : "#161B22";
  const rightWing = isMono ? "#161B22" : isDark ? "#728EF5" : "#3156D8";
  const crossbar = isMono ? "#161B22" : "#FFCB70";
  const node = isMono ? "#161B22" : "#BCE6CB";
  const textFill = isDark ? "#FFFFFF" : "#161B22";
  const subFill = isDark ? "#AEB6C1" : "#565D69";

  if (spec.compact) {
    return `<svg xmlns="http://www.w3.org/2000/svg" width="120" height="120" viewBox="0 0 40 40" fill="none">
  <path d="M6 34V15.5L19 6.5V17.5L13.5 21.2V34H6Z" fill="${leftPillar}" />
  <path d="M21 6.5L34 15.5V34H26.5V21.2L21 17.5V6.5Z" fill="${rightWing}" fill-opacity="${isMono ? "0.72" : "1"}" />
  <rect x="15.5" y="23.5" width="9" height="4.5" rx="1" fill="${crossbar}" />
  <circle cx="20" cy="32" r="2.25" fill="${node}" fill-opacity="${isMono ? "0.5" : "1"}" />
</svg>`;
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" width="240" height="52" viewBox="0 0 240 52" fill="none">
  <g transform="translate(8,6)">
    <path d="M6 34V15.5L19 6.5V17.5L13.5 21.2V34H6Z" fill="${leftPillar}" />
    <path d="M21 6.5L34 15.5V34H26.5V21.2L21 17.5V6.5Z" fill="${rightWing}" fill-opacity="${isMono ? "0.72" : "1"}" />
    <rect x="15.5" y="23.5" width="9" height="4.5" rx="1" fill="${crossbar}" />
    <circle cx="20" cy="32" r="2.25" fill="${node}" fill-opacity="${isMono ? "0.5" : "1"}" />
  </g>
  <text x="60" y="26" font-family="system-ui, -apple-system, sans-serif" font-size="18" font-weight="600" fill="${textFill}">Arclivo</text>
  <text x="60" y="40" font-family="system-ui, -apple-system, sans-serif" font-size="10" font-weight="600" letter-spacing="1.6" fill="${subFill}">SCHOOL CLOUD</text>
</svg>`;
}

export function BrandCenterPage() {
  const { pick } = useMarketingLocale();
  const [copiedHex, setCopiedHex] = useState<string | null>(null);

  function downloadAsset(spec: DownloadableLogoSpec) {
    const svgText = buildBrandSvgMarkup(spec);
    const blob = new Blob([svgText], { type: "image/svg+xml;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = spec.fileName;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function downloadGuidelinesSummary() {
    const content = [
      `Brand Ownership: ${verifiedCompanyRegistry.parentBrandName}`,
      `Product Name: ${verifiedCompanyRegistry.productName}`,
      `Creative Concept: ${verifiedCompanyRegistry.creativeConcept}`,
      `Interactive Workspace: ${verifiedCompanyRegistry.studioProductName}`,
      "",
      "Approved Color Tokens:",
      ...BRAND_COLORS.map((c) => `- ${c.name}: ${c.hex} (${c.role})`),
      "",
      "Typography Guidance (Non-Redistributable Font Files — Load via Google Fonts):",
      "- Display Headings: Manrope",
      "- Editorial Accent: Instrument Serif",
      "- UI & Body: DM Sans",
      "- Devanagari Hindi Script: Noto Sans Devanagari",
    ].join("\n");

    const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "arclivo-brand-guidelines.txt";
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  async function copyHex(hex: string) {
    try {
      await navigator.clipboard.writeText(hex);
      setCopiedHex(hex);
      setTimeout(() => setCopiedHex(null), 1500);
    } catch {
      setCopiedHex(hex);
    }
  }

  return (
    <main id="main-content" className="min-h-screen bg-[#F5F3EE]">
      <section className="border-b border-[#DCDCD5] bg-[#FFFFFF]">
        <div className="marketing-container pt-8 pb-12 lg:pt-14">
          <MarketingBreadcrumb
            items={[
              { label: "Home", href: "/" },
              { label: "About", href: "/about" },
              { label: "Brand Resources" },
            ]}
          />

          <div className="mt-6 grid gap-8 lg:grid-cols-12 lg:items-end">
            <div className="space-y-4 lg:col-span-8">
              <span className="font-mono text-xs font-semibold uppercase tracking-[0.14em] text-[#3156D8]">
                Approved Identity &amp; Media Library
              </span>
              <h1 className="marketing-hero-h1-compact text-[#161B22]">
                {pick({
                  en: "Arclivo Brand & Media Center.",
                  hi: "आर्कलिवो ब्रांड एवं मीडिया संसाधन केंद्र।",
                })}
              </h1>
              <p className="max-w-2xl text-base leading-relaxed text-[#565D69]">
                {pick({
                  en: "Download official Arclivo School Cloud marks, inspect spacing specifications, copy institutional color tokens, and reference approved naming conventions.",
                  hi: "आधिकारिक आर्कलिवो लोगो, रंग टोकन और नामकरण मानक डाउनलोड करें।",
                })}
              </p>
            </div>
            <div className="lg:col-span-4 lg:flex lg:justify-end">
              <button
                type="button"
                onClick={downloadGuidelinesSummary}
                className="cursor-pointer inline-flex h-11 items-center gap-2 rounded-[3px] bg-[#161B22] px-5 text-xs font-semibold text-white hover:bg-[#3156D8]"
              >
                <Download className="size-4" aria-hidden="true" />
                Download Brand Guidelines (.txt)
              </button>
            </div>
          </div>
        </div>
      </section>

      <section className="marketing-container py-12 lg:py-16 space-y-14">
        {/* Official Wordmarks & SVG Downloads */}
        <div className="space-y-5">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div>
              <span className="marketing-eyebrow text-[#3156D8]">01 · Approved Marks</span>
              <h2 className="marketing-h3 text-[#161B22]">Wordmarks &amp; Crest Exports</h2>
            </div>
            <p className="text-xs text-[#565D69]">
              Minimum clear space: 1× height of crest pillar around all borders.
            </p>
          </div>

          <div className="grid gap-6 md:grid-cols-2">
            {BRAND_LOGOS.map((logo) => (
              <article
                key={logo.id}
                className="overflow-hidden rounded-[4px] border border-[#DCDCD5] bg-[#FFFFFF]"
              >
                <div
                  className={cn(
                    "flex h-40 items-center justify-center border-b px-6",
                    logo.bgClass,
                  )}
                >
                  <ArclivoBrandMark variant={logo.variant} compact={logo.compact} />
                </div>
                <div className="flex flex-wrap items-center justify-between gap-4 p-5">
                  <div className="space-y-1">
                    <h3 className="text-sm font-semibold text-[#161B22]">{logo.title}</h3>
                    <p className="text-xs text-[#565D69]">{logo.usage}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => downloadAsset(logo)}
                    className="cursor-pointer inline-flex items-center gap-1.5 rounded-[3px] border border-[#161B22] bg-white px-3 py-1.5 text-xs font-semibold text-[#161B22] hover:bg-[#161B22] hover:text-white"
                  >
                    <Download className="size-3.5" aria-hidden="true" />
                    SVG
                  </button>
                </div>
              </article>
            ))}
          </div>
        </div>

        {/* Color System */}
        <div className="space-y-5">
          <div>
            <span className="marketing-eyebrow text-[#3156D8]">02 · Palette Architecture</span>
            <h2 className="marketing-h3 text-[#161B22]">Public Brand Color Tokens</h2>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {BRAND_COLORS.map((color) => (
              <div
                key={color.hex}
                className="overflow-hidden rounded-[4px] border border-[#DCDCD5] bg-white"
              >
                <div
                  className="flex h-24 items-end justify-between p-3.5 border-b border-[#DCDCD5]"
                  style={{ backgroundColor: color.hex }}
                >
                  <span
                    className={cn(
                      "font-mono text-xs font-semibold",
                      color.textDark ? "text-[#161B22]" : "text-white",
                    )}
                  >
                    {color.hex}
                  </span>
                  <button
                    type="button"
                    onClick={() => void copyHex(color.hex)}
                    aria-label={`Copy ${color.hex}`}
                    className={cn(
                      "cursor-pointer inline-flex items-center gap-1 rounded-[2px] border px-2 py-0.5 text-[10px] font-semibold",
                      color.textDark
                        ? "border-[#161B22]/30 bg-white/80 text-[#161B22]"
                        : "border-white/30 bg-black/25 text-white",
                    )}
                  >
                    {copiedHex === color.hex ? (
                      <>
                        <Check className="size-3" /> Copied
                      </>
                    ) : (
                      <>
                        <Copy className="size-3" /> Copy
                      </>
                    )}
                  </button>
                </div>
                <div className="p-3.5">
                  <p className="text-sm font-semibold text-[#161B22]">{color.name}</p>
                  <p className="mt-1 text-xs text-[#565D69]">{color.role}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Naming Consistency & Font Licensing Boundary */}
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="rounded-[4px] border border-[#DCDCD5] bg-[#FFFFFF] p-6 space-y-3">
            <span className="marketing-eyebrow text-[#3156D8]">03 · Approved Naming Taxonomy</span>
            <h3 className="marketing-font-display text-lg font-semibold text-[#161B22]">
              Consistent Ecosystem Terms
            </h3>
            <dl className="divide-y divide-[#DCDCD5] text-xs">
              <div className="py-2.5 flex justify-between gap-4">
                <dt className="font-semibold text-[#161B22]">ArclivoLabs</dt>
                <dd className="text-[#565D69] text-right">Parent engineering organization</dd>
              </div>
              <div className="py-2.5 flex justify-between gap-4">
                <dt className="font-semibold text-[#161B22]">Arclivo School Cloud</dt>
                <dd className="text-[#565D69] text-right">Flagship multi-tenant school ERP product</dd>
              </div>
              <div className="py-2.5 flex justify-between gap-4">
                <dt className="font-semibold text-[#161B22]">The Connected Campus</dt>
                <dd className="text-[#565D69] text-right">Permanent architectural product identity</dd>
              </div>
              <div className="py-2.5 flex justify-between gap-4">
                <dt className="font-semibold text-[#161B22]">Arclivo School Studio</dt>
                <dd className="text-[#565D69] text-right">Public website &amp; mobile branding preview studio</dd>
              </div>
            </dl>
          </div>

          <div className="rounded-[4px] border border-[#DCDCD5] bg-[#FFFFFF] p-6 space-y-3">
            <span className="marketing-eyebrow text-[#3156D8]">04 · Typography &amp; Asset Policy</span>
            <h3 className="marketing-font-display text-lg font-semibold text-[#161B22]">
              Type Pairing &amp; Licensing Integrity
            </h3>
            <p className="text-sm text-[#565D69] leading-relaxed">
              Public layouts pair <strong>Manrope</strong> (display architecture), <strong>Instrument Serif</strong> (editorial accents), <strong>DM Sans</strong> (body prose), and <strong>Noto Sans Devanagari</strong> (Hindi readability).
            </p>
            <p className="flex items-start gap-2 rounded-[3px] border border-[#DCDCD5] bg-[#FAF9F5] p-3 text-xs text-[#565D69]">
              <Shield className="mt-0.5 size-4 shrink-0 text-[#3156D8]" aria-hidden="true" />
              <span>
                Font binary archives are never bundled for third-party redistribution here; reference approved upstream type foundry licenses directly.
              </span>
            </p>
            <div className="pt-2">
              <Link href="/studio" className="text-xs font-semibold text-[#3156D8] hover:underline">
                Try Custom School Branding in School Studio →
              </Link>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
