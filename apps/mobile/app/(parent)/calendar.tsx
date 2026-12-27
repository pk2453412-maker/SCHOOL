import React, { useMemo, useState } from "react";
import { parentMonthCells, studentSchoolDate } from "@arclivo/portal-core";
import { Pressable, ScrollView, View } from "react-native";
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
  const childId = useAuthStore((s) => s.selectedChildId);
  return <ChildScreen key={childId} />;
}

function ChildScreen() {
  const { spacing, colors } = useAppTheme();
  const { t } = useAppLocale();
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const selectedChildId = useAuthStore((s) => s.selectedChildId);
  const switchChild = useSwitchParentChild();

  const childrenList = bootstrap?.workspaces.identities.children ?? [];
  const activeChild = childrenList.find((c) => c.id === selectedChildId) ?? childrenList[0] ?? null;

  const today = studentSchoolDate(new Date(), bootstrap?.school.timezone);
  const [month, setMonth] = useState(today.slice(0, 7));
  const [day, setDay] = useState<string | null>(null);
  const [kindFilter, setKindFilter] = useState<"ALL" | "HOLIDAY" | "EVENT" | "EXAMINATION" | "PTM">(
    "ALL",
  );

  const calQ = useParentCalendar(activeChild?.id, month);
  const filtered = useMemo(() => {
    const raw = calQ.data?.items ?? [];
    if (kindFilter === "ALL") return raw;
    return raw.filter((it) => it.kind === kindFilter);
  }, [calQ.data?.items, kindFilter]);

  const cells = parentMonthCells(month, filtered);
  const items = day ? (cells.find((cell) => cell.iso === day)?.items ?? []) : filtered;
  return (
    <AppScreen
      refreshing={calQ.isRefetching}
      onRefresh={activeChild ? () => void calQ.refetch() : undefined}
      header={
        <ScreenHeader title={t("School Calendar")} subtitle={activeChild?.fullName} showBack />
      }
    >
      <ChildSwitcher
        childrenList={childrenList}
        selectedChildId={activeChild?.id ?? null}
        onSelectChild={(id) => void switchChild(id)}
      />

      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
          gap: spacing.sm,
        }}
      >
        <SecondaryButton
          label={t("Prev")}
          compact
          onPress={() => {
            setDay(null);
            setMonth(shiftMonth(month, -1));
          }}
        />
        <AppText variant="bodyMedium" tabular>
          {new Date(month + "-01T00:00:00Z").toLocaleDateString("en-IN", {
            month: "long",
            year: "numeric",
            timeZone: "UTC",
          })}
        </AppText>
        <SecondaryButton
          label={t("Next")}
          compact
          onPress={() => {
            setDay(null);
            setMonth(shiftMonth(month, 1));
          }}
        />
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ gap: spacing.sm }}
      >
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

      {activeChild && calQ.data ? (
        <SurfaceGroup style={{ padding: spacing.sm, gap: spacing.sm }}>
          <View style={{ flexDirection: "row", flexWrap: "wrap" }}>
            {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((name) => (
              <View
                key={name}
                style={{ width: "14.28%", alignItems: "center", paddingVertical: 6 }}
              >
                <AppText variant="micro" tone="secondary">
                  {t(name)}
                </AppText>
              </View>
            ))}
            {cells.map((cell, index) =>
              cell.iso ? (
                <Pressable
                  key={cell.iso}
                  accessibilityRole="button"
                  accessibilityLabel={cell.iso + " · " + cell.items.length + " " + t("events")}
                  accessibilityState={{ selected: day === cell.iso }}
                  onPress={() => setDay(day === cell.iso ? null : cell.iso)}
                  style={{
                    width: "14.28%",
                    height: 44,
                    alignItems: "center",
                    justifyContent: "center",
                    borderRadius: 10,
                    borderWidth: cell.iso === today ? 1 : 0,
                    borderColor: colors.accent,
                    backgroundColor: day === cell.iso ? colors.accent : "transparent",
                  }}
                >
                  <AppText
                    variant="bodyMedium"
                    tabular
                    style={day === cell.iso ? { color: colors.accentForeground } : undefined}
                  >
                    {cell.day}
                  </AppText>
                  <View
                    style={{
                      height: 5,
                      width: 5,
                      borderRadius: 3,
                      backgroundColor: cell.items.length
                        ? day === cell.iso
                          ? colors.accentForeground
                          : colors.accent
                        : "transparent",
                    }}
                  />
                </Pressable>
              ) : (
                <View key={index} style={{ width: "14.28%" }} />
              ),
            )}
          </View>
          <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
            <SecondaryButton
              label={t("Today")}
              compact
              onPress={() => {
                setMonth(today.slice(0, 7));
                setDay(today);
              }}
            />
            <SecondaryButton
              label={t("Full month") + " · " + filtered.length}
              compact
              onPress={() => setDay(null)}
            />
          </View>
        </SurfaceGroup>
      ) : null}

      {!activeChild ? (
        <EmptyState title={t("No child selected")} />
      ) : calQ.isLoading ? (
        <ListSkeleton rows={5} />
      ) : calQ.isError ? (
        <ApiQueryErrorState error={calQ.error} onRetry={() => void calQ.refetch()} />
      ) : items.length === 0 ? (
        <EmptyState
          title={day ? t("No events on this day") : t("No calendar entries this month")}
        />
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
