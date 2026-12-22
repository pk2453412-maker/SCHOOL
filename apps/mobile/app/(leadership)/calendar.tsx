import React, { useMemo, useState } from "react";
import { ScrollView, View } from "react-native";
import { useRouter } from "expo-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Calendar as CalendarIcon, Plus } from "lucide-react-native";
import { buildQueryPath } from "@arclivo/api-client";
import { mobileApi, toConciseErrorMessage } from "@/api/session-client";
import { LeadershipContextBar } from "@/components/navigation/LeadershipContextHeader";
import {
  ApiQueryErrorState,
  AppButton,
  AppHeader,
  AppScreen,
  BottomSheet,
  DirectorySkeleton,
  EmptyState,
  FilterChip,
  ICON_STROKE_WIDTH,
  IconButton,
  ListRow,
  PermissionDeniedState,
  StatusIndicator,
  SurfaceGroup,
  TextInputField,
  Toast,
  useAppTheme,
} from "@/design-system";
import { useAdminLocale } from "@/features/admin/admin-locale";
import { getFallbackRouteForUnauthenticated } from "@/navigation/guards";
import { useMobileCapabilities } from "@/permissions/role-capabilities";
import { useAuthStore } from "@/stores/auth.store";

interface CalendarItem {
  id: string;
  source: string;
  title: string;
  category: string;
  startAt: string;
  endAt: string | null;
  branchName: string;
  venue: string | null;
  status: string;
}

const EVENT_CATEGORIES = [
  "HOLIDAY",
  "ACTIVITY",
  "PTM",
  "EXAM_WINDOW",
  "STAFF_MEETING",
  "VACATION",
  "SPECIAL_WORKING_DAY",
] as const;

