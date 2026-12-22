import React from "react";
import { View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { BookOpen, FileText, Shield } from "lucide-react-native";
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

interface EmployeeProfileResponse {
  employee: {
    id: string;
    employee_code?: string;
    display_name?: string;
    category_key?: string;
    department_name?: string | null;
    designation_name?: string | null;
    branch_name?: string | null;
    is_teacher?: boolean;
    status?: string;
    work_email?: string | null;
    work_phone?: string | null;
  };
  employmentRecords: Array<{
    id: string;
    employment_type?: string;
    joining_date?: string | null;
    status?: string;
  }>;
  teacherAssignments: Array<{
    id: string;
    class_name?: string;
    section_name?: string | null;
    subject_name?: string;
  }>;
  compensations?: Array<{ id: string; effective_from?: string; gross_salary_minor?: string | number }> | null;
  bankDetails?: { bank_name?: string; masked_account_number?: string } | null;
  idCards: Array<{ id: string; card_number?: string; status?: string }>;
  certificates: Array<{ id: string; certificate_type?: string; certificate_number?: string; status?: string }>;
}

export default function LeadershipEmployeeDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { colors, spacing } = useAppTheme();
  const { t } = useAppLocale();
  const schoolId = useAuthStore((s) => s.bootstrap?.school.id);
  const epoch = useAuthStore((s) => s.workspaceEpoch);
  const permissions = useAuthStore((s) => s.bootstrap?.capabilities.permissions ?? []);
  const permSet = new Set(permissions);
  const canManageHr =
    permSet.has("hr.view") ||
    permSet.has("hr.reports.view") ||
    permSet.has("employees.manage") ||
    permSet.has("hr.lifecycle.manage");
  const caps = useMobileCapabilities();

  const detailQ = useQuery({
    queryKey: ["leadership-employee-detail", schoolId, id, epoch],
    queryFn: () => mobileApi.get<EmployeeProfileResponse>(`/api/v1/school/employees/${id}`),
    enabled: caps.canViewEmployees && Boolean(id),
  });

  if (!caps.canViewEmployees) {
    return (
      <AppScreen header={<AppHeader title={t("Staff Profile")} showBack />}>
        <PermissionDeniedState message={t("You don't have access.")} />
      </AppScreen>
    );
  }

  const d = detailQ.data;
  const emp = d?.employee;

  return (
    <AppScreen
      refreshing={detailQ.isRefetching}
      onRefresh={() => void detailQ.refetch()}
      header={<AppHeader title={t("Staff Profile")} showBack />}
    >
      {detailQ.isLoading ? (
        <ListSkeleton rows={6} rowHeight={60} />
      ) : detailQ.isError ? (
        <ApiQueryErrorState
          error={detailQ.error}
          onRetry={() => void detailQ.refetch()}
          onSignIn={() => router.replace(getFallbackRouteForUnauthenticated())}
        />
      ) : !emp ? (
        <EmptyState title={t("No employees found.")} />
      ) : (
        <View style={{ gap: spacing.lg }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.md }}>
            <Avatar name={emp.display_name ?? "Employee"} size={52} />
            <View style={{ flex: 1, minWidth: 0, gap: 4 }}>
              <AppText variant="screenTitle" numberOfLines={2}>
                {emp.display_name ?? "Employee"}
              </AppText>
              <AppText variant="micro" tone="secondary" tabular>
                {[emp.employee_code, emp.designation_name ?? (emp.is_teacher ? "Teacher" : emp.category_key)]
                  .filter(Boolean)
                  .join(" • ")}
              </AppText>
            </View>
            <StatusIndicator
              label={emp.status ?? "ACTIVE"}
              tone={emp.status === "ACTIVE" ? "success" : "neutral"}
            />
          </View>

          <View style={{ gap: spacing.sm }}>
            <SectionHeader title="Employment Details" />
            <SurfaceGroup>
              <ListRow title="Employee Code" trailing={<AppText variant="bodyMedium" tabular>{emp.employee_code ?? "—"}</AppText>} />
              <ListRow title="Department" trailing={<AppText variant="bodyMedium">{emp.department_name ?? "General"}</AppText>} />
              <ListRow title="Branch" trailing={<AppText variant="bodyMedium">{emp.branch_name ?? "Main"}</AppText>} />
              <ListRow
                title="Joining Date"
                showDivider={false}
                trailing={
                  <AppText variant="bodyMedium" tabular>
                    {d.employmentRecords?.[0]?.joining_date ?? "—"}
                  </AppText>
                }
              />
            </SurfaceGroup>
          </View>

          {emp.is_teacher && d.teacherAssignments.length > 0 ? (
            <View style={{ gap: spacing.sm }}>
              <SectionHeader title="Teaching Assignments" />
              <SurfaceGroup>
                {d.teacherAssignments.map((a, idx, arr) => (
                  <ListRow
                    key={a.id}
                    title={[a.class_name, a.section_name].filter(Boolean).join(" - ")}
                    subtitle={a.subject_name}
                    leading={<BookOpen size={16} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                    showDivider={idx < arr.length - 1}
                  />
                ))}
              </SurfaceGroup>
            </View>
          ) : null}

          {caps.canViewEmployeeSensitive && (d.compensations || d.bankDetails) ? (
            <View style={{ gap: spacing.sm }}>
              <SectionHeader title="HR & Compensation (Restricted)" />
              <SurfaceGroup>
                <ListRow
                  title="Payroll Compensation"
                  trailing={
                    <AppText variant="bodyMedium">
                      {Array.isArray(d.compensations) ? `${d.compensations.length} structure(s)` : "Restricted"}
                    </AppText>
                  }
                />
                <ListRow
                  title="Bank Account"
                  showDivider={false}
                  trailing={
                    <AppText variant="bodyMedium" tabular>
                      {d.bankDetails?.masked_account_number ?? d.bankDetails?.bank_name ?? "On file"}
                    </AppText>
                  }
                />
              </SurfaceGroup>
            </View>
          ) : null}

          <View style={{ gap: spacing.sm }}>
            <SectionHeader title={t("Documents")} />
            {canManageHr ? (
              <View style={{ flexDirection: "row", gap: spacing.sm }}>
                <View style={{ flex: 1 }}>
                  <AppButton
                    label="Issue ID / Cert"
                    compact
                    variant="outline"
                    onPress={() =>
                      router.push({
                        pathname: "/(hr)/document-issue",
                        params: { employeeId: emp.id },
                      } as never)
                    }
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <AppButton
                    label="Transfer / Exit"
                    compact
                    variant="outline"
                    onPress={() =>
                      router.push({
                        pathname: "/(hr)/lifecycle",
                        params: { employeeId: emp.id },
                      } as never)
                    }
                  />
                </View>
              </View>
            ) : null}
            {d.idCards.length === 0 && d.certificates.length === 0 ? (
              <EmptyState title="No ID cards or certificates issued" />
            ) : (
              <SurfaceGroup>
                {d.idCards.map((c) => (
                  <ListRow
                    key={c.id}
                    title={`Staff ID Card ${c.card_number ?? ""}`}
                    leading={<Shield size={16} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                    trailing={<StatusIndicator label={c.status ?? "ISSUED"} tone="success" />}
                  />
                ))}
                {d.certificates.map((cert, idx, arr) => (
                  <ListRow
                    key={cert.id}
                    title={cert.certificate_type ?? "Certificate"}
                    subtitle={cert.certificate_number}
                    leading={<FileText size={16} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                    trailing={<StatusIndicator label={cert.status ?? "ISSUED"} tone="neutral" />}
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
