import React from "react";
import { Linking, Platform, Text, View } from "react-native";
import { useLocalSearchParams } from "expo-router";
import { ArrowUpCircle } from "lucide-react-native";
import { AppButton, AppCard, AppScreen } from "@/components/ui/primitives";
import { useAppTheme } from "@/theme/ThemeProvider";

export default function ForceUpdateScreen() {
  const { colors } = useAppTheme();
  const { minVersion, recommendedVersion, portalUrl } = useLocalSearchParams<{
    minVersion?: string;
    recommendedVersion?: string;
    portalUrl?: string;
  }>();

  const openUpdateHelp = () => {
    const fallback =
      Platform.OS === "ios"
        ? portalUrl ?? "https://portal.school.arclivolabs.com/help"
        : portalUrl ?? "https://portal.school.arclivolabs.com/help";
    void Linking.openURL(fallback);
  };

  return (
    <AppScreen>
      <View style={{ marginTop: 40 }}>
        <AppCard title="Application Update Required">
          <View style={{ alignItems: "center", paddingVertical: 12, gap: 10 }}>
            <ArrowUpCircle size={36} color={colors.accent} />
            <Text style={{ fontSize: 15, fontWeight: "700", color: colors.text, textAlign: "center" }}>
              A newer version of Arclivo School Cloud is required to connect safely.
            </Text>
            <Text style={{ fontSize: 13, color: colors.textSecondary, textAlign: "center" }}>
              Minimum supported version: {minVersion ?? "1.0.0"} • Latest: {recommendedVersion ?? "1.0.0"}
            </Text>
          </View>
          <AppButton label="Open Store / Release Instructions" onPress={openUpdateHelp} />
        </AppCard>
      </View>
    </AppScreen>
  );
}
