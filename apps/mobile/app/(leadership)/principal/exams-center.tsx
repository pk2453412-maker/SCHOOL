import React, { useMemo, useState } from "react";
import { ScrollView, View } from "react-native";
import { useRouter } from "expo-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Award, CheckCircle2, FileText, Layers, Plus } from "lucide-react-native";
import { buildQueryPath } from "@arclivo/api-client";
import { mobileApi, toConciseErrorMessage } from "@/api/session-client";
import { LeadershipContextBar } from "@/components/navigation/LeadershipContextHeader";
import {
  ApiQueryErrorState,
  AppButton,
  AppHeader,
  AppScreen,
  AppText,
  BottomSheet,
  ChartContainer,
  ConfirmationDialog,
  EmptyState,
  FilterChip,
  ICON_STROKE_WIDTH,
  ListRow,
  ListSkeleton,
  MetricTile,
  PermissionDeniedState,
  SectionHeader,
  SegmentedControl,
  StatusIndicator,
  SurfaceGroup,
  TextInputField,
  Toast,
  useAppTheme,
} from "@/design-system";
import { csvFromObjects, shareExportTextFile } from "@/features/principal/PrincipalUi";
import { usePrincipalLocale } from "@/features/principal/principal-locale";
import { getFallbackRouteForUnauthenticated } from "@/navigation/guards";
import { useMobileCapabilities } from "@/permissions/role-capabilities";
import { useAuthStore } from "@/stores/auth.store";

interface ExamRow {
  id: string;
  code: string;
  name: string;
  status: string;
  startDate?: string;
  endDate?: string;
  _count?: {
    candidates?: number;
    schedules?: number;
    marksSubmissions?: number;
    admitCards?: number;
    seats?: number;
    recheckingApplications?: number;
  };
}

interface GradingScale {
  id: string;
  name: string;
  isDefault?: boolean;
  bands?: Array<{ grade: string; minPercentage: number; maxPercentage: number }>;
}

interface ExamHall {
  id: string;
  code?: string;
  name: string;
  capacity?: number;
}

interface RecheckingItem {
  id: string;
  studentName?: string;
  subjectName?: string;
  status: string;
  requestedAction?: string;
}

