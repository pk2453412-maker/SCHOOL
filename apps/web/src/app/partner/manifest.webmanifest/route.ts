import { brandIcons } from "@/features/marketing/brand/identity";

export function GET() {
  const shortcutIcon = { src: brandIcons.small, sizes: "192x192", type: "image/png" };
  return Response.json({
    id: "/partner",
    name: "Arclivo Sales Partner",
    short_name: "Arclivo Partner",
    description: "Manage school leads, follow-ups and onboarding with Arclivo.",
    lang: "en-IN",
    dir: "ltr",
    start_url: "/partner/dashboard",
    scope: "/partner/",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#0f172a",
    categories: ["business", "productivity"],
    icons: [
      { ...shortcutIcon, purpose: "any maskable" },
      { src: brandIcons.large, sizes: "512x512", type: "image/png", purpose: "any" },
    ],
    shortcuts: [
      { name: "Add school", short_name: "Add school", url: "/partner/leads/new", icons: [shortcutIcon] },
      { name: "Follow-ups", short_name: "Follow-ups", url: "/partner/follow-ups", icons: [shortcutIcon] },
    ],
  }, { headers: { "Content-Type": "application/manifest+json" } });
}
