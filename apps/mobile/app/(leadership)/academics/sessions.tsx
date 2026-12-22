import React, { useState } from "react";
import { View } from "react-native";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Calendar, Lock, Plus, Unlock } from "lucide-react-native";
import { mobileApi, toConciseErrorMessage } from "@/api/session-client";
import {
  ApiQueryErrorState,
  AppButton,
  AppHeader,
  AppScreen,
  AppText,
  BottomSheet,
  ConfirmationDialog,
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
import { useAdminSessions, type AdminSessionRecord } from "@/features/admin/admin-api";
import { useAdminLocale } from "@/features/admin/admin-locale";
import { useAuthStore } from "@/stores/auth.store";

type SessionAction = "SET_CURRENT" | "LOCK" | "UNLOCK" | "ARCHIVE";

export default function AcademicSessionsScreen() {
  const { colors, spacing } = useAppTheme();
  const { t } = useAdminLocale();
  const queryClient = useQueryClient();
  const perms = new Set(useAuthStore((s) => s.bootstrap?.capabilities.permissions ?? []));
  const canView =
    perms.has("academic_sessions.view") ||
    perms.has("academic_sessions.manage") ||
    perms.has("school.view");
  const canCreate = perms.has("academic_sessions.create") || perms.has("academic_sessions.manage");
  const canUpdate = perms.has("academic_sessions.update") || perms.has("academic_sessions.manage");

  const q = useAdminSessions(canView);
  const [createOpen, setCreateOpen] = useState(false);
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [setCurrent, setSetCurrent] = useState(false);
  const [confirmAction, setConfirmAction] = useState<{
    session: AdminSessionRecord;
    action: SessionAction;
  } | null>(null);
  const [notice, setNotice] = useState<{ text: string; tone: "success" | "error" } | null>(null);

  const createM = useMutation({
    mutationFn: () =>
      mobileApi.post("/api/v1/school/settings/academic-sessions", {
        code: code.trim(),
        name: name.trim(),
        startDate: startDate.trim(),
        endDate: endDate.trim(),
        setCurrent,
      }),
    onSuccess: () => {
      setCreateOpen(false);
      setCode("");
      setName("");
      setStartDate("");
      setEndDate("");
      setSetCurrent(false);
      setNotice({ text: "Academic session created.", tone: "success" });
      void queryClient.invalidateQueries({ queryKey: ["admin-academic-sessions"] });
    },
    onError: (err) => setNotice({ text: t(toConciseErrorMessage(err, "Could not create session.")), tone: "error" }),
  });

  const actionM = useMutation({
    mutationFn: ({ session, action }: { session: AdminSessionRecord; action: SessionAction }) =>
      mobileApi.patch("/api/v1/school/settings/academic-sessions", {
        sessionId: session.id,
        action,
      }),
    onSuccess: (_res, vars) => {
      setConfirmAction(null);
      setNotice({ text: `Session updated (${vars.action.replace(/_/g, " ")}).`, tone: "success" });
      void queryClient.invalidateQueries({ queryKey: ["admin-academic-sessions"] });
      void queryClient.invalidateQueries({ queryKey: ["admin-dashboard"] });
    },
    onError: (err) => {
      setConfirmAction(null);
      setNotice({ text: t(toConciseErrorMessage(err, "Could not update session.")), tone: "error" });
    },
  });

  if (!canView) {
    return (
      <AppScreen header={<AppHeader title={t("Academic Sessions")} showBack />}>
        <PermissionDeniedState message={t("You don't have access.")} />
      </AppScreen>
    );
  }

  const sessions = q.data?.sessions ?? [];
  const validDates =
    /^\d{4}-\d{2}-\d{2}$/.test(startDate.trim()) &&
    /^\d{4}-\d{2}-\d{2}$/.test(endDate.trim()) &&
    endDate.trim() > startDate.trim();

  return (
    <AppScreen
      refreshing={q.isRefetching}
      onRefresh={() => void q.refetch()}
      header={
        <AppHeader
          title={t("Academic Sessions")}
          showBack
          rightAction={
            canCreate ? (
              <IconButton
                accessibilityLabel={t("Create Session")}
                onPress={() => setCreateOpen(true)}
                icon={<Plus size={20} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
              />
            ) : undefined
          }
        />
      }
    >
      {notice ? <Toast message={notice.text} tone={notice.tone} onDismiss={() => setNotice(null)} /> : null}

      {q.isLoading ? (
        <DirectorySkeleton rows={4} />
      ) : q.isError ? (
        <ApiQueryErrorState error={q.error} onRetry={() => void q.refetch()} />
      ) : sessions.length === 0 ? (
        <EmptyState title="No academic sessions configured" />
      ) : (
        <View style={{ gap: spacing.md }}>
          <SurfaceGroup>
            {sessions.map((s, idx, arr) => {
              const locked = Boolean(s.isLocked) || s.status === "LOCKED";
              return (
                <View key={s.id}>
                  <ListRow
                    leading={
                      locked ? (
                        <Lock size={17} color={colors.warning} strokeWidth={ICON_STROKE_WIDTH} />
                      ) : (
                        <Calendar size={17} color={s.isCurrent ? colors.success : colors.accent} strokeWidth={ICON_STROKE_WIDTH} />
                      )
                    }
                    title={s.name}
                    subtitle={`${s.code} • ${String(s.startDate).slice(0, 10)} → ${String(s.endDate).slice(0, 10)}`}
                    trailing={
                      <StatusIndicator
                        label={s.isCurrent ? "CURRENT" : locked ? "LOCKED" : s.status ?? "OPEN"}
                        tone={s.isCurrent ? "success" : locked ? "warning" : "neutral"}
                        showIcon={false}
                      />
                    }
                    showDivider={false}
                  />
                  {canUpdate ? (
                    <View
                      style={{
                        flexDirection: "row",
                        flexWrap: "wrap",
                        gap: spacing.xs,
                        paddingHorizontal: spacing.md,
                        paddingBottom: spacing.sm,
                        borderBottomWidth: idx < arr.length - 1 ? 1 : 0,
                        borderBottomColor: colors.border,
                      }}
                    >
                      {!s.isCurrent ? (
                        <AppButton
                          label={t("Set Current")}
                          compact
                          variant="outline"
                          onPress={() => setConfirmAction({ session: s, action: "SET_CURRENT" })}
                        />
                      ) : null}
                      {locked ? (
                        <AppButton
                          label={t("Unlock")}
                          compact
                          variant="outline"
                          icon={<Unlock size={13} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                          onPress={() => setConfirmAction({ session: s, action: "UNLOCK" })}
                        />
                      ) : (
                        <AppButton
                          label={t("Lock")}
                          compact
                          variant="outline"
                          icon={<Lock size={13} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                          onPress={() => setConfirmAction({ session: s, action: "LOCK" })}
                        />
                      )}
                      {!s.isCurrent && s.status !== "ARCHIVED" ? (
                        <AppButton
                          label={t("Archive")}
                          compact
                          variant="danger"
                          onPress={() => setConfirmAction({ session: s, action: "ARCHIVE" })}
                        />
                      ) : null}
                    </View>
                  ) : null}
                </View>
              );
            })}
          </SurfaceGroup>
          <AppText variant="micro" tone="secondary">
            Locking a session prevents modifications to enrollments, attendance, and timetable records in that year. Historical data is never deleted.
          </AppText>
        </View>
      )}

      <BottomSheet visible={createOpen} title={t("Create Session")} onClose={() => setCreateOpen(false)}>
        <View style={{ gap: spacing.md }}>
          <TextInputField label="Code *" value={code} onChangeText={setCode} placeholder="e.g. 2027-28" />
          <TextInputField label="Name *" value={name} onChangeText={setName} placeholder="e.g. Academic Year 2027-2028" />
          <TextInputField label="Start Date (YYYY-MM-DD) *" value={startDate} onChangeText={setStartDate} placeholder="2027-04-01" />
          <TextInputField label="End Date (YYYY-MM-DD) *" value={endDate} onChangeText={setEndDate} placeholder="2028-03-31" />
          <FilterChip label={t("Set Current")} selected={setCurrent} onPress={() => setSetCurrent((v) => !v)} />
          <AppButton
            label={t("Create Session")}
            loading={createM.isPending}
            disabled={createM.isPending || code.trim().length < 2 || name.trim().length < 2 || !validDates}
            onPress={() => createM.mutate()}
          />
        </View>
      </BottomSheet>

      <ConfirmationDialog
        visible={Boolean(confirmAction)}
        title={`Confirm ${confirmAction?.action.replace(/_/g, " ") ?? ""}`}
        message={`Apply ${confirmAction?.action.replace(/_/g, " ")} to "${confirmAction?.session.name ?? ""}"? Historical records remain intact.`}
        confirmLabel={t("Confirm")}
        cancelLabel={t("Cancel")}
        destructive={confirmAction?.action === "ARCHIVE"}
        busy={actionM.isPending}
        onCancel={() => setConfirmAction(null)}
        onConfirm={() => {
          if (confirmAction) actionM.mutate(confirmAction);
        }}
      />
    </AppScreen>
  );
}
