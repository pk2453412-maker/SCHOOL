import React, { useState } from "react";
import { ScrollView, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useMutation, useQuery } from "@tanstack/react-query";
import { BookOpen, Bus, Home, Package, QrCode } from "lucide-react-native";
import { buildQueryPath } from "@arclivo/api-client";
import { OPERATIONAL_ROLE_DESCRIPTORS, type OperationalCapabilitiesInput } from "@arclivo/portal-core";
import { mobileApi } from "@/api/session-client";
import {
  ApiQueryErrorState,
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
  SelectInput,
  StatusIndicator,
  SurfaceGroup,
  TextInputField,
  Toast,
  useAppTheme,
} from "@/design-system";
import { ReceptionDesk } from "@/features/workspace/reception-desk";
import { useAuthStore } from "@/stores/auth.store";

const deskPermissions: Record<keyof OperationalCapabilitiesInput, string> = {
  librarian: "library.view",
  transport: "transport.view",
  hostel: "hostel.view",
  inventory: "inventory.view",
  reception: "visitors.view",
};

const copyConditions = [
  { label: "New", value: "NEW" },
  { label: "Good", value: "GOOD" },
  { label: "Fair", value: "FAIR" },
  { label: "Damaged", value: "DAMAGED" },
];

export default function OperationalStaffWorkspacesScreen() {
  const router = useRouter();
  const { colors, spacing } = useAppTheme();
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const epoch = useAuthStore((s) => s.workspaceEpoch);
  const schoolId = bootstrap?.school.id;
  const { desk } = useLocalSearchParams<{ desk?: string }>();
  const permissions = new Set(bootstrap?.capabilities.permissions ?? []);

  const enabledDesks = OPERATIONAL_ROLE_DESCRIPTORS.filter(
    (d) => bootstrap?.workspaces.operationalRoles[d.key] || permissions.has(deskPermissions[d.key]),
  );

  const [selectedDesk, setSelectedDesk] = useState<{ key: string; routeDesk?: string }>();
  const requestedDesk = selectedDesk?.routeDesk === desk ? selectedDesk?.key ?? desk : desk;
  const activeDesk = enabledDesks.find((entry) => entry.key === requestedDesk)?.key ?? enabledDesks[0]?.key;

  const [returnBarcode, setReturnBarcode] = useState("");
  const [condition, setCondition] = useState("");
  const [catalogSearch, setCatalogSearch] = useState("");
  const [catalogFilter, setCatalogFilter] = useState("");
  const [actionResult, setActionResult] = useState<string | null>(null);

  const booksQ = useQuery({
    queryKey: ["ops-library-books", schoolId, epoch, catalogFilter],
    queryFn: ({ signal }) => mobileApi.get<{ books: Array<{ id: string; title: string }> }>(
      buildQueryPath("/api/v1/school/library/books", { search: catalogFilter, limit: 50 }), { signal },
    ),
    enabled: activeDesk === "librarian",
  });

  const tripsQ = useQuery({
    queryKey: ["ops-transport-trips", schoolId, epoch],
    queryFn: ({ signal }) =>
      mobileApi.get<{ trips: Array<{ id: string; direction: string; status: string; tripDate: string }> }>(
        "/api/v1/school/transport/trips", { signal },
      ),
    enabled: activeDesk === "transport",
  });

  const hostelQ = useQuery({
    queryKey: ["ops-hostels", schoolId, epoch],
    queryFn: ({ signal }) =>
      mobileApi.get<{ hostels: Array<{ id: string; name: string }> }>("/api/v1/school/hostel/hostels", { signal }),
    enabled: activeDesk === "hostel",
  });

  const inventoryQ = useQuery({
    queryKey: ["ops-inventory-balances", schoolId, epoch],
    queryFn: ({ signal }) => mobileApi.get<{ balances: Array<{
      id: string;
      itemName: string | null;
      quantity: string;
    }> }>("/api/v1/school/inventory/balances", { signal }),
    enabled: activeDesk === "inventory",
  });

  const returnBook = useMutation({
    mutationFn: (input: { barcode: string; condition: string }) =>
      mobileApi.post("/api/v1/school/library/loans/return-by-barcode", input),
    onSuccess: () => {
      setActionResult("Book returned.");
      setReturnBarcode("");
      setCondition("");
    },
  });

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

          {actionResult ? (
            <Toast message={actionResult} tone="info" onDismiss={() => setActionResult(null)} />
          ) : null}

          {activeDesk === "librarian" ? (
            <View style={{ gap: spacing.md }}>
              {permissions.has("library.return") ? (
                <View style={{ gap: spacing.sm }}>
                  <SectionHeader title="Quick Book Return" />
                  <TextInputField label="Barcode" value={returnBarcode} onChangeText={setReturnBarcode} maxLength={100} />
                  <SelectInput label="Copy condition" value={condition} options={copyConditions} onSelect={setCondition} />
                  <AppButton
                    label="Return Copy"
                    loading={returnBook.isPending}
                    disabled={!returnBarcode.trim() || !condition}
                    onPress={() => {
                      setActionResult(null);
                      returnBook.mutate({ barcode: returnBarcode.trim(), condition });
                    }}
                  />
                  {returnBook.isError ? <ApiQueryErrorState error={returnBook.error} /> : null}
                </View>
              ) : null}

              <SectionHeader title="Catalog" />
              <TextInputField
                label="Search books"
                value={catalogSearch}
                onChangeText={setCatalogSearch}
                maxLength={100}
                returnKeyType="search"
                onSubmitEditing={() => setCatalogFilter(catalogSearch.trim())}
              />
              <AppButton label="Search" variant="secondary" onPress={() => setCatalogFilter(catalogSearch.trim())} />
              {booksQ.isLoading ? (
                <ListSkeleton rows={4} />
              ) : booksQ.isError ? (
                <ApiQueryErrorState error={booksQ.error} onRetry={() => void booksQ.refetch()} />
              ) : (booksQ.data?.books ?? []).length === 0 ? (
                <EmptyState title="No library books found" />
              ) : (
                <SurfaceGroup>
                  {(booksQ.data?.books ?? []).map((b, idx, arr) => (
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
              <SectionHeader title="Bus Trips" />
              {tripsQ.isLoading ? (
                <ListSkeleton rows={4} />
              ) : tripsQ.isError ? (
                <ApiQueryErrorState error={tripsQ.error} onRetry={() => void tripsQ.refetch()} />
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
              ) : hostelQ.isError ? (
                <ApiQueryErrorState error={hostelQ.error} onRetry={() => void hostelQ.refetch()} />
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
              ) : inventoryQ.isError ? (
                <ApiQueryErrorState error={inventoryQ.error} onRetry={() => void inventoryQ.refetch()} />
              ) : (inventoryQ.data?.balances ?? []).length === 0 ? (
                <EmptyState title="No inventory items" />
              ) : (
                <SurfaceGroup>
                  {(inventoryQ.data?.balances ?? []).map((b, idx, arr) => (
                    <ListRow
                      key={b.id}
                      title={b.itemName ?? "Inventory Item"}
                      leading={<Package size={16} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                      trailing={<AppText variant="bodyMedium" tabular>{b.quantity}</AppText>}
                      showDivider={idx < arr.length - 1}
                    />
                  ))}
                </SurfaceGroup>
              )}
            </View>
          ) : null}

          {activeDesk === "reception" ? <ReceptionDesk key={epoch} /> : null}
        </View>
      )}
    </AppScreen>
  );
}
