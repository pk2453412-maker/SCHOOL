import type { SchoolAppConfig } from "../configuration/school-app-config";

export type PwaManifest = {
  id: string;
  name: string;
  short_name: string;
  description: string;
  start_url: string;
  scope: string;
  display: "standalone";
  background_color: string;
  theme_color: string;
  icons: Array<{ src: string; sizes: string; type: "image/png"; purpose: "any" | "maskable" }>;
};

export function generatePwaManifest(
  config: SchoolAppConfig,
  stableId: string,
  schoolSlug: string,
): PwaManifest {
  const scope = `/app/${schoolSlug}/`;
  return {
    id: stableId,
    name: config.appName,
    short_name: config.shortName,
    description: `Official ${config.appName} application`,
    start_url: `${scope}launch`,
    scope,
    display: "standalone",
    background_color: config.backgroundColor,
    theme_color: config.primaryColor,
    icons: [
      { src: `${scope}icons/icon-192.png`, sizes: "192x192", type: "image/png", purpose: "any" },
      { src: `${scope}icons/icon-512.png`, sizes: "512x512", type: "image/png", purpose: "any" },
      { src: `${scope}icons/maskable-512.png`, sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
