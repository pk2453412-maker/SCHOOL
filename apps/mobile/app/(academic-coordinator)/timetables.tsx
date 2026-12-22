import React, { useMemo, useState } from "react";
import { ScrollView, View } from "react-native";
import { useRouter } from "expo-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle,
  CheckCircle2,
  Cpu,
  FileText,
  Layers,
  Send,
} from "lucide-react-native";
import { mobileApi, toConciseErrorMessage } from "@/api/session-client";
import { LeadershipContextBar } from "@/components/navigation/LeadershipContextHeader";
import {
  ApiQueryErrorState,
  AppButton,
  AppHeader,
  AppScreen,
  AppText,
  ConfirmationDialog,
  EmptyState,
  FilterChip,
  ICON_STROKE_WIDTH,
  ListRow,
  ListSkeleton,
  PermissionDeniedState,
  SearchInput,
  SectionHeader,
  StatusIndicator,
  SurfaceGroup,
  Toast,
  useAppTheme,
} from "@/design-system";
import { hasCoordPermission, invalidateCoordinator } from "@/features/coordinator/coordinator-api";
import { useCoordinatorLocale } from "@/features/coordinator/coordinator-locale";
import { useMobileCapabilities } from "@/permissions/role-capabilities";
import { useAuthStore } from "@/stores/auth.store";

interface MasterTimetableRow {
  id: string;
  branch_id?: string | null;
  branch_name?: string | null;
  academic_session_id?: string | null;
  code?: string | null;
  name: string;
  effective_from?: string | null;
  effective_to?: string | null;
  lifecycle_status: string;
  current_draft_version_id?: string | null;
  published_version_id?: string | null;
}

interface TimetableVersionRow {
  id: string;
  version_number: number;
  lock_version?: number;
  status: string;
  hard_conflict_count: number;
  soft_conflict_count: number;
  soft_score?: number | null;
  is_immutable?: boolean;
}

interface TimetableEntryRow {
  id: string;
  weekday: string | number;
  start_time: string;
  end_time: string;
  subject_name?: string | null;
  subject_code?: string | null;
  academic_class_id?: string | null;
  section_id?: string | null;
  period_order?: number | null;
}

interface TimetableConflictRow {
  id: string;
  severity: string;
  category?: string | null;
  message: string;
  remediation_hint?: string | null;
}

interface TimetablePublicationRow {
  id: string;
  version_id: string;
  is_active: boolean;
  created_at?: string;
  pdf_file_asset_id?: string | null;
}

interface TimetableDetailRes {
  timetable: MasterTimetableRow;
  versions: TimetableVersionRow[];
  entries: TimetableEntryRow[];
  conflicts: TimetableConflictRow[];
  publications: TimetablePublicationRow[];
}

type StatusFilter = "ALL" | "DRAFT" | "APPROVED" | "PUBLISHED";
type PendingConfirm =
  | { type: "GENERATE"; timetableId: string; name: string }
  | {
      type: "TRANSITION";
      action: "SUBMIT" | "APPROVE" | "PUBLISH";
      timetableId: string;
      versionId: string;
      name: string;
    };

function formatWeekday(w: string | number): string {
  const num = typeof w === "number" ? w : Number.parseInt(w, 10);
  const map: Record<number, string> = {
    1: "MON",
    2: "TUE",
    3: "WED",
    4: "THU",
    5: "FRI",
    6: "SAT",
    7: "SUN",
  };
  if (Number.isFinite(num) && map[num]) return map[num];
  return String(w).slice(0, 3).toUpperCase();
}

export default function AcademicCoordinatorTimetablesScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { colors, spacing } = useAppTheme();
  const { t } = useCoordinatorLocale();
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const schoolId = bootstrap?.school.id;
  const branchId = bootstrap?.branch.currentBranch?.id ?? "ALL";
  const epoch = useAuthStore((s) => s.workspaceEpoch);
  const caps = useMobileCapabilities();

  const canView = caps.canViewTimetable;
  const canGenerate = hasCoordPermission(
    bootstrap,
    "timetable.generate",
    "timetable.manage",
    "timetable.update",
  );
  const canSubmit = hasCoordPermission(bootstrap, "timetable.update", "timetable.manage");
  const canApprove = hasCoordPermission(bootstrap, "timetable.approve", "timetable.manage");
  const canPublish = hasCoordPermission(bootstrap, "timetable.publish", "timetable.manage");

  const [filter, setFilter] = useState<StatusFilter>("ALL");
  const [search, setSearch] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [weekdayFilter, setWeekdayFilter] = useState<string>("ALL");
  const [confirmState, setConfirmState] = useState<PendingConfirm | null>(null);
  const [notice, setNotice] = useState<{ text: string; tone: "success" | "error" } | null>(null);

  const listQ = useQuery({
    queryKey: ["coord-timetables", schoolId, branchId, epoch],
    enabled: canView && Boolean(schoolId),
    queryFn: ({ signal }) =>
      mobileApi.get<MasterTimetableRow[] | { timetables?: MasterTimetableRow[] }>(
        "/api/v1/school/timetables",
        { signal },
      ),
  });

  const timetables = useMemo(() => {
    const raw = listQ.data;
    if (!raw) return [];
    return Array.isArray(raw) ? raw : (raw.timetables ?? []);
  }, [listQ.data]);

  const filteredList = useMemo(() => {
    const q = search.trim().toLowerCase();
    return timetables.filter((item) => {
      const status = (item.lifecycle_status ?? "").toUpperCase();
      if (filter !== "ALL" && !status.includes(filter)) return false;
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        (item.code ?? "").toLowerCase().includes(q) ||
        (item.branch_name ?? "").toLowerCase().includes(q)
      );
    });
  }, [timetables, filter, search]);

  const activeId = selectedId ?? filteredList[0]?.id ?? null;

  const detailQ = useQuery({
    queryKey: ["coord-timetable-detail", activeId ?? "NONE", epoch],
    enabled: canView && Boolean(schoolId) && Boolean(activeId),
    queryFn: ({ signal }) =>
      mobileApi.get<TimetableDetailRes>(
        `/api/v1/school/timetables/${encodeURIComponent(activeId ?? "")}`,
        { signal },
      ),
  });

  const generateMut = useMutation({
    mutationFn: (timetableId: string) =>
      mobileApi.post(`/api/v1/school/timetables/${encodeURIComponent(timetableId)}/generate`, {}),
    onSuccess: () => {
      invalidateCoordinator(queryClient);
      setConfirmState(null);
      setNotice({ text: "Timetable draft generated from constraints.", tone: "success" });
    },
    onError: (err) => {
      setConfirmState(null);
      setNotice({ text: toConciseErrorMessage(err), tone: "error" });
    },
  });

  const transitionMut = useMutation({
    mutationFn: (vars: {
      timetableId: string;
      action: "SUBMIT" | "APPROVE" | "PUBLISH";
      versionId: string;
    }) =>
      mobileApi.post(
        `/api/v1/school/timetables/${encodeURIComponent(vars.timetableId)}/publish`,
        {
          action: vars.action,
          versionId: vars.versionId,
        },
      ),
    onSuccess: (_res, vars) => {
      invalidateCoordinator(queryClient);
      setConfirmState(null);
      setNotice({
        text: `Timetable version ${vars.action.toLowerCase()} completed.`,
        tone: "success",
      });
    },
    onError: (err) => {
      setConfirmState(null);
      setNotice({ text: toConciseErrorMessage(err), tone: "error" });
    },
  });

  if (!canView) {
    return (
      <AppScreen header={<AppHeader title={t("Timetable Master")} showBack />}>
        <PermissionDeniedState message={t("You don't have access.")} />
      </AppScreen>
    );
  }

  const detail = detailQ.data;
  const activeVersion =
    detail?.versions.find((v) => v.id === detail.timetable.current_draft_version_id) ??
    detail?.versions[0] ??
    null;
  const activePub =
    detail?.publications.find((p) => p.is_active) ?? detail?.publications[0] ?? null;
  const hardConflicts = activeVersion?.hard_conflict_count ?? 0;

  const entries = detail?.entries ?? [];
  const filteredEntries =
    weekdayFilter === "ALL"
      ? entries
      : entries.filter((e) => formatWeekday(e.weekday) === weekdayFilter);

  return (
    <AppScreen
      refreshing={listQ.isRefetching || detailQ.isRefetching}
      onRefresh={() => {
        void listQ.refetch();
        if (activeId) void detailQ.refetch();
      }}
      header={<AppHeader title={t("Timetable Master")} showBack />}
    >
      <LeadershipContextBar />

      {notice ? (
        <Toast message={notice.text} tone={notice.tone} onDismiss={() => setNotice(null)} />
      ) : null}

      <SearchInput
        value={search}
        onChangeText={setSearch}
        placeholder="Search master timetables by name or code"
      />

      <ScrollView horizontal showsHorizontalScrollIndicator={false}>
        <View style={{ flexDirection: "row", gap: spacing.xs }}>
          {(
            [
              { key: "ALL", label: t("All") },
              { key: "DRAFT", label: "Draft" },
              { key: "APPROVED", label: t("Approved") },
              { key: "PUBLISHED", label: "Published" },
            ] as const
          ).map((chip) => (
            <FilterChip
              key={chip.key}
              label={chip.label}
              selected={filter === chip.key}
              onPress={() => setFilter(chip.key)}
            />
          ))}
        </View>
      </ScrollView>

      {listQ.isLoading && !listQ.data ? (
        <ListSkeleton rows={4} />
      ) : listQ.isError ? (
        <ApiQueryErrorState error={listQ.error} onRetry={() => void listQ.refetch()} />
      ) : filteredList.length === 0 ? (
        <EmptyState
          title="No master timetables found"
          description="Create a school timetable template or switch status filter"
        />
      ) : (
        <View style={{ gap: spacing.md }}>
          <View style={{ gap: spacing.sm }}>
            <SectionHeader title={`${t("Timetable Master")} (${filteredList.length})`} />
            <SurfaceGroup>
              {filteredList.map((row, idx, arr) => {
                const isSelected = row.id === activeId;
                const isPub = row.lifecycle_status.toUpperCase() === "PUBLISHED";
                return (
                  <ListRow
                    key={row.id}
                    title={row.name}
                    subtitle={`${row.branch_name ?? "Branch"}${row.effective_from ? ` • ${row.effective_from.slice(0, 10)}` : ""}`}
                    leading={
                      <Layers
                        size={18}
                        color={isSelected ? colors.accent : colors.textSecondary}
                        strokeWidth={ICON_STROKE_WIDTH}
                      />
                    }
                    trailing={
                      <StatusIndicator
                        label={row.lifecycle_status}
                        tone={isPub ? "success" : "warning"}
                        showIcon={false}
                      />
                    }
                    showDivider={idx < arr.length - 1}
                    onPress={() => setSelectedId(row.id)}
                  />
                );
              })}
            </SurfaceGroup>
          </View>

          {activeId ? (
            <View style={{ gap: spacing.sm }}>
              <SectionHeader
                title={
                  detail?.timetable.name
                    ? `${detail.timetable.name} • Versions & Entries`
                    : "Version & Conflicts"
                }
              />
              {detailQ.isLoading && !detail ? (
                <ListSkeleton rows={3} />
              ) : detailQ.isError ? (
                <ApiQueryErrorState error={detailQ.error} onRetry={() => void detailQ.refetch()} />
              ) : detail ? (
                <View style={{ gap: spacing.sm }}>
                  {activeVersion ? (
                    <SurfaceGroup>
                      <ListRow
                        title={`Version v${activeVersion.version_number} (${activeVersion.status})`}
                        subtitle={`${activeVersion.hard_conflict_count} hard conflicts • ${activeVersion.soft_conflict_count} soft conflicts`}
                        leading={
                          hardConflicts > 0 ? (
                            <AlertTriangle size={18} color={colors.error} strokeWidth={ICON_STROKE_WIDTH} />
                          ) : (
                            <CheckCircle2 size={18} color={colors.success} strokeWidth={ICON_STROKE_WIDTH} />
                          )
                        }
                        trailing={
                          <StatusIndicator
                            label={hardConflicts > 0 ? `${hardConflicts} HARD` : "CONFLICT FREE"}
                            tone={hardConflicts > 0 ? "error" : "success"}
                            showIcon={false}
                          />
                        }
                        showDivider={false}
                      />
                    </SurfaceGroup>
                  ) : null}

                  <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.xs }}>
                    {canGenerate ? (
                      <AppButton
                        label={t("Generate")}
                        variant="outline"
                        compact
                        icon={<Cpu size={15} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                        onPress={() =>
                          setConfirmState({
                            type: "GENERATE",
                            timetableId: detail.timetable.id,
                            name: detail.timetable.name,
                          })
                        }
                      />
                    ) : null}

                    {activeVersion && canSubmit ? (
                      <AppButton
                        label={t("Submit")}
                        variant="secondary"
                        compact
                        icon={<Send size={15} color={colors.textPrimary} strokeWidth={ICON_STROKE_WIDTH} />}
                        onPress={() =>
                          setConfirmState({
                            type: "TRANSITION",
                            action: "SUBMIT",
                            timetableId: detail.timetable.id,
                            versionId: activeVersion.id,
                            name: detail.timetable.name,
                          })
                        }
                      />
                    ) : null}

                    {activeVersion && canApprove ? (
                      <AppButton
                        label={t("Approve")}
                        variant="outline"
                        compact
                        onPress={() =>
                          setConfirmState({
                            type: "TRANSITION",
                            action: "APPROVE",
                            timetableId: detail.timetable.id,
                            versionId: activeVersion.id,
                            name: detail.timetable.name,
                          })
                        }
                      />
                    ) : null}

                    {activeVersion && canPublish ? (
                      <AppButton
                        label={t("Publish")}
                        variant="primary"
                        compact
                        disabled={hardConflicts > 0}
                        onPress={() =>
                          setConfirmState({
                            type: "TRANSITION",
                            action: "PUBLISH",
                            timetableId: detail.timetable.id,
                            versionId: activeVersion.id,
                            name: detail.timetable.name,
                          })
                        }
                      />
                    ) : null}

                    {activePub ? (
                      <AppButton
                        label="View Published PDF"
                        variant="outline"
                        compact
                        icon={<FileText size={15} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                        onPress={() =>
                          router.push({
                            pathname: "/(shared)/document-viewer",
                            params: {
                              title: `${detail.timetable.name} PDF`,
                              path: `/api/v1/school/timetables/publications/${encodeURIComponent(activePub.id)}/pdf`,
                              mimeType: "application/pdf",
                              sensitive: "0",
                            },
                          } as never)
                        }
                      />
                    ) : null}
                  </View>

                  {hardConflicts > 0 ? (
                    <AppText variant="micro" color={colors.error}>
                      Resolve {hardConflicts} hard conflict(s) before publishing this timetable version.
                    </AppText>
                  ) : null}

                  {detail.conflicts.length > 0 ? (
                    <View style={{ gap: spacing.xs }}>
                      <SectionHeader title={`Conflicts (${detail.conflicts.length})`} />
                      <SurfaceGroup>
                        {detail.conflicts.slice(0, 6).map((c, idx, arr) => (
                          <ListRow
                            key={c.id}
                            title={c.message}
                            subtitle={c.remediation_hint ?? c.category ?? undefined}
                            trailing={
                              <StatusIndicator
                                label={c.severity}
                                tone={c.severity === "HARD" ? "error" : "warning"}
                                showIcon={false}
                              />
                            }
                            showDivider={idx < arr.length - 1}
                          />
                        ))}
                      </SurfaceGroup>
                    </View>
                  ) : null}

                  <SectionHeader title={`Scheduled Slots (${filteredEntries.length})`} />
                  <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                    <View style={{ flexDirection: "row", gap: spacing.xs }}>
                      {["ALL", "MON", "TUE", "WED", "THU", "FRI", "SAT"].map((day) => (
                        <FilterChip
                          key={day}
                          label={day === "ALL" ? t("All") : day}
                          selected={weekdayFilter === day}
                          onPress={() => setWeekdayFilter(day)}
                        />
                      ))}
                    </View>
                  </ScrollView>

                  {filteredEntries.length === 0 ? (
                    <EmptyState title="No entries for selected weekday" />
                  ) : (
                    <SurfaceGroup>
                      {filteredEntries.slice(0, 20).map((slot, idx, arr) => (
                        <ListRow
                          key={slot.id}
                          title={`${formatWeekday(slot.weekday)} • ${slot.start_time}–${slot.end_time}`}
                          subtitle={slot.subject_name ?? slot.subject_code ?? "Period Slot"}
                          showDivider={idx < arr.length - 1}
                        />
                      ))}
                    </SurfaceGroup>
                  )}
                </View>
              ) : null}
            </View>
          ) : null}
        </View>
      )}

      <ConfirmationDialog
        visible={Boolean(confirmState)}
        title={
          confirmState?.type === "GENERATE"
            ? "Generate Timetable Version"
            : confirmState?.action === "PUBLISH"
              ? "Publish Master Timetable"
              : confirmState?.action === "APPROVE"
                ? "Approve Timetable Version"
                : "Submit Timetable Version"
        }
        message={
          confirmState?.type === "GENERATE"
            ? `Run the timetable solver to generate a new draft version for "${confirmState.name}"?`
            : `Proceed to ${confirmState?.action.toLowerCase() ?? "update"} "${confirmState?.name ?? ""}"?`
        }
        confirmLabel={
          confirmState?.type === "GENERATE"
            ? t("Generate")
            : confirmState?.action === "PUBLISH"
              ? t("Publish")
              : confirmState?.action === "APPROVE"
                ? t("Approve")
                : t("Submit")
        }
        busy={generateMut.isPending || transitionMut.isPending}
        onCancel={() => setConfirmState(null)}
        onConfirm={() => {
          if (!confirmState) return;
          if (confirmState.type === "GENERATE") {
            generateMut.mutate(confirmState.timetableId);
          } else {
            transitionMut.mutate({
              timetableId: confirmState.timetableId,
              action: confirmState.action,
              versionId: confirmState.versionId,
            });
          }
        }}
      />
    </AppScreen>
  );
}
