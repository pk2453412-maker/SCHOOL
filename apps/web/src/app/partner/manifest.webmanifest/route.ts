export function GET() {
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
      { src: "/partner/icons/192.png", sizes: "192x192", type: "image/png", purpose: "any maskable" },
      { src: "/partner/icons/512.png", sizes: "512x512", type: "image/png", purpose: "any" },
    ],
    shortcuts: [
      { name: "Add school", short_name: "Add school", url: "/partner/leads/new", icons: [{ src: "/partner/icons/192.png", sizes: "192x192", type: "image/png" }] },
      { name: "Follow-ups", short_name: "Follow-ups", url: "/partner/follow-ups", icons: [{ src: "/partner/icons/192.png", sizes: "192x192", type: "image/png" }] },
    ],
  }, { headers: { "Content-Type": "application/manifest+json" } });
}
