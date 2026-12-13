import type { WebsiteComponentCategory } from "../types";

export interface ComponentThumbnailSpec {
  componentKey: string;
  category: string;
  wireframePattern:
    | "header"
    | "footer"
    | "hero-full"
    | "hero-split"
    | "hero-bento"
    | "hero-carousel"
    | "timeline"
    | "grid-cards"
    | "split-feature"
    | "gallery"
    | "carousel"
    | "quote"
    | "checklist"
    | "stats"
    | "ticker"
    | "map"
    | "documents"
    | "accordion"
    | "template";
  accentHex: string;
  title: string;
}

const PATTERN_SVG: Record<ComponentThumbnailSpec["wireframePattern"], string> = {
  header:
    '<rect x="6" y="8" width="108" height="16" rx="3" fill="currentColor" opacity="0.14"/><rect x="12" y="13" width="24" height="6" rx="2" fill="currentColor" opacity="0.65"/><rect x="52" y="14" width="38" height="4" rx="2" fill="currentColor" opacity="0.35"/><rect x="94" y="12" width="14" height="8" rx="2" fill="var(--accent)"/>',
  footer:
    '<rect x="6" y="34" width="108" height="32" rx="3" fill="currentColor" opacity="0.85"/><rect x="12" y="40" width="22" height="5" rx="1" fill="#ffffff" opacity="0.9"/><rect x="42" y="40" width="18" height="14" rx="2" fill="#ffffff" opacity="0.25"/><rect x="66" y="40" width="18" height="14" rx="2" fill="#ffffff" opacity="0.25"/><rect x="90" y="40" width="18" height="14" rx="2" fill="#ffffff" opacity="0.25"/>',
  "hero-full":
    '<rect x="6" y="8" width="108" height="56" rx="4" fill="currentColor" opacity="0.25"/><rect x="14" y="24" width="58" height="8" rx="2" fill="currentColor" opacity="0.85"/><rect x="14" y="36" width="46" height="5" rx="2" fill="currentColor" opacity="0.5"/><rect x="14" y="46" width="26" height="9" rx="3" fill="var(--accent)"/>',
  "hero-split":
    '<rect x="8" y="16" width="48" height="8" rx="2" fill="currentColor" opacity="0.85"/><rect x="8" y="28" width="42" height="5" rx="2" fill="currentColor" opacity="0.4"/><rect x="8" y="40" width="24" height="9" rx="3" fill="var(--accent)"/><rect x="64" y="12" width="48" height="48" rx="4" fill="currentColor" opacity="0.2"/>',
  "hero-bento":
    '<rect x="6" y="10" width="52" height="52" rx="4" fill="currentColor" opacity="0.16"/><rect x="64" y="10" width="22" height="24" rx="3" fill="var(--accent)" opacity="0.75"/><rect x="90" y="10" width="22" height="24" rx="3" fill="currentColor" opacity="0.22"/><rect x="64" y="38" width="48" height="24" rx="3" fill="currentColor" opacity="0.2"/>',
  "hero-carousel":
    '<rect x="6" y="10" width="108" height="44" rx="4" fill="currentColor" opacity="0.2"/><circle cx="52" cy="60" r="3" fill="var(--accent)"/><circle cx="60" cy="60" r="3" fill="currentColor" opacity="0.3"/><circle cx="68" cy="60" r="3" fill="currentColor" opacity="0.3"/>',
  timeline:
    '<line x1="18" y1="12" x2="18" y2="60" stroke="var(--accent)" stroke-width="2"/><circle cx="18" cy="18" r="3.5" fill="var(--accent)"/><rect x="28" y="13" width="80" height="11" rx="2" fill="currentColor" opacity="0.14"/><circle cx="18" cy="36" r="3.5" fill="var(--accent)"/><rect x="28" y="31" width="80" height="11" rx="2" fill="currentColor" opacity="0.14"/><circle cx="18" cy="54" r="3.5" fill="var(--accent)"/><rect x="28" y="49" width="80" height="11" rx="2" fill="currentColor" opacity="0.14"/>',
  "grid-cards":
    '<rect x="6" y="12" width="32" height="46" rx="4" fill="currentColor" opacity="0.14"/><rect x="44" y="12" width="32" height="46" rx="4" fill="currentColor" opacity="0.14"/><rect x="82" y="12" width="32" height="46" rx="4" fill="currentColor" opacity="0.14"/>',
  "split-feature":
    '<rect x="6" y="12" width="52" height="48" rx="4" fill="currentColor" opacity="0.2"/><rect x="66" y="18" width="46" height="7" rx="2" fill="currentColor" opacity="0.75"/><rect x="66" y="30" width="42" height="5" rx="2" fill="currentColor" opacity="0.35"/><rect x="66" y="42" width="24" height="8" rx="3" fill="var(--accent)"/>',
  gallery:
    '<rect x="6" y="10" width="34" height="24" rx="3" fill="currentColor" opacity="0.22"/><rect x="44" y="10" width="34" height="32" rx="3" fill="currentColor" opacity="0.16"/><rect x="82" y="10" width="32" height="24" rx="3" fill="currentColor" opacity="0.22"/><rect x="6" y="38" width="34" height="22" rx="3" fill="currentColor" opacity="0.16"/><rect x="82" y="38" width="32" height="22" rx="3" fill="currentColor" opacity="0.28"/>',
  carousel:
    '<rect x="18" y="12" width="84" height="40" rx="4" fill="currentColor" opacity="0.16"/><polygon points="12,32 16,28 16,36" fill="var(--accent)"/><polygon points="108,32 104,28 104,36" fill="var(--accent)"/>',
  quote:
    '<rect x="16" y="14" width="88" height="42" rx="6" fill="currentColor" opacity="0.12"/><rect x="26" y="24" width="68" height="6" rx="2" fill="currentColor" opacity="0.65"/><rect x="34" y="36" width="52" height="5" rx="2" fill="var(--accent)" opacity="0.75"/>',
  checklist:
    '<circle cx="14" cy="18" r="4" fill="var(--accent)"/><rect x="24" y="15" width="84" height="6" rx="2" fill="currentColor" opacity="0.25"/><circle cx="14" cy="36" r="4" fill="var(--accent)"/><rect x="24" y="33" width="84" height="6" rx="2" fill="currentColor" opacity="0.25"/><circle cx="14" cy="54" r="4" fill="var(--accent)"/><rect x="24" y="51" width="84" height="6" rx="2" fill="currentColor" opacity="0.25"/>',
  stats:
    '<rect x="6" y="18" width="24" height="36" rx="4" fill="currentColor" opacity="0.14"/><rect x="34" y="18" width="24" height="36" rx="4" fill="var(--accent)" opacity="0.25"/><rect x="62" y="18" width="24" height="36" rx="4" fill="currentColor" opacity="0.14"/><rect x="90" y="18" width="24" height="36" rx="4" fill="currentColor" opacity="0.14"/>',
  ticker:
    '<rect x="6" y="24" width="108" height="20" rx="4" fill="var(--accent)" opacity="0.22"/><rect x="14" y="31" width="66" height="6" rx="2" fill="currentColor" opacity="0.7"/><rect x="90" y="29" width="18" height="10" rx="2" fill="currentColor" opacity="0.35"/>',
  map:
    '<rect x="6" y="12" width="108" height="48" rx="4" fill="currentColor" opacity="0.16"/><circle cx="60" cy="34" r="7" fill="var(--accent)"/><line x1="6" y1="36" x2="114" y2="28" stroke="#ffffff" stroke-width="2" opacity="0.5"/>',
  documents:
    '<rect x="6" y="12" width="52" height="22" rx="3" fill="currentColor" opacity="0.14"/><rect x="62" y="12" width="52" height="22" rx="3" fill="currentColor" opacity="0.14"/><rect x="6" y="38" width="52" height="22" rx="3" fill="currentColor" opacity="0.14"/><rect x="62" y="38" width="52" height="22" rx="3" fill="var(--accent)" opacity="0.22"/>',
  accordion:
    '<rect x="8" y="12" width="104" height="13" rx="3" fill="currentColor" opacity="0.2"/><rect x="8" y="29" width="104" height="13" rx="3" fill="currentColor" opacity="0.12"/><rect x="8" y="46" width="104" height="13" rx="3" fill="currentColor" opacity="0.12"/>',
  template:
    '<rect x="6" y="6" width="108" height="9" rx="2" fill="var(--accent)" opacity="0.85"/><rect x="6" y="18" width="108" height="24" rx="3" fill="currentColor" opacity="0.16"/><rect x="12" y="23" width="44" height="6" rx="1.5" fill="currentColor" opacity="0.7"/><rect x="12" y="32" width="24" height="6" rx="2" fill="var(--accent)"/><rect x="6" y="46" width="34" height="20" rx="2" fill="currentColor" opacity="0.12"/><rect x="43" y="46" width="34" height="20" rx="2" fill="currentColor" opacity="0.12"/><rect x="80" y="46" width="34" height="20" rx="2" fill="currentColor" opacity="0.12"/>',
};

