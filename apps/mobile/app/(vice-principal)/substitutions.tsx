import React, { useMemo, useState } from "react";
import { ScrollView, View } from "react-native";
import { useRouter } from "expo-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { buildQueryPath } from "@arclivo/api-client";
import { mobileApi, toConciseErrorMessage } from "@/api/session-client";
import {
  ApiQueryErrorState,
  AppButton,
  AppHeader,
  AppScreen,
  AppText,
  BottomSheet,
  ConfirmationDialog,
  EmptyState,
  FilterChip,
  ListRow,
  ListSkeleton,
  PermissionDeniedState,
  SectionHeader,
  SegmentedControl,
  StatusIndicator,
  SurfaceGroup,
  TextInputField,
  Toast,
  useAppTheme,
} from "@/design-system";
import {
  getVpLocalClockInTimezone,
  splitSubstituteCandidates,
  type DailyTimetableSlot,
  type SubstituteCandidate,
} from "@/features/vice-principal/vp-api";
import { useVpLocale } from "@/features/vice-principal/vp-locale";
import { getFallbackRouteForUnauthenticated } from "@/navigation/guards";
import { useMobileCapabilities } from "@/permissions/role-capabilities";
import { useAuthStore } from "@/stores/auth.store";

interface StaffRegisterRow {
  employeeId: string;
  displayName: string;
  isTeacher: boolean;
  status: string;
}

export default function VicePrincipalSubstitutionsScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { spacing } = useAppTheme();
  const { t } = useVpLocale();
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const schoolId = bootstrap?.school.id;
  const branchId = bootstrap?.branch.currentBranch?.id ?? "ALL";
  const epoch = useAuthStore((s) => s.workspaceEpoch);
  const caps = useMobileCapabilities();

  const todayIso = getVpLocalClockInTimezone(bootstrap?.school.timezone ?? "Asia/Kolkata").dateIso;
  const [filter, setFilter] = useState<"UNCOVERED" | "ALL" | "COVERED">("UNCOVERED");
  const [selectedSlotIds, setSelectedSlotIds] = useState<string[]>([]);
  const [multiSelect, setMultiSelect] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [confirmCandidate, setConfirmCandidate] = useState<SubstituteCandidate | null>(null);
  const [reason, setReason] = useState("Teacher unavailable");
  const [notice, setNotice] = useState<{ text: string; tone: "success" | "error" } | null>(null);

  const dailyQ = useQuery({
    queryKey: ["vp-subs-daily", schoolId, branchId, todayIso, epoch],
    enabled: caps.canManageSubstitutes && Boolean(schoolId),
    queryFn: ({ signal }) =>
      mobileApi.get<{ dateIso: string; slots: DailyTimetableSlot[] }>(
        buildQueryPath("/api/v1/school/timetables/daily", {
          date: todayIso,
          branchId: branchId === "ALL" ? undefined : branchId,
        }),
        { signal },
      ),
  });

  const staffQ = useQuery({
    queryKey: ["vp-staff-attendance", schoolId, branchId, todayIso, epoch],
    enabled: caps.canManageSubstitutes && caps.canViewAttendance && Boolean(schoolId),
    queryFn: ({ signal }) =>
      mobileApi.get<{ rows?: StaffRegisterRow[] }>(
        buildQueryPath("/api/v1/school/attendance/employees", { date: todayIso }),
        { signal },
      ),
  });

  const absentTeacherNames = useMemo(() => {
    const rows = staffQ.data?.rows ?? [];
    return new Set(
      rows
        .filter((r) => r.isTeacher && (r.status === "ABSENT" || r.status === "ON_LEAVE" || r.status === "LEAVE"))
        .map((r) => r.displayName),
    );
  }, [staffQ.data]);

  const allSlots = useMemo(() => dailyQ.data?.slots ?? [], [dailyQ.data?.slots]);
  const selectedSlots = useMemo(
    () => allSlots.filter((s) => selectedSlotIds.includes(s.id)),
    [allSlots, selectedSlotIds],
  );
  const primarySlot = selectedSlots[0] ?? null;

  const visibleSlots = useMemo(() => {
    if (filter === "COVERED") return allSlots.filter((s) => Boolean(s.activeOverride));
    if (filter === "UNCOVERED") {
      return allSlots.filter(
        (s) => !s.activeOverride && (absentTeacherNames.size === 0 || absentTeacherNames.has(s.teacher_name)),
      );
    }
    return allSlots;
  }, [allSlots, filter, absentTeacherNames]);

  const absentTeachersWithSlots = useMemo(() => {
    const grouped = new Map<string, DailyTimetableSlot[]>();
    for (const s of allSlots) {
      if (s.activeOverride) continue;
      if (absentTeacherNames.has(s.teacher_name)) {
        const list = grouped.get(s.teacher_name) ?? [];
        list.push(s);
        grouped.set(s.teacher_name, list);
      }
    }
    return Array.from(grouped.entries());
  }, [allSlots, absentTeacherNames]);

  const recQ = useQuery({
    queryKey: ["vp-subs-recs", primarySlot?.version_id, primarySlot?.id],
    enabled: caps.canManageSubstitutes && sheetOpen && Boolean(primarySlot),
    queryFn: ({ signal }) =>
      mobileApi.get<{ candidates?: SubstituteCandidate[] } | SubstituteCandidate[]>(
        buildQueryPath("/api/v1/school/timetables/substitutes", {
          versionId: primarySlot!.version_id,
          baseEntryId: primarySlot!.id,
        }),
        { signal },
      ),
  });

  const assignM = useMutation({
    mutationFn: async (substituteTeacherEmployeeId: string) => {
      if (selectedSlots.length === 0) throw new Error("Select at least one period.");
      const succeeded: string[] = [];
      const failed: string[] = [];
      for (const slot of selectedSlots) {
        try {
          await mobileApi.post("/api/v1/school/timetables/daily", {
            timetableId: slot.timetable_id,
            versionId: slot.version_id,
            baseEntryId: slot.id,
            overrideDate: todayIso,
            overrideType: "SUBSTITUTE_TEACHER",
            substituteTeacherEmployeeId,
            reason: reason.trim() || "Teacher substitution",
          });
          succeeded.push(`${slot.start_time} ${slot.class_name}`);
        } catch (err) {
          failed.push(`${slot.start_time} (${toConciseErrorMessage(err, "Conflict")})`);
        }
      }
      return { succeeded, failed };
    },
    onSuccess: ({ succeeded, failed }) => {
      if (failed.length === 0) {
        setNotice({
          text: `Assigned ${succeeded.length} period(s).`,
          tone: "success",
        });
      } else if (succeeded.length === 0) {
        setNotice({
          text: `Could not assign: ${failed.join("; ")}`,
          tone: "error",
        });
      } else {
        setNotice({
          text: `Assigned ${succeeded.length}, skipped ${failed.length}: ${failed.join("; ")}`,
          tone: "error",
        });
      }
      setConfirmCandidate(null);
      setSheetOpen(false);
      setSelectedSlotIds([]);
      setMultiSelect(false);
      void queryClient.invalidateQueries({ queryKey: ["vp-subs-daily"] });
      void queryClient.invalidateQueries({ queryKey: ["vp-daily-timetable"] });
      void queryClient.invalidateQueries({ queryKey: ["vp-dashboard"] });
      void queryClient.invalidateQueries({ queryKey: ["leadership-subs-daily"] });
      void queryClient.invalidateQueries({ queryKey: ["leadership-daily-timetable"] });
    },
    onError: (err) => {
      setNotice({
        text: t(toConciseErrorMessage(err, "Could not assign substitute.")),
        tone: "error",
      });
    },
  });

  if (!caps.canManageSubstitutes) {
    return (
      <AppScreen header={<AppHeader title={t("Substitutions")} showBack />}>
        <PermissionDeniedState message={t("You don't have access.")} />
      </AppScreen>
    );
  }

  const rawCandidates = Array.isArray(recQ.data) ? recQ.data : recQ.data?.candidates ?? [];
  const { eligible, unavailable } = splitSubstituteCandidates(rawCandidates);

  const toggleSlot = (slotId: string) => {
    setSelectedSlotIds((prev) =>
      prev.includes(slotId) ? prev.filter((id) => id !== slotId) : [...prev, slotId],
    );
  };

  return (
    <AppScreen
      refreshing={dailyQ.isRefetching || staffQ.isRefetching}
      onRefresh={() => {
        void dailyQ.refetch();
        if (caps.canViewAttendance) void staffQ.refetch();
      }}
      header={<AppHeader title={t("Substitutions")} subtitle={todayIso} showBack />}
    >
      {notice ? <Toast message={notice.text} tone={notice.tone} onDismiss={() => setNotice(null)} /> : null}

      <SegmentedControl
        value={filter}
        onChange={setFilter}
        options={[
          { value: "UNCOVERED", label: t("Uncovered") },
          { value: "ALL", label: t("All Periods") },
          { value: "COVERED", label: t("Covered") },
        ]}
      />

      {filter !== "COVERED" ? (
        <View style={{ flexDirection: "row", gap: spacing.xs }}>
          <FilterChip
            label={t("Select periods")}
            selected={multiSelect}
            onPress={() => {
              setMultiSelect((prev) => {
                if (prev) setSelectedSlotIds([]);
                return !prev;
              });
            }}
          />
        </View>
      ) : null}

      {absentTeachersWithSlots.length > 0 && filter === "UNCOVERED" ? (
        <View style={{ gap: spacing.xs }}>
          <SectionHeader title={t("Full Day Cover")} />
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.xs }}>
            {absentTeachersWithSlots.map(([teacherName, slots]) => (
              <FilterChip
                key={teacherName}
                label={`${teacherName} (${slots.length})`}
                selected={slots.every((s) => selectedSlotIds.includes(s.id))}
                onPress={() => {
                  setSelectedSlotIds(slots.map((s) => s.id));
                  setReason(`${teacherName} absent`);
                  setSheetOpen(true);
                }}
              />
            ))}
          </ScrollView>
        </View>
      ) : null}

      {selectedSlotIds.length > 0 ? (
        <AppButton
          label={`${t("Assign Substitute")} (${selectedSlotIds.length})`}
          onPress={() => setSheetOpen(true)}
        />
      ) : null}

      {dailyQ.isLoading ? (
        <ListSkeleton rows={5} rowHeight={64} />
      ) : dailyQ.isError ? (
        <ApiQueryErrorState
          error={dailyQ.error}
          onRetry={() => void dailyQ.refetch()}
          onSignIn={() => router.replace(getFallbackRouteForUnauthenticated())}
        />
      ) : visibleSlots.length === 0 ? (
        <EmptyState
          title={
            filter === "UNCOVERED"
              ? "No uncovered periods detected"
              : filter === "COVERED"
                ? "No substitutions assigned today"
                : "No scheduled periods today"
          }
        />
      ) : (
        <SurfaceGroup>
          {visibleSlots.map((slot, idx) => {
            const isSelected = selectedSlotIds.includes(slot.id);
            const isAbsent = absentTeacherNames.has(slot.teacher_name);
            return (
              <ListRow
                key={slot.id}
                title={`${slot.start_time}–${slot.end_time} • ${slot.class_name}${slot.section_name ? ` ${slot.section_name}` : ""}`}
                subtitle={`${slot.subject_name} • ${
                  slot.activeOverride?.substitute_teacher_name
                    ? `Sub: ${slot.activeOverride.substitute_teacher_name}`
                    : `${slot.teacher_name}${isAbsent ? " (Absent)" : ""}`
                }`}
                trailing={
                  <StatusIndicator
                    label={
                      slot.activeOverride
                        ? t("Covered")
                        : isSelected
                          ? "SELECTED"
                          : isAbsent
                            ? "ABSENT"
                            : t("Assign")
                    }
                    tone={
                      slot.activeOverride
                        ? "success"
                        : isSelected
                          ? "accent"
                          : isAbsent
                            ? "warning"
                            : "neutral"
                    }
                    showIcon={false}
                  />
                }
                showDivider={idx < visibleSlots.length - 1}
                onPress={() => {
                  if (slot.activeOverride) return;
                  if (multiSelect || selectedSlotIds.length > 0) {
                    toggleSlot(slot.id);
                  } else {
                    setSelectedSlotIds([slot.id]);
                    setReason(isAbsent ? `${slot.teacher_name} absent` : "Teacher unavailable");
                    setSheetOpen(true);
                  }
                }}
              />
            );
          })}
        </SurfaceGroup>
      )}

      <BottomSheet
        visible={sheetOpen && selectedSlots.length > 0}
        title={t("Assign Substitute")}
        onClose={() => setSheetOpen(false)}
      >
        {primarySlot ? (
          <View style={{ gap: spacing.md }}>
            <AppText variant="bodyMedium">
              {selectedSlots.length === 1
                ? `${primarySlot.subject_name} • ${primarySlot.class_name} (${primarySlot.start_time}–${primarySlot.end_time})`
                : `${selectedSlots.length} selected period(s) • starting ${primarySlot.start_time}`}
            </AppText>

            <TextInputField
              label={t("Reason")}
              value={reason}
              onChangeText={setReason}
              placeholder="Teacher on leave"
            />

            <SectionHeader title={t("Available Faculty")} />
            {recQ.isLoading ? (
              <ListSkeleton rows={3} rowHeight={50} />
            ) : recQ.isError ? (
              <ApiQueryErrorState error={recQ.error} onRetry={() => void recQ.refetch()} />
            ) : eligible.length === 0 ? (
              <EmptyState title="No eligible substitute teachers available" />
            ) : (
              <SurfaceGroup>
                {eligible.slice(0, 8).map((c, idx, arr) => (
                  <ListRow
                    key={c.employeeId}
                    title={c.displayName}
                    subtitle={
                      [
                        c.subjectQualified ? "Subject qualified" : null,
                        typeof c.dailyScheduledCount === "number"
                          ? `${c.dailyScheduledCount} today`
                          : null,
                        c.reason ?? null,
                      ]
                        .filter(Boolean)
                        .join(" • ") || "Available"
                    }
                    trailing={
                      <AppButton
                        label={t("Assign")}
                        compact
                        loading={assignM.isPending}
                        disabled={assignM.isPending}
                        onPress={() => setConfirmCandidate(c)}
                      />
                    }
                    showDivider={idx < arr.length - 1}
                  />
                ))}
              </SurfaceGroup>
            )}

            {unavailable.length > 0 ? (
              <View style={{ gap: spacing.xs }}>
                <SectionHeader title={t("Unavailable / Conflict")} />
                <SurfaceGroup>
                  {unavailable.slice(0, 5).map((c, idx, arr) => (
                    <ListRow
                      key={c.employeeId}
                      title={c.displayName}
                      subtitle={c.rejectionReason ?? "Scheduling conflict"}
                      trailing={<StatusIndicator label="BLOCKED" tone="error" showIcon={false} />}
                      showDivider={idx < arr.length - 1}
                    />
                  ))}
                </SurfaceGroup>
              </View>
            ) : null}
          </View>
        ) : null}
      </BottomSheet>

      <ConfirmationDialog
        visible={Boolean(confirmCandidate)}
        title={t("Confirm Substitution")}
        message={
          confirmCandidate && primarySlot
            ? `Assign ${confirmCandidate.displayName} for ${selectedSlots.length} period(s) (${primarySlot.class_name} ${primarySlot.start_time})? Reason: ${reason.trim() || "Teacher substitution"}`
            : ""
        }
        confirmLabel={t("Confirm")}
        cancelLabel={t("Cancel")}
        busy={assignM.isPending}
        onCancel={() => setConfirmCandidate(null)}
        onConfirm={() => {
          if (confirmCandidate && !assignM.isPending) {
            assignM.mutate(confirmCandidate.employeeId);
          }
        }}
      />
    </AppScreen>
  );
}
