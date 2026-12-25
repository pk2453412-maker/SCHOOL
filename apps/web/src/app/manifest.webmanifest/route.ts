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
    icons: [{ src: "/arclivo.svg", sizes: "any", type: "image/svg+xml", purpose: "any" }],
  }, { headers: { "Content-Type": "application/manifest+json" } });
}
