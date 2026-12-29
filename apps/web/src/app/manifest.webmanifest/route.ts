import { brandIcons } from "@/features/marketing/brand/identity";

export function GET() {
  return Response.json({
    id: "/portal/",
    name: "Arclivo School Cloud",
    short_name: "Arclivo",
    description: "Secure role-based school workspace.",
    start_url: "/portal/",
    scope: "/portal/",
    display: "standalone",
    orientation: "any",
    background_color: "#ffffff",
    theme_color: "#0f172a",
    icons: [
      { src: brandIcons.browser, sizes: "any", type: "image/svg+xml", purpose: "any" },
      { src: "/arclivo-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/arclivo-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
    ],
  }, { headers: { "Content-Type": "application/manifest+json" } });
}
