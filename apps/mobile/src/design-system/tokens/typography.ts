import { Platform, type TextStyle } from "react-native";

export type TypographyVariant =
  | "metricHero"
  | "screenTitle"
  | "sectionTitle"
  | "rowTitle"
  | "body"
  | "bodyMedium"
  | "buttonLabel"
  | "meta"
  | "micro";

const UI_FONT_FAMILY = Platform.select({
  ios: "System",
  android: "sans-serif",
  default: "Inter, 'Noto Sans Devanagari', system-ui, -apple-system, sans-serif",
});

export const typographyScale: Record<TypographyVariant, TextStyle> = {
  metricHero: {
    fontFamily: UI_FONT_FAMILY,
    fontSize: 28,
    lineHeight: 34,
    fontWeight: "600",
    letterSpacing: -0.4,
    fontVariant: ["tabular-nums"],
  },
  screenTitle: {
    fontFamily: UI_FONT_FAMILY,
    fontSize: 22,
    lineHeight: 28,
    fontWeight: "600",
    letterSpacing: -0.3,
  },
  sectionTitle: {
    fontFamily: UI_FONT_FAMILY,
    fontSize: 17,
    lineHeight: 24,
    fontWeight: "600",
    letterSpacing: -0.15,
  },
  rowTitle: {
    fontFamily: UI_FONT_FAMILY,
    fontSize: 15,
    lineHeight: 21,
    fontWeight: "500",
  },
  body: {
    fontFamily: UI_FONT_FAMILY,
    fontSize: 15,
    lineHeight: 22,
    fontWeight: "400",
  },
  bodyMedium: {
    fontFamily: UI_FONT_FAMILY,
    fontSize: 14,
    lineHeight: 20,
    fontWeight: "500",
  },
  buttonLabel: {
    fontFamily: UI_FONT_FAMILY,
    fontSize: 15,
    lineHeight: 20,
    fontWeight: "600",
  },
  meta: {
    fontFamily: UI_FONT_FAMILY,
    fontSize: 13,
    lineHeight: 19,
    fontWeight: "400",
  },
  micro: {
    fontFamily: UI_FONT_FAMILY,
    fontSize: 12,
    lineHeight: 17,
    fontWeight: "500",
  },
};

export const TABULAR_NUMS_STYLE: TextStyle = {
  fontVariant: ["tabular-nums"],
};
