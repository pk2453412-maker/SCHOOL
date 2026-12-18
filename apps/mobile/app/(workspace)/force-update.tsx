import React from "react";
import { Linking, View } from "react-native";
import { useLocalSearchParams } from "expo-router";
import { ArrowUpCircle } from "lucide-react-native";
import {
  AppButton,
  AppScreen,
  AppText,
  ICON_STROKE_WIDTH,
  useAppTheme,
} from "@/design-system";

export default function ForceUpdateScreen() {
  const { colors, spacing, radius } = useAppTheme();
  const { minVersion, recommendedVersion, portalUrl } = useLocalSearchParams<{
    minVersion?: string;
    recommendedVersion?: string;
    portalUrl?: string;
  }>();

  const openUpdateHelp = () => {
    const fallback = portalUrl ?? "https://portal.school.arclivolabs.com/help";
    void Linking.openURL(fallback);
  };

  return (
    <AppScreen scrollable={false} maxWidth={440}>
      <View
        style={{
          flex: 1,
          alignItems: "center",
          justifyContent: "center",
          gap: spacing.md,
          paddingHorizontal: spacing.lg,
        }}
      >
        <View
          style={{
            width: 52,
            height: 52,
            borderRadius: radius.pill,
            backgroundColor: colors.accentSoft,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <ArrowUpCircle size={24} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />
        </View>
        <AppText variant="sectionTitle" align="center">
          Update Required
        </AppText>
        <AppText variant="body" tone="secondary" align="center" tabular>
          Minimum supported version: {minVersion ?? "1.0.0"} • Latest: {recommendedVersion ?? "1.0.0"}
        </AppText>
        <View style={{ width: "100%", maxWidth: 280, marginTop: spacing.xs }}>
          <AppButton label="Update Application" onPress={openUpdateHelp} />
        </View>
      </View>
    </AppScreen>
  );
}
