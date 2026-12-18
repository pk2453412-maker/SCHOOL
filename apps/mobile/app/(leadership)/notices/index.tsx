import React, { useState } from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Megaphone, Plus } from "lucide-react-native";
import { mobileApi, toConciseErrorMessage } from "@/api/session-client";
import {
  ApiQueryErrorState,
  AppButton,
  AppHeader,
  TextInputField,
  AppScreen,
  BottomSheet,
  DirectorySkeleton,
  EmptyState,
  FilterChip,
  ICON_STROKE_WIDTH,
  IconButton,
  ListRow,
  PermissionDeniedState,
  SegmentedControl,
  StatusIndicator,
  SurfaceGroup,
  Toast,
  useAppTheme,
} from "@/design-system";
import { useAppLocale } from "@/localization/i18n";
import { getFallbackRouteForUnauthenticated } from "@/navigation/guards";
import { useMobileCapabilities } from "@/permissions/role-capabilities";
import { useAuthStore } from "@/stores/auth.store";

interface AnnouncementRow {
  id: string;
  title: string;
  summary?: string | null;
  bodyMarkdown?: string;
  priority?: string;
  status?: string;
  publishedAt?: string | null;
}

interface CmsNoticeRow {
  id: string;
  title: string;
  summary?: string;
  category?: string;
  priority?: string;
  status?: string;
}

