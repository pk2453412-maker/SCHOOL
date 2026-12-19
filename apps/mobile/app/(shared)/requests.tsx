import React, { useEffect, useState } from "react";
import { View } from "react-native";
import { useLocalSearchParams } from "expo-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { mobileApi } from "@/api/session-client";
import {
  ApiQueryErrorState,
  AppScreen,
  AppText,
  EmptyState,
  ListRow,
  ListSkeleton,
  PrimaryButton,
  ScreenHeader,
  SectionHeader,
  SelectInput,
  StatusIndicator,
  SurfaceGroup,
  TextInputField,
  Toast,
  useAppTheme,
} from "@/design-system";
import { useAppLocale } from "@/localization/i18n";
import { useAuthStore } from "@/stores/auth.store";

interface ServiceRequestItem {
  id: string;
  category: string;
  subject: string;
  description: string;
  priority: string;
  status: string;
  resolutionNotes?: string | null;
  assignedToName?: string | null;
  createdAt: string;
}

interface ProfileCorrectionItem {
  id: string;
  entityType: string;
  status: string;
  reason: string;
  createdAt: string;
}

function getRequestStatusTone(status: string): "success" | "error" | "warning" | "info" {
  const s = status.toUpperCase();
  if (s === "APPROVED" || s === "COMPLETED" || s === "RESOLVED" || s === "CLOSED") return "success";
  if (s === "REJECTED" || s === "CANCELLED") return "error";
  if (s === "ADDITIONAL_INFORMATION_REQUIRED") return "warning";
  return "info";
}

const CATEGORIES = [
  { label: "General support", value: "GENERAL_SUPPORT" },
  { label: "Academic enquiry", value: "ACADEMIC_ENQUIRY" },
  { label: "Fee enquiry", value: "FEE_ENQUIRY" },
  { label: "Document request", value: "DOCUMENT_REQUEST" },
  { label: "Attendance correction", value: "ATTENDANCE_CORRECTION" },
  { label: "Profile correction", value: "PROFILE_CORRECTION" },
  { label: "Technical issue", value: "TECHNICAL_ISSUE" },
  { label: "Other support", value: "OTHER" },
] as const;

export default function ServiceRequestsScreen() {
  const params = useLocalSearchParams<{ category?: string; subject?: string }>();
  const queryClient = useQueryClient();
  const { colors, spacing } = useAppTheme();
  const { t } = useAppLocale();
  const epoch = useAuthStore((s) => s.workspaceEpoch);

  const [category, setCategory] = useState<string>(params.category ?? "GENERAL_SUPPORT");
  const [subject, setSubject] = useState(params.subject ?? "");
  const [description, setDescription] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    if (params.category) setCategory(params.category);
    if (params.subject) setSubject(params.subject);
  }, [params.category, params.subject]);

  const requestsQuery = useQuery({
    queryKey: ["service-requests", epoch],
    queryFn: () =>
      mobileApi.get<{
        serviceRequests?: ServiceRequestItem[];
        profileRequests?: ProfileCorrectionItem[];
        items?: ServiceRequestItem[];
      }>("/api/v1/school/self-service/requests"),
  });

  const submitReq = useMutation({
    mutationFn: () =>
      mobileApi.post("/api/v1/school/self-service/requests", {
        type: "service_request",
        category,
        subject: subject.trim(),
        description: description.trim(),
        priority: "NORMAL",
      }),
    onSuccess: () => {
      setSubject("");
      setDescription("");
      setFormError(null);
      setToast("Request submitted.");
      void queryClient.invalidateQueries({ queryKey: ["service-requests"] });
    },
    onError: (err) => setFormError(err instanceof Error ? err.message : "Could not submit request."),
  });

  const list = requestsQuery.data?.serviceRequests ?? requestsQuery.data?.items ?? [];
  const profileCorrections = requestsQuery.data?.profileRequests ?? [];

  return (
    <AppScreen
      refreshing={requestsQuery.isRefetching}
      onRefresh={() => void requestsQuery.refetch()}
      header={<ScreenHeader title="Requests" showBack />}
    >
      <Toast message={toast} tone="success" onDismiss={() => setToast(null)} />

      <View style={{ gap: spacing.sm }}>
        <SectionHeader title={t("New Request")} />
        <SurfaceGroup style={{ padding: spacing.lg, gap: spacing.md }}>
          <SelectInput
            label="Category"
            value={category}
            options={CATEGORIES.map((c) => ({ label: c.label, value: c.value }))}
            onSelect={setCategory}
          />
          <TextInputField
            label="Subject"
            required
            value={subject}
            onChangeText={setSubject}
            placeholder="Short summary"
          />
          <TextInputField
            label="Details"
            required
            value={description}
            onChangeText={setDescription}
            placeholder="Describe what needs attention"
            multiline
            numberOfLines={3}
          />
          {formError ? (
            <AppText variant="micro" color={colors.error} accessibilityLiveRegion="polite">
              {formError}
            </AppText>
          ) : null}
          <PrimaryButton
            label={t("Submit")}
            loading={submitReq.isPending}
            onPress={() => {
              if (!subject.trim() || !description.trim()) {
                setFormError("Enter subject and details.");
                return;
              }
              submitReq.mutate();
            }}
          />
        </SurfaceGroup>
      </View>

      <View style={{ gap: spacing.sm }}>
        <SectionHeader title={t("Submitted")} />
        {requestsQuery.isLoading ? (
          <ListSkeleton rows={3} />
        ) : requestsQuery.isError ? (
          <ApiQueryErrorState error={requestsQuery.error} onRetry={() => void requestsQuery.refetch()} />
        ) : list.length === 0 && profileCorrections.length === 0 ? (
          <EmptyState title={t("No requests yet")} />
        ) : (
          <View style={{ gap: spacing.md }}>
            {list.length > 0 ? (
              <SurfaceGroup>
                {list.map((req, idx) => (
                  <ListRow
                    key={req.id}
                    title={req.subject}
                    subtitle={[
                      req.category.replace(/_/g, " "),
                      new Date(req.createdAt).toLocaleDateString(),
                      req.assignedToName ? `Assigned: ${req.assignedToName}` : null,
                      req.resolutionNotes ? `Response: ${req.resolutionNotes}` : null,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                    trailing={
                      <StatusIndicator
                        label={req.status}
                        tone={getRequestStatusTone(req.status)}
                        showIcon={false}
                      />
                    }
                    showDivider={idx < list.length - 1}
                  />
                ))}
              </SurfaceGroup>
            ) : null}
            {profileCorrections.length > 0 ? (
              <View style={{ gap: spacing.xs }}>
                <SectionHeader title={t("Profile corrections")} />
                <SurfaceGroup>
                  {profileCorrections.map((pc, idx) => (
                    <ListRow
                      key={pc.id}
                      title={`${pc.entityType} profile update`}
                      subtitle={`${pc.reason} · ${new Date(pc.createdAt).toLocaleDateString()}`}
                      trailing={
                        <StatusIndicator
                          label={pc.status}
                          tone={getRequestStatusTone(pc.status)}
                          showIcon={false}
                        />
                      }
                      showDivider={idx < profileCorrections.length - 1}
                    />
                  ))}
                </SurfaceGroup>
              </View>
            ) : null}
          </View>
        )}
      </View>
    </AppScreen>
  );
}
