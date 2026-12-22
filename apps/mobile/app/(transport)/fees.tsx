import React from "react";
import {
  RefreshControl,
  ScrollView,
  View } from "react-native";
import { useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { CreditCard,
  ShieldCheck } from "lucide-react-native";
import {
  AppButton,
  AppScreen,
  AppText,
  MetricTile,
  ScreenHeader,
  SurfaceGroup,
  useAppTheme,
} from "@/design-system";
import {
  ErrorBanner,
  SkeletonList,
} from "@/features/transport-manager/TransportDesignAdapters";
import {
  fetchTransportFeesApi,
  formatTransportMoney,
} from "@/features/transport-manager/transport-api";
import { useTransportLocale } from "@/features/transport-manager/transport-locale";
import { useAuthStore } from "@/stores/auth.store";

interface TransportFeesPayload {
  readOnlyNotice: string;
  activeTransportEnrollments: number;
  feeCategories: Array<{
    id: string;
    code: string;
    name: string;
    frequency: string;
    items: Array<{
      structureName: string;
      status: string;
      currency: string;
      amountMinor: number;
      scheduleKey: string | null;
    }>;
  }>;
  routeFeeTags: Array<{ id: string; code: string; name: string; feeCategoryCode: string | null }>;
}

export default function TransportFeesScreen() {
  const router = useRouter();
  const { colors, spacing } = useAppTheme();
  const { t } = useTransportLocale();
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const epoch = useAuthStore((s) => s.workspaceEpoch);

  const query = useQuery({
    queryKey: ["transport-fees-readonly", bootstrap?.school.id, epoch],
    queryFn: () => fetchTransportFeesApi() as Promise<{ fees: TransportFeesPayload }>,
    enabled: Boolean(bootstrap),
  });

  const fees = query.data?.fees;

  return (
    <AppScreen>
      <ScreenHeader title={t("Transport Fees")} subtitle="Read-Only Fee Structure Visibility" />
      <ScrollView
        contentContainerStyle={{ padding: spacing.lg, gap: spacing.md, paddingBottom: 48 }}
        refreshControl={<RefreshControl refreshing={query.isRefetching} onRefresh={() => void query.refetch()} />}
      >
        <SurfaceGroup style={{ padding: spacing.md, gap: 6 }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
            <ShieldCheck size={16} color={colors.accent} />
            <AppText variant="bodyMedium" color={colors.textPrimary}>
              Role Boundary Enforced
            </AppText>
          </View>
          <AppText variant="micro" tone="secondary">
            {fees?.readOnlyNotice ?? "Payment collection, concessions, and fee modifications are restricted to Accounts & Finance."}
          </AppText>
          <AppButton compact variant="outline" label="Forward Fee Enquiry Request" onPress={() => router.push("/(transport)/requests")} />
        </SurfaceGroup>

        {query.isError ? <ErrorBanner message={query.error?.message ?? "Unable to load transport fee overview."} onRetry={() => void query.refetch()} /> : null}

        {query.isLoading ? (
          <SkeletonList count={3} />
        ) : (
          <>
            <MetricTile label={t("Total Transport Students")} value={fees?.activeTransportEnrollments ?? 0} tone="accent" />
            {(fees?.feeCategories ?? []).map((cat) => (
              <SurfaceGroup key={cat.id} style={{ padding: spacing.md, gap: 6 }}>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                  <CreditCard size={15} color={colors.accent} />
                  <AppText variant="bodyMedium" color={colors.textPrimary}>
                    {cat.name} ({cat.code} • {cat.frequency})
                  </AppText>
                </View>
                {cat.items.map((item, idx) => (
                  <AppText key={idx} variant="micro" tone="secondary">
                    • {item.structureName}: {formatTransportMoney(item.amountMinor, item.currency)} ({item.scheduleKey ?? cat.frequency})
                  </AppText>
                ))}
              </SurfaceGroup>
            ))}
          </>
        )}
      </ScrollView>
    </AppScreen>
  );
}
