import React, { useState } from "react";
import { ScrollView, View } from "react-native";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { buildQueryPath } from "@arclivo/api-client";
import { mobileApi, toConciseErrorMessage } from "@/api/session-client";
import {
  ApiQueryErrorState,
  AppButton,
  AppScreen,
  AppText,
  BottomSheet,
  EmptyState,
  FilterChip,
  ListRow,
  ListSkeleton,
  MetricTile,
  PermissionDeniedState,
  PrimaryButton,
  ScreenHeader,
  SearchInput,
  SectionHeader,
  SelectInput,
  StatusIndicator,
  SurfaceGroup,
  TextInputField,
  Toast,
  useAppTheme,
} from "@/design-system";
import { useAuthStore } from "@/stores/auth.store";

interface RecruitmentOverview {
  requisitionsCount: number;
  openJobPositions: number;
  careerApplicationsTotal: number;
  totalCandidates: number;
  scheduledInterviews: number;
  offersIssuedOrAccepted: number;
  activeOnboardings: number;
  stageCounts?: Record<string, number>;
}
interface RequisitionRow {
  id: string;
  requisition_code?: string;
  position_title?: string;
  vacancies?: number;
  approval_status?: string;
  department_name?: string | null;
}
interface CandidateRow {
  id: string;
  candidate_code?: string;
  full_name?: string;
  email?: string;
  phone?: string;
  stage?: string;
  position_title?: string | null;
  converted_employee_id?: string | null;
}

const STAGES = [
  "ALL",
  "APPLIED",
  "UNDER_REVIEW",
  "SHORTLISTED",
  "INTERVIEW_SCHEDULED",
  "INTERVIEW_COMPLETED",
  "SELECTED",
  "OFFER_PENDING",
  "OFFER_SENT",
  "OFFER_ACCEPTED",
  "ONBOARDING",
  "HIRED",
  "REJECTED",
];

const NEXT_STAGE_MAP: Record<string, string[]> = {
  APPLIED: ["UNDER_REVIEW", "SHORTLISTED", "REJECTED", "WITHDRAWN"],
  UNDER_REVIEW: ["SHORTLISTED", "INTERVIEW_SCHEDULED", "REJECTED", "WITHDRAWN"],
  SHORTLISTED: ["INTERVIEW_SCHEDULED", "SELECTED", "REJECTED", "WITHDRAWN"],
  INTERVIEW_SCHEDULED: ["INTERVIEW_COMPLETED", "SHORTLISTED", "REJECTED", "WITHDRAWN"],
  INTERVIEW_COMPLETED: ["INTERVIEW_SCHEDULED", "SELECTED", "REJECTED", "WITHDRAWN"],
  SELECTED: ["OFFER_PENDING", "OFFER_SENT", "REJECTED", "WITHDRAWN"],
  OFFER_PENDING: ["OFFER_SENT", "REJECTED", "WITHDRAWN"],
  OFFER_SENT: ["OFFER_ACCEPTED", "REJECTED", "WITHDRAWN"],
  OFFER_ACCEPTED: ["ONBOARDING", "HIRED", "WITHDRAWN"],
  ONBOARDING: ["HIRED", "WITHDRAWN"],
  REJECTED: ["UNDER_REVIEW"],
  HIRED: [],
  WITHDRAWN: [],
};

