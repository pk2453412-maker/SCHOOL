import React, { useEffect, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { Clock, Send } from "lucide-react-native";
import {
  AppText,
  DatePickerField,
  ICON_STROKE_WIDTH,
  PrimaryButton,
  SectionHeader,
  SelectInput,
  SurfaceGroup,
  TextInputField,
  triggerSubtleFeedback,
  useAppTheme,
} from "@/design-system";
import { useAppLocale } from "@/localization/i18n";

export type AttendanceDayStatus =
  | "PRESENT"
  | "ABSENT"
  | "LATE"
  | "HALF_DAY"
  | "ON_DUTY"
  | "LEAVE"
  | "APPROVED_LEAVE"
  | "EXCUSED_ABSENCE"
  | "NOT_REQUIRED"
  | "NOT_MARKED";

export function AttendanceCalendar({
  days,
}: {
  days: Array<{ date: string; status: AttendanceDayStatus }>;
}) {
  const { colors, radius, spacing } = useAppTheme();

  const statusTone = (status: AttendanceDayStatus) => {
    switch (status) {
      case "PRESENT":
        return { bg: colors.successSoft, fg: colors.success, code: "P" };
      case "ABSENT":
        return { bg: colors.errorSoft, fg: colors.error, code: "A" };
      case "LATE":
        return { bg: colors.warningSoft, fg: colors.warningText, code: "L" };
      case "HALF_DAY":
        return { bg: colors.warningSoft, fg: colors.warningText, code: "½" };
      case "LEAVE":
      case "APPROVED_LEAVE":
        return { bg: colors.infoSoft, fg: colors.info, code: "LV" };
      case "ON_DUTY":
        return { bg: colors.infoSoft, fg: colors.info, code: "OD" };
      case "EXCUSED_ABSENCE":
        return { bg: colors.infoSoft, fg: colors.info, code: "E" };
      case "NOT_REQUIRED":
        return { bg: colors.surfaceMuted, fg: colors.textSecondary, code: "NR" };
      default:
        return { bg: colors.surfaceMuted, fg: colors.textSecondary, code: "–" };
    }
  };

  return (
    <SurfaceGroup style={{ padding: spacing.md, gap: spacing.sm }}>
      <View style={styles.calendarGrid}>
        {days.map((day) => {
          const tone = statusTone(day.status);
          const dayNum = day.date.slice(8, 10);
          return (
            <View
              key={day.date}
              accessibilityLabel={`${day.date}: ${day.status}`}
              style={[
                styles.dayCell,
                { backgroundColor: tone.bg, borderRadius: radius.sm },
              ]}
            >
              <AppText variant="micro" color={tone.fg} tabular style={{ fontWeight: "600" }}>
                {dayNum}
              </AppText>
              <AppText variant="micro" color={tone.fg} style={{ fontSize: 10 }}>
                {tone.code}
              </AppText>
            </View>
          );
        })}
      </View>
      <AppText variant="micro" tone="secondary">
        P Present · A Absent · L Late · ½ Half day · LV Leave · OD On duty · E Excused · NR Not required · – Unmarked
      </AppText>
    </SurfaceGroup>
  );
}

export type TeacherRegisterRowStatus =
  | "NOT_MARKED"
  | "PRESENT"
  | "ABSENT"
  | "LATE"
  | "HALF_DAY"
  | "APPROVED_LEAVE"
  | "EXCUSED_ABSENCE"
  | "NOT_REQUIRED";

export function AttendanceRegister({
  rows,
  finalized = false,
  onChangeStatus,
}: {
  rows: Array<{
    studentId: string;
    studentName: string;
    admissionNumber: string;
    status: TeacherRegisterRowStatus;
  }>;
  finalized?: boolean;
  onChangeStatus: (
    studentId: string,
    next: TeacherRegisterRowStatus,
  ) => void;
}) {
  const { colors, radius, spacing, touchTargets } = useAppTheme();
  const options: Array<"PRESENT" | "ABSENT" | "LATE"> = ["PRESENT", "ABSENT", "LATE"];

  return (
    <SurfaceGroup>
      {rows.map((row, idx) => (
        <View
          key={row.studentId}
          style={[
            styles.rosterRow,
            {
              minHeight: touchTargets.listRowMinHeight + 8,
              paddingHorizontal: spacing.lg,
              paddingVertical: spacing.sm + 2,
              borderBottomWidth: idx < rows.length - 1 ? StyleSheet.hairlineWidth : 0,
              borderBottomColor: colors.divider,
            },
          ]}
        >
          <View style={{ flex: 1, minWidth: 0 }}>
            <AppText variant="rowTitle" numberOfLines={1}>
              {row.studentName}
            </AppText>
            <AppText variant="micro" tone="secondary" tabular numberOfLines={1}>
              {row.admissionNumber}
            </AppText>
          </View>
          <View style={{ flexDirection: "row", gap: spacing.xs }}>
            {options.map((opt) => {
              const selected = row.status === opt;
              const activeBg =
                opt === "PRESENT" ? colors.success : opt === "ABSENT" ? colors.error : colors.warning;
              return (
                <Pressable
                  key={opt}
                  accessibilityRole="button"
                  accessibilityLabel={`${row.studentName} ${opt}`}
                  accessibilityState={{ selected, disabled: finalized }}
                  disabled={finalized}
                  onPress={() => {
                    triggerSubtleFeedback();
                    onChangeStatus(row.studentId, opt);
                  }}
                  style={[
                    styles.statusPill,
                    {
                      minWidth: touchTargets.compactControlHeight,
                      minHeight: touchTargets.compactControlHeight,
                      borderColor: selected ? activeBg : colors.border,
                      backgroundColor: selected ? activeBg : colors.surfaceMuted,
                      borderRadius: radius.sm,
                    },
                  ]}
                >
                  <AppText
                    variant="micro"
                    color={selected ? "#FFFFFF" : colors.textPrimary}
                    style={{ fontWeight: "700" }}
                  >
                    {opt[0]}
                  </AppText>
                </Pressable>
              );
            })}
          </View>
        </View>
      ))}
    </SurfaceGroup>
  );
}

export function QuizTimer({
  serverDeadlineIso,
  onExpired,
}: {
  serverDeadlineIso: string;
  onExpired?: () => void;
}) {
  const { colors, radius } = useAppTheme();
  const [remainingSeconds, setRemainingSeconds] = useState<number>(() =>
    Math.max(0, Math.floor((new Date(serverDeadlineIso).getTime() - Date.now()) / 1000)),
  );

  useEffect(() => {
    const update = () => {
      const next = Math.max(
        0,
        Math.floor((new Date(serverDeadlineIso).getTime() - Date.now()) / 1000),
      );
      setRemainingSeconds(next);
      if (next === 0 && onExpired) {
        onExpired();
      }
    };
    update();
    const id = setInterval(update, 1000);
    return () => clearInterval(id);
  }, [serverDeadlineIso, onExpired]);

  const mins = Math.floor(remainingSeconds / 60);
  const secs = remainingSeconds % 60;
  const urgent = remainingSeconds <= 120;

  return (
    <View
      style={[
        styles.timerPill,
        {
          backgroundColor: urgent ? colors.errorSoft : colors.accentSoft,
          borderRadius: radius.pill,
        },
      ]}
    >
      <Clock size={14} color={urgent ? colors.error : colors.accent} strokeWidth={ICON_STROKE_WIDTH} />
      <AppText variant="micro" color={urgent ? colors.error : colors.accent} tabular style={{ fontWeight: "700" }}>
        {String(mins).padStart(2, "0")}:{String(secs).padStart(2, "0")}
      </AppText>
    </View>
  );
}

export function QuizQuestion({
  index,
  prompt,
  options,
  selectedOptionId,
  onSelectOption,
}: {
  index: number;
  prompt: string;
  options: Array<{ id: string; label: string }>;
  selectedOptionId: string | null;
  onSelectOption: (optionId: string) => void;
}) {
  const { colors, radius, spacing, touchTargets } = useAppTheme();
  return (
    <SurfaceGroup style={{ padding: spacing.lg, gap: spacing.md }}>
      <AppText variant="micro" tone="secondary" style={{ letterSpacing: 0.4, textTransform: "uppercase" }}>
        Question {index + 1}
      </AppText>
      <AppText variant="rowTitle" style={{ lineHeight: 22 }}>
        {prompt}
      </AppText>
      <View style={{ gap: spacing.sm }}>
        {options.map((opt) => {
          const selected = selectedOptionId === opt.id;
          return (
            <Pressable
              key={opt.id}
              accessibilityRole="radio"
              accessibilityState={{ selected }}
              onPress={() => {
                triggerSubtleFeedback();
                onSelectOption(opt.id);
              }}
              style={[
                styles.optionBox,
                {
                  minHeight: touchTargets.controlHeight,
                  borderColor: selected ? colors.accent : colors.border,
                  backgroundColor: selected ? colors.accentSoft : colors.surfaceMuted,
                  borderRadius: radius.md,
                  paddingHorizontal: spacing.md,
                  paddingVertical: spacing.sm + 2,
                },
              ]}
            >
              <AppText variant="body" color={selected ? colors.accent : colors.textPrimary}>
                {opt.label}
              </AppText>
            </Pressable>
          );
        })}
      </View>
    </SurfaceGroup>
  );
}

export function LeaveRequestForm({
  categories,
  selectedCategoryId,
  onSelectCategory,
  startDate,
  onChangeStartDate,
  endDate,
  onChangeEndDate,
  reason,
  onChangeReason,
  onSubmit,
  submitting,
  error,
}: {
  categories: Array<{ id: string; name: string }>;
  selectedCategoryId: string;
  onSelectCategory: (id: string) => void;
  startDate: string;
  onChangeStartDate: (val: string) => void;
  endDate: string;
  onChangeEndDate: (val: string) => void;
  reason: string;
  onChangeReason: (val: string) => void;
  onSubmit: () => void;
  submitting: boolean;
  error?: string | null;
}) {
  const { colors, spacing } = useAppTheme();
  const { t } = useAppLocale();
  return (
    <View style={{ gap: spacing.md }}>
      <SectionHeader title={t("New Request")} />
      <SurfaceGroup style={{ padding: spacing.lg, gap: spacing.md }}>
        <SelectInput
          label="Category"
          value={selectedCategoryId}
          options={categories.map((cat) => ({ label: cat.name, value: cat.id }))}
          onSelect={onSelectCategory}
        />
        <DatePickerField label="Start date" value={startDate} onChange={onChangeStartDate} />
        <DatePickerField label="End date" value={endDate} onChange={onChangeEndDate} />
        <TextInputField
          label="Reason"
          required
          value={reason}
          onChangeText={onChangeReason}
          placeholder="Brief reason for review"
          multiline
          numberOfLines={3}
        />
        {error ? (
          <AppText variant="micro" color={colors.error} accessibilityLiveRegion="polite">
            {error}
          </AppText>
        ) : null}
        <PrimaryButton label={t("Submit")} onPress={onSubmit} loading={submitting} />
      </SurfaceGroup>
    </View>
  );
}

export function MessageThread({
  messages,
}: {
  messages: Array<{ id: string; senderLabel: string; body: string; sentAt: string; isOwn: boolean }>;
}) {
  const { colors, radius, spacing } = useAppTheme();
  return (
    <View style={{ gap: spacing.sm }}>
      {messages.map((m) => (
        <View
          key={m.id}
          style={{
            alignSelf: m.isOwn ? "flex-end" : "flex-start",
            maxWidth: "84%",
            backgroundColor: m.isOwn ? colors.accent : colors.surface,
            borderColor: m.isOwn ? colors.accent : colors.border,
            borderWidth: 1,
            borderRadius: radius.lg,
            padding: spacing.md,
            gap: 4,
          }}
        >
          <AppText
            variant="micro"
            color={m.isOwn ? colors.accentForeground : colors.textSecondary}
            style={{ fontWeight: "600" }}
          >
            {m.senderLabel}
          </AppText>
          <AppText variant="body" color={m.isOwn ? colors.accentForeground : colors.textPrimary}>
            {m.body}
          </AppText>
          <AppText
            variant="micro"
            color={m.isOwn ? colors.accentForeground : colors.textSecondary}
            style={{ opacity: 0.85, fontSize: 11 }}
          >
            {new Date(m.sentAt).toLocaleString()}
          </AppText>
        </View>
      ))}
    </View>
  );
}

export function MessageComposer({
  value,
  onChangeText,
  onSend,
  sending = false,
  placeholder = "Write message...",
}: {
  value: string;
  onChangeText: (text: string) => void;
  onSend: () => void;
  sending?: boolean;
  placeholder?: string;
}) {
  const { colors, spacing } = useAppTheme();
  return (
    <View style={{ flexDirection: "row", alignItems: "flex-end", gap: spacing.sm }}>
      <View style={{ flex: 1 }}>
        <TextInputField value={value} onChangeText={onChangeText} placeholder={placeholder} />
      </View>
      <PrimaryButton
        label="Send"
        onPress={onSend}
        loading={sending}
        icon={<Send size={15} color={colors.accentForeground} strokeWidth={ICON_STROKE_WIDTH} />}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  calendarGrid: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  dayCell: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
  },
  rosterRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  statusPill: {
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  timerPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  optionBox: { borderWidth: 1, justifyContent: "center" },
});
