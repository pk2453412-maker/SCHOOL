import React, { useState } from "react";
import {
  RefreshControl,
  ScrollView,
  View } from "react-native";
import { useQuery,
  useQueryClient } from "@tanstack/react-query";
import { Check,
  Forward,
  Inbox,
  Plus,
  X } from "lucide-react-native";
import { MOBILE_ENDPOINTS } from "@arclivo/api-client";
import { mobileApi,
  toConciseErrorMessage } from "@/api/session-client";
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
  createTransportRequestApi,
  fetchTransportRequestsApi,
  hasTransportPermission,
  invalidateTransportManager,
  reviewTransportRequestApi,
  type TransportManagerDashboardPayload,
} from "@/features/transport-manager/transport-api";
import { useTransportLocale } from "@/features/transport-manager/transport-locale";
import { TransportStatusBadge } from "@/features/transport-manager/TransportStatusBadges";
import { useAuthStore } from "@/stores/auth.store";

interface ReqRow {
  id: string;
  requestNumber: string;
  category: string;
  studentId: string;
  requestedRouteId?: string | null;
  effectiveDate?: string | null;
  reason: string;
  feeImpactMinor?: number | null;
  status: string;
  decisionNotes?: string | null;
}

export default function TransportRequestsScreen() {
  const { colors, scheme, spacing } = useAppTheme();
  const isDark = scheme === "dark";
  const { t } = useTransportLocale();
  const queryClient = useQueryClient();
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const epoch = useAuthStore((s) => s.workspaceEpoch);

  const [open, setOpen] = useState(false);
  const [category, setCategory] = useState("ROUTE_CHANGE");
  const [studentId, setStudentId] = useState("");
  const [routeId, setRouteId] = useState("");
  const [reason, setReason] = useState("");
  const [reviewing, setReviewing] = useState<ReqRow | null>(null);
  const [decisionNotes, setDecisionNotes] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const reqQuery = useQuery({
    queryKey: ["transport-requests-list", bootstrap?.school.id, epoch],
    queryFn: () => fetchTransportRequestsApi(),
    enabled: Boolean(bootstrap),
  });

  const dashQuery = useQuery({
    queryKey: ["transport-manager-dashboard", bootstrap?.school.id, epoch],
    queryFn: () => mobileApi.get<TransportManagerDashboardPayload>(MOBILE_ENDPOINTS.dashboard("transport-manager")),
    enabled: Boolean(bootstrap),
  });

  const requests = (reqQuery.data?.requests ?? []) as ReqRow[];
  const canReview = hasTransportPermission(bootstrap, "transport.assign_students");

  const handleSubmit = async () => {
    setSaving(true);
    setError(null);
    try {
      await createTransportRequestApi({
        category,
        studentId: studentId || dashQuery.data?.allocations[0]?.studentId,
        requestedRouteId: routeId || null,
        effectiveDate: new Date().toISOString().slice(0, 10),
        reason: reason.trim(),
      });
      await reqQuery.refetch();
      invalidateTransportManager(queryClient);
      setOpen(false);
      setReason("");
    } catch (err) {
      setError(toConciseErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleDecision = async (decision: "APPROVE" | "FORWARD" | "REJECT") => {
    if (!reviewing) return;
    setSaving(true);
    setError(null);
    try {
      await reviewTransportRequestApi(reviewing.id, {
        decision,
        decisionNotes: decisionNotes.trim() || `${decision} by Transport Manager after seat capacity check`,
        applyAllocationNow: decision === "APPROVE",
      });
      await reqQuery.refetch();
      invalidateTransportManager(queryClient);
      setReviewing(null);
      setDecisionNotes("");
    } catch (err) {
      setError(toConciseErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <AppScreen>
      <ScreenHeader
        title={t("Transport Requests")}
        subtitle={`${requests.length} requests`}
        rightAction={
          <AppButton compact variant="primary" label="New Request" icon={<Plus size={14} color="#FFFFFF" />} onPress={() => setOpen(true)} />
        }
      />

      <ScrollView
        contentContainerStyle={{ padding: spacing.lg, gap: spacing.md, paddingBottom: 48 }}
        refreshControl={<RefreshControl refreshing={reqQuery.isRefetching} onRefresh={() => void reqQuery.refetch()} />}
      >
        {error ? <ErrorBanner message={error} onRetry={() => setError(null)} /> : null}

        {reqQuery.isLoading ? (
          <SkeletonList count={4} />
        ) : (
          requests.map((r) => (
            <SurfaceGroup key={r.id} style={{ padding: spacing.md, gap: 8 }}>
              <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", gap: 8 }}>
                <View style={{ flex: 1 }}>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                    <Inbox size={15} color={colors.accent} />
                    <AppText variant="bodyMedium" color={colors.textPrimary}>
                      {r.requestNumber} • {r.category.replace(/_/g, " ")}
                    </AppText>
                  </View>
                  <AppText variant="micro" tone="secondary">
                    {r.reason}
                  </AppText>
                </View>
                <TransportStatusBadge label={r.status} status={r.status} isDark={isDark} />
              </View>

              {canReview && ["SUBMITTED", "UNDER_REVIEW", "FORWARDED"].includes(r.status) ? (
                <AppButton compact variant="outline" label="Review Capacity & Decide" onPress={() => setReviewing(r)} />
              ) : null}
            </SurfaceGroup>
          ))
        )}
      </ScrollView>

      <BottomSheet visible={open} title="Log Transport Request" onClose={() => setOpen(false)}>
        <View style={{ gap: spacing.md }}>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
            {(
              [
                "NEW_ENROLLMENT",
                "ROUTE_CHANGE",
                "PICKUP_STOP_CHANGE",
                "DROP_STOP_CHANGE",
                "TEMPORARY_TRANSPORT",
                "TEMPORARY_SUSPENSION",
                "TRANSPORT_CANCELLATION",
                "VEHICLE_CHANGE",
                "PICKUP_TIMING_ENQUIRY",
                "FEE_ENQUIRY",
                "ADDITIONAL_STOP_REQUEST",
                "SPECIAL_PICKUP_REQUEST",
              ] as const
            ).map((cat) => (
              <FilterChip key={cat} label={cat.replace(/_/g, " ")} selected={category === cat} onPress={() => setCategory(cat)} />
            ))}
          </View>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
            {(dashQuery.data?.allocations ?? []).slice(0, 8).map((a) => (
              <FilterChip key={a.id} label={a.studentName ?? a.studentId.slice(0, 6)} selected={studentId === a.studentId} onPress={() => setStudentId(a.studentId)} />
            ))}
          </View>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
            {(dashQuery.data?.routes ?? []).map((r) => (
              <FilterChip key={r.id} label={r.code} selected={routeId === r.id} onPress={() => setRouteId(r.id)} />
            ))}
          </View>
          <AppInput label="Request Reason & Supporting Info" value={reason} onChangeText={setReason} />
          <AppButton variant="primary" loading={saving} label={t("Save")} onPress={() => void handleSubmit()} />
        </View>
      </BottomSheet>

      <BottomSheet visible={Boolean(reviewing)} title={`Review ${reviewing?.requestNumber ?? ""}`} onClose={() => setReviewing(null)}>
        <View style={{ gap: spacing.md }}>
          <AppText variant="micro" tone="secondary">
            Backend validates live route seat availability & prevents over-capacity approvals automatically.
          </AppText>
          <AppInput label="Decision & Fee Impact Notes" value={decisionNotes} onChangeText={setDecisionNotes} />
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            <AppButton variant="primary" loading={saving} label={t("Approve")} icon={<Check size={14} color="#FFFFFF" />} onPress={() => void handleDecision("APPROVE")} />
            <AppButton variant="secondary" loading={saving} label={t("Forward")} icon={<Forward size={14} color={colors.textPrimary} />} onPress={() => void handleDecision("FORWARD")} />
            <AppButton variant="danger" loading={saving} label={t("Reject")} icon={<X size={14} color="#FFFFFF" />} onPress={() => void handleDecision("REJECT")} />
          </View>
        </View>
      </BottomSheet>
    </AppScreen>
  );
}
