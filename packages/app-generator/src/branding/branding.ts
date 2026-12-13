export type BrandingPreview = {
  primaryColor: string;
  secondaryColor: string;
  backgroundColor: string;
  darkThemeEnabled: boolean;
};

export function contrastTextColor(backgroundHex: string): "#000000" | "#FFFFFF" {
  const value = backgroundHex.replace("#", "");
  const red = Number.parseInt(value.slice(0, 2), 16);
  const green = Number.parseInt(value.slice(2, 4), 16);
  const blue = Number.parseInt(value.slice(4, 6), 16);
  const luminance = (0.299 * red + 0.587 * green + 0.114 * blue) / 255;
  return luminance > 0.72 ? "#000000" : "#FFFFFF";
}
