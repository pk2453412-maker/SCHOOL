import React, { useState } from "react";
import {
  Linking,
  RefreshControl,
  ScrollView,
  View } from "react-native";
import { useQuery,
  useQueryClient } from "@tanstack/react-query";
import { CheckCircle2,
  PhoneCall,
  Plus,
  ShieldAlert,
  Truck } from "lucide-react-native";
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
  createEmergencyAlertApi,
  fetchEmergencyAlertsApi,
  invalidateTransportManager,
  updateEmergencyAlertApi,
} from "@/features/transport-manager/transport-api";
import { useTransportLocale } from "@/features/transport-manager/transport-locale";
import { TransportStatusBadge } from "@/features/transport-manager/TransportStatusBadges";
import { useAuthStore } from "@/stores/auth.store";

interface EmergencyRow {
  id: string;
  category: string;
  severity: string;
  status: string;
  title: string;
  description: string;
  affectedPassengerCount?: number | null;
  lastConfirmedLatitude?: string | number | null;
  lastConfirmedLongitude?: string | number | null;
  lastLocationAt?: string | null;
  createdAt: string;
}

export default function TransportEmergencyScreen() {
  const { colors, scheme, spacing } = useAppTheme();
  const isDark = scheme === "dark";
  const { t } = useTransportLocale();
  const queryClient = useQueryClient();
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const epoch = useAuthStore((s) => s.workspaceEpoch);

  const [open, setOpen] = useState(false);
  const [category, setCategory] = useState("BREAKDOWN");
  const [severity, setSeverity] = useState<"HIGH" | "CRITICAL">("CRITICAL");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [deliveryNotice, setDeliveryNotice] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const query = useQuery({
    queryKey: ["transport-emergencies-list", bootstrap?.school.id, epoch],
    queryFn: () => fetchEmergencyAlertsApi(),
    enabled: Boolean(bootstrap),
    refetchInterval: 30_000,
  });

  const alerts = (query.data?.alerts ?? []) as EmergencyRow[];

  const createAlert = async () => {
    setSaving(true);
    setError(null);
    setDeliveryNotice(null);
    try {
      const res = (await createEmergencyAlertApi({
        category,
        severity,
        title: title.trim(),
        description: description.trim(),
      })) as { notifiedAdmins?: number };
      setDeliveryNotice(
        `Emergency persisted in backend audit and dispatched to ${res.notifiedAdmins ?? 0} school administrator(s).`,
      );
      await query.refetch();
      invalidateTransportManager(queryClient);
      setOpen(false);
      setTitle("");
      setDescription("");
    } catch (err) {
      // Never claim emergency delivery succeeded on failure! Provide explicit phone fallback.
      setError(`${toConciseErrorMessage(err)} Call School Admin / 112 directly using telephone fallback.`);
    } finally {
      setSaving(false);
    }
  };

  const updateAlert = async (alertId: string, action: "ACKNOWLEDGE" | "DISPATCH_ASSISTANCE" | "RESOLVE") => {
    setError(null);
    try {
      await updateEmergencyAlertApi(alertId, {
        action,
        note: `${action} confirmed by Transport Manager`,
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
        title={t("Emergency Center")}
        subtitle={`${alerts.filter((a) => a.status !== "RESOLVED").length} active`}
        rightAction={
          <AppButton compact variant="danger" label="Raise SOS" icon={<Plus size={14} color="#FFFFFF" />} onPress={() => setOpen(true)} />
        }
      />

      <ScrollView
        contentContainerStyle={{ padding: spacing.lg, gap: spacing.md, paddingBottom: 48 }}
        refreshControl={<RefreshControl refreshing={query.isRefetching} onRefresh={() => void query.refetch()} />}
      >
        <SurfaceGroup style={{ padding: spacing.md, borderColor: colors.error, backgroundColor: colors.errorSoft, gap: 6 }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
            <ShieldAlert size={16} color={colors.error} />
            <AppText variant="bodyMedium" color={colors.error}>
              Life-Safety & Offline Fallback Notice
            </AppText>
          </View>
          <AppText variant="micro" color={colors.textPrimary}>
            This console supports school transport coordination and is not a replacement for national emergency services (112 / 108 / Police) or medical personnel.
          </AppText>
          <View style={{ flexDirection: "row", gap: 8 }}>
            <AppButton compact variant="danger" label="Dial 112 Emergency" icon={<PhoneCall size={14} color="#FFFFFF" />} onPress={() => void Linking.openURL("tel:112")} />
            <AppButton compact variant="outline" label="Dial Ambulance 108" icon={<PhoneCall size={14} color={colors.accent} />} onPress={() => void Linking.openURL("tel:108")} />
          </View>
        </SurfaceGroup>

        {deliveryNotice ? (
          <SurfaceGroup style={{ padding: spacing.md, borderColor: colors.success, backgroundColor: colors.successSoft }}>
            <AppText variant="micro" color={colors.success}>{deliveryNotice}</AppText>
          </SurfaceGroup>
        ) : null}

        {error ? <ErrorBanner message={error} onRetry={() => setError(null)} /> : null}

        {query.isLoading ? (
          <SkeletonList count={4} />
        ) : (
          alerts.map((al) => (
            <SurfaceGroup key={al.id} style={{ padding: spacing.md, gap: 8 }}>
              <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", gap: 8 }}>
                <View style={{ flex: 1 }}>
                  <AppText variant="bodyMedium" color={colors.textPrimary}>
                    {al.title} ({al.category.replace(/_/g, " ")})
                  </AppText>
                  <AppText variant="micro" tone="secondary">
                    {al.description}
                  </AppText>
                  <AppText variant="micro" tone="secondary">
                    {al.lastConfirmedLatitude != null
                      ? `Last GPS: ${al.lastConfirmedLatitude}, ${al.lastConfirmedLongitude}`
                      : "Last GPS: Not attached"}
                  </AppText>
                </View>
                <TransportStatusBadge label={al.status} status={al.status === "RESOLVED" ? "COMPLETED" : "CRITICAL"} isDark={isDark} />
              </View>

              {al.status !== "RESOLVED" ? (
                <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                  {al.status === "ACTIVE" ? (
                    <AppButton compact variant="secondary" label={t("Acknowledge")} onPress={() => void updateAlert(al.id, "ACKNOWLEDGE")} />
                  ) : null}
                  <AppButton
                    compact
                    variant="outline"
                    label="Dispatch Assistance"
                    icon={<Truck size={14} color={colors.accent} />}
                    onPress={() => void updateAlert(al.id, "DISPATCH_ASSISTANCE")}
                  />
                  <AppButton
                    compact
                    variant="primary"
                    label={t("Resolve")}
                    icon={<CheckCircle2 size={14} color="#FFFFFF" />}
                    onPress={() => void updateAlert(al.id, "RESOLVE")}
                  />
                </View>
              ) : null}
            </SurfaceGroup>
          ))
        )}
      </ScrollView>

      <BottomSheet visible={open} title="Raise Transport Emergency Alert" onClose={() => setOpen(false)}>
        <View style={{ gap: spacing.md }}>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
            {(["BREAKDOWN", "ACCIDENT", "STUDENT_HEALTH", "HANDOVER_ISSUE", "MISSING_PASSENGER", "ROUTE_OBSTRUCTION", "WEATHER", "DRIVER_ASSISTANCE"] as const).map((cat) => (
              <FilterChip key={cat} label={cat.replace(/_/g, " ")} selected={category === cat} onPress={() => setCategory(cat)} />
            ))}
          </View>
          <View style={{ flexDirection: "row", gap: 8 }}>
            <FilterChip label="CRITICAL" selected={severity === "CRITICAL"} onPress={() => setSeverity("CRITICAL")} />
            <FilterChip label="HIGH" selected={severity === "HIGH"} onPress={() => setSeverity("HIGH")} />
          </View>
          <AppInput label="Emergency Title" value={title} onChangeText={setTitle} placeholder="Bus breakdown near Flyover" />
          <AppInput label="Situation Details & Location" value={description} onChangeText={setDescription} />
          <AppButton variant="danger" loading={saving} label="Submit & Escalate Alert" onPress={() => void createAlert()} />
        </View>
      </BottomSheet>
    </AppScreen>
  );
}
