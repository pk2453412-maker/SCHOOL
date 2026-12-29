import React, { useEffect, useMemo, useState } from "react";
import { ScrollView, View } from "react-native";
import { useRouter } from "expo-router";
import { toConciseErrorMessage } from "@/api/session-client";
import {
  useDecideStudentLeave,
  useSaveClassTeacherRemark,
  useTeacherClassTeacherOverview,
} from "@/features/teacher/teacher-queries";
import {
  ApiQueryErrorState,
  AppScreen,
  AppText,
  BottomSheet,
  EmptyState,
  FilterChip,
  ListRow,
  ListSkeleton,
  MetricTile,
  PrimaryButton,
  ScreenHeader,
  SearchInput,
  SecondaryButton,
  SectionHeader,
  SegmentedControl,
  StatusIndicator,
  SurfaceGroup,
  TextInputField,
  Toast,
  useAppTheme,
} from "@/design-system";
import { useAppLocale } from "@/localization/i18n";

export default function TeacherClassTeacherScreen() {
  const router = useRouter();
  const { colors, radius, spacing } = useAppTheme();
  const { t } = useAppLocale();

  const overviewQ = useTeacherClassTeacherOverview();
  const decideLeaveMut = useDecideStudentLeave();
  const saveRemarkMut = useSaveClassTeacherRemark();

  const [tab, setTab] = useState<"overview" | "leaves" | "remarks" | "roster">("overview");
  const [rosterSearch, setRosterSearch] = useState("");

  // Leave Reject / Request Changes prompt (zero fake auto-comments)
  const [leavePrompt, setLeavePrompt] = useState<{
    id: string;
    studentName: string;
    action: "REJECT" | "REQUEST_CHANGES";
  } | null>(null);
  const [leaveComment, setLeaveComment] = useState("");

  // Remarks editor state with auto-restoration
  const [selectedStudentId, setSelectedStudentId] = useState<string>("");
  const [selectedExamId, setSelectedExamId] = useState<string>("");
  const [remarkText, setRemarkText] = useState("");
  const [toast, setToast] = useState<{ text: string; tone: "success" | "error" | "warning" } | null>(
    null,
  );

  const data = overviewQ.data;
  const effectiveStudentId = selectedStudentId || data?.students[0]?.id || "";
  const effectiveExamId = selectedExamId || data?.examinations[0]?.id || "";

  const matchedRemark = useMemo(() => {
    if (!data || !effectiveStudentId || !effectiveExamId) return null;
    return (
      data.remarks.find(
        (r) => r.studentId === effectiveStudentId && r.examinationId === effectiveExamId,
      ) ?? null
    );
  }, [data, effectiveStudentId, effectiveExamId]);

  useEffect(() => {
    setRemarkText(matchedRemark?.remarkText ?? "");
  }, [matchedRemark]);

  const presentTodayTotal = useMemo(
    () =>
      (data?.homeroomSections ?? []).reduce(
        (sum, h) => sum + (h.todaySession?.breakdown?.presentCount ?? 0),
        0,
      ),
    [data?.homeroomSections],
  );

  const filteredRoster = useMemo(() => {
    const list = data?.students ?? [];
    const q = rosterSearch.trim().toLowerCase();
    if (!q) return list;
    return list.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        s.admissionNumber.toLowerCase().includes(q) ||
        (s.rollNumber ?? "").toLowerCase().includes(q),
    );
  }, [data?.students, rosterSearch]);

  const handleLeaveDecision = async (
    applicationId: string,
    action: "APPROVE" | "REJECT" | "REQUEST_CHANGES",
    comments?: string,
  ) => {
    if (
      (action === "REJECT" || action === "REQUEST_CHANGES") &&
      (!comments || comments.trim().length < 3)
    ) {
      setToast({ text: "Enter a clear explanation (at least 3 characters).", tone: "error" });
      return;
    }
    try {
      await decideLeaveMut.mutateAsync({
        applicationId,
        action,
        ...(comments?.trim() ? { comments: comments.trim() } : {}),
      });
      setLeavePrompt(null);
      setLeaveComment("");
      setToast({
        text:
          action === "APPROVE"
            ? "Student leave request approved."
            : action === "REJECT"
              ? "Student leave request rejected."
              : "Changes requested from guardian.",
        tone: "success",
      });
    } catch (err) {
      setToast({ text: toConciseErrorMessage(err, "Unable to update leave."), tone: "error" });
    }
  };

  const handleSaveRemark = async (publishImmediately: boolean) => {
    if (!effectiveStudentId || !effectiveExamId || remarkText.trim().length < 2) {
      setToast({ text: "Enter at least 2 characters for the remark.", tone: "error" });
      return;
    }
    try {
      await saveRemarkMut.mutateAsync({
        studentId: effectiveStudentId,
        examinationId: effectiveExamId,
        remarkText: remarkText.trim(),
        publishImmediately,
      });
      setToast({
        text: publishImmediately ? "Class teacher remark published." : "Remark draft saved.",
        tone: "success",
      });
    } catch (err) {
      setToast({ text: toConciseErrorMessage(err, "Unable to save remark."), tone: "error" });
    }
  };

  return (
    <AppScreen
      header={<ScreenHeader title={t("Class Teacher Workspace")} showBack />}
      refreshing={overviewQ.isRefetching}
      onRefresh={() => void overviewQ.refetch()}
    >
      <Toast
        message={toast?.text ?? null}
        tone={toast?.tone ?? "info"}
        onDismiss={() => setToast(null)}
      />

      {overviewQ.isPending ? (
        <ListSkeleton rows={5} rowHeight={58} />
      ) : overviewQ.isError ? (
        <ApiQueryErrorState error={overviewQ.error} onRetry={() => void overviewQ.refetch()} />
      ) : !data || data.homeroomSections.length === 0 ? (
        <EmptyState
          title="No homeroom assigned"
          description="Only active Class Teachers see homeroom sections, student leave approvals, and report card remarks."
        />
      ) : (
        <View style={{ gap: spacing.lg }}>
          {/* Summary Strip */}
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.sm }}>
            <View style={{ flex: 1, minWidth: "46%" }}>
              <MetricTile label={t("Students")} value={String(data.totalStudentsCount).padStart(2, "0")} tone="accent" />
            </View>
            <View style={{ flex: 1, minWidth: "46%" }}>
              <MetricTile label={t("Present Today")} value={String(presentTodayTotal).padStart(2, "0")} tone="success" />
            </View>
            <View style={{ flex: 1, minWidth: "46%" }}>
              <MetricTile
                label={t("Leave Requests")}
                value={String(data.pendingLeaveRequests.length).padStart(2, "0")}
                tone={data.pendingLeaveRequests.length > 0 ? "warning" : "primary"}
                onPress={() => setTab("leaves")}
              />
            </View>
            <View style={{ flex: 1, minWidth: "46%" }}>
              <MetricTile
                label={t("Remarks")}
                value={String(data.remarksCount).padStart(2, "0")}
                tone="primary"
                onPress={() => setTab("remarks")}
              />
            </View>
          </View>

          <SegmentedControl
            value={tab}
            onChange={setTab}
            options={[
              { value: "overview", label: t("Overview") },
              { value: "leaves", label: `Leaves (${data.pendingLeaveRequests.length})` },
              { value: "remarks", label: t("Remarks") },
              { value: "roster", label: "Roster" },
            ]}
          />

          {tab === "overview" ? (
            <View style={{ gap: spacing.sm }}>
              <SectionHeader title={`Homeroom (${data.todayDate})`} />
              {data.homeroomSections.map((h) => {
                const s = h.todaySession;
                return (
                  <View
                    key={`${h.academicClassId}:${h.sectionId ?? "all"}`}
                    style={{
                      backgroundColor: colors.surface,
                      borderColor: colors.border,
                      borderWidth: 1,
                      borderRadius: radius.lg,
                      padding: spacing.md,
                      gap: spacing.sm,
                    }}
                  >
                    <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
                      <AppText variant="sectionTitle">
                        {h.className}
                        {h.sectionName ? ` · ${h.sectionName}` : ""}
                      </AppText>
                      <StatusIndicator
                        label={s ? s.submissionState : "NOT STARTED"}
                        tone={s?.submissionState === "FINALIZED" || s?.submissionState === "SUBMITTED" ? "success" : "warning"}
                        showIcon={false}
                      />
                    </View>
                    <AppText variant="meta" tone="secondary" tabular>
                      {s
                        ? `${s.markedCount}/${s.totalEligible} marked today`
                        : "Attendance not yet started today"}
                    </AppText>
                    {s?.breakdown ? (
                      <AppText variant="micro" tone="secondary" tabular>
                        P: {s.breakdown.presentCount} · A: {s.breakdown.absentCount} · L:{" "}
                        {s.breakdown.lateCount} · HD: {s.breakdown.halfDayCount} · LV:{" "}
                        {s.breakdown.approvedLeaveCount}
                      </AppText>
                    ) : null}
                    <PrimaryButton
                      label={t("Mark Attendance")}
                      compact
                      onPress={() =>
                        router.push({
                          pathname: "/(teacher)/attendance",
                          params: {
                            classId: h.academicClassId,
                            ...(h.sectionId ? { sectionId: h.sectionId } : {}),
                            date: data.todayDate,
                          },
                        })
                      }
                    />
                  </View>
                );
              })}
            </View>
          ) : null}

          {tab === "leaves" ? (
            <View style={{ gap: spacing.sm }}>
              <SectionHeader title="Pending student leave requests" />
              {data.pendingLeaveRequests.length === 0 ? (
                <EmptyState
                  title="No pending leave requests"
                  description="All student leave applications in your homeroom section(s) have been decided."
                />
              ) : (
                data.pendingLeaveRequests.map((req) => (
                  <View
                    key={req.id}
                    style={{
                      backgroundColor: colors.surface,
                      borderColor: colors.border,
                      borderWidth: 1,
                      borderRadius: radius.lg,
                      padding: spacing.md,
                      gap: spacing.xs,
                    }}
                  >
                    <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
                      <AppText variant="bodyMedium">{req.studentName}</AppText>
                      <StatusIndicator label={req.leaveType} tone="neutral" showIcon={false} />
                    </View>
                    <AppText variant="micro" tone="secondary" tabular>
                      {req.startDate} → {req.endDate} ({req.calculatedDays}d) · Step {req.currentStep}/{req.totalSteps}
                    </AppText>
                    {req.reason ? (
                      <AppText variant="meta" tone="secondary">
                        {req.reason}
                      </AppText>
                    ) : null}
                    <View style={{ flexDirection: "row", gap: spacing.xs, marginTop: spacing.xs }}>
                      <View style={{ flex: 1 }}>
                        <PrimaryButton
                          label={t("Approve")}
                          compact
                          loading={decideLeaveMut.isPending}
                          onPress={() => void handleLeaveDecision(req.id, "APPROVE")}
                        />
                      </View>
                      <View style={{ flex: 1 }}>
                        <SecondaryButton
                          label="Changes"
                          compact
                          onPress={() => {
                            setLeavePrompt({ id: req.id, studentName: req.studentName, action: "REQUEST_CHANGES" });
                            setLeaveComment("");
                          }}
                        />
                      </View>
                      <View style={{ flex: 1 }}>
                        <SecondaryButton
                          label={t("Reject")}
                          compact
                          onPress={() => {
                            setLeavePrompt({ id: req.id, studentName: req.studentName, action: "REJECT" });
                            setLeaveComment("");
                          }}
                        />
                      </View>
                    </View>
                  </View>
                ))
              )}
            </View>
          ) : null}

          {tab === "remarks" ? (
            data.examinations.length === 0 || data.students.length === 0 ? (
              <EmptyState
                title="Remarks unavailable"
                description="No active examination or homeroom students found for report card remarks."
              />
            ) : (
              <View style={{ gap: spacing.sm }}>
                <SectionHeader
                  title="Class Teacher Remarks"
                  rightSlot={
                    matchedRemark ? (
                      <StatusIndicator
                        label={matchedRemark.status}
                        tone={matchedRemark.status === "APPROVED" ? "success" : "warning"}
                        showIcon={false}
                      />
                    ) : undefined
                  }
                />
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={{ gap: spacing.xs }}
                >
                  {data.examinations.map((ex) => (
                    <FilterChip
                      key={ex.id}
                      label={ex.name}
                      selected={effectiveExamId === ex.id}
                      onPress={() => setSelectedExamId(ex.id)}
                    />
                  ))}
                </ScrollView>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={{ gap: spacing.xs }}
                >
                  {data.students.map((st) => (
                    <FilterChip
                      key={st.id}
                      label={st.rollNumber ? `${st.rollNumber}. ${st.name}` : st.name}
                      selected={effectiveStudentId === st.id}
                      onPress={() => setSelectedStudentId(st.id)}
                    />
                  ))}
                </ScrollView>
                <TextInputField
                  label={`Remark (${remarkText.length}/1000)`}
                  value={remarkText}
                  onChangeText={setRemarkText}
                  placeholder="Enter report card remark..."
                  multiline
                  maxLength={1000}
                />
                <View style={{ flexDirection: "row", gap: spacing.sm }}>
                  <View style={{ flex: 1 }}>
                    <SecondaryButton
                      label={t("Save Draft")}
                      compact
                      loading={saveRemarkMut.isPending}
                      onPress={() => void handleSaveRemark(false)}
                    />
                  </View>
                  <View style={{ flex: 1 }}>
                    <PrimaryButton
                      label="Publish"
                      compact
                      loading={saveRemarkMut.isPending}
                      onPress={() => void handleSaveRemark(true)}
                    />
                  </View>
                </View>
              </View>
            )
          ) : null}

          {tab === "roster" ? (
            <View style={{ gap: spacing.sm }}>
              <SearchInput
                value={rosterSearch}
                onChangeText={setRosterSearch}
                placeholder="Search homeroom student..."
              />
              <SurfaceGroup>
                {filteredRoster.map((st, idx) => (
                  <ListRow
                    key={st.enrollmentId}
                    title={`${st.rollNumber ? `${st.rollNumber}. ` : ""}${st.name}`}
                    subtitle={
                      st.latestRemark
                        ? `${st.admissionNumber} · "${st.latestRemark}"`
                        : st.admissionNumber
                    }
                    showChevron
                    showDivider={idx < filteredRoster.length - 1}
                    onPress={() => router.push(`/(teacher)/students/${st.id}`)}
                  />
                ))}
              </SurfaceGroup>
            </View>
          ) : null}
        </View>
      )}

      {/* Leave Decision Comment Sheet */}
      <BottomSheet
        visible={Boolean(leavePrompt)}
        title={`${leavePrompt?.action === "REJECT" ? t("Reject") : t("Request Changes")} · ${
          leavePrompt?.studentName ?? ""
        }`}
        onClose={() => setLeavePrompt(null)}
      >
        <TextInputField
          label="Explanation (required)"
          value={leaveComment}
          onChangeText={setLeaveComment}
          placeholder="Enter reason for student and guardian..."
          multiline
          maxLength={400}
        />
        <PrimaryButton
          label="Submit Decision"
          loading={decideLeaveMut.isPending}
          onPress={() =>
            leavePrompt &&
            void handleLeaveDecision(leavePrompt.id, leavePrompt.action, leaveComment)
          }
        />
      </BottomSheet>
    </AppScreen>
  );
}
