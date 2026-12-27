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

// Keep installed apps, browser tabs and notification icons on the same revision.
export const brandIcons = {
  browser: "/arclivo.svg?v=2",
  apple: "/partner/icons/180.png?v=2",
  small: "/partner/icons/192.png?v=2",
  large: "/partner/icons/512.png?v=2",
} as const;
