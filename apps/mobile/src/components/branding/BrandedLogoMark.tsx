import React, { useState } from "react";
import { Image, type ImageSourcePropType, StyleSheet, View } from "react-native";
import { getMobilePublicEnvironment } from "@/config/public-env";
import { AppText, useAppTheme } from "@/design-system";

// Bundled at build time for dedicated white-label school builds by apply-school-branding.mjs.
let BUNDLED_SCHOOL_ICON: ImageSourcePropType | null = null;
let BUNDLED_SPLASH_LOGO: ImageSourcePropType | null = null;
try {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  BUNDLED_SCHOOL_ICON = require("../../../assets/build/icon.png") as ImageSourcePropType;
} catch {
  BUNDLED_SCHOOL_ICON = null;
}
try {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  BUNDLED_SPLASH_LOGO = require("../../../assets/build/splash.png") as ImageSourcePropType;
} catch {
  BUNDLED_SPLASH_LOGO = null;
}

export function getSchoolInitials(schoolName: string): string {
  const parts = schoolName
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0]![0] ?? ""}${parts[1]![0] ?? ""}`.toUpperCase();
  }
  return (parts[0]?.slice(0, 2) ?? "SC").toUpperCase();
}

export function BrandedLogoMark({
  schoolName,
  logoUrl,
  size = 64,
  variant = "icon",
  surfaceColor,
  foregroundColor,
  borderRadius,
}: {
  schoolName: string;
  logoUrl?: string | null;
  size?: number;
  variant?: "icon" | "splash";
  surfaceColor?: string;
  foregroundColor?: string;
  borderRadius?: number;
}) {
  const { colors, radius } = useAppTheme();
  const env = getMobilePublicEnvironment();
  const [remoteFailed, setRemoteFailed] = useState(false);

  const rounded = borderRadius ?? (size >= 72 ? 18 : size >= 48 ? radius.lg : radius.md);
  const bg = surfaceColor ?? (env.primaryColor || colors.accent);
  const fg = foregroundColor ?? "#FFFFFF";

  const remoteSource = logoUrl && !remoteFailed ? ({ uri: logoUrl } as ImageSourcePropType) : null;
  const bundledSource = env.brandedApp
    ? variant === "splash"
      ? BUNDLED_SPLASH_LOGO ?? BUNDLED_SCHOOL_ICON
      : BUNDLED_SCHOOL_ICON
    : null;
  const imageSource = remoteSource ?? bundledSource;

  if (imageSource) {
    return (
      <View
        style={[
          styles.container,
          {
            width: size,
            height: size,
            borderRadius: variant === "splash" ? 0 : rounded,
            backgroundColor: variant === "splash" ? "transparent" : bg,
          },
        ]}
      >
        <Image
          source={imageSource}
          alt={schoolName}
          accessibilityLabel={schoolName}
          resizeMode="contain"
          onError={() => {
            if (remoteSource) setRemoteFailed(true);
          }}
          style={{
            width: size,
            height: size,
            borderRadius: variant === "splash" ? 0 : rounded,
          }}
        />
      </View>
    );
  }

  const fontSize = Math.round(size * 0.34);
  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={schoolName}
      style={[
        styles.container,
        styles.fallback,
        {
          width: size,
          height: size,
          borderRadius: rounded,
          backgroundColor: bg,
        },
      ]}
    >
      <AppText
        variant="sectionTitle"
        color={fg}
        style={{ fontSize, fontWeight: "700", letterSpacing: 1 }}
      >
        {getSchoolInitials(schoolName)}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center",
  },
  fallback: {
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.18)",
  },
});
