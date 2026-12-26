import type { CSSProperties } from "react";

// Keys also form the names of the CSS custom properties on .marketing-theme.
export const brandColors = {
  navy: "#0B2340",
  gold: "#FFCA62",
  ivory: "#FBF8F1",
  paper: "#FFFFFF",
  slate: "#4A5C70",
  cobalt: "#3156D8",
} as const;

export const marketingColorVariables = Object.fromEntries(
  Object.entries(brandColors).map(([name, value]) => [`--marketing-${name}`, value]),
) as CSSProperties;

export const brandAssets = {
  "light-bg": "/marketing/brand/arclivo-wordmark-light.svg",
  "dark-bg": "/marketing/brand/arclivo-wordmark-dark.svg",
  mono: "/marketing/brand/arclivo-wordmark-monochrome.svg",
  symbol: "/marketing/brand/arclivo-symbol.svg",
  darkSymbol: "/marketing/brand/arclivo-symbol-dark.svg",
  monoSymbol: "/marketing/brand/arclivo-mono.svg",
} as const;
