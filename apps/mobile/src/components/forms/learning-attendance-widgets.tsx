import React, { useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Clock, Send } from "lucide-react-native";
import { useAppTheme } from "@/theme/ThemeProvider";
import { AppButton, AppCard, AppInput } from "@/components/ui/primitives";

export type AttendanceDayStatus =
  | "PRESENT"
  | "ABSENT"
  | "LATE"
  | "HALF_DAY"
  | "ON_DUTY"
  | "LEAVE"
  | "NOT_MARKED";

export function AttendanceCalendar({
  days,
}: {
  days: Array<{ date: string; status: AttendanceDayStatus }>;
}) {
  const { colors, radius } = useAppTheme();

  const statusTone = (status: AttendanceDayStatus) => {
    switch (status) {
      case "PRESENT":
        return { bg: colors.successSoft, fg: colors.success, code: "P" };
      case "ABSENT":
        return { bg: colors.dangerSoft, fg: colors.danger, code: "A" };
      case "LATE":
      case "HALF_DAY":
        return { bg: colors.warningSoft, fg: colors.warning, code: "L" };
      case "LEAVE":
      case "ON_DUTY":
        return { bg: colors.infoSoft, fg: colors.info, code: "LV" };
      default:
        return { bg: colors.surfaceMuted, fg: colors.textSecondary, code: "-" };
    }
  };

  return (
    <View style={{ gap: 10 }}>
      <View style={styles.calendarGrid}>
        {days.map((day) => {
          const tone = statusTone(day.status);
          const dayNum = day.date.slice(8, 10);
          return (
            <View
              key={day.date}
              style={[
                styles.dayCell,
                { backgroundColor: tone.bg, borderRadius: radius.sm },
              ]}
            >
              <Text style={{ fontSize: 11, fontWeight: "700", color: tone.fg }}>{dayNum}</Text>
              <Text style={{ fontSize: 10, color: tone.fg }}>{tone.code}</Text>
            </View>
          );
        })}
      </View>
      <Text style={{ fontSize: 11, color: colors.textSecondary }}>
        Legend: P Present • A Absent • L Late/Half-day • LV Leave • - Unmarked (never counted absent)
      </Text>
    </View>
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
  const { colors, radius } = useAppTheme();
  const options: Array<"PRESENT" | "ABSENT" | "LATE"> = ["PRESENT", "ABSENT", "LATE"];

  return (
    <View style={{ gap: 8 }}>
      {rows.map((row) => (
        <View
          key={row.studentId}
          style={[
            styles.rosterRow,
            { backgroundColor: colors.card, borderColor: colors.border, borderRadius: radius.md },
          ]}
        >
          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 14, fontWeight: "700", color: colors.text }}>{row.studentName}</Text>
            <Text style={{ fontSize: 11, color: colors.textSecondary }}>{row.admissionNumber}</Text>
          </View>
          <View style={{ flexDirection: "row", gap: 6 }}>
            {options.map((opt) => {
              const selected = row.status === opt;
              const activeBg =
                opt === "PRESENT" ? colors.success : opt === "ABSENT" ? colors.danger : colors.warning;
              return (
                <Pressable
                  key={opt}
                  disabled={finalized}
                  onPress={() => onChangeStatus(row.studentId, opt)}
                  style={[
                    styles.statusPill,
                    {
                      borderColor: selected ? activeBg : colors.border,
                      backgroundColor: selected ? activeBg : colors.surfaceMuted,
                      borderRadius: radius.sm,
                    },
                  ]}
                >
                  <Text style={{ fontSize: 11, fontWeight: "700", color: selected ? "#FFF" : colors.textSecondary }}>
                    {opt[0]}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      ))}
    </View>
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
          backgroundColor: urgent ? colors.dangerSoft : colors.accentSoft,
          borderRadius: radius.pill,
        },
      ]}
    >
      <Clock size={14} color={urgent ? colors.danger : colors.accent} />
      <Text style={{ fontSize: 13, fontWeight: "700", color: urgent ? colors.danger : colors.accent }}>
        {String(mins).padStart(2, "0")}:{String(secs).padStart(2, "0")}
      </Text>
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
  const { colors, radius } = useAppTheme();
  return (
    <AppCard title={`Question ${index + 1}`}>
      <Text style={{ fontSize: 15, fontWeight: "600", color: colors.text, lineHeight: 22 }}>
        {prompt}
      </Text>
      <View style={{ gap: 8, marginTop: 6 }}>
        {options.map((opt) => {
          const selected = selectedOptionId === opt.id;
          return (
            <Pressable
              key={opt.id}
              onPress={() => onSelectOption(opt.id)}
              style={[
                styles.optionBox,
                {
                  borderColor: selected ? colors.accent : colors.border,
                  backgroundColor: selected ? colors.accentSoft : colors.card,
                  borderRadius: radius.md,
                },
              ]}
            >
              <Text style={{ fontSize: 14, color: colors.text, fontWeight: selected ? "700" : "400" }}>
                {opt.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </AppCard>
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
  const { colors, radius } = useAppTheme();
  return (
    <AppCard title="New Leave Application">
      <Text style={{ fontSize: 13, fontWeight: "600", color: colors.text }}>Leave Category</Text>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        {categories.map((cat) => {
          const active = cat.id === selectedCategoryId;
          return (
            <Pressable
              key={cat.id}
              onPress={() => onSelectCategory(cat.id)}
              style={{
                paddingHorizontal: 12,
                paddingVertical: 8,
                borderRadius: radius.pill,
                borderWidth: 1,
                borderColor: active ? colors.accent : colors.border,
                backgroundColor: active ? colors.accentSoft : colors.surfaceMuted,
              }}
            >
              <Text style={{ fontSize: 12, fontWeight: "600", color: active ? colors.accent : colors.text }}>
                {cat.name}
              </Text>
            </Pressable>
          );
        })}
      </View>
      <AppInput
        label="Start Date (YYYY-MM-DD)"
        value={startDate}
        onChangeText={onChangeStartDate}
        placeholder="2026-12-20"
      />
      <AppInput
        label="End Date (YYYY-MM-DD)"
        value={endDate}
        onChangeText={onChangeEndDate}
        placeholder="2026-12-21"
      />
      <AppInput
        label="Reason"
        value={reason}
        onChangeText={onChangeReason}
        placeholder="Enter brief reason for leave review"
        multiline
        numberOfLines={3}
      />
      {error ? <Text style={{ color: colors.danger, fontSize: 12 }}>{error}</Text> : null}
      <AppButton label="Submit Leave Request" onPress={onSubmit} loading={submitting} />
    </AppCard>
  );
}

export function MessageThread({
  messages,
}: {
  messages: Array<{ id: string; senderLabel: string; body: string; sentAt: string; isOwn: boolean }>;
}) {
  const { colors, radius } = useAppTheme();
  return (
    <View style={{ gap: 10 }}>
      {messages.map((m) => (
        <View
          key={m.id}
          style={{
            alignSelf: m.isOwn ? "flex-end" : "flex-start",
            maxWidth: "84%",
            backgroundColor: m.isOwn ? colors.accent : colors.card,
            borderColor: m.isOwn ? colors.accent : colors.border,
            borderWidth: 1,
            borderRadius: radius.lg,
            padding: 12,
            gap: 4,
          }}
        >
          <Text
            style={{
              fontSize: 11,
              fontWeight: "700",
              color: m.isOwn ? colors.accentForeground : colors.textSecondary,
            }}
          >
            {m.senderLabel}
          </Text>
          <Text style={{ fontSize: 14, color: m.isOwn ? colors.accentForeground : colors.text }}>
            {m.body}
          </Text>
          <Text
            style={{
              fontSize: 10,
              color: m.isOwn ? colors.accentForeground : colors.textSecondary,
              opacity: 0.8,
            }}
          >
            {new Date(m.sentAt).toLocaleString()}
          </Text>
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
  placeholder = "Write an authorized school inquiry...",
}: {
  value: string;
  onChangeText: (text: string) => void;
  onSend: () => void;
  sending?: boolean;
  placeholder?: string;
}) {
  const { colors } = useAppTheme();
  return (
    <View style={{ flexDirection: "row", alignItems: "flex-end", gap: 8 }}>
      <View style={{ flex: 1 }}>
        <AppInput value={value} onChangeText={onChangeText} placeholder={placeholder} />
      </View>
      <AppButton
        label="Send"
        onPress={onSend}
        loading={sending}
        icon={<Send size={15} color={colors.accentForeground} />}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  calendarGrid: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  dayCell: {
    width: 40,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
  },
  rosterRow: {
    borderWidth: 1,
    padding: 10,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  statusPill: {
    width: 34,
    height: 34,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  timerPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  optionBox: { borderWidth: 1, padding: 12 },
});