export default function PrincipalExamsCenterScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { colors, spacing } = useAppTheme();
  const { t } = usePrincipalLocale();
  const caps = useMobileCapabilities();
  const schoolId = useAuthStore((s) => s.bootstrap?.school.id);
  const branchId = useAuthStore((s) => s.bootstrap?.branch.currentBranch?.id);
  const epoch = useAuthStore((s) => s.workspaceEpoch);

  const [tab, setTab] = useState<"EXAMS" | "GRADING" | "SEATING" | "RECHECK" | "PROMO" | "ANALYTICS">("EXAMS");
  const [selectedExamId, setSelectedExamId] = useState<string>("");
  const [scaleOpen, setScaleOpen] = useState(false);
  const [scaleName, setScaleName] = useState("");
  const [confirmOp, setConfirmOp] = useState<{ label: string; run: () => Promise<unknown> } | null>(null);
  const [toast, setToast] = useState<{ text: string; tone: "success" | "error" } | null>(null);

  const examsQ = useQuery({
    queryKey: ["principal-exams-controller", schoolId, branchId, epoch],
    enabled: Boolean(schoolId) && caps.canViewExams,
    queryFn: ({ signal }) =>
      mobileApi.get<{ examinations?: ExamRow[]; controllerRecords?: Array<{ id: string; title: string; status: string }> }>(
        "/api/v1/school/examinations/controller",
        { signal },
      ),
  });

  const scalesQ = useQuery({
    queryKey: ["principal-grading-scales", schoolId, epoch],
    enabled: Boolean(schoolId) && caps.canViewExams && tab === "GRADING",
    queryFn: ({ signal }) =>
      mobileApi.get<{ gradingScales?: GradingScale[] }>("/api/v1/school/examinations/grading-scales", {
        signal,
      }),
  });

  const hallsQ = useQuery({
    queryKey: ["principal-exam-halls", schoolId, epoch],
    enabled: Boolean(schoolId) && caps.canViewExams && tab === "SEATING",
    queryFn: ({ signal }) =>
      mobileApi.get<{ rooms?: ExamHall[]; classrooms?: ExamHall[] }>("/api/v1/school/examinations/halls", {
        signal,
      }),
  });

  const exams = examsQ.data?.examinations ?? [];
  const activeExam = exams.find((e) => e.id === selectedExamId) ?? exams[0];

  const recheckQ = useQuery({
    queryKey: ["principal-exam-rechecking", schoolId, activeExam?.id, epoch],
    enabled: Boolean(schoolId) && caps.canViewExams && tab === "RECHECK",
    queryFn: ({ signal }) =>
      mobileApi.get<{ applications?: RecheckingItem[]; items?: RecheckingItem[] }>(
        buildQueryPath("/api/v1/school/examinations/rechecking", {
          examinationId: activeExam?.id,
        }),
        { signal },
      ),
  });

  const promoQ = useQuery({
    queryKey: ["principal-exam-promotions", schoolId, activeExam?.id, epoch],
    enabled: Boolean(schoolId) && caps.canViewExams && tab === "PROMO",
    queryFn: ({ signal }) =>
      mobileApi.get<{ promotions?: Array<{ id: string; studentName?: string; decision?: string; status?: string }> }>(
        buildQueryPath("/api/v1/school/examinations/promotions", { examinationId: activeExam?.id }),
        { signal },
      ),
  });

  const suppQ = useQuery({
    queryKey: ["principal-exam-supplementary", schoolId, activeExam?.id, epoch],
    enabled: Boolean(schoolId) && caps.canViewExams && tab === "PROMO",
    queryFn: ({ signal }) =>
      mobileApi.get<{ supplementary?: Array<{ id: string; studentName?: string; subjectName?: string; status?: string }> }>(
        buildQueryPath("/api/v1/school/examinations/supplementary", { examinationId: activeExam?.id }),
        { signal },
      ),
  });

  const analyticsQ = useQuery({
    queryKey: ["principal-exam-analytics", schoolId, activeExam?.id, epoch],
    enabled: Boolean(schoolId) && caps.canViewExams && Boolean(activeExam?.id) && tab === "ANALYTICS",
    queryFn: ({ signal }) =>
      mobileApi.get<Record<string, unknown>>(
        buildQueryPath("/api/v1/school/examinations/analytics", { examinationId: activeExam!.id }),
        { signal },
      ),
  });

  const execConfirmM = useMutation({
    mutationFn: () => confirmOp!.run(),
    onSuccess: () => {
      setConfirmOp(null);
      setToast({ text: "Examination workflow updated.", tone: "success" });
      void queryClient.invalidateQueries({ queryKey: ["principal-exams-controller"] });
      void queryClient.invalidateQueries({ queryKey: ["principal-exam-rechecking"] });
    },
    onError: (err) => {
      setConfirmOp(null);
      setToast({ text: toConciseErrorMessage(err), tone: "error" });
    },
  });

  const createScaleM = useMutation({
    mutationFn: () => {
      if (!scaleName.trim()) throw new Error("Enter grading scale name.");
      return mobileApi.post("/api/v1/school/examinations/grading-scales", {
        name: scaleName.trim(),
        bands: [
          { grade: "A+", minPercentage: 90, maxPercentage: 100, gradePoint: 10 },
          { grade: "A", minPercentage: 80, maxPercentage: 89.99, gradePoint: 9 },
          { grade: "B", minPercentage: 60, maxPercentage: 79.99, gradePoint: 8 },
          { grade: "C", minPercentage: 40, maxPercentage: 59.99, gradePoint: 6 },
          { grade: "F", minPercentage: 0, maxPercentage: 39.99, gradePoint: 0 },
        ],
      });
    },
    onSuccess: () => {
      setScaleOpen(false);
      setScaleName("");
      setToast({ text: "Grading scale saved.", tone: "success" });
      void queryClient.invalidateQueries({ queryKey: ["principal-grading-scales"] });
    },
    onError: (err) => setToast({ text: toConciseErrorMessage(err), tone: "error" }),
  });

  const analyticsChart = useMemo(() => {
    const raw = analyticsQ.data ?? {};
    return Object.entries(raw)
      .filter(([, v]) => typeof v === "number")
      .slice(0, 6)
      .map(([k, v]) => ({ label: k.replace(/([A-Z])/g, " $1").trim(), value: Number(v) }));
  }, [analyticsQ.data]);

  if (!caps.canViewExams) {
    return (
      <AppScreen header={<AppHeader title={t("Exams Control Center")} showBack />}>
        <PermissionDeniedState />
      </AppScreen>
    );
  }

  return (
    <AppScreen
      refreshing={examsQ.isRefetching}
      onRefresh={() => void examsQ.refetch()}
      header={<AppHeader title={t("Exams Control Center")} subtitle={t("Principal")} showBack />}
    >
      <LeadershipContextBar />
      {toast ? <Toast message={toast.text} tone={toast.tone} onDismiss={() => setToast(null)} /> : null}

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.xs }}>
        {[
          { k: "EXAMS", label: "Exams & Results" },
          { k: "GRADING", label: t("Grading Scales") },
          { k: "SEATING", label: "Halls & Seating" },
          { k: "RECHECK", label: "Rechecking" },
          { k: "PROMO", label: "Promotions" },
          { k: "ANALYTICS", label: "Analytics" },
        ].map((item) => (
          <FilterChip
            key={item.k}
            label={item.label}
            selected={tab === item.k}
            onPress={() => setTab(item.k as typeof tab)}
          />
        ))}
      </ScrollView>

      {exams.length > 0 && tab !== "GRADING" ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.xs }}>
          {exams.map((ex) => (
            <FilterChip
              key={ex.id}
              label={ex.name}
              selected={activeExam?.id === ex.id}
              onPress={() => setSelectedExamId(ex.id)}
            />
          ))}
        </ScrollView>
      ) : null}

      {tab === "EXAMS" ? (
        examsQ.isLoading ? (
          <ListSkeleton rows={5} />
        ) : examsQ.isError ? (
          <ApiQueryErrorState
            error={examsQ.error}
            onRetry={() => void examsQ.refetch()}
            onSignIn={() => router.replace(getFallbackRouteForUnauthenticated())}
          />
        ) : exams.length === 0 ? (
          <EmptyState title="No examinations in current academic session" />
        ) : (
          <View style={{ gap: spacing.md }}>
            {activeExam ? (
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.sm }}>
                <View style={{ flexGrow: 1, flexBasis: "46%" }}>
                  <MetricTile label="Candidates" value={String(activeExam._count?.candidates ?? 0)} />
                </View>
                <View style={{ flexGrow: 1, flexBasis: "46%" }}>
                  <MetricTile label="Schedules" value={String(activeExam._count?.schedules ?? 0)} />
                </View>
                <View style={{ flexGrow: 1, flexBasis: "46%" }}>
                  <MetricTile label="Admit Cards" value={String(activeExam._count?.admitCards ?? 0)} />
                </View>
                <View style={{ flexGrow: 1, flexBasis: "46%" }}>
                  <MetricTile label="Recheck Queue" value={String(activeExam._count?.recheckingApplications ?? 0)} />
                </View>
              </View>
            ) : null}

            <SurfaceGroup>
              {exams.map((ex, idx, arr) => (
                <ListRow
                  key={ex.id}
                  title={ex.name}
                  subtitle={[
                    ex.code,
                    ex.startDate ? String(ex.startDate).slice(0, 10) : null,
                    ex._count?.marksSubmissions !== undefined
                      ? `${ex._count.marksSubmissions} marks sheets`
                      : null,
                  ]
                    .filter(Boolean)
                    .join(" • ")}
                  leading={<Award size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                  trailing={
                    <StatusIndicator
                      label={ex.status.replace(/_/g, " ")}
                      tone={ex.status === "RESULTS_PUBLISHED" ? "success" : "info"}
                      showIcon={false}
                    />
                  }
                  showChevron
                  showDivider={idx < arr.length - 1}
                  onPress={() =>
                    router.push({ pathname: "/(leadership)/examinations/[id]", params: { id: ex.id } } as never)
                  }
                />
              ))}
            </SurfaceGroup>
          </View>
        )
      ) : null}

      {tab === "GRADING" ? (
        <View style={{ gap: spacing.md }}>
          {caps.permissions.has("examinations.manage") || caps.permissions.has("academics.manage_grades") ? (
            <AppButton
              label="Add Grading Scale"
              onPress={() => setScaleOpen(true)}
              icon={<Plus size={16} color={colors.accentForeground} strokeWidth={ICON_STROKE_WIDTH} />}
            />
          ) : null}
          {(scalesQ.data?.gradingScales ?? []).length === 0 ? (
            <EmptyState title="No grading scales defined" />
          ) : (
            <SurfaceGroup>
              {(scalesQ.data?.gradingScales ?? []).map((sc, idx, arr) => (
                <ListRow
                  key={sc.id}
                  title={sc.name}
                  subtitle={
                    sc.bands?.map((b) => `${b.grade} (${b.minPercentage}-${b.maxPercentage}%)`).join(" • ") ??
                    "School grading scale"
                  }
                  trailing={sc.isDefault ? <StatusIndicator label="Default" tone="success" showIcon={false} /> : undefined}
                  showDivider={idx < arr.length - 1}
                />
              ))}
            </SurfaceGroup>
          )}
        </View>
      ) : null}

      {tab === "SEATING" ? (
        <View style={{ gap: spacing.md }}>
          {activeExam ? (
            <View style={{ flexDirection: "row", gap: spacing.xs }}>
              <View style={{ flex: 1 }}>
                <AppButton
                  label="Generate Seating"
                  variant="secondary"
                  compact
                  onPress={() =>
                    setConfirmOp({
                      label: `Generate seating plan for ${activeExam.name}?`,
                      run: () => mobileApi.post(`/api/v1/school/examinations/${activeExam.id}/generate-seating`, {}),
                    })
                  }
                />
              </View>
              <View style={{ flex: 1 }}>
                <AppButton
                  label="Admit Cards"
                  compact
                  onPress={() =>
                    setConfirmOp({
                      label: `Generate admit cards for ${activeExam.name}?`,
                      run: () =>
                        mobileApi.post(`/api/v1/school/examinations/${activeExam.id}/generate-admit-cards`, {}),
                    })
                  }
                />
              </View>
            </View>
          ) : null}
          <SectionHeader title="Examination Halls" />
          {(hallsQ.data?.rooms ?? hallsQ.data?.classrooms ?? []).length === 0 ? (
            <EmptyState title="No examination halls registered" />
          ) : (
            <SurfaceGroup>
              {(hallsQ.data?.rooms ?? hallsQ.data?.classrooms ?? []).map((rm, idx, arr) => (
                <ListRow
                  key={rm.id}
                  title={rm.name}
                  subtitle={rm.code}
                  leading={<Layers size={16} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                  trailing={rm.capacity ? `Seats: ${rm.capacity}` : undefined}
                  showDivider={idx < arr.length - 1}
                />
              ))}
            </SurfaceGroup>
          )}
        </View>
      ) : null}

      {tab === "RECHECK" ? (
        <View style={{ gap: spacing.md }}>
          {(recheckQ.data?.applications ?? recheckQ.data?.items ?? []).length === 0 ? (
            <EmptyState title="No rechecking or re-evaluation requests" />
          ) : (
            <SurfaceGroup>
              {(recheckQ.data?.applications ?? recheckQ.data?.items ?? []).map((rc, idx, arr) => (
                <ListRow
                  key={rc.id}
                  title={rc.studentName ?? "Student"}
                  subtitle={[rc.subjectName, rc.requestedAction].filter(Boolean).join(" • ")}
                  trailing={
                    rc.status === "PENDING" ? (
                      <AppButton
                        label="Approve"
                        compact
                        onPress={() =>
                          setConfirmOp({
                            label: "Approve rechecking application?",
                            run: () =>
                              mobileApi.patch("/api/v1/school/examinations/rechecking", {
                                id: rc.id,
                                status: "APPROVED",
                              }),
                          })
                        }
                      />
                    ) : (
                      <StatusIndicator label={rc.status} tone="info" showIcon={false} />
                    )
                  }
                  showDivider={idx < arr.length - 1}
                />
              ))}
            </SurfaceGroup>
          )}
        </View>
      ) : null}

      {tab === "PROMO" ? (
        <View style={{ gap: spacing.lg }}>
          <SectionHeader title="Supplementary Examinations" />
          {(suppQ.data?.supplementary ?? []).length === 0 ? (
            <EmptyState title="No supplementary candidates" />
          ) : (
            <SurfaceGroup>
              {(suppQ.data?.supplementary ?? []).map((s, idx, arr) => (
                <ListRow
                  key={s.id}
                  title={s.studentName ?? "Student"}
                  subtitle={s.subjectName}
                  trailing={<StatusIndicator label={s.status ?? "PENDING"} tone="warning" showIcon={false} />}
                  showDivider={idx < arr.length - 1}
                />
              ))}
            </SurfaceGroup>
          )}

          <SectionHeader title="Result Promotions" />
          <AppButton
            label="Open Student Promotions Workflow"
            variant="secondary"
            onPress={() => router.push("/(leadership)/students/promotions" as never)}
          />
          {(promoQ.data?.promotions ?? []).length > 0 ? (
            <SurfaceGroup>
              {(promoQ.data?.promotions ?? []).map((p, idx, arr) => (
                <ListRow
                  key={p.id}
                  title={p.studentName ?? "Student"}
                  subtitle={p.decision}
                  trailing={<StatusIndicator label={p.status ?? "READY"} tone="success" showIcon={false} />}
                  showDivider={idx < arr.length - 1}
                />
              ))}
            </SurfaceGroup>
          ) : null}
        </View>
      ) : null}

      {tab === "ANALYTICS" ? (
        <View style={{ gap: spacing.md }}>
          {analyticsChart.length > 0 ? (
            <ChartContainer title={activeExam?.name ?? "Examination Analytics"} data={analyticsChart} />
          ) : (
            <EmptyState title="No examination analytics metrics yet" />
          )}
          <AppButton
            label={t("Export CSV")}
            variant="secondary"
            onPress={() => {
              const csv = csvFromObjects([analyticsQ.data ?? {}]);
              void shareExportTextFile(`exam-analytics-${activeExam?.code ?? "report"}.csv`, csv);
            }}
          />
        </View>
      ) : null}

      <BottomSheet visible={scaleOpen} title="Add Grading Scale" onClose={() => setScaleOpen(false)}>
        <View style={{ gap: spacing.md }}>
          <TextInputField
            label="Scale Name"
            required
            value={scaleName}
            onChangeText={setScaleName}
            placeholder="CBSE 8-Point Scale"
          />
          <AppText variant="micro" tone="secondary">
            Saves standard A+ (90+) through F (&lt;40) bands cleanly.
          </AppText>
          <AppButton label={t("Create")} loading={createScaleM.isPending} onPress={() => createScaleM.mutate()} />
        </View>
      </BottomSheet>

      <ConfirmationDialog
        visible={Boolean(confirmOp)}
        title="Confirm Examination Action"
        message={confirmOp?.label ?? ""}
        busy={execConfirmM.isPending}
        onConfirm={() => execConfirmM.mutate()}
        onCancel={() => setConfirmOp(null)}
      />
    </AppScreen>
  );
}
