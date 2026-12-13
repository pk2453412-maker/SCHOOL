import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Bell, BookOpen, CheckCircle2, Clock, CreditCard, FileText } from "lucide-react-native";
import { useAppTheme } from "@/theme/ThemeProvider";
import { AppButton, AppCard } from "@/components/ui/primitives";

export function DashboardMetricCard({
  label,
  value,
  hint,
  tone = "default",
  onPress,
}: {
  label: string;
  value: string | number;
  hint?: string;
  tone?: "default" | "accent" | "success" | "warning" | "danger";
  onPress?: () => void;
}) {
  const { colors, radius, spacing } = useAppTheme();
  const accentColor = {
    default: colors.text,
    accent: colors.accent,
    success: colors.success,
    warning: colors.warning,
    danger: colors.danger,
  }[tone];

  const inner = (
    <View
      style={[
        styles.metricBox,
        {
          backgroundColor: colors.card,
          borderColor: colors.border,
          borderRadius: radius.lg,
          padding: spacing.md,
        },
      ]}
    >
      <Text numberOfLines={1} style={{ fontSize: 12, color: colors.textSecondary, fontWeight: "600" }}>
        {label}
      </Text>
      <Text style={{ fontSize: 22, fontWeight: "700", color: accentColor, marginTop: 4 }}>
        {value}
      </Text>
      {hint ? (
        <Text numberOfLines={1} style={{ fontSize: 11, color: colors.textSecondary, marginTop: 4 }}>
          {hint}
        </Text>
      ) : null}
    </View>
  );

  if (onPress) {
    return (
      <Pressable onPress={onPress} style={{ flex: 1, minWidth: "46%" }}>
        {inner}
      </Pressable>
    );
  }
  return <View style={{ flex: 1, minWidth: "46%" }}>{inner}</View>;
}

