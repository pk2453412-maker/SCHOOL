import React, { useState } from "react";
import { ScrollView, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { BookOpen, Bus, Home, Package, QrCode } from "lucide-react-native";
import { OPERATIONAL_ROLE_DESCRIPTORS, type OperationalCapabilitiesInput } from "@arclivo/portal-core";
import { mobileApi } from "@/api/session-client";
import {
  AppButton,
  AppScreen,
  AppText,
  EmptyState,
  FilterChip,
  ICON_STROKE_WIDTH,
  ListRow,
  ListSkeleton,
  ScreenHeader,
  SectionHeader,
  StatusIndicator,
  SurfaceGroup,
  TextInputField,
  Toast,
  useAppTheme,
} from "@/design-system";
import { useAuthStore } from "@/stores/auth.store";

export default function OperationalStaffWorkspacesScreen() {
  const router = useRouter();
  const { colors, spacing } = useAppTheme();
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const epoch = useAuthStore((s) => s.workspaceEpoch);
  const schoolId = bootstrap?.school.id;
  const { desk } = useLocalSearchParams<{ desk?: keyof OperationalCapabilitiesInput }>();

  const enabledDesks = OPERATIONAL_ROLE_DESCRIPTORS.filter(
    (d) => bootstrap?.workspaces.operationalRoles[d.key],
  );

  const [activeDesk, setActiveDesk] = useState<keyof OperationalCapabilitiesInput>(
    desk && bootstrap?.workspaces.operationalRoles[desk]
      ? desk
      : enabledDesks[0]?.key ?? "librarian",
  );

  const [returnBarcode, setReturnBarcode] = useState("");
  const [actionResult, setActionResult] = useState<string | null>(null);

  const booksQ = useQuery({
    queryKey: ["ops-library-books", schoolId, epoch],
    queryFn: () => mobileApi.get<{ books: Array<{ id: string; title: string }> }>("/api/v1/school/library/books"),
    enabled: activeDesk === "librarian",
  });

  const tripsQ = useQuery({
    queryKey: ["ops-transport-trips", schoolId, epoch],
    queryFn: () =>
      mobileApi.get<{ trips: Array<{ id: string; direction: string; status: string; tripDate: string }> }>(
        "/api/v1/school/transport/trips",
      ),
    enabled: activeDesk === "transport",
  });

  const hostelQ = useQuery({
    queryKey: ["ops-hostels", schoolId, epoch],
    queryFn: () =>
      mobileApi.get<{ hostels: Array<{ id: string; name: string }> }>("/api/v1/school/hostel/hostels"),
    enabled: activeDesk === "hostel",
  });

  const inventoryQ = useQuery({
    queryKey: ["ops-inventory-balances", schoolId, epoch],
    queryFn: () =>
      mobileApi.get<{ balances: Array<{ id?: string; itemName?: string; quantityOnHand?: number }> }>(
        "/api/v1/school/inventory/balances",
      ),
    enabled: activeDesk === "inventory",
  });

  const handleReturnBook = async () => {
    if (!returnBarcode.trim()) return;
    setActionResult(null);
    try {
      await mobileApi.post("/api/v1/school/library/loans/return-by-barcode", {
        barcode: returnBarcode.trim(),
      });
      setActionResult(`Returned copy barcode ${returnBarcode.trim()}.`);
      setReturnBarcode("");
    } catch (err) {
      setActionResult(err instanceof Error ? err.message : "Return by barcode failed.");
    }
  };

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
                onPress={() => setActiveDesk(d.key)}
              />
            ))}
          </ScrollView>

          <AppButton
            label="Open QR / Barcode Scanner"
            variant="secondary"
            onPress={() => router.push("/(shared)/scanner")}
            icon={<QrCode size={16} color={colors.textPrimary} strokeWidth={ICON_STROKE_WIDTH} />}
          />

          {actionResult ? (
            <Toast message={actionResult} tone="info" onDismiss={() => setActionResult(null)} />
          ) : null}

          {activeDesk === "librarian" ? (
            <View style={{ gap: spacing.md }}>
              <SectionHeader title="Quick Book Return" />
              <TextInputField
                label="Barcode / Accession Number"
                value={returnBarcode}
                onChangeText={setReturnBarcode}
                placeholder="Scan or enter barcode"
              />
              <AppButton label="Return Copy" onPress={handleReturnBook} />

              <SectionHeader title="Catalog" />
              {booksQ.isLoading ? (
                <ListSkeleton rows={4} />
              ) : (booksQ.data?.books ?? []).length === 0 ? (
                <EmptyState title="No library books found" />
              ) : (
                <SurfaceGroup>
                  {(booksQ.data?.books ?? []).slice(0, 8).map((b, idx, arr) => (
                    <ListRow
                      key={b.id}
                      title={b.title}
                      leading={<BookOpen size={16} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                      showDivider={idx < arr.length - 1}
                    />
                  ))}
                </SurfaceGroup>
              )}
            </View>
          ) : null}

          {activeDesk === "transport" ? (
            <View style={{ gap: spacing.sm }}>
              <SectionHeader title="Assigned Bus Trips" />
              {tripsQ.isLoading ? (
                <ListSkeleton rows={4} />
              ) : (tripsQ.data?.trips ?? []).length === 0 ? (
                <EmptyState title="No scheduled trips" />
              ) : (
                <SurfaceGroup>
                  {(tripsQ.data?.trips ?? []).slice(0, 10).map((trip, idx, arr) => (
                    <ListRow
                      key={trip.id}
                      title={`${trip.direction} (${trip.tripDate.slice(0, 10)})`}
                      leading={<Bus size={16} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                      trailing={<StatusIndicator label={trip.status} tone="info" showIcon={false} />}
                      showDivider={idx < arr.length - 1}
                    />
                  ))}
                </SurfaceGroup>
              )}
            </View>
          ) : null}

          {activeDesk === "hostel" ? (
            <View style={{ gap: spacing.sm }}>
              <SectionHeader title="Hostel Blocks" />
              {hostelQ.isLoading ? (
                <ListSkeleton rows={3} />
              ) : (hostelQ.data?.hostels ?? []).length === 0 ? (
                <EmptyState title="No hostel blocks" />
              ) : (
                <SurfaceGroup>
                  {(hostelQ.data?.hostels ?? []).map((h, idx, arr) => (
                    <ListRow
                      key={h.id}
                      title={h.name}
                      leading={<Home size={16} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                      showDivider={idx < arr.length - 1}
                    />
                  ))}
                </SurfaceGroup>
              )}
            </View>
          ) : null}

          {activeDesk === "inventory" ? (
            <View style={{ gap: spacing.sm }}>
              <SectionHeader title="Stock Balances" />
              {inventoryQ.isLoading ? (
                <ListSkeleton rows={4} />
              ) : (inventoryQ.data?.balances ?? []).length === 0 ? (
                <EmptyState title="No inventory items" />
              ) : (
                <SurfaceGroup>
                  {(inventoryQ.data?.balances ?? []).slice(0, 10).map((b, idx, arr) => (
                    <ListRow
                      key={b.id ?? idx}
                      title={b.itemName ?? "Inventory Item"}
                      leading={<Package size={16} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                      trailing={<AppText variant="bodyMedium" tabular>{String(b.quantityOnHand ?? 0)} qty</AppText>}
                      showDivider={idx < arr.length - 1}
                    />
                  ))}
                </SurfaceGroup>
              )}
            </View>
          ) : null}

          {activeDesk === "reception" ? (
            <View style={{ gap: spacing.sm }}>
              <SectionHeader title="Gate & Reception Verification" />
              <EmptyState
                title="Use QR / Barcode Verification"
                description="Verify visitor passes or gate passes with staff confirmation before releasing students."
              />
            </View>
          ) : null}
        </View>
      )}
    </AppScreen>
  );
}
