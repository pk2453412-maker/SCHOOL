import React, { useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { QrCode, ShieldAlert } from "lucide-react-native";
import { OPERATIONAL_ROLE_DESCRIPTORS, type OperationalCapabilitiesInput } from "@arclivo/portal-core";
import { mobileApi } from "@/api/session-client";
import { AppEmptyState, AppSkeleton } from "@/components/feedback/states";
import { AppButton, AppCard, AppHeader, AppInput, AppScreen } from "@/components/ui/primitives";
import { useAppLocale } from "@/localization/i18n";
import { useAuthStore } from "@/stores/auth.store";
import { useAppTheme } from "@/theme/ThemeProvider";

export default function OperationalStaffWorkspacesScreen() {
  const router = useRouter();
  const { colors, radius } = useAppTheme();
  const { t } = useAppLocale();
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const { desk } = useLocalSearchParams<{ desk?: keyof OperationalCapabilitiesInput }>();

  const enabledDesks = OPERATIONAL_ROLE_DESCRIPTORS.filter(
    (d) => bootstrap?.workspaces.operationalRoles[d.key],
  );

  const [activeDesk, setActiveDesk] = useState<keyof OperationalCapabilitiesInput>(
    desk && bootstrap?.workspaces.operationalRoles[desk]
      ? desk
      : enabledDesks[0]?.key ?? "librarian",
  );

  const [searchInput, setSearchInput] = useState("");
  const [returnBarcode, setReturnBarcode] = useState("");
  const [actionResult, setActionResult] = useState<string | null>(null);

  const booksQ = useQuery({
    queryKey: ["ops-library-books", searchInput],
    queryFn: () => mobileApi.get<{ books: Array<{ id: string; title: string }> }>("/api/v1/school/library/books"),
    enabled: activeDesk === "librarian",
  });

  const tripsQ = useQuery({
    queryKey: ["ops-transport-trips"],
    queryFn: () =>
      mobileApi.get<{ trips: Array<{ id: string; direction: string; status: string; tripDate: string }> }>(
        "/api/v1/school/transport/trips",
      ),
    enabled: activeDesk === "transport",
  });

  const hostelQ = useQuery({
    queryKey: ["ops-hostels"],
    queryFn: () =>
      mobileApi.get<{ hostels: Array<{ id: string; name: string }> }>("/api/v1/school/hostel/hostels"),
    enabled: activeDesk === "hostel",
  });

  const inventoryQ = useQuery({
    queryKey: ["ops-inventory-balances"],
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
    <AppScreen header={<AppHeader title="Operational Workspaces" subtitle="Role-gated campus desks" showBack />}>
      {enabledDesks.length === 0 ? (
        <AppEmptyState
          title="No campus operations desk enabled"
          description="Librarian, Transport, Hostel, Inventory, or Reception roles are required to operate campus desks."
        />
      ) : (
        <View style={{ gap: 12 }}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
            {enabledDesks.map((d) => {
              const active = d.key === activeDesk;
              return (
                <Pressable
                  key={d.key}
                  onPress={() => setActiveDesk(d.key)}
                  style={{
                    borderWidth: 1,
                    borderColor: active ? colors.accent : colors.border,
                    backgroundColor: active ? colors.accent : colors.card,
                    borderRadius: radius.pill,
                    paddingHorizontal: 14,
                    paddingVertical: 8,
                  }}
                >
                  <Text
                    style={{
                      fontSize: 12,
                      fontWeight: "700",
                      color: active ? colors.accentForeground : colors.text,
                    }}
                  >
                    {t(d.title)}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>

          <AppButton
            label={t("Scan QR / Barcode")}
            variant="secondary"
            onPress={() => router.push("/(shared)/scanner")}
            icon={<QrCode size={16} color={colors.accent} />}
          />

          {actionResult ? (
            <Text style={{ fontSize: 13, fontWeight: "600", color: colors.accent }}>{actionResult}</Text>
          ) : null}

          {activeDesk === "librarian" ? (
            <AppCard title="Library Issue & Return Desk">
              <AppInput
                label="Return by Copy Barcode"
                value={returnBarcode}
                onChangeText={setReturnBarcode}
                placeholder="Scan or type book copy barcode"
              />
              <AppButton label="Process Book Return" onPress={handleReturnBook} />
              <AppInput
                label="Filter Catalog"
                value={searchInput}
                onChangeText={setSearchInput}
                placeholder="Search title..."
              />
              {booksQ.isLoading ? (
                <AppSkeleton lines={3} height={26} />
              ) : (
                (booksQ.data?.books ?? [])
                  .filter((b) => !searchInput || b.title.toLowerCase().includes(searchInput.toLowerCase()))
                  .slice(0, 10)
                  .map((b) => (
                    <Text key={b.id} style={{ fontSize: 13, color: colors.text }}>
                      • {b.title}
                    </Text>
                  ))
              )}
            </AppCard>
          ) : null}

          {activeDesk === "transport" ? (
            <AppCard title="Transport Crew Trip Roster">
              {tripsQ.isLoading ? (
                <AppSkeleton lines={3} height={26} />
              ) : (tripsQ.data?.trips ?? []).length === 0 ? (
                <Text style={{ fontSize: 13, color: colors.textSecondary }}>No scheduled trips loaded.</Text>
              ) : (
                tripsQ.data!.trips.map((tr) => (
                  <Text key={tr.id} style={{ fontSize: 13, color: colors.text }}>
                    • {tr.tripDate.slice(0, 10)} ({tr.direction}) — {tr.status}
                  </Text>
                ))
              )}
            </AppCard>
          ) : null}

          {activeDesk === "hostel" ? (
            <AppCard title="Hostel Warden Desk">
              {hostelQ.isLoading ? (
                <AppSkeleton lines={3} height={26} />
              ) : (
                (hostelQ.data?.hostels ?? []).map((h) => (
                  <Text key={h.id} style={{ fontSize: 14, fontWeight: "600", color: colors.text }}>
                    • {h.name}
                  </Text>
                ))
              )}
            </AppCard>
          ) : null}

          {activeDesk === "inventory" ? (
            <AppCard title="Inventory Store & Stock Verification">
              {inventoryQ.isLoading ? (
                <AppSkeleton lines={3} height={26} />
              ) : (
                (inventoryQ.data?.balances ?? []).slice(0, 12).map((b, i) => (
                  <Text key={b.id ?? i} style={{ fontSize: 13, color: colors.text }}>
                    • {b.itemName ?? "Stock Item"}: {b.quantityOnHand ?? 0}
                  </Text>
                ))
              )}
            </AppCard>
          ) : null}

          {activeDesk === "reception" ? (
            <AppCard title="Reception & Gate Security" subtitle="Visitor & Child Pickup Safeguarding">
              <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 8 }}>
                <ShieldAlert size={18} color={colors.danger} />
                <Text style={{ flex: 1, fontSize: 12, color: colors.danger, lineHeight: 18 }}>
                  A barcode or QR scan alone NEVER authorizes release of a child. Staff must verify authorized guardian identity and gate pass approval before release.
                </Text>
              </View>
              <AppButton
                label="Verify Visitor / Gate Pass QR"
                onPress={() => router.push("/(shared)/scanner")}
              />
            </AppCard>
          ) : null}
        </View>
      )}
    </AppScreen>
  );
}
