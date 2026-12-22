import React, { useMemo, useState } from "react";
import { View } from "react-native";
import { Building2 } from "lucide-react-native";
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
import { useOwnerBranches, useOwnerHrReports } from "@/features/owner/owner-api";
import { useOwnerLocale } from "@/features/owner/owner-locale";

export default function OwnerBranchesScreen() {
  const { colors, spacing } = useAppTheme();
  const { t } = useOwnerLocale();
  const branchQ = useOwnerBranches(true);
  const hrQ = useOwnerHrReports(true);

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"ALL" | "ACTIVE" | "INACTIVE">("ALL");
  const [compareIds, setCompareIds] = useState<string[]>([]);

  const staffByBranchName = useMemo(() => {
    const map = new Map<string, number>();
    for (const row of hrQ.data?.byBranch ?? []) {
      map.set(row.label.toLowerCase(), row.count);
    }
    return map;
  }, [hrQ.data?.byBranch]);

  const branches = useMemo(() => {
    const all = branchQ.data?.branches ?? [];
    const q = search.trim().toLowerCase();
    return all.filter((b) => {
      const active = b.isActive !== false && b.is_active !== false && b.status !== "INACTIVE";
      if (statusFilter === "ACTIVE" && !active) return false;
      if (statusFilter === "INACTIVE" && active) return false;
      if (!q) return true;
      return (
        b.name.toLowerCase().includes(q) ||
        (b.code ?? "").toLowerCase().includes(q) ||
        (b.city ?? "").toLowerCase().includes(q)
      );
    });
  }, [branchQ.data?.branches, search, statusFilter]);

  const comparedBranches = useMemo(
    () => (branchQ.data?.branches ?? []).filter((b) => compareIds.includes(b.id)),
    [branchQ.data?.branches, compareIds],
  );

  const toggleCompare = (id: string) => {
    setCompareIds((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= 2) return [prev[1]!, id];
      return [...prev, id];
    });
  };

  return (
    <AppScreen
      refreshing={branchQ.isRefetching || hrQ.isRefetching}
      onRefresh={() => {
        void branchQ.refetch();
        void hrQ.refetch();
      }}
      header={<AppHeader title={t("Branches")} subtitle={t("Branch Performance")} />}
    >
      <View style={{ gap: spacing.md }}>
        <SearchInput value={search} onChangeText={setSearch} placeholder={t("Search branches")} />

        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.xs }}>
          <FilterChip label={t("All")} selected={statusFilter === "ALL"} onPress={() => setStatusFilter("ALL")} />
          <FilterChip label={t("Active")} selected={statusFilter === "ACTIVE"} onPress={() => setStatusFilter("ACTIVE")} />
          <FilterChip label={t("Inactive")} selected={statusFilter === "INACTIVE"} onPress={() => setStatusFilter("INACTIVE")} />
        </View>

        {comparedBranches.length === 2 ? (
          <View style={{ gap: spacing.xs }}>
            <SectionHeader
              title={t("Compare")}
              actionLabel={t("Clear comparison")}
              onActionPress={() => setCompareIds([])}
            />
            <SurfaceGroup style={{ padding: spacing.md, gap: spacing.sm }}>
              <View style={{ flexDirection: "row", gap: spacing.md }}>
                {comparedBranches.map((b) => (
                  <View key={b.id} style={{ flex: 1, gap: 4 }}>
                    <AppText variant="rowTitle" numberOfLines={1}>
                      {b.name}
                    </AppText>
                    <AppText variant="micro" tone="secondary">
                      {t("Staff")}: {b.employeeCount ?? staffByBranchName.get(b.name.toLowerCase()) ?? 0}
                    </AppText>
                    <AppText variant="micro" tone="secondary">
                      {t("Students")}: {b.studentCount ?? "—"}
                    </AppText>
                    <AppText variant="micro" tone="secondary">
                      {b.city ?? b.code ?? "—"}
                    </AppText>
                  </View>
                ))}
              </View>
            </SurfaceGroup>
          </View>
        ) : null}

        {branchQ.isLoading ? (
          <DirectorySkeleton rows={4} />
        ) : branchQ.isError ? (
          <ApiQueryErrorState error={branchQ.error} onRetry={() => void branchQ.refetch()} />
        ) : branches.length === 0 ? (
          <EmptyState title={t("No branches found")} />
        ) : (
          <SurfaceGroup>
            {branches.map((b, idx, arr) => {
              const active = b.isActive !== false && b.is_active !== false && b.status !== "INACTIVE";
              const staffCount = b.employeeCount ?? staffByBranchName.get(b.name.toLowerCase());
              const selectedForCompare = compareIds.includes(b.id);
              return (
                <ListRow
                  key={b.id}
                  leading={<Building2 size={18} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                  title={b.name}
                  subtitle={[
                    b.code,
                    b.city,
                    typeof staffCount === "number" ? `${t("Staff")}: ${staffCount}` : null,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                  trailing={
                    <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                      <AppButton
                        label={selectedForCompare ? "✓" : t("Compare")}
                        compact
                        variant={selectedForCompare ? "primary" : "outline"}
                        onPress={() => toggleCompare(b.id)}
                      />
                      <StatusIndicator
                        label={active ? t("Active") : t("Inactive")}
                        tone={active ? "success" : "neutral"}
                        showIcon={false}
                      />
                    </View>
                  }
                  showDivider={idx < arr.length - 1}
                />
              );
            })}
          </SurfaceGroup>
        )}
      </View>
    </AppScreen>
  );
}
