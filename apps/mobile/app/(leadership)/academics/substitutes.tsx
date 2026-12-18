import React, { useState } from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { buildQueryPath } from "@arclivo/api-client";
import { mobileApi, toConciseErrorMessage } from "@/api/session-client";
import {
  ApiQueryErrorState,
  AppButton,
  AppHeader,
  TextInputField,
  AppScreen,
  AppText,
  BottomSheet,
  EmptyState,
  ListRow,
  ListSkeleton,
  PermissionDeniedState,
  SectionHeader,
  StatusIndicator,
  SurfaceGroup,
  Toast,
  useAppTheme,
} from "@/design-system";
import { useAppLocale } from "@/localization/i18n";
import { getFallbackRouteForUnauthenticated } from "@/navigation/guards";
import { useMobileCapabilities } from "@/permissions/role-capabilities";
import { useAuthStore } from "@/stores/auth.store";

interface DailySlot {
  id: string;
  timetable_id: string;
  version_id: string;
  start_time: string;
  end_time: string;
  subject_name: string;
  class_name: string;
  section_name: string | null;
  teacher_name: string;
  activeOverride?: {
    override_type: string;
    substitute_teacher_name: string | null;
    reason: string;
  } | null;
}

interface SubCandidate {
  employeeId: string;
  displayName: string;
  score?: number;
  subjectQualified?: boolean;
  reason?: string;
}

export default function AcademicsSubstitutesScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { spacing } = useAppTheme();
  const { t } = useAppLocale();
  const schoolId = useAuthStore((s) => s.bootstrap?.school.id);
  const epoch = useAuthStore((s) => s.workspaceEpoch);
  const caps = useMobileCapabilities();

  const todayIso = new Date().toISOString().slice(0, 10);
  const [selectedSlot, setSelectedSlot] = useState<DailySlot | null>(null);
  const [reason, setReason] = useState("Teacher unavailable");
  const [notice, setNotice] = useState<{ text: string; tone: "success" | "error" } | null>(null);

  const dailyQ = useQuery({
    queryKey: ["leadership-subs-daily", schoolId, todayIso, epoch],
    queryFn: () =>
      mobileApi.get<{ dateIso: string; slots: DailySlot[] }>(
        buildQueryPath("/api/v1/school/timetables/daily", { date: todayIso }),
      ),
    enabled: caps.canManageSubstitutes || caps.canViewTimetable,
  });

  const recQ = useQuery({
    queryKey: ["leadership-subs-recs", selectedSlot?.version_id, selectedSlot?.id],
    queryFn: () =>
      mobileApi.get<{ candidates?: SubCandidate[] } | SubCandidate[]>(
        buildQueryPath("/api/v1/school/timetables/substitutes", {
          versionId: selectedSlot!.version_id,
          baseEntryId: selectedSlot!.id,
        }),
      ),
    enabled: caps.canManageSubstitutes && Boolean(selectedSlot),
  });

  const assignM = useMutation({
    mutationFn: (substituteTeacherEmployeeId: string) =>
      mobileApi.post("/api/v1/school/timetables/daily", {
        timetableId: selectedSlot!.timetable_id,
        versionId: selectedSlot!.version_id,
        baseEntryId: selectedSlot!.id,
        overrideDate: todayIso,
        overrideType: "SUBSTITUTE_TEACHER",
        substituteTeacherEmployeeId,
        reason: reason.trim() || "Teacher substitution",
      }),
    onSuccess: () => {
      setNotice({ text: "Substitute teacher assigned.", tone: "success" });
      setSelectedSlot(null);
      void queryClient.invalidateQueries({ queryKey: ["leadership-subs-daily"] });
      void queryClient.invalidateQueries({ queryKey: ["leadership-daily-timetable"] });
      void queryClient.invalidateQueries({ queryKey: ["principal-dashboard"] });
    },
    onError: (err) => {
      setNotice({ text: t(toConciseErrorMessage(err, "Could not assign substitute.")), tone: "error" });
    },
  });

  if (!caps.canManageSubstitutes) {
    return (
      <AppScreen header={<AppHeader title={t("Substitutes")} showBack />}>
        <PermissionDeniedState message={t("You don't have access.")} />
      </AppScreen>
    );
  }

  const slots = dailyQ.data?.slots ?? [];
  const candidates = Array.isArray(recQ.data) ? recQ.data : recQ.data?.candidates ?? [];

  return (
    <AppScreen
      refreshing={dailyQ.isRefetching}
      onRefresh={() => void dailyQ.refetch()}
      header={<AppHeader title={t("Substitutes")} subtitle={todayIso} showBack />}
    >
      {notice ? <Toast message={notice.text} tone={notice.tone} onDismiss={() => setNotice(null)} /> : null}

      {dailyQ.isLoading ? (
        <ListSkeleton rows={5} rowHeight={60} />
      ) : dailyQ.isError ? (
        <ApiQueryErrorState
          error={dailyQ.error}
          onRetry={() => void dailyQ.refetch()}
          onSignIn={() => router.replace(getFallbackRouteForUnauthenticated())}
        />
      ) : slots.length === 0 ? (
        <EmptyState title={t("No classes today")} />
      ) : (
        <SurfaceGroup>
          {slots.map((slot, idx) => (
            <ListRow
              key={slot.id}
              title={`${slot.start_time}–${slot.end_time} • ${slot.class_name}${slot.section_name ? ` ${slot.section_name}` : ""}`}
              subtitle={`${slot.subject_name} • ${slot.activeOverride?.substitute_teacher_name ? `Sub: ${slot.activeOverride.substitute_teacher_name}` : slot.teacher_name}`}
              trailing={
                <StatusIndicator
                  label={slot.activeOverride ? "COVERED" : "ASSIGN"}
                  tone={slot.activeOverride ? "warning" : "neutral"}
                />
              }
              showChevron
              showDivider={idx < slots.length - 1}
              onPress={() => setSelectedSlot(slot)}
            />
          ))}
        </SurfaceGroup>
      )}

      <BottomSheet
        visible={Boolean(selectedSlot)}
        title="Assign Substitute Teacher"
        onClose={() => setSelectedSlot(null)}
      >
        {selectedSlot ? (
          <View style={{ gap: spacing.md }}>
            <AppText variant="bodyMedium">
              {selectedSlot.subject_name} • {selectedSlot.class_name} ({selectedSlot.start_time}–{selectedSlot.end_time})
            </AppText>
            <TextInputField label="Reason" value={reason} onChangeText={setReason} placeholder="Teacher on leave" />
            <SectionHeader title="Available Faculty" />
            {recQ.isLoading ? (
              <ListSkeleton rows={3} rowHeight={50} />
            ) : candidates.length === 0 ? (
              <EmptyState title="No available substitute teachers found" />
            ) : (
              <SurfaceGroup>
                {candidates.slice(0, 6).map((c, idx, arr) => (
                  <ListRow
                    key={c.employeeId}
                    title={c.displayName}
                    subtitle={c.subjectQualified ? "Subject qualified" : c.reason ?? "Available period"}
                    trailing={
                      <AppButton
                        label="Assign"
                        compact
                        loading={assignM.isPending}
                        disabled={assignM.isPending}
                        onPress={() => assignM.mutate(c.employeeId)}
                      />
                    }
                    showDivider={idx < arr.length - 1}
                  />
                ))}
              </SurfaceGroup>
            )}
          </View>
        ) : null}
      </BottomSheet>
    </AppScreen>
  );
}
