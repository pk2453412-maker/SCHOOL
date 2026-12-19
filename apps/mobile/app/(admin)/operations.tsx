import React, { useState } from "react";
import { ScrollView, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { QrCode } from "lucide-react-native";
import { OPERATIONAL_ROLE_DESCRIPTORS, type OperationalCapabilitiesInput } from "@arclivo/portal-core";
import {
  AppButton,
  AppScreen,
  EmptyState,
  FilterChip,
  ICON_STROKE_WIDTH,
  ScreenHeader,
  useAppTheme,
} from "@/design-system";
import { HostelDesk } from "@/features/operations/hostel-desk";
import { InventoryDesk } from "@/features/operations/inventory-desk";
import { LibraryDesk } from "@/features/operations/library-desk";
import { TransportDesk } from "@/features/operations/transport-desk";
import { ReceptionDesk } from "@/features/workspace/reception-desk";
import { useAuthStore } from "@/stores/auth.store";

const deskPermissions: Record<keyof OperationalCapabilitiesInput, string> = {
  librarian: "library.view",
  transport: "transport.view",
  hostel: "hostel.view",
  inventory: "inventory.view",
  reception: "visitors.view",
};

export default function OperationalStaffWorkspacesScreen() {
  const router = useRouter();
  const { colors, spacing } = useAppTheme();
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const epoch = useAuthStore((s) => s.workspaceEpoch);
  const { desk } = useLocalSearchParams<{ desk?: string }>();
  const permissions = new Set(bootstrap?.capabilities.permissions ?? []);
  const operationalRoles = bootstrap?.workspaces.operationalRoles as
    | Record<string, boolean>
    | undefined;

  const enabledDesks = OPERATIONAL_ROLE_DESCRIPTORS.filter(
    (d) => operationalRoles?.[d.key] || permissions.has(deskPermissions[d.key]),
  );

  const [selectedDesk, setSelectedDesk] = useState<{ key: string; routeDesk?: string }>();
  const requestedDesk = selectedDesk?.routeDesk === desk ? selectedDesk?.key ?? desk : desk;
  const activeDesk = enabledDesks.find((entry) => entry.key === requestedDesk)?.key ?? enabledDesks[0]?.key;

  return (
    <AppScreen header={<ScreenHeader title="Campus Operations" showBack />}>
      {enabledDesks.length === 0 ? (
        <EmptyState
          title="No campus operations desk enabled"
          description="Operational roles are required to access campus desks."
        />
      ) : (
        <View style={{ gap: spacing.lg }}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
            {enabledDesks.map((d) => (
              <FilterChip
                key={d.key}
                label={d.title}
                selected={d.key === activeDesk}
                onPress={() => setSelectedDesk({ key: d.key, routeDesk: desk })}
              />
            ))}
          </ScrollView>

          <AppButton
            label="Open QR / Barcode Scanner"
            variant="secondary"
            onPress={() => router.push("/(shared)/scanner")}
            icon={<QrCode size={16} color={colors.textPrimary} strokeWidth={ICON_STROKE_WIDTH} />}
          />

          {activeDesk === "librarian" ? <LibraryDesk /> : null}
          {activeDesk === "transport" ? <TransportDesk /> : null}
          {activeDesk === "hostel" ? <HostelDesk /> : null}
          {activeDesk === "inventory" ? <InventoryDesk /> : null}
          {activeDesk === "reception" ? <ReceptionDesk key={epoch} /> : null}
        </View>
      )}
    </AppScreen>
  );
}
