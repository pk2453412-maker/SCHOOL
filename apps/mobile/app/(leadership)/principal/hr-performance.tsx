import React, { useState } from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Award, Plus } from "lucide-react-native";
import { mobileApi, toConciseErrorMessage } from "@/api/session-client";
import { LeadershipContextBar } from "@/components/navigation/LeadershipContextHeader";
import {
  ApiQueryErrorState,
  AppButton,
  BottomSheet,
  EmptyState,
  FilterChip,
  ICON_STROKE_WIDTH,
  ListRow,
  ListSkeleton,
  PermissionDeniedState,
  StatusIndicator,
  TextInputField,
  Toast,
} from "@/design-system";
import { usePrincipalTheme } from "@/features/principal/PrincipalTheme";
import {
  PrincipalHeader,
  PrincipalScreen,
  PrincipalSectionCard,
} from "@/features/principal/PrincipalUi";
import { usePrincipalLocale } from "@/features/principal/principal-locale";
import { getFallbackRouteForUnauthenticated } from "@/navigation/guards";
import { useMobileCapabilities } from "@/permissions/role-capabilities";
import { useAuthStore } from "@/stores/auth.store";

interface PerformanceRow {
  id: string;
  employee_id: string;
  employee_code: string;
  display_name: string;
  review_period_label: string;
  overall_rating: number | string;
  status: string;
  reviewer_comments?: string | null;
  development_plan?: string | null;
}

interface EmpRow {
  id: string;
  display_name?: string;
  fullName?: string;
  employee_code?: string;
}

export default function PrincipalHrPerformanceScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { colors, spacing } = usePrincipalTheme();
  const { t } = usePrincipalLocale();
  const caps = useMobileCapabilities();
  const schoolId = useAuthStore((s) => s.bootstrap?.school.id);
  const epoch = useAuthStore((s) => s.workspaceEpoch);

  const [createOpen, setCreateOpen] = useState(false);
  const [selectedEmpId, setSelectedEmpId] = useState("");
  const [periodLabel, setPeriodLabel] = useState("2025-26 Mid-Year Review");
  const [score, setScore] = useState("4");
  const [comments, setComments] = useState("");
  const [devPlan, setDevPlan] = useState("");
  const [toast, setToast] = useState<{ text: string; tone: "success" | "error" } | null>(null);

  const reviewsQ = useQuery({
    queryKey: ["principal-hr-performance", schoolId, epoch],
    enabled: Boolean(schoolId) && caps.canViewHrPerformance,
    queryFn: ({ signal }) =>
      mobileApi.get<{ items?: PerformanceRow[] }>("/api/v1/school/hr/performance", { signal }),
  });

  const empsQ = useQuery({
    queryKey: ["principal-hr-emps-picker", schoolId, epoch],
    enabled: Boolean(schoolId) && createOpen,
    queryFn: ({ signal }) =>
      mobileApi.get<{ items?: EmpRow[] }>("/api/v1/school/employees?page=0&pageSize=20", { signal }),
  });

  const canReview = caps.permissions.has("hr.performance.review");

  const saveM = useMutation({
    mutationFn: () => {
      if (!selectedEmpId) throw new Error("Select an employee.");
      if (!periodLabel.trim()) throw new Error("Enter review period label.");
      const rating = Math.min(5, Math.max(1, Number(score) || 4));
      return mobileApi.post(`/api/v1/school/employees/${selectedEmpId}/performance`, {
        reviewPeriodLabel: periodLabel.trim(),
        criteriaScores: [{ criterion: "Qualitative Academic & Duty Standards", score: rating, maxScore: 5 }],
        goals: devPlan.trim() ? [devPlan.trim()] : ["Maintain continuous professional growth"],
        reviewerComments: comments.trim() || "Qualitative review recorded.",
        developmentPlan: devPlan.trim() || undefined,
        status: "SUBMITTED",
      });
    },
    onSuccess: () => {
      setCreateOpen(false);
      setComments("");
      setDevPlan("");
      setToast({ text: "Performance review submitted.", tone: "success" });
      void queryClient.invalidateQueries({ queryKey: ["principal-hr-performance"] });
    },
    onError: (err) => setToast({ text: toConciseErrorMessage(err), tone: "error" }),
  });

  if (!caps.canViewHrPerformance) {
    return (
      <PrincipalScreen header={<PrincipalHeader title={t("Performance Reviews")} showBack />}>
        <PermissionDeniedState />
      </PrincipalScreen>
    );
  }

  const items = reviewsQ.data?.items ?? [];

  return (
    <PrincipalScreen
      refreshing={reviewsQ.isRefetching}
      onRefresh={() => void reviewsQ.refetch()}
      header={
        <PrincipalHeader
          title={t("Performance Reviews")}
          subtitle={t("Principal")}
          badgeText={items.length > 0 ? String(items.length) : undefined}
          showBack
        />
      }
    >
      <LeadershipContextBar />
      {toast ? <Toast message={toast.text} tone={toast.tone} onDismiss={() => setToast(null)} /> : null}

      {canReview ? (
        <AppButton
          label="New Performance Review"
          onPress={() => setCreateOpen(true)}
          icon={<Plus size={16} color={colors.primaryForeground} strokeWidth={ICON_STROKE_WIDTH} />}
        />
      ) : null}

      {reviewsQ.isLoading ? (
        <ListSkeleton rows={5} />
      ) : reviewsQ.isError ? (
        <ApiQueryErrorState
          error={reviewsQ.error}
          onRetry={() => void reviewsQ.refetch()}
          onSignIn={() => router.replace(getFallbackRouteForUnauthenticated())}
        />
      ) : items.length === 0 ? (
        <EmptyState title="No performance reviews recorded yet" />
      ) : (
        <PrincipalSectionCard>
          {items.map((r, idx, arr) => (
            <ListRow
              key={r.id}
              title={`${r.display_name} (${r.employee_code})`}
              subtitle={[r.review_period_label, r.reviewer_comments].filter(Boolean).join(" • ")}
              leading={<Award size={16} color={colors.primary} strokeWidth={ICON_STROKE_WIDTH} />}
              trailing={
                <StatusIndicator
                  label={`${r.overall_rating}/5 • ${r.status}`}
                  tone={r.status === "SUBMITTED" || r.status === "FINALIZED" ? "success" : "info"}
                  showIcon={false}
                />
              }
              showChevron
              showDivider={idx < arr.length - 1}
              onPress={() =>
                router.push({ pathname: "/(leadership)/employees/[id]", params: { id: r.employee_id } } as never)
              }
            />
          ))}
        </PrincipalSectionCard>
      )}

      <BottomSheet visible={createOpen} title="Submit Performance Review" onClose={() => setCreateOpen(false)}>
        <View style={{ gap: spacing.md }}>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.xs }}>
            {(empsQ.data?.items ?? []).map((emp) => (
              <FilterChip
                key={emp.id}
                label={emp.display_name ?? emp.fullName ?? emp.employee_code ?? "Staff"}
                selected={selectedEmpId === emp.id}
                onPress={() => setSelectedEmpId(emp.id)}
              />
            ))}
          </View>
          <TextInputField label="Review Period" required value={periodLabel} onChangeText={setPeriodLabel} />
          <TextInputField
            label="Rating (1–5)"
            required
            keyboardType="numeric"
            value={score}
            onChangeText={setScore}
          />
          <TextInputField
            label="Reviewer Comments"
            value={comments}
            onChangeText={setComments}
            placeholder="Qualitative feedback"
          />
          <TextInputField
            label="Development Plan"
            value={devPlan}
            onChangeText={setDevPlan}
            placeholder="Training or mentorship goals"
          />
          <AppButton label={t("Submit")} loading={saveM.isPending} onPress={() => saveM.mutate()} />
        </View>
      </BottomSheet>
    </PrincipalScreen>
  );
}
