import React, { useState } from "react";
import { View } from "react-native";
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
  createdAt: string;
}

const CATEGORIES = [
  { label: "General support", value: "GENERAL_SUPPORT" },
  { label: "Academic enquiry", value: "ACADEMIC_ENQUIRY" },
  { label: "Fee enquiry", value: "FEE_ENQUIRY" },
  { label: "Document request", value: "DOCUMENT_REQUEST" },
  { label: "Attendance correction", value: "ATTENDANCE_CORRECTION" },
  { label: "Profile correction", value: "PROFILE_CORRECTION" },
  { label: "Technical issue", value: "TECHNICAL_ISSUE" },
] as const;

export default function ServiceRequestsScreen() {
  const queryClient = useQueryClient();
  const { colors, spacing } = useAppTheme();
  const { t } = useAppLocale();
  const epoch = useAuthStore((s) => s.workspaceEpoch);

  const [category, setCategory] = useState<string>("GENERAL_SUPPORT");
  const [subject, setSubject] = useState("");
  const [description, setDescription] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const requestsQuery = useQuery({
    queryKey: ["service-requests", epoch],
    queryFn: () =>
      mobileApi.get<{ serviceRequests?: ServiceRequestItem[]; items?: ServiceRequestItem[] }>(
        "/api/v1/school/self-service/requests",
      ),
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
        <SectionHeader title="Submitted" />
        {requestsQuery.isLoading ? (
          <ListSkeleton rows={3} />
        ) : requestsQuery.isError ? (
          <ApiQueryErrorState error={requestsQuery.error} onRetry={() => void requestsQuery.refetch()} />
        ) : list.length === 0 ? (
          <EmptyState title="No requests yet" />
        ) : (
          <SurfaceGroup>
            {list.map((req, idx) => (
              <ListRow
                key={req.id}
                title={req.subject}
                subtitle={`${req.category.replace(/_/g, " ")} · ${new Date(req.createdAt).toLocaleDateString()}`}
                trailing={
                  <StatusIndicator
                    label={req.status}
                    tone={req.status === "RESOLVED" || req.status === "CLOSED" ? "success" : "info"}
                    showIcon={false}
                  />
                }
                showDivider={idx < list.length - 1}
              />
            ))}
          </SurfaceGroup>
        )}
      </View>
    </AppScreen>
  );
}