export function inferWireframePattern(
  componentKey: string,
  category: WebsiteComponentCategory | "header" | "footer" | "template",
): ComponentThumbnailSpec["wireframePattern"] {
  if (category === "template") return "template";
  if (category === "header" || componentKey.startsWith("header.")) return "header";
  if (category === "footer" || componentKey.startsWith("footer.")) return "footer";
  if (componentKey.includes("timeline")) return "timeline";
  if (componentKey.includes("carousel") || componentKey.includes("slider")) return "carousel";
  if (componentKey.includes("bento")) return "hero-bento";
  if (componentKey.includes("map")) return "map";
  if (componentKey.includes("ticker") || componentKey.includes("banner")) return "ticker";
  if (componentKey.includes("checklist") || componentKey.includes("eligibility")) return "checklist";
  if (componentKey.includes("faq")) return "accordion";
  if (componentKey.includes("download") || componentKey.includes("newsletter")) return "documents";
  if (category === "statistics" || componentKey.includes("metrics") || componentKey.includes("stat")) return "stats";
  if (category === "testimonials" || componentKey.includes("quote")) return "quote";
  if (category === "gallery" || componentKey.includes("collage")) return "gallery";
  if (category === "hero") {
    return componentKey.includes("full") || componentKey.includes("fullscreen") ? "hero-full" : "hero-split";
  }
  if (componentKey.includes("split") || componentKey.includes("message") || componentKey.includes("labs") || componentKey.includes("library") || componentKey.includes("sports") || componentKey.includes("transport") || componentKey.includes("hostel") || componentKey.includes("safety") || componentKey.includes("education") || componentKey.includes("childhood")) {
    return "split-feature";
  }
  return "grid-cards";
}

export function buildComponentThumbnailSvg(options: {
  componentKey: string;
  category: WebsiteComponentCategory | "header" | "footer" | "template";
  accentHex?: string;
}): string {
  const pattern = inferWireframePattern(options.componentKey, options.category);
  const accent = options.accentHex ?? "#2563EB";
  const body = PATTERN_SVG[pattern].replaceAll("var(--accent)", accent);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 72" width="120" height="72" role="img" aria-hidden="true" style="color:#334155;background:#f8fafc">${body}</svg>`;
}

export function buildComponentThumbnailDataUri(options: {
  componentKey: string;
  category: WebsiteComponentCategory | "header" | "footer" | "template";
  accentHex?: string;
}): string {
  const svg = buildComponentThumbnailSvg(options);
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}
