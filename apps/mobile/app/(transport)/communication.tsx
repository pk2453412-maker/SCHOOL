import React, { useState } from "react";
import {
  RefreshControl,
  ScrollView,
  View } from "react-native";
import { useQuery } from "@tanstack/react-query";
import { Megaphone,
  Send } from "lucide-react-native";
import { MOBILE_ENDPOINTS } from "@arclivo/api-client";
import { mobileApi,
  toConciseErrorMessage } from "@/api/session-client";
import {
  AppButton,
  AppScreen,
  AppText,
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
  fetchTransportCommunicationsApi,
  sendTransportCommunicationApi,
  type TransportManagerDashboardPayload,
} from "@/features/transport-manager/transport-api";
import { useTransportLocale } from "@/features/transport-manager/transport-locale";
import { useAuthStore } from "@/stores/auth.store";

const TEMPLATES = [
  "BUS_ARRIVING_SOON",
  "STUDENT_BOARDED",
  "ARRIVED_AT_SCHOOL",
  "DROP_CONFIRMATION",
  "BUS_DELAY",
  "ROUTE_CHANGE",
  "STOP_CHANGE",
  "DRIVER_REPLACEMENT",
  "VEHICLE_REPLACEMENT",
  "SCHEDULE_UPDATE",
  "TRANSPORT_SUSPENSION",
  "REQUEST_UPDATE",
  "MAINTENANCE_NOTICE",
  "IMPORTANT_ANNOUNCEMENT",
] as const;

export default function TransportCommunicationScreen() {
  const { colors, spacing } = useAppTheme();
  const { t } = useTransportLocale();
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const epoch = useAuthStore((s) => s.workspaceEpoch);

  const [group, setGroup] = useState("ASSIGNED_PARENTS");
  const [templateCode, setTemplateCode] = useState<string>("BUS_DELAY");
  const [routeId, setRouteId] = useState("");
  const [subject, setSubject] = useState("Transport Schedule Update");
  const [body, setBody] = useState("");
  const [channels, setChannels] = useState<string[]>(["IN_APP", "PUSH"]);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);

  const query = useQuery({
    queryKey: ["transport-communications-history", bootstrap?.school.id, epoch],
    queryFn: () => fetchTransportCommunicationsApi(),
    enabled: Boolean(bootstrap),
  });

  const dashQuery = useQuery({
    queryKey: ["transport-manager-dashboard", bootstrap?.school.id, epoch],
    queryFn: () => mobileApi.get<TransportManagerDashboardPayload>(MOBILE_ENDPOINTS.dashboard("transport-manager")),
    enabled: Boolean(bootstrap),
  });

  const toggleChannel = (ch: string) => {
    setChannels((prev) =>
      prev.includes(ch) ? (prev.length > 1 ? prev.filter((c) => c !== ch) : prev) : [...prev, ch],
    );
  };

  const handleSend = async () => {
    setSending(true);
    setError(null);
    setStatusMsg(null);
    try {
      const res = (await sendTransportCommunicationApi({
        recipientGroup: group,
        routeId: routeId || null,
        templateCode,
        channels,
        subject: subject.trim(),
        messageBody: body.trim(),
      })) as { dispatchedCount?: number; externalDispatchMode?: string };
      setStatusMsg(`Sent to ${res.dispatchedCount ?? 0} recipient(s) • Mode: ${res.externalDispatchMode ?? "IN_APP"}`);
      setBody("");
      await query.refetch();
    } catch (err) {
      setError(toConciseErrorMessage(err));
    } finally {
      setSending(false);
    }
  };

  const history = (query.data?.communications ?? []) as Array<{ id: string; title: string; body: string; createdAt: string }>;

  return (
    <AppScreen>
      <ScreenHeader title={t("Communication")} subtitle="Templates & Targeted Broadcast" />
      <ScrollView
        contentContainerStyle={{ padding: spacing.lg, gap: spacing.md, paddingBottom: 48 }}
        refreshControl={<RefreshControl refreshing={query.isRefetching} onRefresh={() => void query.refetch()} />}
      >
        <SurfaceGroup style={{ padding: spacing.md, gap: 10 }}>
          <AppText variant="bodyMedium" color={colors.textPrimary}>Recipient Group</AppText>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
            {(["DRIVERS", "CONDUCTORS", "ASSIGNED_PARENTS", "ROUTE", "VEHICLE", "ADMINISTRATION", "TRANSPORT_STAFF"] as const).map((g) => (
              <FilterChip key={g} label={g.replace(/_/g, " ")} selected={group === g} onPress={() => setGroup(g)} />
            ))}
          </View>

          {group === "ROUTE" || group === "ASSIGNED_PARENTS" ? (
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
              {(dashQuery.data?.routes ?? []).map((r) => (
                <FilterChip key={r.id} label={r.code} selected={routeId === r.id} onPress={() => setRouteId(r.id)} />
              ))}
            </View>
          ) : null}

          <AppText variant="bodyMedium" color={colors.textPrimary}>Template</AppText>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
            {TEMPLATES.map((tpl) => (
              <FilterChip
                key={tpl}
                label={tpl.replace(/_/g, " ")}
                selected={templateCode === tpl}
                onPress={() => {
                  setTemplateCode(tpl);
                  setSubject(tpl.replace(/_/g, " "));
                }}
              />
            ))}
          </View>

          <AppText variant="bodyMedium" color={colors.textPrimary}>Delivery Channels</AppText>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
            {(["IN_APP", "PUSH", "WHATSAPP", "SMS", "EMAIL"] as const).map((ch) => (
              <FilterChip key={ch} label={ch} selected={channels.includes(ch)} onPress={() => toggleChannel(ch)} />
            ))}
          </View>

          <AppInput label="Subject" value={subject} onChangeText={setSubject} />
          <AppInput label="Privacy-Safe Message Preview" value={body} onChangeText={setBody} placeholder="No personal addresses or unrelated student info on lock screen" />

          {statusMsg ? <AppText variant="micro" color={colors.success}>{statusMsg}</AppText> : null}
          {error ? <ErrorBanner message={error} onRetry={() => setError(null)} /> : null}

          <AppButton
            variant="primary"
            loading={sending}
            disabled={!body.trim()}
            label="Send Verified Communication"
            icon={<Send size={14} color="#FFFFFF" />}
            onPress={() => void handleSend()}
          />
        </SurfaceGroup>

        <AppText variant="bodyMedium" color={colors.textPrimary}>Recent Dispatches ({history.length})</AppText>
        {query.isLoading ? (
          <SkeletonList count={3} />
        ) : (
          history.slice(0, 10).map((item) => (
            <SurfaceGroup key={item.id} style={{ padding: spacing.md, gap: 4 }}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                <Megaphone size={14} color={colors.accent} />
                <AppText variant="bodyMedium" color={colors.textPrimary}>{item.title}</AppText>
              </View>
              <AppText variant="micro" tone="secondary">{item.body}</AppText>
            </SurfaceGroup>
          ))
        )}
      </ScrollView>
    </AppScreen>
  );
}
