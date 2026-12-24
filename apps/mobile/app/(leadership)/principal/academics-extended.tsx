import React, { useState } from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { BookOpen, Building, CalendarClock, Plus } from "lucide-react-native";
import { mobileApi, toConciseErrorMessage } from "@/api/session-client";
import { LeadershipContextBar } from "@/components/navigation/LeadershipContextHeader";
import {
  ApiQueryErrorState,
  AppButton,
  BottomSheet,
  ConfirmationDialog,
  EmptyState,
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
  PrincipalBarChart,
  PrincipalHeader,
  PrincipalKpiStrip,
  PrincipalPillTabs,
  PrincipalScreen,
  PrincipalSectionCard,
} from "@/features/principal/PrincipalUi";
import { usePrincipalLocale } from "@/features/principal/principal-locale";
import { getFallbackRouteForUnauthenticated } from "@/navigation/guards";
import { useMobileCapabilities } from "@/permissions/role-capabilities";
import { useAuthStore } from "@/stores/auth.store";

interface CurriculumItem {
  id: string;
  class_name?: string;
  subject_name?: string;
  subject_code?: string;
  weekly_periods?: number;
  is_mandatory?: boolean;
}

interface ClassroomItem {
  id: string;
  code: string;
  name: string;
  room_type?: string;
  capacity?: number;
}

interface TimetableRow {
  id: string;
  name?: string;
  class_name?: string;
  status: string;
  slot_count?: number;
}

export default function PrincipalAcademicsExtendedScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { colors, spacing } = usePrincipalTheme();
  const { t } = usePrincipalLocale();
  const caps = useMobileCapabilities();
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const schoolId = bootstrap?.school.id;
  const sessionId = bootstrap?.academicSession.currentSession?.id;
  const epoch = useAuthStore((s) => s.workspaceEpoch);

  const [tab, setTab] = useState<"CURRICULUM" | "CLASSROOMS" | "TIMETABLE_SOLVER" | "REPORTS">(
    "CURRICULUM",
  );
  const [roomOpen, setRoomOpen] = useState(false);
  const [roomCode, setRoomCode] = useState("");
  const [roomName, setRoomName] = useState("");
  const [roomCapacity, setRoomCapacity] = useState("40");
  const [publishConfirmId, setPublishConfirmId] = useState<string | null>(null);
  const [toast, setToast] = useState<{ text: string; tone: "success" | "error" } | null>(null);

  const curriculumQ = useQuery({
    queryKey: ["principal-curriculum", schoolId, sessionId, epoch],
    enabled: Boolean(schoolId) && caps.canViewAcademics && tab === "CURRICULUM",
    queryFn: ({ signal }) =>
      mobileApi.get<{ items?: CurriculumItem[]; curriculum?: CurriculumItem[] } | CurriculumItem[]>(
        "/api/v1/school/academics/curriculum",
        { signal },
      ),
  });

  const classroomsQ = useQuery({
    queryKey: ["principal-classrooms", schoolId, epoch],
    enabled: Boolean(schoolId) && caps.canViewAcademics && tab === "CLASSROOMS",
    queryFn: ({ signal }) =>
      mobileApi.get<{ items?: ClassroomItem[]; classrooms?: ClassroomItem[] } | ClassroomItem[]>(
        "/api/v1/school/academics/classrooms",
        { signal },
      ),
  });

  const timetablesQ = useQuery({
    queryKey: ["principal-timetables-list", schoolId, sessionId, epoch],
    enabled: Boolean(schoolId) && caps.canViewTimetable && tab === "TIMETABLE_SOLVER",
    queryFn: ({ signal }) =>
      mobileApi.get<{ timetables?: TimetableRow[]; items?: TimetableRow[] } | TimetableRow[]>(
        "/api/v1/school/timetables",
        { signal },
      ),
  });

  const reportsQ = useQuery({
    queryKey: ["principal-academic-reports", schoolId, sessionId, epoch],
    enabled: Boolean(schoolId) && caps.canViewAcademics && tab === "REPORTS",
    queryFn: ({ signal }) =>
      mobileApi.get<Record<string, unknown>>("/api/v1/school/academics/reports", { signal }),
  });

  const addRoomM = useMutation({
    mutationFn: () => {
      if (!roomCode.trim() || !roomName.trim()) throw new Error("Enter room code and name.");
      return mobileApi.post("/api/v1/school/academics/classrooms", {
        code: roomCode.trim(),
        name: roomName.trim(),
        capacity: Number(roomCapacity) || 40,
        roomType: "CLASSROOM",
      });
    },
    onSuccess: () => {
      setRoomOpen(false);
      setRoomCode("");
      setRoomName("");
      setToast({ text: "Classroom created.", tone: "success" });
      void queryClient.invalidateQueries({ queryKey: ["principal-classrooms"] });
    },
    onError: (err) => setToast({ text: toConciseErrorMessage(err), tone: "error" }),
  });

  const generateTtM = useMutation({
    mutationFn: (timetableId: string) =>
      mobileApi.post(`/api/v1/school/timetables/${timetableId}/generate`, {}),
    onSuccess: () => {
      setToast({ text: "Draft timetable generated.", tone: "success" });
      void queryClient.invalidateQueries({ queryKey: ["principal-timetables-list"] });
    },
    onError: (err) => setToast({ text: toConciseErrorMessage(err), tone: "error" }),
  });

  const publishTtM = useMutation({
    mutationFn: (timetableId: string) =>
      mobileApi.post(`/api/v1/school/timetables/${timetableId}/publish`, {}),
    onSuccess: () => {
      setPublishConfirmId(null);
      setToast({ text: "Timetable published.", tone: "success" });
      void queryClient.invalidateQueries({ queryKey: ["principal-timetables-list"] });
    },
    onError: (err) => {
      setPublishConfirmId(null);
      setToast({ text: toConciseErrorMessage(err), tone: "error" });
    },
  });

  if (!caps.canViewAcademics && !caps.canViewCurriculum) {
    return (
      <PrincipalScreen header={<PrincipalHeader title={t("Academics")} showBack />}>
        <PermissionDeniedState />
      </PrincipalScreen>
    );
  }

  const curriculumRows = Array.isArray(curriculumQ.data)
    ? curriculumQ.data
    : curriculumQ.data?.items ?? curriculumQ.data?.curriculum ?? [];

  const classrooms = Array.isArray(classroomsQ.data)
    ? classroomsQ.data
    : classroomsQ.data?.items ?? classroomsQ.data?.classrooms ?? [];

  const timetables = Array.isArray(timetablesQ.data)
    ? timetablesQ.data
    : timetablesQ.data?.timetables ?? timetablesQ.data?.items ?? [];

  const reportEntries = Object.entries(reportsQ.data ?? {}).filter(
    ([, v]) => typeof v === "number" || typeof v === "string",
  );

  return (
    <PrincipalScreen
      refreshing={
        curriculumQ.isRefetching || classroomsQ.isRefetching || timetablesQ.isRefetching || reportsQ.isRefetching
      }
      onRefresh={() => {
        if (tab === "CURRICULUM") void curriculumQ.refetch();
        if (tab === "CLASSROOMS") void classroomsQ.refetch();
        if (tab === "TIMETABLE_SOLVER") void timetablesQ.refetch();
        if (tab === "REPORTS") void reportsQ.refetch();
      }}
      header={<PrincipalHeader title="Academic Operations" subtitle={t("Principal")} showBack />}
    >
      <LeadershipContextBar />
      {toast ? <Toast message={toast.text} tone={toast.tone} onDismiss={() => setToast(null)} /> : null}

      <PrincipalPillTabs
        selected={tab}
        onSelect={setTab}
        tabs={[
          { key: "CURRICULUM", label: t("Curriculum") },
          { key: "CLASSROOMS", label: "Rooms" },
          { key: "TIMETABLE_SOLVER", label: "Timetables" },
          { key: "REPORTS", label: t("Reports") },
        ]}
      />

      {tab === "CURRICULUM" ? (
        curriculumQ.isLoading ? (
          <ListSkeleton rows={5} />
        ) : curriculumQ.isError ? (
          <ApiQueryErrorState
            error={curriculumQ.error}
            onRetry={() => void curriculumQ.refetch()}
            onSignIn={() => router.replace(getFallbackRouteForUnauthenticated())}
          />
        ) : curriculumRows.length === 0 ? (
          <EmptyState title="No curriculum subjects mapped yet" />
        ) : (
          <PrincipalSectionCard>
            {curriculumRows.map((c, idx, arr) => (
              <ListRow
                key={c.id}
                title={c.subject_name ?? "Subject"}
                subtitle={[c.class_name, c.subject_code, c.weekly_periods ? `${c.weekly_periods} periods/wk` : null]
                  .filter(Boolean)
                  .join(" • ")}
                leading={<BookOpen size={16} color={colors.primary} strokeWidth={ICON_STROKE_WIDTH} />}
                trailing={
                  <StatusIndicator
                    label={c.is_mandatory === false ? "Elective" : "Core"}
                    tone={c.is_mandatory === false ? "neutral" : "info"}
                    showIcon={false}
                  />
                }
                showDivider={idx < arr.length - 1}
              />
            ))}
          </PrincipalSectionCard>
        )
      ) : null}

      {tab === "CLASSROOMS" ? (
        <View style={{ gap: spacing.md }}>
          {caps.canManageClassrooms ? (
            <AppButton
              label="Add Classroom / Lab"
              onPress={() => setRoomOpen(true)}
              icon={<Plus size={16} color={colors.primaryForeground} strokeWidth={ICON_STROKE_WIDTH} />}
            />
          ) : null}
          {classroomsQ.isLoading ? (
            <ListSkeleton rows={5} />
          ) : classroomsQ.isError ? (
            <ApiQueryErrorState error={classroomsQ.error} onRetry={() => void classroomsQ.refetch()} />
          ) : classrooms.length === 0 ? (
            <EmptyState title="No classrooms or labs configured" />
          ) : (
            <PrincipalSectionCard>
              {classrooms.map((rm, idx, arr) => (
                <ListRow
                  key={rm.id}
                  title={rm.name}
                  subtitle={[rm.code, rm.room_type].filter(Boolean).join(" • ")}
                  leading={<Building size={16} color={colors.primary} strokeWidth={ICON_STROKE_WIDTH} />}
                  trailing={rm.capacity ? `Cap: ${rm.capacity}` : undefined}
                  showDivider={idx < arr.length - 1}
                />
              ))}
            </PrincipalSectionCard>
          )}
        </View>
      ) : null}

      {tab === "TIMETABLE_SOLVER" ? (
        <View style={{ gap: spacing.md }}>
          <AppButton
            label="View Today's Schedule"
            variant="secondary"
            onPress={() => router.push("/(leadership)/academics/timetable" as never)}
          />
          {timetablesQ.isLoading ? (
            <ListSkeleton rows={5} />
          ) : timetablesQ.isError ? (
            <ApiQueryErrorState error={timetablesQ.error} onRetry={() => void timetablesQ.refetch()} />
          ) : timetables.length === 0 ? (
            <EmptyState title="No timetable configurations found" />
          ) : (
            <PrincipalSectionCard>
              {timetables.map((tt, idx, arr) => (
                <ListRow
                  key={tt.id}
                  title={tt.name ?? tt.class_name ?? "Timetable"}
                  subtitle={`${tt.status} ${tt.slot_count !== undefined ? `• ${tt.slot_count} slots` : ""}`}
                  leading={<CalendarClock size={16} color={colors.primary} strokeWidth={ICON_STROKE_WIDTH} />}
                  trailing={
                    <View style={{ flexDirection: "row", gap: spacing.xs }}>
                      {tt.status === "DRAFT" && caps.permissions.has("timetable.generate") ? (
                        <AppButton
                          label="Generate"
                          variant="secondary"
                          compact
                          loading={generateTtM.isPending && generateTtM.variables === tt.id}
                          onPress={() => generateTtM.mutate(tt.id)}
                        />
                      ) : null}
                      {tt.status !== "PUBLISHED" && caps.permissions.has("timetable.publish") ? (
                        <AppButton
                          label={t("Publish")}
                          compact
                          onPress={() => setPublishConfirmId(tt.id)}
                        />
                      ) : (
                        <StatusIndicator
                          label={tt.status}
                          tone={tt.status === "PUBLISHED" ? "success" : "neutral"}
                          showIcon={false}
                        />
                      )}
                    </View>
                  }
                  showDivider={idx < arr.length - 1}
                />
              ))}
            </PrincipalSectionCard>
          )}
        </View>
      ) : null}

      {tab === "REPORTS" ? (
        reportsQ.isLoading ? (
          <ListSkeleton rows={5} />
        ) : reportsQ.isError ? (
          <ApiQueryErrorState error={reportsQ.error} onRetry={() => void reportsQ.refetch()} />
        ) : (
          <View style={{ gap: spacing.md }}>
            <PrincipalKpiStrip
              items={reportEntries.map(([k, v]) => ({
                label: k.replace(/([A-Z])/g, " $1").trim(),
                value: String(v),
                tone: "accent",
              }))}
            />
            {reportEntries.some(([, v]) => typeof v === "number") ? (
              <PrincipalBarChart
                title="Academic Overview"
                data={reportEntries
                  .filter(([, v]) => typeof v === "number")
                  .slice(0, 6)
                  .map(([k, v]) => ({ label: k, value: Number(v) }))}
              />
            ) : null}
          </View>
        )
      ) : null}

      <BottomSheet visible={roomOpen} title="Add Classroom / Lab" onClose={() => setRoomOpen(false)}>
        <View style={{ gap: spacing.md }}>
          <TextInputField label="Room Code" required value={roomCode} onChangeText={setRoomCode} placeholder="LAB-01" />
          <TextInputField label="Room Name" required value={roomName} onChangeText={setRoomName} placeholder="Physics Lab" />
          <TextInputField label="Capacity" keyboardType="numeric" value={roomCapacity} onChangeText={setRoomCapacity} />
          <AppButton label={t("Create")} loading={addRoomM.isPending} onPress={() => addRoomM.mutate()} />
        </View>
      </BottomSheet>

      <ConfirmationDialog
        visible={Boolean(publishConfirmId)}
        title="Publish Timetable"
        message="Publishing makes this timetable live for teachers, students, and daily substitution tracking."
        busy={publishTtM.isPending}
        onConfirm={() => publishConfirmId && publishTtM.mutate(publishConfirmId)}
        onCancel={() => setPublishConfirmId(null)}
      />
    </PrincipalScreen>
  );
}