export default function LeadershipCalendarScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { colors, spacing } = useAppTheme();
  const { t } = useAdminLocale();
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const schoolId = bootstrap?.school.id;
  const branchId = bootstrap?.branch.currentBranch?.id ?? "ALL";
  const sessionId = bootstrap?.academicSession.currentSession?.id ?? "";
  const epoch = useAuthStore((s) => s.workspaceEpoch);
  const caps = useMobileCapabilities();

  const [sourceFilter, setSourceFilter] = useState<string>("ALL");
  const [createOpen, setCreateOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [dateIso, setDateIso] = useState(new Date().toISOString().slice(0, 10));
  const [category, setCategory] = useState<(typeof EVENT_CATEGORIES)[number]>("HOLIDAY");
  const [description, setDescription] = useState("");
  const [notice, setNotice] = useState<{ text: string; tone: "success" | "error" } | null>(null);
  const currentMonth = new Date().toISOString().slice(0, 7);

  const q = useQuery({
    queryKey: ["leadership-calendar", schoolId, branchId, currentMonth, epoch],
    queryFn: () =>
      mobileApi.get<{ monthIso: string; items: CalendarItem[] }>(
        buildQueryPath("/api/v1/school/calendar", { month: currentMonth }),
      ),
    enabled: caps.canViewCalendar,
  });

  const createM = useMutation({
    mutationFn: () => {
      const startAt = `${dateIso.trim()}T00:00:00.000Z`;
      const endAt = `${dateIso.trim()}T23:59:59.000Z`;
      return mobileApi.post("/api/v1/school/academics/calendar", {
        branchId: branchId === "ALL" ? null : branchId,
        academicSessionId: sessionId,
        title: title.trim(),
        category,
        visibility: "INTERNAL",
        startAt,
        endAt,
        isAllDay: true,
        ...(description.trim() ? { description: description.trim() } : {}),
      });
    },
    onSuccess: () => {
      setCreateOpen(false);
      setTitle("");
      setDescription("");
      setNotice({ text: "Calendar entry added.", tone: "success" });
      void queryClient.invalidateQueries({ queryKey: ["leadership-calendar"] });
    },
    onError: (err) => setNotice({ text: t(toConciseErrorMessage(err, "Could not add event.")), tone: "error" }),
  });

  const items = useMemo(() => {
    const raw = q.data?.items ?? [];
    if (sourceFilter === "ALL") return raw;
    return raw.filter((i) => i.source === sourceFilter);
  }, [q.data, sourceFilter]);

  if (!caps.canViewCalendar) {
    return (
      <AppScreen header={<AppHeader title={t("Academic Calendar")} showBack />}>
        <PermissionDeniedState message={t("You don't have access.")} />
      </AppScreen>
    );
  }

  const validDate = /^\d{4}-\d{2}-\d{2}$/.test(dateIso.trim());

  return (
    <AppScreen
      refreshing={q.isRefetching}
      onRefresh={() => void q.refetch()}
      header={
        <AppHeader
          title={t("Academic Calendar")}
          subtitle={q.data?.monthIso ?? currentMonth}
          showBack
          rightAction={
            sessionId ? (
              <IconButton
                accessibilityLabel={t("Add Event / Holiday")}
                onPress={() => setCreateOpen(true)}
                icon={<Plus size={20} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
              />
            ) : undefined
          }
        />
      }
    >
      <LeadershipContextBar />
      {notice ? <Toast message={notice.text} tone={notice.tone} onDismiss={() => setNotice(null)} /> : null}

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.xs }}>
        {[
          { key: "ALL", label: t("All") },
          { key: "PUBLIC_EVENT", label: "Events" },
          { key: "INTERNAL_ACADEMIC_CALENDAR", label: t("Academics") },
          { key: "ACADEMIC_HOLIDAY", label: "Holidays" },
          { key: "EMPLOYEE_LEAVE", label: t("Leave") },
        ].map((chip) => (
          <FilterChip
            key={chip.key}
            label={chip.label}
            selected={sourceFilter === chip.key}
            onPress={() => setSourceFilter(chip.key)}
          />
        ))}
      </ScrollView>

      {q.isLoading ? (
        <DirectorySkeleton rows={6} />
      ) : q.isError ? (
        <ApiQueryErrorState
          error={q.error}
          onRetry={() => void q.refetch()}
          onSignIn={() => router.replace(getFallbackRouteForUnauthenticated())}
        />
      ) : items.length === 0 ? (
        <EmptyState title="No scheduled calendar events" />
      ) : (
        <View style={{ gap: spacing.sm }}>
          <SurfaceGroup>
            {items.map((ev, idx, arr) => (
              <ListRow
                key={`${ev.source}-${ev.id}`}
                title={ev.title}
                subtitle={`${ev.startAt.slice(0, 10)} • ${ev.branchName}${ev.venue ? ` • ${ev.venue}` : ""}`}
                leading={<CalendarIcon size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                trailing={<StatusIndicator label={ev.category} tone="neutral" />}
                showDivider={idx < arr.length - 1}
              />
            ))}
          </SurfaceGroup>
        </View>
      )}

      <BottomSheet visible={createOpen} title={t("Add Event / Holiday")} onClose={() => setCreateOpen(false)}>
        <View style={{ gap: spacing.md }}>
          <TextInputField label="Title *" value={title} onChangeText={setTitle} placeholder="e.g. Republic Day Holiday" />
          <TextInputField label="Date (YYYY-MM-DD) *" value={dateIso} onChangeText={setDateIso} placeholder="2027-01-26" />
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.xs }}>
            {EVENT_CATEGORIES.map((c) => (
              <FilterChip key={c} label={c.replace(/_/g, " ")} selected={category === c} onPress={() => setCategory(c)} />
            ))}
          </ScrollView>
          <TextInputField label="Description (optional)" value={description} onChangeText={setDescription} placeholder="Details or audience notes" multiline />
          <AppButton
            label={t("Submit")}
            loading={createM.isPending}
            disabled={createM.isPending || title.trim().length < 2 || !validDate || !sessionId}
            onPress={() => createM.mutate()}
          />
        </View>
      </BottomSheet>
    </AppScreen>
  );
}