export default function LeadershipNoticesScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { colors, spacing } = useAppTheme();
  const { t } = useAppLocale();
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const schoolId = bootstrap?.school.id;
  const epoch = useAuthStore((s) => s.workspaceEpoch);
  const caps = useMobileCapabilities();

  const [tab, setTab] = useState<"ANNOUNCEMENTS" | "PUBLIC_NOTICES">("ANNOUNCEMENTS");
  const [composeOpen, setComposeOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [summary, setSummary] = useState("");
  const [bodyMarkdown, setBodyMarkdown] = useState("");
  const [priority, setPriority] = useState<"NORMAL" | "HIGH" | "URGENT">("NORMAL");
  const [notice, setNotice] = useState<{ text: string; tone: "success" | "error" } | null>(null);

  const annQ = useQuery({
    queryKey: ["leadership-announcements", schoolId, epoch],
    queryFn: () => mobileApi.get<AnnouncementRow[]>("/api/v1/school/communication/announcements"),
    enabled: caps.canViewNotices,
  });

  const cmsNoticesQ = useQuery({
    queryKey: ["leadership-cms-notices", schoolId, epoch],
    queryFn: () => mobileApi.get<CmsNoticeRow[]>("/api/v1/school/cms/notices"),
    enabled: caps.canViewNotices && tab === "PUBLIC_NOTICES",
  });

  const createM = useMutation({
    mutationFn: () => {
      if (!title.trim() || !bodyMarkdown.trim()) {
        throw new Error("Enter notice title and message.");
      }
      return mobileApi.post("/api/v1/school/communication/announcements", {
        title: title.trim(),
        summary: summary.trim() || title.trim(),
        bodyMarkdown: bodyMarkdown.trim(),
        priority,
        requiresAcknowledgement: false,
        isEmergency: priority === "URGENT",
        targetRoles: [],
        classIds: [],
      });
    },
    onSuccess: () => {
      setComposeOpen(false);
      setTitle("");
      setSummary("");
      setBodyMarkdown("");
      setNotice({ text: "Announcement created cleanly.", tone: "success" });
      void queryClient.invalidateQueries({ queryKey: ["leadership-announcements"] });
      void queryClient.invalidateQueries({ queryKey: ["admin-dashboard"] });
      void queryClient.invalidateQueries({ queryKey: ["principal-dashboard"] });
    },
    onError: (err) => {
      setNotice({ text: t(toConciseErrorMessage(err, "Could not publish announcement.")), tone: "error" });
    },
  });

  if (!caps.canViewNotices) {
    return (
      <AppScreen header={<AppHeader title={t("Notices")} showBack />}>
        <PermissionDeniedState message={t("You don't have access.")} />
      </AppScreen>
    );
  }

  const announcements = Array.isArray(annQ.data) ? annQ.data : [];
  const cmsNotices = Array.isArray(cmsNoticesQ.data) ? cmsNoticesQ.data : [];

  return (
    <AppScreen
      refreshing={annQ.isRefetching || cmsNoticesQ.isRefetching}
      onRefresh={() => {
        void annQ.refetch();
        if (tab === "PUBLIC_NOTICES") void cmsNoticesQ.refetch();
      }}
      header={
        <AppHeader
          title={t("Notices")}
          showBack
          rightAction={
            caps.canManageNotices ? (
              <IconButton
                accessibilityLabel="Create Notice"
                icon={<Plus size={20} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                onPress={() => setComposeOpen(true)}
              />
            ) : undefined
          }
        />
      }
    >
      <SegmentedControl
        value={tab}
        onChange={setTab}
        options={[
          { value: "ANNOUNCEMENTS", label: t("Announcements") },
          { value: "PUBLIC_NOTICES", label: "Circulars" },
        ]}
      />

      {notice ? <Toast message={notice.text} tone={notice.tone} onDismiss={() => setNotice(null)} /> : null}

      {tab === "ANNOUNCEMENTS" ? (
        annQ.isLoading ? (
          <DirectorySkeleton rows={5} />
        ) : annQ.isError ? (
          <ApiQueryErrorState
            error={annQ.error}
            onRetry={() => void annQ.refetch()}
            onSignIn={() => router.replace(getFallbackRouteForUnauthenticated())}
          />
        ) : announcements.length === 0 ? (
          <EmptyState title="No announcements published" />
        ) : (
          <SurfaceGroup>
            {announcements.map((a, idx) => (
              <ListRow
                key={a.id}
                title={a.title}
                subtitle={a.summary ?? a.bodyMarkdown?.slice(0, 80)}
                leading={<Megaphone size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                trailing={
                  <StatusIndicator
                    label={a.priority ?? a.status ?? "PUBLISHED"}
                    tone={a.priority === "URGENT" || a.priority === "HIGH" ? "warning" : "success"}
                  />
                }
                showDivider={idx < announcements.length - 1}
              />
            ))}
          </SurfaceGroup>
        )
      ) : cmsNoticesQ.isLoading ? (
        <DirectorySkeleton rows={5} />
      ) : cmsNoticesQ.isError ? (
        <ApiQueryErrorState
          error={cmsNoticesQ.error}
          onRetry={() => void cmsNoticesQ.refetch()}
          onSignIn={() => router.replace(getFallbackRouteForUnauthenticated())}
        />
      ) : cmsNotices.length === 0 ? (
        <EmptyState title="No public circulars found" />
      ) : (
        <SurfaceGroup>
          {cmsNotices.map((n, idx) => (
            <ListRow
              key={n.id}
              title={n.title}
              subtitle={n.summary ?? n.category}
              trailing={
                <StatusIndicator
                  label={n.status ?? "DRAFT"}
                  tone={n.status === "PUBLISHED" ? "success" : "neutral"}
                />
              }
              showDivider={idx < cmsNotices.length - 1}
            />
          ))}
        </SurfaceGroup>
      )}

      <BottomSheet visible={composeOpen} title="New Announcement" onClose={() => setComposeOpen(false)}>
        <View style={{ gap: spacing.md }}>
          <TextInputField label="Title *" value={title} onChangeText={setTitle} placeholder="e.g. Winter Uniform Schedule" />
          <TextInputField label="Summary" value={summary} onChangeText={setSummary} placeholder="Short summary" />
          <TextInputField label="Message *" value={bodyMarkdown} onChangeText={setBodyMarkdown} placeholder="Announcement details..." multiline />
          <View style={{ flexDirection: "row", gap: spacing.xs }}>
            {(["NORMAL", "HIGH", "URGENT"] as const).map((p) => (
              <FilterChip key={p} label={p} selected={priority === p} onPress={() => setPriority(p)} />
            ))}
          </View>
          <AppButton
            label={t("Submit")}
            loading={createM.isPending}
            disabled={createM.isPending}
            onPress={() => createM.mutate()}
          />
        </View>
      </BottomSheet>
    </AppScreen>
  );
}