export function QuickActionGrid({
  actions,
}: {
  actions: Array<{
    key: string;
    label: string;
    icon: React.ReactNode;
    onPress: () => void;
  }>;
}) {
  const { colors, radius, spacing } = useAppTheme();
  return (
    <View style={styles.grid}>
      {actions.map((action) => (
        <Pressable
          key={action.key}
          onPress={action.onPress}
          style={({ pressed }) => [
            styles.actionTile,
            {
              backgroundColor: colors.card,
              borderColor: colors.border,
              borderRadius: radius.md,
              padding: spacing.md,
              opacity: pressed ? 0.85 : 1,
            },
          ]}
        >
          <View style={[styles.actionIcon, { backgroundColor: colors.accentSoft }]}>
            {action.icon}
          </View>
          <Text numberOfLines={2} style={{ fontSize: 12, fontWeight: "600", color: colors.text }}>
            {action.label}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}

export function TimetableCard({
  subjectName,
  startTime,
  endTime,
  teacherName,
  roomCode,
  isSubstitute = false,
}: {
  subjectName: string;
  startTime: string;
  endTime: string;
  teacherName?: string | null;
  roomCode?: string | null;
  isSubstitute?: boolean;
}) {
  const { colors, radius } = useAppTheme();
  return (
    <View
      style={[
        styles.rowCard,
        {
          backgroundColor: colors.card,
          borderColor: isSubstitute ? colors.warning : colors.border,
          borderRadius: radius.md,
        },
      ]}
    >
      <View style={[styles.timeBadge, { backgroundColor: colors.accentSoft, borderRadius: radius.sm }]}>
        <Clock size={12} color={colors.accent} />
        <Text style={{ fontSize: 12, fontWeight: "700", color: colors.accent }}>
          {startTime}
        </Text>
        <Text style={{ fontSize: 10, color: colors.textSecondary }}>{endTime}</Text>
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={{ fontSize: 15, fontWeight: "700", color: colors.text }}>{subjectName}</Text>
        <Text style={{ fontSize: 12, color: colors.textSecondary }}>
          {[teacherName, roomCode ? `Room ${roomCode}` : null].filter(Boolean).join(" • ") ||
            "Scheduled session"}
        </Text>
        {isSubstitute ? (
          <Text style={{ fontSize: 11, fontWeight: "600", color: colors.warning }}>
            Substitution published
          </Text>
        ) : null}
      </View>
    </View>
  );
}

export function HomeworkCard({
  title,
  subjectName,
  dueDate,
  status,
  marksLabel,
  onPress,
}: {
  title: string;
  subjectName?: string | null;
  dueDate?: string | null;
  status: string;
  marksLabel?: string | null;
  onPress?: () => void;
}) {
  const { colors, radius } = useAppTheme();
  const isDone = status === "SUBMITTED" || status === "GRADED";
  return (
    <Pressable
      onPress={onPress}
      style={[
        styles.rowCard,
        { backgroundColor: colors.card, borderColor: colors.border, borderRadius: radius.md },
      ]}
    >
      <View style={[styles.circleIcon, { backgroundColor: isDone ? colors.successSoft : colors.accentSoft }]}>
        <BookOpen size={16} color={isDone ? colors.success : colors.accent} />
      </View>
      <View style={{ flex: 1, gap: 3 }}>
        <Text numberOfLines={2} style={{ fontSize: 14, fontWeight: "700", color: colors.text }}>
          {title}
        </Text>
        <Text style={{ fontSize: 12, color: colors.textSecondary }}>
          {[subjectName, dueDate ? `Due ${dueDate}` : null].filter(Boolean).join(" • ")}
        </Text>
        {marksLabel ? (
          <Text style={{ fontSize: 12, fontWeight: "600", color: colors.success }}>{marksLabel}</Text>
        ) : null}
      </View>
      <View
        style={[
          styles.pill,
          {
            backgroundColor: isDone ? colors.successSoft : colors.warningSoft,
            borderRadius: radius.pill,
          },
        ]}
      >
        <Text
          style={{
            fontSize: 11,
            fontWeight: "700",
            color: isDone ? colors.success : colors.warning,
          }}
        >
          {status}
        </Text>
      </View>
    </Pressable>
  );
}

export function ResultCard({
  examTitle,
  subjectSummary,
  gradeOrScore,
  publishedAt,
  onDownloadReport,
}: {
  examTitle: string;
  subjectSummary: string;
  gradeOrScore: string;
  publishedAt?: string | null;
  onDownloadReport?: () => void;
}) {
  const { colors } = useAppTheme();
  return (
    <AppCard
      title={examTitle}
      subtitle={publishedAt ? `Published ${publishedAt}` : "Published result"}
      right={
        <Text style={{ fontSize: 16, fontWeight: "700", color: colors.accent }}>
          {gradeOrScore}
        </Text>
      }
    >
      <Text style={{ fontSize: 13, color: colors.textSecondary }}>{subjectSummary}</Text>
      {onDownloadReport ? (
        <AppButton
          label="Open Report Card"
          variant="outline"
          onPress={onDownloadReport}
          icon={<FileText size={16} color={colors.accent} />}
        />
      ) : null}
    </AppCard>
  );
}

export function FeeBalanceCard({
  invoiceNumber,
  title,
  dueDate,
  balanceLabel,
  status,
  onPayPress,
}: {
  invoiceNumber: string;
  title: string;
  dueDate: string;
  balanceLabel: string;
  status: string;
  onPayPress?: () => void;
}) {
  const { colors } = useAppTheme();
  return (
    <AppCard
      title={title}
      subtitle={`Invoice ${invoiceNumber} • Due ${dueDate}`}
      right={
        <Text style={{ fontSize: 16, fontWeight: "700", color: colors.text }}>
          {balanceLabel}
        </Text>
      }
    >
      <View style={styles.between}>
        <Text style={{ fontSize: 12, fontWeight: "600", color: colors.warning }}>{status}</Text>
        {onPayPress ? (
          <AppButton
            label="Pay Online"
            onPress={onPayPress}
            icon={<CreditCard size={15} color={colors.accentForeground} />}
          />
        ) : null}
      </View>
    </AppCard>
  );
}

export function PaymentStatusCard({
  receiptNumber,
  amountLabel,
  provider,
  status,
  paidAt,
  onOpenReceipt,
}: {
  receiptNumber: string;
  amountLabel: string;
  provider: string;
  status: string;
  paidAt: string;
  onOpenReceipt?: () => void;
}) {
  const { colors } = useAppTheme();
  const isVerified = status === "VERIFIED" || status === "CAPTURED" || status === "PAID";
  return (
    <AppCard
      title={`Receipt ${receiptNumber}`}
      subtitle={`${provider} • ${paidAt}`}
      right={
        <Text style={{ fontSize: 15, fontWeight: "700", color: isVerified ? colors.success : colors.warning }}>
          {amountLabel}
        </Text>
      }
    >
      <View style={styles.between}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
          <CheckCircle2 size={14} color={isVerified ? colors.success : colors.warning} />
          <Text style={{ fontSize: 12, fontWeight: "600", color: colors.textSecondary }}>
            {status}
          </Text>
        </View>
        {onOpenReceipt && isVerified ? (
          <AppButton label="View Receipt PDF" variant="secondary" onPress={onOpenReceipt} />
        ) : null}
      </View>
    </AppCard>
  );
}

export function TaskCard({
  title,
  priority,
  dueDate,
  status,
  description,
  onUpdateStatus,
}: {
  title: string;
  priority: string;
  dueDate?: string | null;
  status: string;
  description?: string | null;
  onUpdateStatus?: () => void;
}) {
  const { colors } = useAppTheme();
  return (
    <AppCard
      title={title}
      subtitle={[`Priority: ${priority}`, dueDate ? `Due ${dueDate}` : null].filter(Boolean).join(" • ")}
      right={<Text style={{ fontSize: 12, fontWeight: "700", color: colors.accent }}>{status}</Text>}
    >
      {description ? <Text style={{ fontSize: 13, color: colors.textSecondary }}>{description}</Text> : null}
      {onUpdateStatus ? (
        <AppButton label="Update Progress" variant="secondary" onPress={onUpdateStatus} />
      ) : null}
    </AppCard>
  );
}

export function ApprovalCard({
  category,
  title,
  requesterName,
  submittedAt,
  summary,
  onApprove,
  onReject,
  busy = false,
}: {
  category: string;
  title: string;
  requesterName: string;
  submittedAt: string;
  summary: string;
  onApprove: () => void;
  onReject: () => void;
  busy?: boolean;
}) {
  const { colors } = useAppTheme();
  return (
    <AppCard
      title={title}
      subtitle={`${category} • ${requesterName} • ${submittedAt}`}
    >
      <Text style={{ fontSize: 13, color: colors.textSecondary }}>{summary}</Text>
      <View style={{ flexDirection: "row", gap: 10, marginTop: 4 }}>
        <View style={{ flex: 1 }}>
          <AppButton label="Reject" variant="outline" onPress={onReject} disabled={busy} />
        </View>
        <View style={{ flex: 1 }}>
          <AppButton label="Approve" onPress={onApprove} loading={busy} />
        </View>
      </View>
    </AppCard>
  );
}

export function NotificationList({
  items,
  onPressItem,
}: {
  items: Array<{
    id: string;
    title: string;
    body: string;
    createdAt: string;
    readAt?: string | null;
    actionPath?: string | null;
  }>;
  onPressItem: (item: { id: string; actionPath?: string | null }) => void;
}) {
  const { colors, radius, spacing } = useAppTheme();
  return (
    <View style={{ gap: spacing.sm }}>
      {items.map((item) => {
        const unread = !item.readAt;
        return (
          <Pressable
            key={item.id}
            onPress={() => onPressItem(item)}
            style={[
              styles.rowCard,
              {
                backgroundColor: colors.card,
                borderColor: unread ? colors.accent : colors.border,
                borderRadius: radius.md,
              },
            ]}
          >
            <View style={[styles.circleIcon, { backgroundColor: unread ? colors.accentSoft : colors.surfaceMuted }]}>
              <Bell size={16} color={unread ? colors.accent : colors.textSecondary} />
            </View>
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={{ fontSize: 14, fontWeight: unread ? "700" : "600", color: colors.text }}>
                {item.title}
              </Text>
              <Text numberOfLines={2} style={{ fontSize: 12, color: colors.textSecondary }}>
                {item.body}
              </Text>
              <Text style={{ fontSize: 11, color: colors.textSecondary }}>
                {new Date(item.createdAt).toLocaleString()}
              </Text>
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  metricBox: { borderWidth: 1 },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  actionTile: {
    width: "48%",
    borderWidth: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  actionIcon: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  rowCard: {
    borderWidth: 1,
    padding: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  timeBadge: {
    paddingHorizontal: 10,
    paddingVertical: 8,
    alignItems: "center",
    minWidth: 68,
  },
  circleIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
  },
  pill: { paddingHorizontal: 10, paddingVertical: 4 },
  between: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10 },
});
