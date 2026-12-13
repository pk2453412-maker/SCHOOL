import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/portal/self-service",
    name: "Arclivo School Cloud",
    short_name: "Arclivo",
    description: "Secure school learning and self-service workspace.",
    start_url: "/portal/self-service",
    scope: "/",
    display: "standalone",
    orientation: "any",
    background_color: "#ffffff",
    theme_color: "#0f172a",
    icons: [{ src: "/arclivo.svg", sizes: "any", type: "image/svg+xml", purpose: "any" }],
  };
}
