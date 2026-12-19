import React, { useMemo, useState } from "react";
import { ScrollView, View } from "react-native";
import { ChildSwitcher } from "@/components/navigation/workspace-bars";
import {
  ApiQueryErrorState,
  AppScreen,
  AppText,
  EmptyState,
  FilterChip,
  ListRow,
  ListSkeleton,
  ScreenHeader,
  SecondaryButton,
  StatusIndicator,
  SurfaceGroup,
  useAppTheme,
} from "@/design-system";
import { useAppLocale } from "@/localization/i18n";
import { useParentCalendar, useSwitchParentChild } from "@/features/parent/parent-queries";
import { useAuthStore } from "@/stores/auth.store";

function shiftMonth(month: string, offset: number): string {
  const [y, m] = month.split("-").map(Number);
  return new Date(Date.UTC(y, (m ?? 1) - 1 + offset, 1)).toISOString().slice(0, 7);
}

export default function ParentCalendarScreen() {
  const { spacing } = useAppTheme();
  const { t } = useAppLocale();
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const selectedChildId = useAuthStore((s) => s.selectedChildId);
  const switchChild = useSwitchParentChild();

  const childrenList = bootstrap?.workspaces.identities.children ?? [];
  const activeChild = childrenList.find((c) => c.id === selectedChildId) ?? childrenList[0] ?? null;

  const [month, setMonth] = useState(new Date().toISOString().slice(0, 7));
  const [kindFilter, setKindFilter] = useState<"ALL" | "HOLIDAY" | "EVENT" | "EXAMINATION" | "PTM">("ALL");

  const calQ = useParentCalendar(activeChild?.id, month);
  const items = useMemo(() => {
    const raw = calQ.data?.items ?? [];
    if (kindFilter === "ALL") return raw;
    return raw.filter((it) => it.kind === kindFilter);
  }, [calQ.data?.items, kindFilter]);

  return (
    <AppScreen
      refreshing={calQ.isRefetching}
      onRefresh={() => void calQ.refetch()}
      header={<ScreenHeader title={t("School Calendar")} subtitle={activeChild?.fullName} showBack />}
    >
      <ChildSwitcher
        childrenList={childrenList}
        selectedChildId={activeChild?.id ?? null}
        onSelectChild={(id) => void switchChild(id)}
      />

      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: spacing.sm }}>
        <SecondaryButton label={t("Prev")} compact onPress={() => setMonth((m) => shiftMonth(m, -1))} />
        <AppText variant="bodyMedium" tabular>
          {month}
        </AppText>
        <SecondaryButton label={t("Next")} compact onPress={() => setMonth((m) => shiftMonth(m, 1))} />
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.sm }}>
        {(
          [
            { key: "ALL", label: t("All") },
            { key: "HOLIDAY", label: t("Holidays") },
            { key: "EVENT", label: t("Events") },
            { key: "EXAMINATION", label: t("Examinations") },
            { key: "PTM", label: t("PTMs") },
          ] as const
        ).map((f) => (
          <FilterChip
            key={f.key}
            label={f.label}
            selected={kindFilter === f.key}
            onPress={() => setKindFilter(f.key)}
          />
        ))}
      </ScrollView>

      {!activeChild ? (
        <EmptyState title={t("No child selected")} />
      ) : calQ.isLoading ? (
        <ListSkeleton rows={5} />
      ) : calQ.isError ? (
        <ApiQueryErrorState error={calQ.error} onRetry={() => void calQ.refetch()} />
      ) : items.length === 0 ? (
        <EmptyState title={t("No calendar entries this month")} />
      ) : (
        <SurfaceGroup>
          {items.map((item, idx, arr) => (
            <ListRow
              key={item.id}
              title={item.title}
              subtitle={[
                item.startDate === item.endDate
                  ? item.startDate
                  : `${item.startDate} → ${item.endDate}`,
                item.subtitle,
              ]
                .filter(Boolean)
                .join(" · ")}
              trailing={
                <StatusIndicator
                  label={item.kind}
                  tone={
                    item.kind === "HOLIDAY"
                      ? "warning"
                      : item.kind === "EXAMINATION"
                        ? "error"
                        : item.kind === "PTM"
                          ? "accent"
                          : "info"
                  }
                  showIcon={false}
                />
              }
              showDivider={idx < arr.length - 1}
            />
          ))}
        </SurfaceGroup>
      )}
    </AppScreen>
  );
}
