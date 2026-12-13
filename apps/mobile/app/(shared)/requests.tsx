import React, { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { mobileApi } from "@/api/session-client";
import { AppEmptyState, AppErrorState, AppSkeleton } from "@/components/feedback/states";
import { AppButton, AppCard, AppHeader, AppInput, AppScreen } from "@/components/ui/primitives";
import { useAuthStore } from "@/stores/auth.store";
import { useAppTheme } from "@/theme/ThemeProvider";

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
  "GENERAL_SUPPORT",
  "ACADEMIC_ENQUIRY",
  "FEE_ENQUIRY",
  "DOCUMENT_REQUEST",
  "ATTENDANCE_CORRECTION",
  "PROFILE_CORRECTION",
  "TECHNICAL_ISSUE",
] as const;

export default function ServiceRequestsScreen() {
  const queryClient = useQueryClient();
  const { colors, radius } = useAppTheme();
  const epoch = useAuthStore((s) => s.workspaceEpoch);

  const [category, setCategory] = useState<(typeof CATEGORIES)[number]>("GENERAL_SUPPORT");
  const [subject, setSubject] = useState("");
  const [description, setDescription] = useState("");
  const [formError, setFormError] = useState<string | null>(null);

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
      void queryClient.invalidateQueries({ queryKey: ["service-requests"] });
    },
    onError: (err) => setFormError(err instanceof Error ? err.message : "Could not submit request."),
  });

  const list = requestsQuery.data?.serviceRequests ?? requestsQuery.data?.items ?? [];

  return (
    <AppScreen
      refreshing={requestsQuery.isRefetching}
      onRefresh={() => void requestsQuery.refetch()}
      header={<AppHeader title="Support & Service Requests" showBack />}
    >
      <AppCard title="New Request">
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
          {CATEGORIES.map((cat) => {
            const active = cat === category;
            return (
              <Pressable
                key={cat}
                onPress={() => setCategory(cat)}
                style={{
                  borderWidth: 1,
                  borderColor: active ? colors.accent : colors.border,
                  backgroundColor: active ? colors.accentSoft : colors.surfaceMuted,
                  borderRadius: radius.pill,
                  paddingHorizontal: 10,
                  paddingVertical: 6,
                }}
              >
                <Text style={{ fontSize: 11, fontWeight: "600", color: active ? colors.accent : colors.text }}>
                  {cat.replace(/_/g, " ")}
                </Text>
              </Pressable>
            );
          })}
        </View>
        <AppInput label="Subject" value={subject} onChangeText={setSubject} placeholder="Brief summary" />
        <AppInput
          label="Description"
          value={description}
          onChangeText={setDescription}
          placeholder="Describe your request clearly"
          multiline
          numberOfLines={3}
        />
        {formError ? <Text style={{ fontSize: 12, color: colors.danger }}>{formError}</Text> : null}
        <AppButton
          label="Submit Request"
          loading={submitReq.isPending}
          onPress={() => {
            if (!subject.trim() || !description.trim()) {
              setFormError("Enter both a subject and description.");
              return;
            }
            submitReq.mutate();
          }}
        />
      </AppCard>

      {requestsQuery.isLoading ? (
        <AppSkeleton lines={4} height={48} />
      ) : requestsQuery.isError ? (
        <AppErrorState message="Failed to load submitted requests." onRetry={() => void requestsQuery.refetch()} />
      ) : list.length === 0 ? (
        <AppEmptyState title="No requests yet" description="Your submitted support enquiries and correction requests will show here." />
      ) : (
        list.map((req) => (
          <AppCard
            key={req.id}
            title={req.subject}
            subtitle={`${req.category.replace(/_/g, " ")} • ${req.status}`}
          >
            <Text style={{ fontSize: 13, color: colors.textSecondary }}>{req.description}</Text>
          </AppCard>
        ))
      )}
    </AppScreen>
  );
}
