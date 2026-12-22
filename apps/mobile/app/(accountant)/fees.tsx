import React, { useMemo, useState } from "react";
import { Pressable, View } from "react-native";
import { useRouter } from "expo-router";
import { QrCode, ReceiptIndianRupee } from "lucide-react-native";
import {
  ApiQueryErrorState,
  AppButton,
  AppHeader,
  AppScreen,
  AppText,
  DirectorySkeleton,
  EmptyState,
  FilterChip,
  ICON_STROKE_WIDTH,
  ListRow,
  SearchInput,
  SectionHeader,
  StatusIndicator,
  SurfaceGroup,
  useAppTheme,
} from "@/design-system";
import {
  formatMinorMoney,
  useAccountantFeeStructures,
  useAccountantOutstanding,
} from "@/features/accountant/accountant-api";
import { useAccountantLocale } from "@/features/accountant/accountant-locale";
import { getFallbackRouteForUnauthenticated } from "@/navigation/guards";
import { useAuthStore } from "@/stores/auth.store";

export default function AccountantFeesScreen() {
  const router = useRouter();
  const { colors, spacing } = useAppTheme();
  const { t, language } = useAccountantLocale();
  const bootstrap = useAuthStore((s) => s.bootstrap);

  const [filter, setFilter] = useState<"ALL" | "OVERDUE" | "STRUCTURES">("ALL");
  const [search, setSearch] = useState("");

  const outQ = useAccountantOutstanding(filter !== "STRUCTURES");
  const structQ = useAccountantFeeStructures(filter === "STRUCTURES");

  const currency =
    outQ.data?.currency ?? structQ.data?.currency ?? bootstrap?.school.currency ?? "INR";
  const fmt = (val?: string | null) => formatMinorMoney(val, currency, language);

  const filteredItems = useMemo(() => {
    const base = outQ.data?.items ?? [];
    const byStatus = filter === "OVERDUE" ? base.filter((i) => i.daysOverdue > 0) : base;
    const q = search.trim().toLowerCase();
    if (!q) return byStatus;
    return byStatus.filter(
      (i) =>
        i.studentName.toLowerCase().includes(q) ||
        i.admissionNumber.toLowerCase().includes(q) ||
        i.invoiceNumber.toLowerCase().includes(q),
    );
  }, [outQ.data?.items, filter, search]);

  return (
    <AppScreen
      refreshing={outQ.isRefetching || structQ.isRefetching}
      onRefresh={() => {
        if (filter === "STRUCTURES") void structQ.refetch();
        else void outQ.refetch();
      }}
      header={
        <AppHeader
          title={t("Fees")}
          subtitle={t("Student Fee Management")}
          rightAction={
            <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t("Scan QR")}
                onPress={() => router.push("/(shared)/scanner" as never)}
                style={{
                  minWidth: 40,
                  minHeight: 40,
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <QrCode size={18} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />
              </Pressable>
              <AppButton
                label={t("Collect Fees")}
                compact
                onPress={() => router.push("/(leadership)/finance/collect" as never)}
              />
            </View>
          }
        />
      }
    >
      <View style={{ gap: spacing.md }}>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.xs }}>
          <FilterChip
            label={t("All Outstanding")}
            selected={filter === "ALL"}
            onPress={() => setFilter("ALL")}
          />
          <FilterChip
            label={t("Overdue")}
            selected={filter === "OVERDUE"}
            onPress={() => setFilter("OVERDUE")}
          />
          <FilterChip
            label={t("Fee Structures")}
            selected={filter === "STRUCTURES"}
            onPress={() => setFilter("STRUCTURES")}
          />
        </View>

        {filter === "STRUCTURES" ? (
          structQ.isLoading ? (
            <DirectorySkeleton rows={4} />
          ) : structQ.isError ? (
            <ApiQueryErrorState
              error={structQ.error}
              onRetry={() => void structQ.refetch()}
              onSignIn={() => router.replace(getFallbackRouteForUnauthenticated())}
            />
          ) : (structQ.data?.structures ?? []).length === 0 ? (
            <EmptyState title="No fee structures configured" />
          ) : (
            <SurfaceGroup>
              {(structQ.data?.structures ?? []).map((st, idx, arr) => {
                const totalMinor = (st.items ?? []).reduce(
                  (sum, it) => sum + Number(it.amountMinor ?? 0),
                  0,
                );
                return (
                  <ListRow
                    key={st.id}
                    title={st.name}
                    subtitle={[st.academicClass?.name, st.branch?.name, `${st.items?.length ?? 0} heads`]
                      .filter(Boolean)
                      .join(" · ")}
                    trailing={<AppText variant="body" style={{ fontWeight: "600" }}>{fmt(String(totalMinor))}</AppText>}
                    showDivider={idx < arr.length - 1}
                  />
                );
              })}
            </SurfaceGroup>
          )
        ) : (
          <>
            <SearchInput
              value={search}
              onChangeText={setSearch}
              placeholder={t("Search by student name or admission no")}
            />

            <SectionHeader
              title={
                outQ.data
                  ? `${t("Outstanding Fees")}: ${fmt(outQ.data.totalOutstandingMinor)}`
                  : t("Outstanding Fees")
              }
            />

            {outQ.isLoading ? (
              <DirectorySkeleton rows={5} />
            ) : outQ.isError ? (
              <ApiQueryErrorState
                error={outQ.error}
                onRetry={() => void outQ.refetch()}
                onSignIn={() => router.replace(getFallbackRouteForUnauthenticated())}
              />
            ) : filteredItems.length === 0 ? (
              <EmptyState title={t("No outstanding balances")} />
            ) : (
              <SurfaceGroup>
                {filteredItems.map((item, idx) => (
                  <ListRow
                    key={item.invoiceId}
                    leading={
                      <ReceiptIndianRupee
                        size={18}
                        color={item.daysOverdue > 0 ? colors.error : colors.accent}
                        strokeWidth={ICON_STROKE_WIDTH}
                      />
                    }
                    title={item.studentName}
                    subtitle={`${item.invoiceNumber} · ${item.admissionNumber}`}
                    trailing={
                      <View style={{ alignItems: "flex-end", gap: 4 }}>
                        <AppText variant="body" style={{ fontWeight: "600" }}>{fmt(item.outstandingMinor)}</AppText>
                        <StatusIndicator
                          label={item.daysOverdue > 0 ? `${item.daysOverdue}d` : item.status}
                          tone={item.daysOverdue > 0 ? "error" : "warning"}
                          showIcon={false}
                        />
                      </View>
                    }
                    showChevron
                    showDivider={idx < filteredItems.length - 1}
                    onPress={() =>
                      router.push({
                        pathname: "/(leadership)/finance/ledger/[studentId]",
                        params: { studentId: item.studentId },
                      } as never)
                    }
                  />
                ))}
              </SurfaceGroup>
            )}
          </>
        )}
      </View>
    </AppScreen>
  );
}
