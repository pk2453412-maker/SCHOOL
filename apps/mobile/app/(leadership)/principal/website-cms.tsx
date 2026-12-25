import React, { useState } from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Globe, Plus, Rocket, RotateCcw } from "lucide-react-native";
import { getSchoolDateIso } from "@arclivo/operations/front-office";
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
  PrincipalSectionHeader,
} from "@/features/principal/PrincipalUi";
import { usePrincipalLocale } from "@/features/principal/principal-locale";
import { getFallbackRouteForUnauthenticated } from "@/navigation/guards";
import { useMobileCapabilities } from "@/permissions/role-capabilities";
import { useAuthStore } from "@/stores/auth.store";

interface ReleaseRow {
  id: string;
  version: number;
  label?: string | null;
  change_summary?: string | null;
  status: string;
  published_at?: string | null;
}

export default function PrincipalWebsiteCmsScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { colors, spacing } = usePrincipalTheme();
  const { t } = usePrincipalLocale();
  const caps = useMobileCapabilities();
  const schoolId = useAuthStore((s) => s.bootstrap?.school.id);
  const schoolTimezone = useAuthStore((s) => s.bootstrap?.school.timezone);
  const epoch = useAuthStore((s) => s.workspaceEpoch);

  const [tab, setTab] = useState<"CMS" | "ANALYTICS" | "VERSIONS">("CMS");
  const [releaseLabelOpen, setReleaseLabelOpen] = useState(false);
  const [releaseLabel, setReleaseLabel] = useState("");
  const [eventOpen, setEventOpen] = useState(false);
  const [eventTitle, setEventTitle] = useState("");
  const [eventDate, setEventDate] = useState(
    () =>
      getSchoolDateIso(new Date(), schoolTimezone?.trim() || "Asia/Kolkata") ||
      new Date().toISOString().slice(0, 10),
  );
  const [confirmOp, setConfirmOp] = useState<{ label: string; destructive?: boolean; run: () => Promise<unknown> } | null>(
    null,
  );
  const [toast, setToast] = useState<{ text: string; tone: "success" | "error" } | null>(null);

  const cmsEventsQ = useQuery({
    queryKey: ["principal-cms-events", schoolId, epoch],
    enabled: Boolean(schoolId) && caps.canViewWebsite && tab === "CMS",
    queryFn: ({ signal }) =>
      mobileApi.get<Array<{ id: string; title: string; startDate?: string; status?: string }>>(
        "/api/v1/school/cms/events",
        { signal },
      ),
  });

  const cmsNoticesQ = useQuery({
    queryKey: ["principal-cms-notices", schoolId, epoch],
    enabled: Boolean(schoolId) && caps.canViewWebsite && tab === "CMS",
    queryFn: ({ signal }) =>
      mobileApi.get<Array<{ id: string; title: string; status?: string }>>("/api/v1/school/cms/notices", {
        signal,
      }),
  });

  const analyticsQ = useQuery({
    queryKey: ["principal-website-analytics", schoolId, epoch],
    enabled: Boolean(schoolId) && caps.canViewWebsite && tab === "ANALYTICS",
    queryFn: ({ signal }) =>
      mobileApi.get<Record<string, unknown>>("/api/v1/school/website/analytics?days=30", { signal }),
  });

  const releasesQ = useQuery({
    queryKey: ["principal-website-releases", schoolId, epoch],
    enabled: Boolean(schoolId) && caps.canViewWebsite && tab === "VERSIONS",
    queryFn: ({ signal }) =>
      mobileApi.get<{
        website?: { name?: string; publicationStatus?: string; publishedReleaseId?: string | null };
        releases?: ReleaseRow[];
      }>("/api/v1/school/website/releases", { signal }),
  });

  const createReleaseM = useMutation({
    mutationFn: () =>
      mobileApi.post("/api/v1/school/website/releases", {
        action: "CREATE",
        label: releaseLabel.trim() || "Principal Mobile Release",
      }),
    onSuccess: () => {
      setReleaseLabelOpen(false);
      setReleaseLabel("");
      setToast({ text: "Candidate release created.", tone: "success" });
      void queryClient.invalidateQueries({ queryKey: ["principal-website-releases"] });
    },
    onError: (err) => setToast({ text: toConciseErrorMessage(err), tone: "error" }),
  });

  const createEventM = useMutation({
    mutationFn: () => {
      if (!eventTitle.trim()) throw new Error("Enter event title.");
      return mobileApi.post("/api/v1/school/cms/events", {
        title: eventTitle.trim(),
        startDate: eventDate,
        summary: eventTitle.trim(),
      });
    },
    onSuccess: () => {
      setEventOpen(false);
      setEventTitle("");
      setToast({ text: "Public event saved.", tone: "success" });
      void queryClient.invalidateQueries({ queryKey: ["principal-cms-events"] });
    },
    onError: (err) => setToast({ text: toConciseErrorMessage(err), tone: "error" }),
  });

  const execOpM = useMutation({
    mutationFn: () => confirmOp!.run(),
    onSuccess: () => {
      setConfirmOp(null);
      setToast({ text: "Website publication state updated.", tone: "success" });
      void queryClient.invalidateQueries({ queryKey: ["principal-website-releases"] });
      void queryClient.invalidateQueries({ queryKey: ["principal-cms-notices"] });
    },
    onError: (err) => {
      setConfirmOp(null);
      setToast({ text: toConciseErrorMessage(err), tone: "error" });
    },
  });

  if (!caps.canViewWebsite) {
    return (
      <PrincipalScreen header={<PrincipalHeader title={t("Website & CMS")} showBack />}>
        <PermissionDeniedState />
      </PrincipalScreen>
    );
  }

  const releases = releasesQ.data?.releases ?? [];
  const publishedId = releasesQ.data?.website?.publishedReleaseId;
  const analyticsNums = Object.entries(analyticsQ.data ?? {}).filter(([, v]) => typeof v === "number");

  return (
    <PrincipalScreen
      refreshing={cmsEventsQ.isRefetching || analyticsQ.isRefetching || releasesQ.isRefetching}
      onRefresh={() => {
        if (tab === "CMS") {
          void cmsEventsQ.refetch();
          void cmsNoticesQ.refetch();
        }
        if (tab === "ANALYTICS") void analyticsQ.refetch();
        if (tab === "VERSIONS") void releasesQ.refetch();
      }}
      header={<PrincipalHeader title={t("Website & CMS")} subtitle={t("Principal")} showBack />}
    >
      <LeadershipContextBar />
      {toast ? <Toast message={toast.text} tone={toast.tone} onDismiss={() => setToast(null)} /> : null}

      <PrincipalPillTabs
        selected={tab}
        onSelect={setTab}
        tabs={[
          { key: "CMS", label: "CMS" },
          { key: "ANALYTICS", label: "Analytics" },
          { key: "VERSIONS", label: "Versions" },
        ]}
      />

      {tab === "CMS" ? (
        <View style={{ gap: spacing.lg }}>
          <View style={{ flexDirection: "row", gap: spacing.xs }}>
            <View style={{ flex: 1 }}>
              <AppButton
                label="Pages & Overview"
                variant="secondary"
                compact
                onPress={() => router.push("/(leadership)/website" as never)}
              />
            </View>
            {caps.canManageCmsContent ? (
              <View style={{ flex: 1 }}>
                <AppButton
                  label="Add Public Event"
                  compact
                  onPress={() => setEventOpen(true)}
                  icon={<Plus size={14} color={colors.primaryForeground} strokeWidth={ICON_STROKE_WIDTH} />}
                />
              </View>
            ) : null}
          </View>

          <PrincipalSectionHeader title="Public CMS Notices" />
          {(cmsNoticesQ.data ?? []).length === 0 ? (
            <EmptyState title="No CMS notices queued" />
          ) : (
            <PrincipalSectionCard>
              {(cmsNoticesQ.data ?? []).slice(0, 15).map((nt, idx, arr) => (
                <ListRow
                  key={nt.id}
                  title={nt.title}
                  leading={<Globe size={16} color={colors.primary} strokeWidth={ICON_STROKE_WIDTH} />}
                  trailing={
                    nt.status === "PENDING_REVIEW" && caps.canManageCmsContent ? (
                      <AppButton
                        label="Approve"
                        compact
                        onPress={() =>
                          setConfirmOp({
                            label: `Approve notice "${nt.title}"?`,
                            run: () => mobileApi.post(`/api/v1/school/cms/content/${nt.id}/approve`, {}),
                          })
                        }
                      />
                    ) : (
                      <StatusIndicator label={nt.status ?? "DRAFT"} tone="info" showIcon={false} />
                    )
                  }
                  showDivider={idx < arr.length - 1}
                />
              ))}
            </PrincipalSectionCard>
          )}

          <PrincipalSectionHeader title="Public Events" />
          {(cmsEventsQ.data ?? []).length === 0 ? (
            <EmptyState title="No public website events" />
          ) : (
            <PrincipalSectionCard>
              {(cmsEventsQ.data ?? []).slice(0, 15).map((ev, idx, arr) => (
                <ListRow
                  key={ev.id}
                  title={ev.title}
                  subtitle={ev.startDate ? String(ev.startDate).slice(0, 10) : undefined}
                  trailing={<StatusIndicator label={ev.status ?? "ACTIVE"} tone="success" showIcon={false} />}
                  showDivider={idx < arr.length - 1}
                />
              ))}
            </PrincipalSectionCard>
          )}
        </View>
      ) : null}

      {tab === "ANALYTICS" ? (
        analyticsQ.isLoading ? (
          <ListSkeleton rows={4} />
        ) : analyticsQ.isError ? (
          <ApiQueryErrorState
            error={analyticsQ.error}
            onRetry={() => void analyticsQ.refetch()}
            onSignIn={() => router.replace(getFallbackRouteForUnauthenticated())}
          />
        ) : (
          <View style={{ gap: spacing.md }}>
            <PrincipalKpiStrip
              items={analyticsNums.map(([k, v]) => ({
                label: k.replace(/([A-Z])/g, " $1").trim(),
                value: String(v),
                tone: "accent",
              }))}
            />
            {analyticsNums.length > 0 ? (
              <PrincipalBarChart
                title="30-Day Website Traffic"
                data={analyticsNums.slice(0, 6).map(([k, v]) => ({ label: k, value: Number(v) }))}
              />
            ) : null}
          </View>
        )
      ) : null}

      {tab === "VERSIONS" ? (
        <View style={{ gap: spacing.md }}>
          {caps.canPublishWebsite ? (
            <AppButton
              label="Snapshot Candidate Release"
              onPress={() => setReleaseLabelOpen(true)}
              icon={<Plus size={16} color={colors.primaryForeground} strokeWidth={ICON_STROKE_WIDTH} />}
            />
          ) : null}
          {releasesQ.isLoading ? (
            <ListSkeleton rows={4} />
          ) : releasesQ.isError ? (
            <ApiQueryErrorState error={releasesQ.error} onRetry={() => void releasesQ.refetch()} />
          ) : releases.length === 0 ? (
            <EmptyState title="No website release snapshots yet" />
          ) : (
            <PrincipalSectionCard>
              {releases.map((rel, idx, arr) => {
                const isLive = publishedId === rel.id;
                const statusUpper = (rel.status ?? "DRAFT").toUpperCase();
                const isHistoricalPublished = ["PUBLISHED", "ROLLED_BACK", "ARCHIVED", "SUPERSEDED"].includes(
                  statusUpper,
                );
                const isPendingApproval = ["SUBMITTED", "IN_REVIEW", "PENDING_APPROVAL", "PENDING"].includes(
                  statusUpper,
                );
                return (
                  <ListRow
                    key={rel.id}
                    title={`v${rel.version}${rel.label ? ` • ${rel.label}` : ""}`}
                    subtitle={[rel.status, rel.change_summary, rel.published_at?.slice(0, 10)].filter(Boolean).join(" • ")}
                    trailing={
                      isLive ? (
                        <StatusIndicator label="LIVE" tone="success" showIcon={false} />
                      ) : caps.canPublishWebsite && statusUpper === "APPROVED" ? (
                        <AppButton
                          label={t("Publish")}
                          compact
                          onPress={() =>
                            setConfirmOp({
                              label: `Publish v${rel.version} to live school website?`,
                              run: () =>
                                mobileApi.post("/api/v1/school/website/releases", {
                                  action: "PUBLISH",
                                  releaseId: rel.id,
                                }),
                            })
                          }
                          icon={<Rocket size={13} color={colors.primaryForeground} strokeWidth={ICON_STROKE_WIDTH} />}
                        />
                      ) : caps.canPublishWebsite && isPendingApproval ? (
                        <AppButton
                          label={t("Approve")}
                          variant="outline"
                          compact
                          onPress={() =>
                            setConfirmOp({
                              label: `Approve v${rel.version} for live school website publication?`,
                              run: () =>
                                mobileApi.post("/api/v1/school/website/releases", {
                                  action: "APPROVE",
                                  releaseId: rel.id,
                                }),
                            })
                          }
                        />
                      ) : caps.canPublishWebsite && isHistoricalPublished ? (
                        <AppButton
                          label={t("Rollback")}
                          variant="outline"
                          compact
                          onPress={() =>
                            setConfirmOp({
                              label: `Roll back live site to v${rel.version}?`,
                              destructive: true,
                              run: () =>
                                mobileApi.post("/api/v1/school/website/releases", {
                                  action: "ROLLBACK",
                                  releaseId: rel.id,
                                }),
                            })
                          }
                          icon={<RotateCcw size={13} color={colors.warning} strokeWidth={ICON_STROKE_WIDTH} />}
                        />
                      ) : (
                        <StatusIndicator label={rel.status} tone="neutral" showIcon={false} />
                      )
                    }
                    showDivider={idx < arr.length - 1}
                  />
                );
              })}
            </PrincipalSectionCard>
          )}
        </View>
      ) : null}

      <BottomSheet visible={releaseLabelOpen} title="New Website Release Snapshot" onClose={() => setReleaseLabelOpen(false)}>
        <View style={{ gap: spacing.md }}>
          <TextInputField label="Release Label" value={releaseLabel} onChangeText={setReleaseLabel} placeholder="Admissions Update" />
          <AppButton label={t("Create")} loading={createReleaseM.isPending} onPress={() => createReleaseM.mutate()} />
        </View>
      </BottomSheet>

      <BottomSheet visible={eventOpen} title="Add Public Event" onClose={() => setEventOpen(false)}>
        <View style={{ gap: spacing.md }}>
          <TextInputField label="Event Title" required value={eventTitle} onChangeText={setEventTitle} />
          <TextInputField label="Start Date (YYYY-MM-DD)" required value={eventDate} onChangeText={setEventDate} />
          <AppButton label={t("Create")} loading={createEventM.isPending} onPress={() => createEventM.mutate()} />
        </View>
      </BottomSheet>

      <ConfirmationDialog
        visible={Boolean(confirmOp)}
        title="Confirm Website Change"
        message={confirmOp?.label ?? ""}
        destructive={confirmOp?.destructive}
        busy={execOpM.isPending}
        onConfirm={() => execOpM.mutate()}
        onCancel={() => setConfirmOp(null)}
      />
    </PrincipalScreen>
  );
}
