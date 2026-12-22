import React from "react";
import { ScrollView } from "react-native";
import { useRouter } from "expo-router";
import { Fuel, Receipt, Wrench } from "lucide-react-native";
import {
  AppScreen,
  ScreenHeader,
  SectionHeader,
  SurfaceGroup,
  useAppTheme,
} from "@/design-system";
import { ActionListRow } from "@/features/transport-manager/TransportDesignAdapters";
import { useTransportLocale } from "@/features/transport-manager/transport-locale";

export default function TransportMaintenanceFuelCompatibilityScreen() {
  const router = useRouter();
  const { colors, spacing } = useAppTheme();
  const { t } = useTransportLocale();

  return (
    <AppScreen>
      <ScreenHeader title={t("Maintenance & Fuel")} subtitle="Dedicated Modules" />
      <ScrollView contentContainerStyle={{ padding: spacing.lg, gap: spacing.lg }}>
        <SectionHeader title="Fleet Maintenance, Fuel & Expenses" />
        <SurfaceGroup>
          <ActionListRow
            title={t("Maintenance")}
            subtitle="Scheduled servicing, breakdown repairs, invoices & safety clearance"
            leftIcon={<Wrench size={18} color={colors.accent} />}
            onPress={() => router.push("/(transport)/maintenance")}
          />
          <ActionListRow
            title={t("Fuel Register")}
            subtitle="Fuel logs, partial refuels, corrected odometer & km/L metrics"
            leftIcon={<Fuel size={18} color={colors.accent} />}
            onPress={() => router.push("/(transport)/fuel")}
          />
          <ActionListRow
            title={t("Expenses")}
            subtitle="Operational bills forwarded cleanly to Accounts"
            leftIcon={<Receipt size={18} color={colors.accent} />}
            onPress={() => router.push("/(transport)/expenses")}
          />
        </SurfaceGroup>
      </ScrollView>
    </AppScreen>
  );
}
