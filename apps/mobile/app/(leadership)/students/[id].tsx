import React, { useState } from "react";
import { ScrollView, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowRightLeft, CreditCard, FileText, IndianRupee, Shield, Users } from "lucide-react-native";
import { mobileApi, toConciseErrorMessage } from "@/api/session-client";
import { buildQueryPath } from "@arclivo/api-client";
import {
  ApiQueryErrorState,
  AppButton,
  AppHeader,
  AppScreen,
  AppText,
  Avatar,
  BottomSheet,
  ConfirmationDialog,
  EmptyState,
  FilterChip,
  ICON_STROKE_WIDTH,
  ListRow,
  ListSkeleton,
  PermissionDeniedState,
  SectionHeader,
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

interface StudentProfileResponse {
  student: {
    id: string;
    admission_number?: string;
    preferred_display_name?: string;
    first_name?: string;
    last_name?: string;
    gender?: string | null;
    date_of_birth?: string | null;
    admission_date?: string | null;
    status?: string;
  };
  profile: {
    nationality?: string | null;
    mother_tongue?: string | null;
    blood_group?: string | null;
    medical_alert_summary?: string | null;
    allergies_summary?: string | null;
    dietary_notes?: string | null;
  } | null;
  emergencyContacts?: Array<{
    id: string;
    contact_name: string;
    relationship: string;
    phone: string;
    priority: number;
    is_authorized_pickup?: boolean;
  }>;
  enrollments: Array<{
    id: string;
    branch_id?: string | null;
    branch_name?: string | null;
    session_name?: string | null;
    class_name?: string | null;
    section_name?: string | null;
    roll_number?: string | null;
    status?: string;
  }>;
  guardians: Array<{
    guardian_id: string;
    full_name: string;
    relationship_type: string;
    phone?: string | null;
    email?: string | null;
    is_primary_contact?: boolean;
  }>;
  idCards: Array<{ id: string; card_number?: string; status?: string }>;
  certificates: Array<{ id: string; certificate_type?: string; certificate_number?: string; status?: string }>;
  documents: Array<{ id: string; title?: string; document_type?: string; verification_status?: string }>;
}

interface StudentAttendanceCalendarRes {
  yearMonth: string;
  policyName?: string;
  percentage?: { value?: number | null };
  calendarEntries?: Array<{ id: string; attendanceDate: string; status: string }>;
}

interface StudentLmsAnalyticsRes {
  analytics?: {
    studentCompletion?: { completionPercent?: number; completedLessonsCount?: number; totalLessonsCount?: number };
    cohort?: { submittedCount?: number; gradedCount?: number; pendingGradingCount?: number };
    assignmentCount?: number;
  };
}

const STUDENT_CERT_TYPES = [
  "BONAFIDE",
  "TRANSFER",
  "SCHOOL_LEAVING",
  "CHARACTER",
  "STUDY",
  "ATTENDANCE",
  "ACHIEVEMENT",
  "SPORTS_ACHIEVEMENT",
  "PARTICIPATION",
] as const;

export default function LeadershipStudentDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { colors, spacing } = useAppTheme();
  const { t } = useAdminLocale();
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const schoolId = bootstrap?.school.id;
  const epoch = useAuthStore((s) => s.workspaceEpoch);
  const caps = useMobileCapabilities();
  const perms = new Set(bootstrap?.capabilities.permissions ?? []);
  const canViewLmsProgress =
    perms.has("school.lms.progress.view") || perms.has("school.lms.reports.view");
  const branches = bootstrap?.branch.authorizedBranches ?? [];

  const [notice, setNotice] = useState<{ text: string; tone: "success" | "error" } | null>(null);
  const [certSheetOpen, setCertSheetOpen] = useState(false);
  const [certType, setCertType] = useState<(typeof STUDENT_CERT_TYPES)[number]>("BONAFIDE");
  const [certPurpose, setCertPurpose] = useState("");
  const [transferSheetOpen, setTransferSheetOpen] = useState(false);
  const [transferType, setTransferType] = useState<"INTERNAL_BRANCH" | "EXTERNAL_TRANSFER">("INTERNAL_BRANCH");
  const [toBranchId, setToBranchId] = useState(branches[0]?.id ?? "");
  const [targetClass, setTargetClass] = useState("");
  const [targetSection, setTargetSection] = useState("");
  const [transferReason, setTransferReason] = useState("");
  const [withdrawSheetOpen, setWithdrawSheetOpen] = useState(false);
  const [withdrawOutcome, setWithdrawOutcome] = useState<"WITHDRAWN" | "GRADUATED">("WITHDRAWN");
  const [withdrawReason, setWithdrawReason] = useState("");
  const [confirmWithdraw, setConfirmWithdraw] = useState(false);

  const detailQ = useQuery({
    queryKey: ["leadership-student-detail", schoolId, id, epoch],
    queryFn: () => mobileApi.get<StudentProfileResponse>(`/api/v1/school/students/${id}`),
    enabled: caps.canViewStudents && Boolean(id),
  });

  const attCalQ = useQuery({
    queryKey: ["leadership-student-att-cal", schoolId, id, epoch],
    queryFn: ({ signal }) =>
      mobileApi.get<StudentAttendanceCalendarRes>(
        `/api/v1/school/attendance/students/${id}/calendar`,
        { signal },
      ),
    enabled: caps.canViewStudents && caps.canViewAttendance && Boolean(id),
  });

  const lmsQ = useQuery({
    queryKey: ["leadership-student-lms", schoolId, id, epoch],
    queryFn: ({ signal }) =>
      mobileApi.get<StudentLmsAnalyticsRes>(
        buildQueryPath("/api/v1/school/lms/analytics", { studentId: id }),
        { signal },
      ),
    enabled: caps.canViewStudents && canViewLmsProgress && Boolean(id),
  });

  const refreshProfile = () => {
    void queryClient.invalidateQueries({ queryKey: ["leadership-student-detail", schoolId, id] });
    void queryClient.invalidateQueries({ queryKey: ["admin-students-directory"] });
  };

  const idCardM = useMutation({
    mutationFn: () =>
      mobileApi.post(`/api/v1/school/students/${id}/id-card`, {
        academicSessionId: bootstrap?.academicSession.currentSession?.id ?? null,
        orientation: "PORTRAIT",
      }),
    onSuccess: () => {
      setNotice({ text: "Student ID card generated.", tone: "success" });
      refreshProfile();
    },
    onError: (err) => setNotice({ text: t(toConciseErrorMessage(err, "Could not generate ID card.")), tone: "error" }),
  });

  const certM = useMutation({
    mutationFn: () =>
      mobileApi.post(`/api/v1/school/students/${id}/certificates`, {
        certificateType: certType,
        academicSessionId: bootstrap?.academicSession.currentSession?.id ?? null,
        signatoryTitle: "Principal",
        purpose: certPurpose.trim() || null,
      }),
    onSuccess: () => {
      setCertSheetOpen(false);
      setCertPurpose("");
      setNotice({ text: "Certificate drafted and queued for approval.", tone: "success" });
      refreshProfile();
    },
    onError: (err) => setNotice({ text: t(toConciseErrorMessage(err, "Could not draft certificate.")), tone: "error" }),
  });

  const transferM = useMutation({
    mutationFn: () =>
      mobileApi.post(`/api/v1/school/students/${id}/transfer`, {
        transferType,
        effectiveDate: new Date().toISOString().slice(0, 10),
        reason: transferReason.trim(),
        toBranchId: transferType === "INTERNAL_BRANCH" ? toBranchId || null : null,
        targetClassName: targetClass.trim() || null,
        targetSectionName: targetSection.trim() || null,
        issueTransferCertificate: transferType === "EXTERNAL_TRANSFER",
      }),
    onSuccess: () => {
      setTransferSheetOpen(false);
      setTransferReason("");
      setNotice({ text: "Student transfer recorded.", tone: "success" });
      refreshProfile();
    },
    onError: (err) => setNotice({ text: t(toConciseErrorMessage(err, "Transfer failed.")), tone: "error" }),
  });

  const withdrawM = useMutation({
    mutationFn: () =>
      mobileApi.post(`/api/v1/school/students/${id}/withdraw`, {
        outcome: withdrawOutcome,
        effectiveDate: new Date().toISOString().slice(0, 10),
        reason: withdrawReason.trim(),
        revokeAccountAccess: true,
      }),
    onSuccess: () => {
      setConfirmWithdraw(false);
      setWithdrawSheetOpen(false);
      setWithdrawReason("");
      setNotice({ text: `Student marked ${withdrawOutcome.toLowerCase()}.`, tone: "success" });
      refreshProfile();
    },
    onError: (err) => {
      setConfirmWithdraw(false);
      setNotice({ text: t(toConciseErrorMessage(err, "Status update failed.")), tone: "error" });
    },
  });

  if (!caps.canViewStudents) {
    return (
      <AppScreen header={<AppHeader title={t("Student Profile")} showBack />}>
        <PermissionDeniedState message={t("You don't have access.")} />
      </AppScreen>
    );
  }

  const d = detailQ.data;
  const studentName =
    d?.student.preferred_display_name ??
    ([d?.student.first_name, d?.student.last_name].filter(Boolean).join(" ") || "Student");
  const activeEnrollment = d?.enrollments?.[0];
  const isActive = d?.student.status === "ACTIVE";

  return (
    <AppScreen
      refreshing={detailQ.isRefetching}
      onRefresh={() => void detailQ.refetch()}
      header={<AppHeader title={t("Student Profile")} showBack />}
    >
      {notice ? <Toast message={notice.text} tone={notice.tone} onDismiss={() => setNotice(null)} /> : null}

      {detailQ.isLoading ? (
        <ListSkeleton rows={6} rowHeight={60} />
      ) : detailQ.isError ? (
        <ApiQueryErrorState
          error={detailQ.error}
          onRetry={() => void detailQ.refetch()}
          onSignIn={() => router.replace(getFallbackRouteForUnauthenticated())}
        />
      ) : !d ? (
        <EmptyState title={t("No students found.")} />
      ) : (
        <View style={{ gap: spacing.lg }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.md }}>
            <Avatar name={studentName} size={52} />
            <View style={{ flex: 1, minWidth: 0, gap: 4 }}>
              <AppText variant="screenTitle" numberOfLines={2}>
                {studentName}
              </AppText>
              <AppText variant="micro" tone="secondary" tabular>
                {[d.student.admission_number, activeEnrollment?.class_name, activeEnrollment?.section_name]
                  .filter(Boolean)
                  .join(" • ")}
              </AppText>
            </View>
            <StatusIndicator
              label={d.student.status ?? "ACTIVE"}
              tone={isActive ? "success" : "neutral"}
            />
          </View>

          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.xs }}>
            {caps.canViewFinanceDashboard ? (
              <AppButton
                label="Fee Ledger"
                variant="outline"
                compact
                icon={<IndianRupee size={15} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                onPress={() =>
                  router.push({ pathname: "/(leadership)/finance/ledger/[studentId]", params: { studentId: d.student.id } } as never)
                }
              />
            ) : null}
            {caps.canGenerateDocuments ? (
              <>
                <AppButton
                  label={t("Generate ID Card")}
                  variant="outline"
                  compact
                  loading={idCardM.isPending}
                  disabled={idCardM.isPending}
                  icon={<CreditCard size={15} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                  onPress={() => idCardM.mutate()}
                />
                <AppButton
                  label={t("Issue Certificate")}
                  variant="outline"
                  compact
                  icon={<FileText size={15} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                  onPress={() => setCertSheetOpen(true)}
                />
              </>
            ) : null}
            {isActive && caps.canCreateStudents ? (
              <>
                <AppButton
                  label={t("Transfer Student")}
                  variant="outline"
                  compact
                  icon={<ArrowRightLeft size={15} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                  onPress={() => {
                    setTargetClass(activeEnrollment?.class_name ?? "");
                    setTargetSection(activeEnrollment?.section_name ?? "");
                    setTransferSheetOpen(true);
                  }}
                />
                <AppButton
                  label={t("Withdraw Student")}
                  variant="danger"
                  compact
                  onPress={() => setWithdrawSheetOpen(true)}
                />
              </>
            ) : null}
          </View>

          <View style={{ gap: spacing.sm }}>
            <SectionHeader title="Academic Enrollment" />
            <SurfaceGroup>
              <ListRow
                title="Class & Section"
                trailing={
                  <AppText variant="bodyMedium">
                    {[activeEnrollment?.class_name, activeEnrollment?.section_name].filter(Boolean).join(" - ") || "Unplaced"}
                  </AppText>
                }
              />
              <ListRow
                title="Roll Number"
                trailing={<AppText variant="bodyMedium" tabular>{activeEnrollment?.roll_number ?? "—"}</AppText>}
              />
              <ListRow
                title="Branch"
                trailing={<AppText variant="bodyMedium">{activeEnrollment?.branch_name ?? "—"}</AppText>}
              />
              <ListRow
                title="Admission Date"
                showDivider={false}
                trailing={<AppText variant="bodyMedium" tabular>{d.student.admission_date ?? "—"}</AppText>}
              />
            </SurfaceGroup>
          </View>

          <View style={{ gap: spacing.sm }}>
            <SectionHeader title="Personal Information" />
            <SurfaceGroup>
              <ListRow title="Gender" trailing={<AppText variant="bodyMedium">{d.student.gender ?? "—"}</AppText>} />
              <ListRow title="Date of Birth" trailing={<AppText variant="bodyMedium" tabular>{d.student.date_of_birth ?? "—"}</AppText>} />
              <ListRow
                title="Blood Group"
                showDivider={Boolean(
                  d.profile?.medical_alert_summary || d.profile?.allergies_summary || d.profile?.dietary_notes,
                )}
                trailing={<AppText variant="bodyMedium">{d.profile?.blood_group ?? "—"}</AppText>}
              />
              {d.profile?.medical_alert_summary ? (
                <ListRow
                  title="Medical Alert"
                  subtitle={d.profile.medical_alert_summary}
                  trailing={<StatusIndicator label="ALERT" tone="error" showIcon={false} />}
                  showDivider={Boolean(d.profile?.allergies_summary || d.profile?.dietary_notes)}
                />
              ) : null}
              {d.profile?.allergies_summary ? (
                <ListRow
                  title="Allergies"
                  subtitle={d.profile.allergies_summary}
                  trailing={<StatusIndicator label="ALLERGY" tone="warning" showIcon={false} />}
                  showDivider={Boolean(d.profile?.dietary_notes)}
                />
              ) : null}
              {d.profile?.dietary_notes ? (
                <ListRow
                  title="Dietary Notes"
                  subtitle={d.profile.dietary_notes}
                  showDivider={false}
                />
              ) : null}
            </SurfaceGroup>
          </View>

          {(d.emergencyContacts ?? []).length > 0 ? (
            <View style={{ gap: spacing.sm }}>
              <SectionHeader title="Emergency Contacts" />
              <SurfaceGroup>
                {(d.emergencyContacts ?? []).map((ec, idx, arr) => (
                  <ListRow
                    key={ec.id}
                    title={`${ec.contact_name} (${ec.relationship})`}
                    subtitle={`Priority ${ec.priority} • ${ec.phone}`}
                    showDivider={idx < arr.length - 1}
                  />
                ))}
              </SurfaceGroup>
            </View>
          ) : null}

          {caps.canViewAttendance ? (
            <View style={{ gap: spacing.sm }}>
              <SectionHeader title="Attendance Summary" />
              {attCalQ.isError ? (
                <ApiQueryErrorState error={attCalQ.error} onRetry={() => void attCalQ.refetch()} />
              ) : (
                <SurfaceGroup>
                  <ListRow
                    title={`Month (${attCalQ.data?.yearMonth ?? "Current"})`}
                    subtitle={attCalQ.data?.policyName}
                    trailing={
                      <StatusIndicator
                        label={
                          typeof attCalQ.data?.percentage?.value === "number"
                            ? `${Math.round(attCalQ.data.percentage.value)}%`
                            : "—"
                        }
                        tone={
                          typeof attCalQ.data?.percentage?.value === "number" &&
                          attCalQ.data.percentage.value < 75
                            ? "warning"
                            : "success"
                        }
                        showIcon={false}
                      />
                    }
                    showDivider={(attCalQ.data?.calendarEntries?.length ?? 0) > 0}
                  />
                  {(attCalQ.data?.calendarEntries ?? []).slice(-3).map((entry, idx, arr) => (
                    <ListRow
                      key={entry.id}
                      title={entry.attendanceDate}
                      trailing={<StatusIndicator label={entry.status} tone={entry.status === "PRESENT" ? "success" : "warning"} showIcon={false} />}
                      showDivider={idx < arr.length - 1}
                    />
                  ))}
                </SurfaceGroup>
              )}
            </View>
          ) : null}

          {canViewLmsProgress && lmsQ.data?.analytics ? (
            <View style={{ gap: spacing.sm }}>
              <SectionHeader title="Academic & LMS Progress" />
              <SurfaceGroup>
                <ListRow
                  title="Lesson Completion"
                  trailing={
                    <StatusIndicator
                      label={`${Math.round(lmsQ.data.analytics.studentCompletion?.completionPercent ?? 0)}%`}
                      tone="accent"
                      showIcon={false}
                    />
                  }
                />
                <ListRow
                  title="Assignments Submitted / Graded"
                  trailing={
                    <AppText variant="bodyMedium" tabular>
                      {lmsQ.data.analytics.cohort?.submittedCount ?? 0} / {lmsQ.data.analytics.cohort?.gradedCount ?? 0}
                    </AppText>
                  }
                  showDivider={false}
                />
              </SurfaceGroup>
            </View>
          ) : null}

          {caps.canViewGuardians ? (
            <View style={{ gap: spacing.sm }}>
              <SectionHeader title={t("Guardians")} />
              {d.guardians.length === 0 ? (
                <EmptyState title="No guardians linked" />
              ) : (
                <SurfaceGroup>
                  {d.guardians.map((g, idx, arr) => (
                    <ListRow
                      key={g.guardian_id}
                      title={g.full_name}
                      subtitle={[g.relationship_type, g.phone].filter(Boolean).join(" • ")}
                      leading={<Users size={16} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                      trailing={
                        g.is_primary_contact ? <StatusIndicator label="PRIMARY" tone="success" /> : undefined
                      }
                      showDivider={idx < arr.length - 1}
                    />
                  ))}
                </SurfaceGroup>
              )}
            </View>
          ) : null}

          <View style={{ gap: spacing.sm }}>
            <SectionHeader title={t("Documents")} />
            {d.documents.length === 0 && d.idCards.length === 0 && d.certificates.length === 0 ? (
              <EmptyState title="No documents uploaded" />
            ) : (
              <SurfaceGroup>
                {d.idCards.map((c) => (
                  <ListRow
                    key={c.id}
                    title={`ID Card ${c.card_number ?? ""}`}
                    leading={<Shield size={16} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                    trailing={<StatusIndicator label={c.status ?? "ISSUED"} tone="success" />}
                  />
                ))}
                {d.certificates.map((cert) => (
                  <ListRow
                    key={cert.id}
                    title={cert.certificate_type ?? "Certificate"}
                    subtitle={cert.certificate_number}
                    leading={<FileText size={16} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                    trailing={<StatusIndicator label={cert.status ?? "DRAFT"} tone="neutral" />}
                  />
                ))}
                {d.documents.map((doc, idx, arr) => (
                  <ListRow
                    key={doc.id}
                    title={doc.title ?? doc.document_type ?? "Document"}
                    subtitle={doc.verification_status ?? doc.document_type}
                    leading={<FileText size={16} color={colors.textSecondary} strokeWidth={ICON_STROKE_WIDTH} />}
                    showDivider={idx < arr.length - 1}
                  />
                ))}
              </SurfaceGroup>
            )}
          </View>
        </View>
      )}

      {/* Certificate Draft Sheet */}
      <BottomSheet visible={certSheetOpen} title={t("Issue Certificate")} onClose={() => setCertSheetOpen(false)}>
        <View style={{ gap: spacing.md }}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.xs }}>
            {STUDENT_CERT_TYPES.map((ct) => (
              <FilterChip key={ct} label={ct.replace(/_/g, " ")} selected={certType === ct} onPress={() => setCertType(ct)} />
            ))}
          </ScrollView>
          <TextInputField label="Purpose (optional)" value={certPurpose} onChangeText={setCertPurpose} placeholder="e.g. Passport verification" />
          <AppButton
            label={t("Submit")}
            loading={certM.isPending}
            disabled={certM.isPending}
            onPress={() => certM.mutate()}
          />
        </View>
      </BottomSheet>

      {/* Transfer Sheet */}
      <BottomSheet visible={transferSheetOpen} title={t("Transfer Student")} onClose={() => setTransferSheetOpen(false)}>
        <View style={{ gap: spacing.md }}>
          <View style={{ flexDirection: "row", gap: spacing.xs }}>
            <FilterChip label="Branch Transfer" selected={transferType === "INTERNAL_BRANCH"} onPress={() => setTransferType("INTERNAL_BRANCH")} />
            <FilterChip label="External Transfer" selected={transferType === "EXTERNAL_TRANSFER"} onPress={() => setTransferType("EXTERNAL_TRANSFER")} />
          </View>
          {transferType === "INTERNAL_BRANCH" && branches.length > 0 ? (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.xs }}>
              {branches.map((br) => (
                <FilterChip key={br.id} label={br.name} selected={toBranchId === br.id} onPress={() => setToBranchId(br.id)} />
              ))}
            </ScrollView>
          ) : null}
          <TextInputField label="Target Class" value={targetClass} onChangeText={setTargetClass} placeholder="e.g. Grade 8" />
          <TextInputField label="Target Section" value={targetSection} onChangeText={setTargetSection} placeholder="e.g. B" />
          <TextInputField label="Reason *" value={transferReason} onChangeText={setTransferReason} placeholder="Parent relocation / campus switch" multiline />
          <AppButton
            label={t("Confirm")}
            loading={transferM.isPending}
            disabled={transferM.isPending || transferReason.trim().length < 3}
            onPress={() => transferM.mutate()}
          />
        </View>
      </BottomSheet>

      {/* Withdraw / Graduate Sheet */}
      <BottomSheet visible={withdrawSheetOpen} title={t("Withdraw Student")} onClose={() => setWithdrawSheetOpen(false)}>
        <View style={{ gap: spacing.md }}>
          <View style={{ flexDirection: "row", gap: spacing.xs }}>
            <FilterChip label="Withdraw" selected={withdrawOutcome === "WITHDRAWN"} onPress={() => setWithdrawOutcome("WITHDRAWN")} />
            <FilterChip label="Graduate" selected={withdrawOutcome === "GRADUATED"} onPress={() => setWithdrawOutcome("GRADUATED")} />
          </View>
          <TextInputField label="Reason *" value={withdrawReason} onChangeText={setWithdrawReason} placeholder="Minimum 3 characters" multiline />
          <AppButton
            label={t("Continue")}
            variant="danger"
            disabled={withdrawReason.trim().length < 3}
            onPress={() => setConfirmWithdraw(true)}
          />
        </View>
      </BottomSheet>

      <ConfirmationDialog
        visible={confirmWithdraw}
        title={`Confirm ${withdrawOutcome}`}
        message={`Mark ${studentName} as ${withdrawOutcome}? Historical records are preserved; account access will be revoked.`}
        confirmLabel={t("Confirm")}
        cancelLabel={t("Cancel")}
        destructive
        busy={withdrawM.isPending}
        onCancel={() => setConfirmWithdraw(false)}
        onConfirm={() => withdrawM.mutate()}
      />
    </AppScreen>
  );
}
