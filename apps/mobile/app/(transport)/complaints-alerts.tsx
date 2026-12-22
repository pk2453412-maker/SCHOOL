import React, { useState } from "react";
import {
  RefreshControl,
  ScrollView,
  View } from "react-native";
import { useQuery,
  useQueryClient } from "@tanstack/react-query";
import { MessageSquareWarning,
  Plus } from "lucide-react-native";
import { toConciseErrorMessage } from "@/api/session-client";
import {
  AppButton,
  AppScreen,
  AppText,
  BottomSheet,
  FilterChip,
  ScreenHeader,
  SurfaceGroup,
  useAppTheme,
} from "@/design-system";
import {
  AppInput,
  ErrorBanner,
  SkeletonList,
} from "@/features/transport-manager/TransportDesignAdapters";
import {
  createTransportComplaintApi,
  fetchTransportComplaintsApi,
  invalidateTransportManager,
  updateTransportComplaintApi,
} from "@/features/transport-manager/transport-api";
import { useTransportLocale } from "@/features/transport-manager/transport-locale";
import { TransportStatusBadge } from "@/features/transport-manager/TransportStatusBadges";
import { useAuthStore } from "@/stores/auth.store";

interface ComplaintRow {
  id: string;
  complaintNumber: string;
  category: string;
  priority: string;
  title: string;
  description: string;
  status: string;
  resolutionRemarks?: string | null;
}

export default function TransportComplaintsAlertsScreen() {
  const { colors, scheme, spacing } = useAppTheme();
  const isDark = scheme === "dark";
  const { t } = useTransportLocale();
  const queryClient = useQueryClient();
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const epoch = useAuthStore((s) => s.workspaceEpoch);

  const [open, setOpen] = useState(false);
  const [category, setCategory] = useState("BUS_DELAY");
  const [priority, setPriority] = useState<"NORMAL" | "HIGH" | "URGENT">("NORMAL");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const query = useQuery({
    queryKey: ["transport-complaints-list", bootstrap?.school.id, epoch],
    queryFn: () => fetchTransportComplaintsApi(),
    enabled: Boolean(bootstrap),
  });

  const complaints = (query.data?.complaints ?? []) as ComplaintRow[];

  const createComplaint = async () => {
    setSaving(true);
    setError(null);
    try {
      await createTransportComplaintApi({
        category,
        priority,
        title: title.trim(),
        description: description.trim(),
      });
      await query.refetch();
      invalidateTransportManager(queryClient);
      setOpen(false);
      setTitle("");
      setDescription("");
    } catch (err) {
      setError(toConciseErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const resolveComplaint = async (id: string, status: "ESCALATED" | "RESOLVED") => {
    setError(null);
    try {
      await updateTransportComplaintApi(id, {
        status,
        resolutionRemarks: status === "RESOLVED" ? "Resolved by Transport Manager" : "Escalated urgent student safety concern",
      });
      await query.refetch();
      invalidateTransportManager(queryClient);
    } catch (err) {
      setError(toConciseErrorMessage(err));
    }
  };

  return (
    <AppScreen>
      <ScreenHeader
        title={t("Complaints")}
        subtitle={`${complaints.length} complaints`}
        rightAction={
          <AppButton compact variant="primary" label="Log Complaint" icon={<Plus size={14} color="#FFFFFF" />} onPress={() => setOpen(true)} />
        }
      />

      <ScrollView
        contentContainerStyle={{ padding: spacing.lg, gap: spacing.md, paddingBottom: 48 }}
        refreshControl={<RefreshControl refreshing={query.isRefetching} onRefresh={() => void query.refetch()} />}
      >
        {error ? <ErrorBanner message={error} onRetry={() => setError(null)} /> : null}

        {query.isLoading ? (
          <SkeletonList count={4} />
        ) : (
          complaints.map((c) => (
            <SurfaceGroup key={c.id} style={{ padding: spacing.md, gap: 8 }}>
              <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", gap: 8 }}>
                <View style={{ flex: 1 }}>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                    <MessageSquareWarning size={15} color={c.priority === "URGENT" ? colors.error : colors.accent} />
                    <AppText variant="bodyMedium" color={colors.textPrimary}>
                      {c.complaintNumber} • {c.title}
                    </AppText>
                  </View>
                  <AppText variant="micro" tone="secondary">
                    {c.category.replace(/_/g, " ")} • {c.priority}
                  </AppText>
                  <AppText variant="micro" color={colors.textPrimary}>{c.description}</AppText>
                </View>
                <TransportStatusBadge label={c.status} status={c.status === "RESOLVED" ? "COMPLETED" : c.priority === "URGENT" ? "CRITICAL" : "PENDING"} isDark={isDark} />
              </View>

              {c.status !== "RESOLVED" && c.status !== "CLOSED" ? (
                <View style={{ flexDirection: "row", gap: 8 }}>
                  <AppButton compact variant="outline" label={t("Escalate")} onPress={() => void resolveComplaint(c.id, "ESCALATED")} />
                  <AppButton compact variant="primary" label={t("Resolve")} onPress={() => void resolveComplaint(c.id, "RESOLVED")} />
                </View>
              ) : null}
            </SurfaceGroup>
          ))
        )}
      </ScrollView>

      <BottomSheet visible={open} title="Register Transport Complaint" onClose={() => setOpen(false)}>
        <View style={{ gap: spacing.md }}>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
            {(["BUS_DELAY", "MISSED_PICKUP", "ROUTE_ISSUE", "STOP_ISSUE", "DRIVER_BEHAVIOUR", "CONDUCTOR_BEHAVIOUR", "VEHICLE_CONDITION", "FEE_ENQUIRY", "GPS_ISSUE", "PICKUP_DROP_ISSUE", "STUDENT_SAFETY"] as const).map((cat) => (
              <FilterChip key={cat} label={cat.replace(/_/g, " ")} selected={category === cat} onPress={() => setCategory(cat)} />
            ))}
          </View>
          <View style={{ flexDirection: "row", gap: 6 }}>
            {(["NORMAL", "HIGH", "URGENT"] as const).map((pr) => (
              <FilterChip key={pr} label={pr} selected={priority === pr} onPress={() => setPriority(pr)} />
            ))}
          </View>
          <AppInput label="Title" value={title} onChangeText={setTitle} />
          <AppInput label="Complaint Description" value={description} onChangeText={setDescription} />
          <AppButton variant="primary" loading={saving} label={t("Save")} onPress={() => void createComplaint()} />
        </View>
      </BottomSheet>
    </AppScreen>
  );
}
