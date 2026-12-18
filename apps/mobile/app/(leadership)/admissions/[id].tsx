import React, { useState } from "react";
import { View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { mobileApi, toConciseErrorMessage } from "@/api/session-client";
import {
  ApiQueryErrorState,
  AppButton,
  AppHeader,
  AppScreen,
  AppText,
  ConfirmationDialog,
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

interface AdmissionDetailResponse {
  application: {
    id: string;
    reference_number: string;
    student_name: string;
    applying_class: string;
    academic_session: string;
    guardian_name: string;
    guardian_phone: string;
    guardian_email?: string | null;
    address_summary?: string | null;
    preferred_branch_id?: string | null;
    status: string;
    enrollment_converted?: boolean;
  };
  documents: Array<{ id: string; label?: string; filename?: string }>;
  history: Array<{ id: string; from_status: string; to_status: string; created_at?: string }>;
}

export default function AdmissionDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { spacing } = useAppTheme();
  const { t } = useAppLocale();
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const schoolId = bootstrap?.school.id;
  const epoch = useAuthStore((s) => s.workspaceEpoch);
  const caps = useMobileCapabilities();

  const [confirmAction, setConfirmAction] = useState<{
    kind: "REVIEW" | "CONVERT";
    nextStatus?: string;
    label: string;
  } | null>(null);
  const [notice, setNotice] = useState<{ text: string; tone: "success" | "error" } | null>(null);

  const detailQ = useQuery({
    queryKey: ["leadership-admission-detail", schoolId, id, epoch],
    queryFn: () => mobileApi.get<AdmissionDetailResponse>(`/api/v1/school/cms/admission-applications/${id}`),
    enabled: caps.canViewAdmissions && Boolean(id),
  });

  const actionM = useMutation({
    mutationFn: async (target: NonNullable<typeof confirmAction>) => {
      if (target.kind === "CONVERT") {
        const branchId =
          detailQ.data?.application.preferred_branch_id ??
          bootstrap?.branch.currentBranch?.id ??
          bootstrap?.branch.authorizedBranches[0]?.id;
        const sessionId =
          bootstrap?.academicSession.currentSession?.id ??
          bootstrap?.academicSession.availableSessions[0]?.id;
        return mobileApi.post<{ studentId?: string }>(`/api/v1/school/admissions/${id}/convert`, {
          branchId,
          academicSessionId: sessionId,
          intendedClass: detailQ.data?.application.applying_class ?? "Grade 1",
          assignPlacementNow: true,
          autoAssignRollNumber: true,
        });
      }
      return mobileApi.post(`/api/v1/school/cms/admission-applications/${id}/review`, {
        status: target.nextStatus,
      });
    },
    onSuccess: (res, vars) => {
      setConfirmAction(null);
      setNotice({
        text: vars.kind === "CONVERT" ? "Converted application to active student." : "Application status updated.",
        tone: "success",
      });
      void queryClient.invalidateQueries({ queryKey: ["leadership-admission-detail"] });
      void queryClient.invalidateQueries({ queryKey: ["leadership-admissions"] });
      void queryClient.invalidateQueries({ queryKey: ["leadership-tasks-inbox"] });
      if (vars.kind === "CONVERT" && (res as { studentId?: string })?.studentId) {
        router.replace({
          pathname: "/(leadership)/students/[id]",
          params: { id: (res as { studentId: string }).studentId },
        } as never);
      }
    },
    onError: (err) => {
      setConfirmAction(null);
      setNotice({ text: t(toConciseErrorMessage(err, "Action failed.")), tone: "error" });
    },
  });

  if (!caps.canViewAdmissions) {
    return (
      <AppScreen header={<AppHeader title={t("Admissions")} showBack />}>
        <PermissionDeniedState message={t("You don't have access.")} />
      </AppScreen>
    );
  }

  const app = detailQ.data?.application;

  return (
    <AppScreen
      refreshing={detailQ.isRefetching}
      onRefresh={() => void detailQ.refetch()}
      header={<AppHeader title={app?.student_name ?? t("Admissions")} subtitle={app?.reference_number} showBack />}
    >
      {notice ? <Toast message={notice.text} tone={notice.tone} onDismiss={() => setNotice(null)} /> : null}

      {detailQ.isLoading ? (
        <ListSkeleton rows={5} rowHeight={60} />
      ) : detailQ.isError ? (
        <ApiQueryErrorState
          error={detailQ.error}
          onRetry={() => void detailQ.refetch()}
          onSignIn={() => router.replace(getFallbackRouteForUnauthenticated())}
        />
      ) : !app ? (
        <EmptyState title="Application not found" />
      ) : (
        <View style={{ gap: spacing.lg }}>
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
            <AppText variant="sectionTitle">{app.applying_class}</AppText>
            <StatusIndicator
              label={app.enrollment_converted ? "ENROLLED" : app.status.replace(/_/g, " ")}
              tone={
                app.enrollment_converted || app.status === "ACCEPTED_FOR_NEXT_STEP"
                  ? "success"
                  : app.status === "REJECTED"
                    ? "error"
                    : "warning"
              }
            />
          </View>

          <SurfaceGroup>
            <ListRow title="Reference #" trailing={<AppText variant="bodyMedium" tabular>{app.reference_number}</AppText>} />
            <ListRow title="Academic Session" trailing={<AppText variant="bodyMedium">{app.academic_session}</AppText>} />
            <ListRow title="Guardian" trailing={<AppText variant="bodyMedium">{app.guardian_name}</AppText>} />
            <ListRow title="Phone" showDivider={Boolean(app.address_summary)} trailing={<AppText variant="bodyMedium" tabular>{app.guardian_phone}</AppText>} />
            {app.address_summary ? (
              <ListRow title="Address" subtitle={app.address_summary} showDivider={false} />
            ) : null}
          </SurfaceGroup>

          {caps.canReviewAdmissions && !app.enrollment_converted ? (
            <View style={{ gap: spacing.sm }}>
              <SectionHeader title="Workflow Actions" />
              <View style={{ gap: spacing.xs }}>
                {(app.status === "SUBMITTED" || app.status === "UNDER_REVIEW" || app.status === "SHORTLISTED") ? (
                  <AppButton
                    label="Approve for Enrollment"
                    onPress={() =>
                      setConfirmAction({
                        kind: "REVIEW",
                        nextStatus: "ACCEPTED_FOR_NEXT_STEP",
                        label: `Approve application ${app.reference_number}?`,
                      })
                    }
                  />
                ) : null}
                {app.status === "ACCEPTED_FOR_NEXT_STEP" ? (
                  <AppButton
                    label="Convert to Active Student"
                    onPress={() =>
                      setConfirmAction({
                        kind: "CONVERT",
                        label: `Enroll ${app.student_name} into ${app.applying_class}?`,
                      })
                    }
                  />
                ) : null}
                {app.status !== "REJECTED" ? (
                  <AppButton
                    label="Reject Application"
                    variant="danger"
                    onPress={() =>
                      setConfirmAction({
                        kind: "REVIEW",
                        nextStatus: "REJECTED",
                        label: `Reject application ${app.reference_number}?`,
                      })
                    }
                  />
                ) : null}
              </View>
            </View>
          ) : null}

          <View style={{ gap: spacing.sm }}>
            <SectionHeader title="Attached Documents" />
            {(detailQ.data?.documents.length ?? 0) === 0 ? (
              <EmptyState title="No application documents" />
            ) : (
              <SurfaceGroup>
                {detailQ.data!.documents.map((doc, idx, arr) => (
                  <ListRow
                    key={doc.id}
                    title={doc.label ?? "Document"}
                    subtitle={doc.filename}
                    showDivider={idx < arr.length - 1}
                  />
                ))}
              </SurfaceGroup>
            )}
          </View>
        </View>
      )}

      <ConfirmationDialog
        visible={Boolean(confirmAction)}
        title="Confirm Admission Action"
        message={confirmAction?.label ?? ""}
        confirmLabel={t("Continue")}
        cancelLabel={t("Cancel")}
        destructive={confirmAction?.nextStatus === "REJECTED"}
        busy={actionM.isPending}
        onCancel={() => setConfirmAction(null)}
        onConfirm={() => {
          if (confirmAction && !actionM.isPending) {
            actionM.mutate(confirmAction);
          }
        }}
      />
    </AppScreen>
  );
}
