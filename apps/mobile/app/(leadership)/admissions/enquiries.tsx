import React, { useState } from "react";
import { View } from "react-native";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { mobileApi, toConciseErrorMessage } from "@/api/session-client";
import {
  ApiQueryErrorState,
  AppButton,
  AppScreen,
  EmptyState,
  FilterChip,
  ListRow,
  ListSkeleton,
  ScreenHeader,
  StatusIndicator,
  SurfaceGroup,
  Toast,
  useAppTheme,
} from "@/design-system";
import { useAuthStore } from "@/stores/auth.store";

interface EnquiryRow {
  id: string;
  reference_code: string;
  guardian_name: string;
  email?: string | null;
  phone?: string | null;
  interested_class: string;
  message?: string | null;
  status: string;
  follow_up_notes?: string | null;
  created_at?: string;
}

const STATUS_FLOW = ["NEW", "CONTACTED", "FOLLOW_UP", "INTERESTED", "CONVERTED_TO_APPLICATION", "CLOSED"];
const NEXT_STATUS: Record<string, string> = {
  NEW: "CONTACTED",
  CONTACTED: "FOLLOW_UP",
  FOLLOW_UP: "INTERESTED",
  INTERESTED: "CONVERTED_TO_APPLICATION",
};

export default function AdmissionEnquiriesScreen() {
  const { spacing } = useAppTheme();
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const epoch = useAuthStore((s) => s.workspaceEpoch);
  const queryClient = useQueryClient();
  const permissions = new Set(bootstrap?.capabilities.permissions ?? []);
  const canManage = permissions.has("school.admission_enquiries.manage");
  const [filter, setFilter] = useState("ALL");
  const [toast, setToast] = useState<{ text: string; tone: "success" | "error" } | null>(null);

  const q = useQuery({
    queryKey: ["admissions-enquiries", bootstrap?.school.id, epoch],
    queryFn: ({ signal }) => mobileApi.get<EnquiryRow[]>("/api/v1/school/cms/admission-enquiries", { signal }),
  });
  const updateM = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) =>
      mobileApi.patch("/api/v1/school/cms/admission-enquiries", { id, status }),
    onSuccess: () => {
      setToast({ text: "Enquiry follow-up updated.", tone: "success" });
      void queryClient.invalidateQueries({ queryKey: ["admissions-enquiries"] });
    },
    onError: (err) => setToast({ text: toConciseErrorMessage(err), tone: "error" }),
  });

  const rows = (q.data ?? []).filter((row) => filter === "ALL" || row.status === filter);

  return (
    <AppScreen
      header={<ScreenHeader title="Admission enquiries" showBack />}
      refreshing={q.isRefetching}
      onRefresh={() => void q.refetch()}
    >
      {toast ? <Toast message={toast.text} tone={toast.tone} onDismiss={() => setToast(null)} /> : null}
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.xs }}>
        {["ALL", ...STATUS_FLOW].map((status) => (
          <FilterChip key={status} label={status === "ALL" ? "All" : status.replace(/_/g, " ")} selected={filter === status} onPress={() => setFilter(status)} />
        ))}
      </View>
      {q.isLoading ? <ListSkeleton rows={4} /> : q.isError ? (
        <ApiQueryErrorState error={q.error} onRetry={() => void q.refetch()} />
      ) : rows.length === 0 ? <EmptyState title="No admission enquiries" /> : (
        <SurfaceGroup>
          {rows.map((row, idx, arr) => {
            const next = NEXT_STATUS[row.status];
            return (
              <ListRow
                key={row.id}
                title={`${row.guardian_name} · ${row.interested_class}`}
                subtitle={`${row.reference_code} • ${row.phone ?? row.email ?? ""}${row.message ? ` • ${row.message}` : ""}${row.follow_up_notes ? ` • Note: ${row.follow_up_notes}` : ""}`}
                trailing={canManage && next ? (
                  <AppButton
                    label={next === "CONTACTED" ? "Mark contacted" : next === "FOLLOW_UP" ? "Follow up" : next === "INTERESTED" ? "Interested" : "Converted"}
                    compact
                    variant="outline"
                    loading={updateM.isPending}
                    disabled={updateM.isPending}
                    onPress={() => updateM.mutate({ id: row.id, status: next })}
                  />
                ) : <StatusIndicator label={row.status.replace(/_/g, " ")} tone={row.status === "CLOSED" ? "neutral" : row.status === "CONVERTED_TO_APPLICATION" ? "success" : "info"} showIcon={false} />}
                showDivider={idx < arr.length - 1}
              />
            );
          })}
        </SurfaceGroup>
      )}
    </AppScreen>
  );
}
