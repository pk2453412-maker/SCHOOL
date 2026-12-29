import React, { useState } from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Award, FileCheck2, FilePlus2, FileText } from "lucide-react-native";
import { MOBILE_ENDPOINTS } from "@arclivo/api-client";
import { mobileApi, toConciseErrorMessage } from "@/api/session-client";
import {
  AppScreen,
  AppText,
  BottomSheet,
  EmptyState,
  ErrorState,
  FilterChip,
  ICON_STROKE_WIDTH,
  ListRow,
  ListSkeleton,
  PrimaryButton,
  ScreenHeader,
  SecondaryButton,
  SectionHeader,
  StatusIndicator,
  SurfaceGroup,
  TextInputField,
  Toast,
  useAppTheme,
} from "@/design-system";
import { useAppLocale } from "@/localization/i18n";
import { studentKeys, useStudentIdCardAndCerts } from "@/features/student/student-queries";

const CERT_TYPES = ["BONAFIDE", "CHARACTER", "ACHIEVEMENT", "PARTICIPATION", "TRANSFER"] as const;

export default function StudentCertificatesScreen() {
  const router = useRouter();
  const qc = useQueryClient();
  const { colors, spacing } = useAppTheme();
  const { t, formatDate } = useAppLocale();

  const [requestOpen, setRequestOpen] = useState(false);
  const [certType, setCertType] = useState<(typeof CERT_TYPES)[number]>("BONAFIDE");
  const [requestError, setRequestError] = useState("");
  const [purpose, setPurpose] = useState("");
  const [toast, setToast] = useState<{ msg: string; tone: "success" | "error" } | null>(null);

  const query = useStudentIdCardAndCerts();
  const certificates = query.data?.certificates ?? [];
  const requests = query.data?.certificateRequests ?? [];

  const submitCertRequest = useMutation({
    mutationFn: () =>
      mobileApi.post(MOBILE_ENDPOINTS.studentRequests, {
        type: "service_request",
        category: "DOCUMENT_REQUEST",
        subject: `Certificate Request: ${certType}`,
        description: purpose.trim(),
        priority: "NORMAL",
      }),
    onSuccess: () => {
      setRequestOpen(false);
      setPurpose("");
      setToast({ msg: t("Certificate request submitted to school office."), tone: "success" });
      void qc.invalidateQueries({ queryKey: studentKeys.idCardAndCerts() });
      void qc.invalidateQueries({ queryKey: ["service-requests"] });
    },
    onError: (err) => {
      setRequestError(toConciseErrorMessage(err));
    },
  });

  return (
    <AppScreen
      refreshing={query.isRefetching}
      onRefresh={() => void query.refetch()}
      header={
        <ScreenHeader
          title={t("Certificates")}
          showBack
          rightAction={
            <SecondaryButton
              compact
              label={t("Request")}
              icon={
                <FilePlus2 size={14} color={colors.textPrimary} strokeWidth={ICON_STROKE_WIDTH} />
              }
              onPress={() => {
                setRequestError("");
                setRequestOpen(true);
              }}
            />
          }
        />
      }
    >
      <Toast
        message={toast?.msg ?? null}
        tone={toast?.tone ?? "info"}
        onDismiss={() => setToast(null)}
      />

      {query.isLoading ? (
        <ListSkeleton rows={4} rowHeight={64} />
      ) : query.isError ? (
        <ErrorState
          title={t("Certificates")}
          message={toConciseErrorMessage(query.error)}
          onRetry={() => void query.refetch()}
        />
      ) : (
        <View style={{ gap: spacing.lg }}>
          <View style={{ gap: spacing.sm }}>
            <SectionHeader title={t("Issued certificates")} />
            {certificates.length === 0 ? (
              <EmptyState
                icon={
                  <Award size={18} color={colors.textSecondary} strokeWidth={ICON_STROKE_WIDTH} />
                }
                title={t("No certificates issued yet")}
                description={t(
                  "Official bonafide, participation, and achievement certificates will appear here.",
                )}
                actionLabel={t("Request Certificate")}
                onAction={() => setRequestOpen(true)}
              />
            ) : (
              <SurfaceGroup>
                {certificates.map((cert, idx) => (
                  <ListRow
                    key={cert.id}
                    title={`${cert.certificateType.replaceAll("_", " ")} · #${cert.certificateNumber}`}
                    subtitle={`${cert.issuedDate ? formatDate(cert.issuedDate) : t("Issued")} · ${cert.signatoryName} (${cert.signatoryTitle})`}
                    leading={
                      <FileCheck2
                        size={17}
                        color={colors.success}
                        strokeWidth={ICON_STROKE_WIDTH}
                      />
                    }
                    trailing={
                      cert.hasPdf ? (
                        <FileText size={16} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />
                      ) : (
                        <StatusIndicator label={cert.status} tone="success" />
                      )
                    }
                    showChevron={cert.hasPdf}
                    showDivider={idx < certificates.length - 1}
                    onPress={
                      cert.hasPdf
                        ? () =>
                            router.push({
                              pathname: "/(shared)/document-viewer",
                              params: {
                                title: `${cert.certificateType} #${cert.certificateNumber}`,
                                path: MOBILE_ENDPOINTS.studentCertificatePdf(cert.id),
                                mimeType: "application/pdf",
                                sensitive: "1",
                              },
                            })
                        : undefined
                    }
                  />
                ))}
              </SurfaceGroup>
            )}
          </View>

          <View style={{ gap: spacing.sm }}>
            <SectionHeader title={t("Certificate requests")} />
            {requests.length === 0 ? (
              <SurfaceGroup style={{ padding: spacing.md }}>
                <AppText variant="meta" tone="secondary">
                  {t(
                    "Official certificates require school administration review and cannot be self-issued.",
                  )}
                </AppText>
              </SurfaceGroup>
            ) : (
              <SurfaceGroup>
                {requests.map((req, idx) => (
                  <ListRow
                    key={req.id}
                    title={req.subject}
                    subtitle={`${req.description}${req.resolutionNotes ? ` · ${req.resolutionNotes}` : ""}`}
                    showDivider={idx < requests.length - 1}
                    trailing={
                      <StatusIndicator
                        label={req.status}
                        tone={
                          req.status === "RESOLVED"
                            ? "success"
                            : req.status === "REJECTED"
                              ? "error"
                              : "warning"
                        }
                      />
                    }
                  />
                ))}
              </SurfaceGroup>
            )}
          </View>
        </View>
      )}

      <BottomSheet
        visible={requestOpen}
        title={t("Request Certificate")}
        onClose={() => {
          if (!submitCertRequest.isPending) setRequestOpen(false);
        }}
      >
        <View style={{ gap: spacing.md }}>
          <AppText variant="meta" tone="secondary">
            {t("Select certificate type")}
          </AppText>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            {CERT_TYPES.map((ct) => (
              <FilterChip
                key={ct}
                label={ct}
                selected={certType === ct}
                onPress={() => {
                  if (!submitCertRequest.isPending) setCertType(ct);
                }}
              />
            ))}
          </View>
          <TextInputField
            label={t("Purpose / Remarks")}
            required
            multiline
            numberOfLines={3}
            maxLength={2000}
            editable={!submitCertRequest.isPending}
            error={requestError}
            value={purpose}
            onChangeText={setPurpose}
            placeholder={t("e.g., Scholarship or passport verification purpose")}
          />
          <PrimaryButton
            label={t("Submit Request")}
            loading={submitCertRequest.isPending}
            onPress={() => {
              if (submitCertRequest.isPending) return;
              setRequestError("");
              if (purpose.trim().length < 5) {
                setRequestError(t("Please describe the purpose (min 5 characters)."));
                return;
              }
              submitCertRequest.mutate();
            }}
          />
        </View>
      </BottomSheet>
    </AppScreen>
  );
}
