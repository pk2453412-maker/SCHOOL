import React, { useMemo, useState } from "react";
import { View } from "react-native";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Bell, Calendar, CheckCircle2, Megaphone } from "lucide-react-native";
import { MOBILE_ENDPOINTS } from "@arclivo/api-client";
import { mobileApi, toConciseErrorMessage } from "@/api/session-client";
import {
  AppScreen,
  AppText,
  BottomSheet,
  EmptyState,
  ErrorState,
  FilterChip,
  ICON_STROKE_WIDTH,
  ListRow,
  ListSkeleton,
  PrimaryButton,
  ScreenHeader,
  SectionHeader,
  StatusIndicator,
  SurfaceGroup,
  Toast,
  useAppTheme,
} from "@/design-system";
import { useAppLocale } from "@/localization/i18n";
import { studentKeys, useStudentNotices } from "@/features/student/student-queries";
import type { StudentNoticeItem } from "@/features/student/student-types";

type NoticeFilter = "ALL" | "ACADEMIC" | "EXAMS" | "EVENTS" | "TRANSPORT";

export default function StudentNoticesScreen() {
  const qc = useQueryClient();
  const { colors, spacing } = useAppTheme();
  const { t, formatDate } = useAppLocale();

  const [filter, setFilter] = useState<NoticeFilter>("ALL");
  const [selected, setSelected] = useState<StudentNoticeItem | null>(null);
  const [toast, setToast] = useState<{ msg: string; tone: "success" | "error" } | null>(null);

  const query = useStudentNotices();

  const acknowledgeMutation = useMutation({
    mutationFn: (announcementId: string) =>
      mobileApi.patch(MOBILE_ENDPOINTS.studentNoticeAcknowledge, { announcementId }),
    onSuccess: () => {
      setToast({ msg: t("Notice acknowledged."), tone: "success" });
      void qc.invalidateQueries({ queryKey: studentKeys.notices() });
      void qc.invalidateQueries({ queryKey: ["student", "dashboard"] });
    },
    onError: (err) => {
      setToast({ msg: toConciseErrorMessage(err), tone: "error" });
    },
  });

  const filteredNotices = useMemo(() => {
    const items = query.data?.notices ?? [];
    if (filter === "ALL") return items;
    return items.filter((n) => {
      const hay = `${n.category} ${n.title} ${n.summary}`.toUpperCase();
      if (filter === "EXAMS") return hay.includes("EXAM");
      if (filter === "EVENTS") return hay.includes("EVENT");
      if (filter === "TRANSPORT") return hay.includes("TRANSPORT") || hay.includes("BUS");
      return hay.includes("ACADEMIC") || hay.includes("HOMEWORK") || hay.includes("CLASS") || hay.includes("GENERAL");
    });
  }, [query.data?.notices, filter]);

  return (
    <AppScreen
      refreshing={query.isRefetching}
      onRefresh={() => void query.refetch()}
      header={<ScreenHeader title={t("Notices")} showBack />}
    >
      <Toast message={toast?.msg ?? null} tone={toast?.tone ?? "info"} onDismiss={() => setToast(null)} />

      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        {(["ALL", "ACADEMIC", "EXAMS", "EVENTS", "TRANSPORT"] as const).map((cat) => (
          <FilterChip
            key={cat}
            label={t(
              cat === "ALL"
                ? "All"
                : cat === "ACADEMIC"
                  ? "Academic"
                  : cat === "EXAMS"
                    ? "Exams"
                    : cat === "EVENTS"
                      ? "Events"
                      : "Transport",
            )}
            selected={filter === cat}
            onPress={() => setFilter(cat)}
          />
        ))}
      </View>

      {query.isLoading ? (
        <ListSkeleton rows={5} rowHeight={64} />
      ) : query.isError ? (
        <ErrorState
          title={t("Notices")}
          message={toConciseErrorMessage(query.error)}
          onRetry={() => void query.refetch()}
        />
      ) : filteredNotices.length === 0 ? (
        <EmptyState
          icon={<Bell size={18} color={colors.textSecondary} strokeWidth={ICON_STROKE_WIDTH} />}
          title={t("No notices right now")}
          description={t("Published school and class announcements will appear here.")}
        />
      ) : (
        <View style={{ gap: spacing.lg }}>
          <SurfaceGroup>
            {filteredNotices.map((item, idx) => (
              <ListRow
                key={item.id}
                title={item.title}
                subtitle={`${formatDate(item.publishedAt)} · ${item.summary || item.category}`}
                leading={<Megaphone size={16} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                trailing={
                  item.requiresAck ? (
                    <StatusIndicator
                      label={item.isAcknowledged ? t("Read") : t("Action required")}
                      tone={item.isAcknowledged ? "success" : "warning"}
                    />
                  ) : (
                    <StatusIndicator label={item.category} tone="info" />
                  )
                }
                showChevron
                showDivider={idx < filteredNotices.length - 1}
                onPress={() => setSelected(item)}
              />
            ))}
          </SurfaceGroup>

          {(query.data?.events ?? []).length > 0 ? (
            <View style={{ gap: spacing.sm }}>
              <SectionHeader title={t("Upcoming events")} />
              <SurfaceGroup>
                {query.data!.events.slice(0, 6).map((ev, idx) => (
                  <ListRow
                    key={ev.id}
                    title={ev.title}
                    subtitle={`${formatDate(ev.startAt)}${ev.venue ? ` · ${ev.venue}` : ""}`}
                    leading={<Calendar size={16} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                    showDivider={idx < Math.min(query.data!.events.length, 6) - 1}
                  />
                ))}
              </SurfaceGroup>
            </View>
          ) : null}
        </View>
      )}

      <BottomSheet
        visible={Boolean(selected)}
        title={selected?.title ?? t("Notices")}
        onClose={() => setSelected(null)}
      >
        {selected ? (
          <View style={{ gap: spacing.md }}>
            <AppText variant="micro" tone="secondary">
              {`${formatDate(selected.publishedAt)} · ${selected.category} · ${selected.source}`}
            </AppText>
            <AppText variant="body">{selected.content || selected.summary}</AppText>
            {selected.requiresAck && selected.source === "ANNOUNCEMENT" && !selected.isAcknowledged ? (
              <PrimaryButton
                label={t("Acknowledge Notice")}
                icon={<CheckCircle2 size={16} color={colors.accentForeground} strokeWidth={ICON_STROKE_WIDTH} />}
                loading={acknowledgeMutation.isPending}
                onPress={() =>
                  acknowledgeMutation.mutate(selected.id, {
                    onSuccess: () =>
                      setSelected((prev) => (prev ? { ...prev, isAcknowledged: true } : null)),
                  })
                }
              />
            ) : null}
          </View>
        ) : null}
      </BottomSheet>
    </AppScreen>
  );
}
