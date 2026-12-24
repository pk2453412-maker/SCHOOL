export function GET() {
  return Response.json({
    id: "/portal/self-service",
    name: "Arclivo School Cloud",
    short_name: "Arclivo",
    description: "Secure school learning and self-service workspace.",
    start_url: "/portal/self-service",
    scope: "/portal/",
    display: "standalone",
    orientation: "any",
    background_color: "#ffffff",
    theme_color: "#0f172a",
    icons: [{ src: "/arclivo.svg", sizes: "any", type: "image/svg+xml", purpose: "any" }],
  }, { headers: { "Content-Type": "application/manifest+json" } });
}
