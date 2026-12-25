import React, { useState } from "react";
import { View } from "react-native";
import { Clock } from "lucide-react-native";
import {
  ApiQueryErrorState,
  AppButton,
  AppHeader,
  AppScreen,
  BottomSheet,
  DirectorySkeleton,
  EmptyState,
  ICON_STROKE_WIDTH,
  ListRow,
  StatusIndicator,
  SurfaceGroup,
  TextInputField,
  Toast,
  useAppTheme,
} from "@/design-system";
import { toConciseErrorMessage } from "@/api/session-client";
import {
  getIsoCalendarDateInTimeZone,
  useAssignHrShift,
  useCreateHrShift,
  useHrShifts,
} from "@/features/hr/hr-api";
import { useHrLocale } from "@/features/hr/hr-locale";
import { useAuthStore } from "@/stores/auth.store";

export default function HrShiftsScreen() {
  const { colors, spacing } = useAppTheme();
  const { t } = useHrLocale();
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const branchId = bootstrap?.branch.currentBranch?.id ?? null;

  const shiftsQ = useHrShifts(true);
  const createM = useCreateHrShift();
  const assignM = useAssignHrShift();

  const [open, setOpen] = useState(false);
  const [assignShiftId, setAssignShiftId] = useState<string | null>(null);
  const [assignEmployeeId, setAssignEmployeeId] = useState("");
  const [assignEffective, setAssignEffective] = useState(() =>
    getIsoCalendarDateInTimeZone(new Date(), bootstrap?.school.timezone),
  );
  const [name, setName] = useState("");
  const [startTime, setStartTime] = useState("08:30");
  const [endTime, setEndTime] = useState("15:30");
  const [grace, setGrace] = useState("15");
  const [notice, setNotice] = useState<{ text: string; tone: "success" | "error" } | null>(null);

  const submit = () => {
    if (name.trim().length < 2) {
      setNotice({ text: "Enter a shift name.", tone: "error" });
      return;
    }
    const timeRe = /^([01]\d|2[0-3]):[0-5]\d$/;
    if (!timeRe.test(startTime.trim()) || !timeRe.test(endTime.trim())) {
      setNotice({ text: "Enter valid 24-hour times (HH:MM).", tone: "error" });
      return;
    }
    const parsedGrace = Number.parseInt(grace, 10);
    if (!Number.isFinite(parsedGrace) || parsedGrace < 0 || parsedGrace > 120) {
      setNotice({ text: "Grace minutes must be between 0 and 120.", tone: "error" });
      return;
    }
    createM.mutate(
      {
        name: name.trim(),
        branchId,
        startTime: startTime.trim(),
        endTime: endTime.trim(),
        graceMinutes: parsedGrace,
      },
      {
        onSuccess: () => {
          setOpen(false);
          setName("");
          setNotice({ text: "Work shift created.", tone: "success" });
        },
        onError: (err) => setNotice({ text: toConciseErrorMessage(err), tone: "error" }),
      },
    );
  };

  const shifts = shiftsQ.data?.shifts ?? [];

  return (
    <AppScreen
      refreshing={shiftsQ.isRefetching}
      onRefresh={() => void shiftsQ.refetch()}
      header={
        <AppHeader
          title={t("Shift Management")}
          showBack
          rightAction={
            <AppButton label={t("Create Shift")} compact onPress={() => setOpen(true)} />
          }
        />
      }
    >
      {notice ? (
        <Toast message={notice.text} tone={notice.tone} onDismiss={() => setNotice(null)} />
      ) : null}

      {shiftsQ.isLoading ? (
        <DirectorySkeleton rows={4} />
      ) : shiftsQ.isError ? (
        <ApiQueryErrorState error={shiftsQ.error} onRetry={() => void shiftsQ.refetch()} />
      ) : shifts.length === 0 ? (
        <EmptyState title={t("No work shifts configured")} />
      ) : (
        <SurfaceGroup>
          {shifts.map((s, idx, arr) => (
            <ListRow
              key={s.id}
              leading={<Clock size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
              title={s.name}
              subtitle={`${s.startTime ?? s.start_time ?? "—"} – ${s.endTime ?? s.end_time ?? "—"} · Grace ${s.graceMinutes ?? s.grace_minutes ?? 0}m`}
              trailing={
                <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                  <AppButton
                    label={t("Assign Shift")}
                    compact
                    variant="outline"
                    onPress={() => {
                      setAssignShiftId(s.id);
                      setAssignEmployeeId("");
                    }}
                  />
                  {s.isDefault ? (
                    <StatusIndicator label="DEFAULT" tone="success" showIcon={false} />
                  ) : null}
                </View>
              }
              showDivider={idx < arr.length - 1}
            />
          ))}
        </SurfaceGroup>
      )}

      <BottomSheet
        visible={open}
        title={t("Create Shift")}
        onClose={() => setOpen(false)}
      >
        <View style={{ gap: spacing.md }}>
          <TextInputField label={t("Shift Name")} value={name} onChangeText={setName} placeholder="Morning Shift" />
          <TextInputField label={t("Start Time (HH:MM)")} value={startTime} onChangeText={setStartTime} placeholder="08:30" />
          <TextInputField label={t("End Time (HH:MM)")} value={endTime} onChangeText={setEndTime} placeholder="15:30" />
          <TextInputField label={t("Grace Minutes")} value={grace} onChangeText={setGrace} keyboardType="number-pad" />
          <AppButton label={t("Create Shift")} loading={createM.isPending} onPress={submit} />
        </View>
      </BottomSheet>

      <BottomSheet
        visible={Boolean(assignShiftId)}
        title={t("Assign Shift")}
        onClose={() => setAssignShiftId(null)}
      >
        <View style={{ gap: spacing.md }}>
          <TextInputField
            label="Employee ID (UUID)"
            value={assignEmployeeId}
            onChangeText={setAssignEmployeeId}
            autoCapitalize="none"
            placeholder="Paste Employee UUID"
          />
          <TextInputField
            label={t("Effective Date (YYYY-MM-DD)")}
            value={assignEffective}
            onChangeText={setAssignEffective}
          />
          <AppButton
            label={t("Assign Shift")}
            loading={assignM.isPending}
            onPress={() => {
              if (!assignShiftId || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(assignEmployeeId.trim())) {
                setNotice({ text: "Enter a valid Employee UUID.", tone: "error" });
                return;
              }
              assignM.mutate(
                {
                  employeeId: assignEmployeeId.trim(),
                  workShiftId: assignShiftId,
                  effectiveFrom: assignEffective.trim(),
                },
                {
                  onSuccess: () => {
                    setAssignShiftId(null);
                    setNotice({ text: "Shift assigned successfully.", tone: "success" });
                  },
                  onError: (err) => setNotice({ text: toConciseErrorMessage(err), tone: "error" }),
                },
              );
            }}
          />
        </View>
      </BottomSheet>
    </AppScreen>
  );
}
