import React from "react";
import { View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { CreditCard, FileText, IndianRupee, Shield, Users } from "lucide-react-native";
import { mobileApi } from "@/api/session-client";
import {
  ApiQueryErrorState,
  AppButton,
  AppHeader,
  AppScreen,
  AppText,
  Avatar,
  EmptyState,
  ICON_STROKE_WIDTH,
  ListRow,
  ListSkeleton,
  PermissionDeniedState,
  SectionHeader,
  StatusIndicator,
  SurfaceGroup,
  useAppTheme,
} from "@/design-system";
import { useAppLocale } from "@/localization/i18n";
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
  } | null;
  enrollments: Array<{
    id: string;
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

export default function LeadershipStudentDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { colors, spacing } = useAppTheme();
  const { t } = useAppLocale();
  const schoolId = useAuthStore((s) => s.bootstrap?.school.id);
  const epoch = useAuthStore((s) => s.workspaceEpoch);
  const caps = useMobileCapabilities();

  const detailQ = useQuery({
    queryKey: ["leadership-student-detail", schoolId, id, epoch],
    queryFn: () => mobileApi.get<StudentProfileResponse>(`/api/v1/school/students/${id}`),
    enabled: caps.canViewStudents && Boolean(id),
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

  return (
    <AppScreen
      refreshing={detailQ.isRefetching}
      onRefresh={() => void detailQ.refetch()}
      header={<AppHeader title={t("Student Profile")} showBack />}
    >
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
              tone={d.student.status === "ACTIVE" ? "success" : "neutral"}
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
              <AppButton
                label={t("ID Cards & Certificates")}
                variant="outline"
                compact
                icon={<CreditCard size={15} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                onPress={() => router.push("/(leadership)/documents" as never)}
              />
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
              <ListRow
                title="Gender"
                trailing={<AppText variant="bodyMedium">{d.student.gender ?? "—"}</AppText>}
              />
              <ListRow
                title="Date of Birth"
                trailing={<AppText variant="bodyMedium" tabular>{d.student.date_of_birth ?? "—"}</AppText>}
              />
              <ListRow
                title="Blood Group"
                showDivider={false}
                trailing={<AppText variant="bodyMedium">{d.profile?.blood_group ?? "—"}</AppText>}
              />
            </SurfaceGroup>
          </View>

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
                    subtitle={doc.document_type}
                    leading={<FileText size={16} color={colors.textSecondary} strokeWidth={ICON_STROKE_WIDTH} />}
                    showDivider={idx < arr.length - 1}
                  />
                ))}
              </SurfaceGroup>
            )}
          </View>
        </View>
      )}
    </AppScreen>
  );
}
