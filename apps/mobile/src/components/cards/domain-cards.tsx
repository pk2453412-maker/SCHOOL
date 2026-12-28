import React from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { BookOpen, CheckCircle2, ChevronRight } from "lucide-react-native";
import {
  useAppTheme,
  AppButton,
  AppText,
  ICON_STROKE_WIDTH,
  ListRow,
  MetricTile,
  StatusIndicator,
  SurfaceGroup,
} from "@/design-system";

export { MetricTile as DashboardMetricCard };

export function QuickActionGrid({
  actions,
}: {
  actions: Array<{
    key: string;
    label: string;
    icon: React.ReactNode;
    onPress: () => void;
    subtitle?: string;
  }>;
}) {
  const { colors, spacing } = useAppTheme();
  return (
    <SurfaceGroup>
      {actions.map((action, idx) => (
        <ListRow
          key={action.key}
          title={action.label}
          subtitle={action.subtitle}
          leading={
            <View
              style={[
                styles.rowIcon,
                { backgroundColor: colors.accentSoft, marginRight: spacing.xs },
              ]}
            >
              {action.icon}
            </View>
          }
          showChevron
          showDivider={idx < actions.length - 1}
          onPress={action.onPress}
        />
      ))}
    </SurfaceGroup>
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
  const { colors, spacing, radius } = useAppTheme();
  return (
    <View
      style={[
        styles.rowItem,
        {
          backgroundColor: colors.surface,
          borderColor: isSubstitute ? colors.warning : colors.border,
          borderRadius: radius.md,
          padding: spacing.md,
        },
      ]}
    >
      <View style={styles.timeStrip}>
        <AppText variant="bodyMedium" color={colors.accent} tabular>
          {startTime}
        </AppText>
        <AppText variant="micro" tone="secondary" tabular>
          {endTime}
        </AppText>
      </View>
      <View
        style={{
          width: 3,
          alignSelf: "stretch",
          borderRadius: radius.pill,
          backgroundColor: isSubstitute ? colors.warning : colors.accent,
        }}
      />
      <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
        <AppText variant="rowTitle" numberOfLines={1}>
          {subjectName}
        </AppText>
        <AppText variant="micro" tone="secondary" numberOfLines={1}>
          {[teacherName, roomCode ? `Room ${roomCode}` : null].filter(Boolean).join(" • ") || "Scheduled"}
        </AppText>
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
  const { colors, radius, spacing, touchTargets } = useAppTheme();
  const isDone = status === "SUBMITTED" || status === "GRADED";
  return (
    <Pressable
      accessibilityRole={onPress ? "button" : undefined}
      onPress={onPress}
      style={[
        styles.rowItem,
        {
          minHeight: touchTargets.listRowMinHeight,
          backgroundColor: colors.surface,
          borderColor: colors.border,
          borderRadius: radius.md,
          padding: spacing.md,
        },
      ]}
    >
      <View style={[styles.circleIcon, { backgroundColor: isDone ? colors.successSoft : colors.accentSoft }]}>
        <BookOpen size={16} color={isDone ? colors.success : colors.accent} strokeWidth={ICON_STROKE_WIDTH} />
      </View>
      <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
        <AppText variant="rowTitle" numberOfLines={2}>
          {title}
        </AppText>
        <AppText variant="micro" tone="secondary" numberOfLines={1}>
          {[subjectName, dueDate ? `Due ${dueDate}` : null, marksLabel].filter(Boolean).join(" • ")}
        </AppText>
      </View>
      <StatusIndicator label={status} tone={isDone ? "success" : "warning"} showIcon={false} />
      {onPress ? <ChevronRight size={16} color={colors.textMuted} strokeWidth={ICON_STROKE_WIDTH} /> : null}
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
  const { colors, radius, spacing } = useAppTheme();
  return (
    <View
      style={[
        styles.sectionCard,
        {
          backgroundColor: colors.surface,
          borderColor: colors.border,
          borderRadius: radius.lg,
          padding: spacing.lg,
          gap: spacing.sm,
        },
      ]}
    >
      <View style={styles.between}>
        <View style={{ flex: 1, minWidth: 0 }}>
          <AppText variant="rowTitle" numberOfLines={1}>
            {examTitle}
          </AppText>
          <AppText variant="micro" tone="secondary" numberOfLines={1}>
            {publishedAt ?? subjectSummary}
          </AppText>
        </View>
        <AppText variant="sectionTitle" color={colors.accent} tabular>
          {gradeOrScore}
        </AppText>
      </View>
      {onDownloadReport ? (
        <AppButton label="Open Report Card" variant="outline" compact onPress={onDownloadReport} />
      ) : null}
    </View>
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
  const { colors, radius, spacing } = useAppTheme();
  return (
    <View
      style={[
        styles.sectionCard,
        {
          backgroundColor: colors.surface,
          borderColor: colors.border,
          borderRadius: radius.lg,
          padding: spacing.lg,
          gap: spacing.sm,
        },
      ]}
    >
      <View style={styles.between}>
        <View style={{ flex: 1, minWidth: 0 }}>
          <AppText variant="rowTitle" numberOfLines={1}>
            {title}
          </AppText>
          <AppText variant="micro" tone="secondary" tabular numberOfLines={1}>
            {invoiceNumber} • Due {dueDate}
          </AppText>
        </View>
        <AppText variant="sectionTitle" tabular>
          {balanceLabel}
        </AppText>
      </View>
      <View style={styles.between}>
        <StatusIndicator label={status} tone={status === "PAID" ? "success" : "warning"} />
        {onPayPress ? <AppButton label="Pay Online" compact onPress={onPayPress} /> : null}
      </View>
    </View>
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
  const { colors, radius, spacing } = useAppTheme();
  const isVerified = status === "VERIFIED" || status === "CAPTURED" || status === "PAID";
  return (
    <View
      style={[
        styles.sectionCard,
        {
          backgroundColor: colors.surface,
          borderColor: colors.border,
          borderRadius: radius.lg,
          padding: spacing.lg,
          gap: spacing.sm,
        },
      ]}
    >
      <View style={styles.between}>
        <View style={{ flex: 1, minWidth: 0 }}>
          <AppText variant="rowTitle" numberOfLines={1}>
            Receipt {receiptNumber}
          </AppText>
          <AppText variant="micro" tone="secondary" numberOfLines={1}>
            {provider} • {paidAt}
          </AppText>
        </View>
        <AppText variant="sectionTitle" color={isVerified ? colors.success : colors.warningText} tabular>
          {amountLabel}
        </AppText>
      </View>
      <View style={styles.between}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
          <CheckCircle2
            size={14}
            color={isVerified ? colors.success : colors.warningText}
            strokeWidth={ICON_STROKE_WIDTH}
          />
          <AppText variant="micro" tone="secondary">
            {status}
          </AppText>
        </View>
        {onOpenReceipt && isVerified ? (
          <AppButton label="View Receipt PDF" variant="secondary" compact onPress={onOpenReceipt} />
        ) : null}
      </View>
    </View>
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
  const { colors, radius, spacing } = useAppTheme();
  return (
    <View
      style={[
        styles.sectionCard,
        {
          backgroundColor: colors.surface,
          borderColor: colors.border,
          borderRadius: radius.lg,
          padding: spacing.lg,
          gap: spacing.sm,
        },
      ]}
    >
      <View style={styles.between}>
        <View style={{ flex: 1, minWidth: 0 }}>
          <AppText variant="rowTitle">{title}</AppText>
          <AppText variant="micro" tone="secondary" tabular>
            {[priority, dueDate ? `Due ${dueDate}` : null].filter(Boolean).join(" • ")}
          </AppText>
        </View>
        <StatusIndicator
          label={status}
          tone={status === "COMPLETED" ? "success" : "accent"}
          showIcon={false}
        />
      </View>
      {description ? (
        <AppText variant="meta" tone="secondary">
          {description}
        </AppText>
      ) : null}
      {onUpdateStatus ? (
        <AppButton label="Update Progress" variant="secondary" compact onPress={onUpdateStatus} />
      ) : null}
    </View>
  );
}

export function ApprovalCard({
  stacked = false,
  category,
  title,
  requesterName,
  submittedAt,
  summary,
  onApprove,
  onReject,
  onPress,
  busy = false,
}: {
  stacked?: boolean;
  category: string;
  title: string;
  requesterName: string;
  submittedAt: string;
  summary: string;
  onApprove?: () => void;
  onReject?: () => void;
  onPress?: () => void;
  busy?: boolean;
}) {
  const { colors, radius, spacing } = useAppTheme();
  return (
    <View
      style={[
        styles.sectionCard,
        {
          backgroundColor: colors.surface,
          borderColor: colors.border,
          borderRadius: stacked ? 16 : radius.lg,
          padding: spacing.lg,
          gap: spacing.sm,
        },
      ]}
    >
      <Pressable
        disabled={!onPress}
        onPress={onPress}
        accessibilityRole={onPress ? "button" : undefined}
        style={{ gap: spacing.xs }}
      >
        <View style={stacked ? { alignItems: "flex-start", gap: spacing.sm } : styles.between}>
          <View style={stacked ? { gap: spacing.xs } : { flex: 1, minWidth: 0 }}>
            <AppText variant="rowTitle" numberOfLines={stacked ? 2 : 1} style={stacked && { fontWeight: "700" }}>
              {title}
            </AppText>
            <AppText variant="micro" tone="secondary" tabular numberOfLines={stacked ? 2 : 1}>
              {category} • {requesterName}
            </AppText>
          </View>
          <StatusIndicator label={submittedAt.replace(/_/g, " ")} tone="warning" showIcon={false} />
        </View>
        {summary ? (
          <AppText variant="meta" tone="secondary" numberOfLines={2}>
            {summary}
          </AppText>
        ) : null}
      </Pressable>
      {onApprove || onReject ? (
        <View style={{ flexDirection: "row", gap: spacing.sm, marginTop: spacing.xs }}>
          {onReject ? (
            <View style={{ flex: 1 }}>
              <AppButton label="Reject" variant="outline" compact onPress={onReject} disabled={busy} />
            </View>
          ) : null}
          {onApprove ? (
            <View style={{ flex: 1 }}>
              <AppButton label="Approve" compact onPress={onApprove} loading={busy} />
            </View>
          ) : null}
        </View>
      ) : null}
    </View>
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
  const { colors, spacing } = useAppTheme();
  return (
    <SurfaceGroup>
      {items.map((item, idx) => {
        const unread = !item.readAt;
        return (
          <ListRow
            key={item.id}
            title={item.title}
            subtitle={`${item.body}\n${new Date(item.createdAt).toLocaleString()}`}
            leading={
              <View
                style={[
                  styles.unreadDot,
                  {
                    backgroundColor: unread ? colors.accent : colors.border,
                    marginRight: spacing.xs,
                  },
                ]}
              />
            }
            showChevron={Boolean(item.actionPath)}
            showDivider={idx < items.length - 1}
            onPress={() => onPressItem(item)}
          />
        );
      })}
    </SurfaceGroup>
  );
}

const styles = StyleSheet.create({
  rowIcon: {
    width: 34,
    height: 34,
    borderRadius: 9,
    alignItems: "center",
    justifyContent: "center",
  },
  rowItem: {
    borderWidth: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  sectionCard: {
    borderWidth: 1,
  },
  timeStrip: {
    width: 52,
    alignItems: "flex-start",
  },
  circleIcon: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: "center",
    justifyContent: "center",
  },
  between: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  unreadDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
});
