import React, { useMemo, useState } from "react";
import { ScrollView, View } from "react-native";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { mobileApi, toConciseErrorMessage } from "@/api/session-client";
import {
  AppButton,
  AppHeader,
  AppScreen,
  AppText,
  ConfirmationDialog,
  EmptyState,
  FilterChip,
  ListRow,
  PermissionDeniedState,
  SectionHeader,
  StatusIndicator,
  SurfaceGroup,
  TextInputField,
  Toast,
  useAppTheme,
} from "@/design-system";
import { useAdminClasses, useAdminSessions } from "@/features/admin/admin-api";
import { useAdminLocale } from "@/features/admin/admin-locale";
import { useMobileCapabilities } from "@/permissions/role-capabilities";
import { useAuthStore } from "@/stores/auth.store";

interface PromotionCandidateRow {
  studentId: string;
  studentName?: string;
  displayName?: string;
  admissionNumber?: string;
  currentClassName?: string;
  currentSectionName?: string | null;
  eligible?: boolean;
  reason?: string | null;
  alreadyEnrolledInTarget?: boolean;
}

type PromoDecision = "PROMOTE" | "RETAIN" | "GRADUATE";

function generateIdempotencyKey(): string {
  return `promo-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export default function StudentPromotionsScreen() {
  const { spacing } = useAppTheme();
  const { t } = useAdminLocale();
  const queryClient = useQueryClient();
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const caps = useMobileCapabilities();

  const branches = bootstrap?.branch.authorizedBranches ?? [];
  const defaultBranchId =
    bootstrap?.branch.currentBranch?.id ?? branches[0]?.id ?? "";

  const sessionsQ = useAdminSessions(caps.canViewStudents);
  const classesQ = useAdminClasses(undefined, caps.canViewStudents);

  const [sourceSessionId, setSourceSessionId] = useState(
    bootstrap?.academicSession.currentSession?.id ?? "",
  );
  const [targetSessionId, setTargetSessionId] = useState("");
  const [targetBranchId, setTargetBranchId] = useState(defaultBranchId);
  const [sourceClassName, setSourceClassName] = useState("");
  const [targetClassName, setTargetClassName] = useState("");
  const [targetSectionName, setTargetSectionName] = useState("");
  const [candidates, setCandidates] = useState<PromotionCandidateRow[] | null>(null);
  const [decisions, setDecisions] = useState<Record<string, PromoDecision>>({});
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [notice, setNotice] = useState<{ text: string; tone: "success" | "error" } | null>(null);

  const sessions = useMemo(() => sessionsQ.data?.sessions ?? [], [sessionsQ.data]);
  const classNames = useMemo(
    () => Array.from(new Set((classesQ.data ?? []).map((c) => c.name))),
    [classesQ.data],
  );

  const previewM = useMutation({
    mutationFn: () =>
      mobileApi.post<{
        candidates?: PromotionCandidateRow[];
        items?: PromotionCandidateRow[];
        students?: PromotionCandidateRow[];
      }>("/api/v1/school/students/promotions/preview", {
        sourceAcademicSessionId: sourceSessionId,
        targetAcademicSessionId: targetSessionId,
        sourceBranchId: defaultBranchId || undefined,
        targetBranchId: targetBranchId || undefined,
        sourceClassName: sourceClassName.trim(),
        targetClassName: targetClassName.trim(),
        targetSectionName: targetSectionName.trim() || null,
      }),
    onSuccess: (res) => {
      const list = res.candidates ?? res.items ?? res.students ?? [];
      setCandidates(list);
      const next: Record<string, PromoDecision> = {};
      for (const row of list) {
        if (row.eligible !== false && !row.alreadyEnrolledInTarget) {
          next[row.studentId] = "PROMOTE";
        }
      }
      setDecisions(next);
      setNotice({ text: `${list.length} student(s) loaded for preview.`, tone: "success" });
    },
    onError: (err) => {
      setNotice({ text: t(toConciseErrorMessage(err, "Promotion preview failed.")), tone: "error" });
    },
  });

  const executeM = useMutation({
    mutationFn: () => {
      const entries = Object.entries(decisions).map(([studentId, decision]) => ({
        studentId,
        decision,
        targetClassName:
          decision === "PROMOTE"
            ? targetClassName.trim()
            : decision === "RETAIN"
              ? sourceClassName.trim()
              : null,
        targetSectionName: decision === "GRADUATE" ? null : targetSectionName.trim() || null,
      }));
      return mobileApi.post<{ processedCount?: number; promotedCount?: number }>(
        "/api/v1/school/students/promotions/execute",
        {
          idempotencyKey: generateIdempotencyKey(),
          sourceAcademicSessionId: sourceSessionId,
          targetAcademicSessionId: targetSessionId,
          targetBranchId,
          decisions: entries,
        },
      );
    },
    onSuccess: (res) => {
      setConfirmOpen(false);
      setNotice({
        text: `Promotion completed (${res.processedCount ?? res.promotedCount ?? Object.keys(decisions).length} student(s)).`,
        tone: "success",
      });
      setCandidates(null);
      setDecisions({});
      void queryClient.invalidateQueries({ queryKey: ["admin-students-directory"] });
      void queryClient.invalidateQueries({ queryKey: ["admin-dashboard"] });
    },
    onError: (err) => {
      setConfirmOpen(false);
      setNotice({ text: t(toConciseErrorMessage(err, "Promotion failed.")), tone: "error" });
    },
  });

  if (!caps.canViewStudents) {
    return (
      <AppScreen header={<AppHeader title={t("Student Promotions")} showBack />}>
        <PermissionDeniedState message={t("You don't have access.")} />
      </AppScreen>
    );
  }

  const canPreview =
    Boolean(sourceSessionId) &&
    Boolean(targetSessionId) &&
    sourceSessionId !== targetSessionId &&
    Boolean(sourceClassName.trim()) &&
    Boolean(targetClassName.trim());

  const cycleDecision = (studentId: string) => {
    const order: PromoDecision[] = ["PROMOTE", "RETAIN", "GRADUATE"];
    setDecisions((prev) => {
      const curr = prev[studentId] ?? "PROMOTE";
      const next = order[(order.indexOf(curr) + 1) % order.length]!;
      return { ...prev, [studentId]: next };
    });
  };

  return (
    <AppScreen header={<AppHeader title={t("Student Promotions")} subtitle="Bulk session promotion" showBack />}>
      {notice ? <Toast message={notice.text} tone={notice.tone} onDismiss={() => setNotice(null)} /> : null}

      <View style={{ gap: spacing.lg }}>
        <View style={{ gap: spacing.sm }}>
          <SectionHeader title="Source Session" />
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.xs }}>
            {sessions.map((s) => (
              <FilterChip
                key={`src-${s.id}`}
                label={s.name}
                selected={sourceSessionId === s.id}
                onPress={() => setSourceSessionId(s.id)}
              />
            ))}
          </ScrollView>

          <SectionHeader title="Target Session" />
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.xs }}>
            {sessions
              .filter((s) => s.id !== sourceSessionId && !s.isLocked)
              .map((s) => (
                <FilterChip
                  key={`tgt-${s.id}`}
                  label={s.name}
                  selected={targetSessionId === s.id}
                  onPress={() => setTargetSessionId(s.id)}
                />
              ))}
          </ScrollView>
          {sourceSessionId && targetSessionId === sourceSessionId ? (
            <AppText variant="micro" tone="error">
              Target session must differ from source session.
            </AppText>
          ) : null}
        </View>

        {branches.length > 1 ? (
          <View style={{ gap: spacing.xs }}>
            <SectionHeader title="Target Branch" />
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.xs }}>
              {branches.map((br) => (
                <FilterChip
                  key={br.id}
                  label={br.name}
                  selected={targetBranchId === br.id}
                  onPress={() => setTargetBranchId(br.id)}
                />
              ))}
            </ScrollView>
          </View>
        ) : null}

        <View style={{ gap: spacing.sm }}>
          <TextInputField
            label="Source Class *"
            value={sourceClassName}
            onChangeText={setSourceClassName}
            placeholder="e.g. Grade 7"
          />
          {classNames.length > 0 ? (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.xs }}>
              {classNames.slice(0, 8).map((c) => (
                <FilterChip key={`sc-${c}`} label={c} selected={sourceClassName === c} onPress={() => setSourceClassName(c)} />
              ))}
            </ScrollView>
          ) : null}
          <TextInputField
            label="Target Class *"
            value={targetClassName}
            onChangeText={setTargetClassName}
            placeholder="e.g. Grade 8"
          />
          <TextInputField
            label="Target Section (optional)"
            value={targetSectionName}
            onChangeText={setTargetSectionName}
            placeholder="e.g. A"
          />
        </View>

        <AppButton
          label={t("Preview")}
          disabled={!canPreview || previewM.isPending}
          loading={previewM.isPending}
          onPress={() => previewM.mutate()}
        />

        {candidates !== null ? (
          candidates.length === 0 ? (
            <EmptyState title="No eligible students found for selected criteria" />
          ) : (
            <View style={{ gap: spacing.md }}>
              <SectionHeader title={`Preview (${Object.keys(decisions).length} selected)`} />
              <SurfaceGroup>
                {candidates.map((stu, idx, arr) => {
                  const decision = decisions[stu.studentId];
                  const blocked = stu.eligible === false || Boolean(stu.alreadyEnrolledInTarget);
                  return (
                    <ListRow
                      key={stu.studentId}
                      title={stu.studentName ?? stu.displayName ?? "Student"}
                      subtitle={[stu.admissionNumber, stu.reason].filter(Boolean).join(" • ")}
                      trailing={
                        <StatusIndicator
                          label={blocked ? "SKIP" : decision ?? "SKIP"}
                          tone={
                            blocked
                              ? "neutral"
                              : decision === "PROMOTE"
                                ? "success"
                                : decision === "RETAIN"
                                  ? "warning"
                                  : "accent"
                          }
                          showIcon={false}
                        />
                      }
                      showDivider={idx < arr.length - 1}
                      onPress={blocked ? undefined : () => cycleDecision(stu.studentId)}
                    />
                  );
                })}
              </SurfaceGroup>
              <AppText variant="micro" tone="secondary">
                Tap an eligible row to cycle: Promote → Retain → Graduate. Prior attendance, exam, and fee history are preserved.
              </AppText>
              <AppButton
                label={`${t("Execute")} (${Object.keys(decisions).length})`}
                disabled={Object.keys(decisions).length === 0 || !targetBranchId || executeM.isPending}
                loading={executeM.isPending}
                onPress={() => setConfirmOpen(true)}
              />
            </View>
          )
        ) : null}
      </View>

      <ConfirmationDialog
        visible={confirmOpen}
        title="Confirm Bulk Promotion"
        message={`Process ${Object.keys(decisions).length} student(s) into ${targetClassName}? Historical enrollments remain preserved.`}
        confirmLabel={t("Confirm")}
        cancelLabel={t("Cancel")}
        busy={executeM.isPending}
        onCancel={() => setConfirmOpen(false)}
        onConfirm={() => executeM.mutate()}
      />
    </AppScreen>
  );
}