export default function HrRecruitmentScreen() {
  const { spacing } = useAppTheme();
  const qc = useQueryClient();
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const perms = new Set(bootstrap?.capabilities.permissions ?? []);
  const canManage = perms.has("hr.recruitment.manage");

  const [stage, setStage] = useState("ALL");
  const [search, setSearch] = useState("");
  const [activeCandidate, setActiveCandidate] = useState<CandidateRow | null>(null);
  const [nextStage, setNextStage] = useState("");
  const [notes, setNotes] = useState("");
  const [toast, setToast] = useState<{ text: string; tone: "success" | "error" } | null>(null);

  const capsQ = useQuery({
    queryKey: ["hr-recruitment-dashboard"],
    queryFn: ({ signal }) =>
      mobileApi.get<RecruitmentOverview>("/api/v1/school/hr/recruitment/dashboard", { signal }),
  });
  const reqQ = useQuery({
    queryKey: ["hr-recruitment-requisitions"],
    queryFn: ({ signal }) =>
      mobileApi.get<{ items: RequisitionRow[] }>("/api/v1/school/hr/recruitment/requisitions", {
        signal,
      }),
  });
  const candQ = useQuery({
    queryKey: ["hr-recruitment-candidates", stage, search.trim()],
    queryFn: ({ signal }) =>
      mobileApi.get<{ items: CandidateRow[] }>(
        buildQueryPath("/api/v1/school/hr/recruitment/candidates", {
          stage: stage === "ALL" ? undefined : stage,
          search: search.trim() || undefined,
        }),
        { signal },
      ),
  });

  const stageMutation = useMutation({
    mutationFn: () =>
      mobileApi.patch(
        `/api/v1/school/hr/recruitment/candidates/${encodeURIComponent(activeCandidate!.id)}/stage`,
        {
          stage: nextStage,
          internalNotes: notes.trim() || null,
        },
      ),
    onSuccess: () => {
      setActiveCandidate(null);
      setNotes("");
      setToast({ text: "Candidate stage updated.", tone: "success" });
      void qc.invalidateQueries({ queryKey: ["hr-recruitment-candidates"] });
      void qc.invalidateQueries({ queryKey: ["hr-recruitment-dashboard"] });
    },
    onError: (err) => setToast({ text: toConciseErrorMessage(err), tone: "error" }),
  });

  if (candQ.isError) {
    const message = toConciseErrorMessage(candQ.error);
    if (/permission|forbidden|access/i.test(message)) {
      return (
        <AppScreen header={<ScreenHeader title="Recruitment" showBack />}>
          <PermissionDeniedState message={message} />
        </AppScreen>
      );
    }
  }

  const overview = capsQ.data;
  const candidates = candQ.data?.items ?? [];
  const requisitions = reqQ.data?.items ?? [];
  const allowedNext = activeCandidate
    ? (NEXT_STAGE_MAP[activeCandidate.stage ?? "APPLIED"] ?? [])
    : [];

  return (
    <AppScreen
      header={<ScreenHeader title="Recruitment" showBack />}
      refreshing={candQ.isRefetching}
      onRefresh={() => {
        void capsQ.refetch();
        void reqQ.refetch();
        void candQ.refetch();
      }}
    >
      {toast ? (
        <Toast message={toast.text} tone={toast.tone} onDismiss={() => setToast(null)} />
      ) : null}

      {capsQ.isLoading ? (
        <ListSkeleton rows={2} />
      ) : capsQ.isError ? (
        <ApiQueryErrorState error={capsQ.error} onRetry={() => void capsQ.refetch()} />
      ) : overview ? (
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.sm }}>
          <View style={{ width: "48%", flexGrow: 1 }}>
            <MetricTile
              label="Open positions"
              value={overview.openJobPositions}
              hint={`${overview.requisitionsCount} requisitions`}
              tone="accent"
            />
          </View>
          <View style={{ width: "48%", flexGrow: 1 }}>
            <MetricTile
              label="Candidates"
              value={overview.totalCandidates}
              hint={`${overview.scheduledInterviews} interviews`}
              tone="primary"
            />
          </View>
          <View style={{ width: "48%", flexGrow: 1 }}>
            <MetricTile
              label="Offers"
              value={overview.offersIssuedOrAccepted}
              hint={`${overview.activeOnboardings} onboarding`}
              tone="success"
            />
          </View>
        </View>
      ) : null}

      <View style={{ gap: spacing.sm }}>
        <SectionHeader title="Candidate Pipeline" />
        <SearchInput value={search} onChangeText={setSearch} placeholder="Search candidates" />
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ gap: spacing.xs }}
        >
          {STAGES.map((item) => (
            <FilterChip
              key={item}
              label={item.replace(/_/g, " ")}
              selected={stage === item}
              onPress={() => setStage(item)}
            />
          ))}
        </ScrollView>
        {candQ.isLoading ? (
          <ListSkeleton rows={4} />
        ) : candQ.isError ? (
          <ApiQueryErrorState error={candQ.error} onRetry={() => void candQ.refetch()} />
        ) : candidates.length === 0 ? (
          <EmptyState title="No candidates found" />
        ) : (
          <SurfaceGroup>
            {candidates.map((candidate, idx, arr) => {
              const displayStage = candidate.converted_employee_id
                ? "HIRED"
                : (candidate.stage ?? "APPLIED");
              const options = NEXT_STAGE_MAP[displayStage] ?? [];
              const actionable = canManage && !candidate.converted_employee_id && options.length > 0;
              return (
                <ListRow
                  key={candidate.id}
                  title={candidate.full_name ?? "Candidate"}
                  subtitle={[
                    candidate.candidate_code,
                    candidate.position_title ?? "General application",
                    candidate.email ?? candidate.phone,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                  trailing={
                    <View style={{ alignItems: "flex-end", gap: 6 }}>
                      <StatusIndicator
                        label={displayStage.replace(/_/g, " ")}
                        tone={
                          displayStage === "HIRED" || displayStage === "OFFER_ACCEPTED"
                            ? "success"
                            : displayStage === "REJECTED" || displayStage === "WITHDRAWN"
                              ? "error"
                              : "info"
                        }
                        showIcon={false}
                      />
                      {actionable ? (
                        <AppButton
                          label="Advance"
                          compact
                          variant="outline"
                          onPress={() => {
                            setActiveCandidate(candidate);
                            setNextStage(options[0] ?? "");
                            setNotes("");
                          }}
                        />
                      ) : null}
                    </View>
                  }
                  showDivider={idx < arr.length - 1}
                />
              );
            })}
          </SurfaceGroup>
        )}
      </View>

      <View style={{ gap: spacing.sm }}>
        <SectionHeader title="Requisitions" />
        {reqQ.isLoading ? (
          <ListSkeleton rows={2} />
        ) : reqQ.isError ? (
          <ApiQueryErrorState error={reqQ.error} onRetry={() => void reqQ.refetch()} />
        ) : requisitions.length === 0 ? (
          <EmptyState title="No recruitment requisitions" />
        ) : (
          <SurfaceGroup>
            {requisitions.map((req, idx, arr) => (
              <ListRow
                key={req.id}
                title={req.position_title ?? "Position"}
                subtitle={[
                  req.requisition_code,
                  req.department_name,
                  `${req.vacancies ?? 0} vacancies`,
                ]
                  .filter(Boolean)
                  .join(" · ")}
                trailing={
                  <StatusIndicator
                    label={req.approval_status ?? "PENDING"}
                    tone={req.approval_status === "APPROVED" ? "success" : "warning"}
                    showIcon={false}
                  />
                }
                showDivider={idx < arr.length - 1}
              />
            ))}
          </SurfaceGroup>
        )}
      </View>

      <BottomSheet
        visible={Boolean(activeCandidate)}
        title={activeCandidate?.full_name ?? "Update Stage"}
        onClose={() => setActiveCandidate(null)}
      >
        <AppText variant="meta" tone="secondary">
          Current stage: {(activeCandidate?.stage ?? "APPLIED").replace(/_/g, " ")}
        </AppText>
        <SelectInput
          label="Move to Stage"
          value={nextStage}
          options={allowedNext.map((s) => ({ label: s.replace(/_/g, " "), value: s }))}
          onSelect={setNextStage}
        />
        <TextInputField
          label="Internal Review Note (optional)"
          value={notes}
          onChangeText={setNotes}
          placeholder="Interview feedback or decision rationale"
          multiline
          numberOfLines={3}
        />
        <PrimaryButton
          label={stageMutation.isPending ? "Updating..." : "Confirm Stage Change"}
          loading={stageMutation.isPending}
          disabled={!nextStage || stageMutation.isPending}
          onPress={() => stageMutation.mutate()}
        />
      </BottomSheet>
    </AppScreen>
  );
}
