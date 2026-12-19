import React, { useState } from "react";
import { View } from "react-native";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { mobileApi, toConciseErrorMessage } from "@/api/session-client";
import {
  ApiQueryErrorState,
  AppButton,
  AppScreen,
  EmptyState,
  ListRow,
  ListSkeleton,
  MetricTile,
  ScreenHeader,
  SectionHeader,
  StatusIndicator,
  SurfaceGroup,
  Toast,
  useAppTheme,
} from "@/design-system";
import { useAuthStore } from "@/stores/auth.store";

interface WebsiteOverview {
  hasWebsite: boolean;
  websiteName: string;
  statusCode: string;
  statusLabel: string;
  liveUrl: string | null;
  templateName: string;
  totalPages: number;
  publishedPages: number;
  draftPages: number;
  mediaCount: number;
  approvedMediaCount: number;
  setupProgressPct: number;
  seoProgressPct: number;
  lastPublishedAt: string | null;
  setupChecklist?: Array<{ id: string; label: string; completed: boolean }>;
  entitlements?: { canPublishWebsite?: boolean; readOnlyDueToBilling?: boolean };
}
interface WebsitePage { id: string; title: string; slug: string; status: string; updatedAt?: string; }

export default function SchoolWebsiteScreen() {
  const { spacing } = useAppTheme();
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const epoch = useAuthStore((s) => s.workspaceEpoch);
  const queryClient = useQueryClient();
  const [toast, setToast] = useState<{ text: string; tone: "success" | "error" } | null>(null);

  const overviewQ = useQuery({
    queryKey: ["leadership-website-overview", bootstrap?.school.id, epoch],
    queryFn: ({ signal }) => mobileApi.get<WebsiteOverview>("/api/v1/school/website/overview", { signal }),
  });
  const pagesQ = useQuery({
    queryKey: ["leadership-website-pages", bootstrap?.school.id, epoch],
    queryFn: ({ signal }) => mobileApi.get<{ pages: WebsitePage[] }>("/api/v1/school/website/pages", { signal }),
  });
  const reviewedM = useMutation({
    mutationFn: () => mobileApi.post("/api/v1/school/website/overview", { action: "mark-mobile-reviewed" }),
    onSuccess: () => {
      setToast({ text: "Mobile preview marked as reviewed.", tone: "success" });
      void queryClient.invalidateQueries({ queryKey: ["leadership-website-overview"] });
    },
    onError: (err) => setToast({ text: toConciseErrorMessage(err), tone: "error" }),
  });

  const overview = overviewQ.data;
  const pages = pagesQ.data?.pages ?? [];

  return (
    <AppScreen
      header={<ScreenHeader title="School website" showBack />}
      refreshing={overviewQ.isRefetching || pagesQ.isRefetching}
      onRefresh={() => { void overviewQ.refetch(); void pagesQ.refetch(); }}
    >
      {toast ? <Toast message={toast.text} tone={toast.tone} onDismiss={() => setToast(null)} /> : null}
      {overviewQ.isLoading ? <ListSkeleton rows={4} /> : overviewQ.isError ? (
        <ApiQueryErrorState error={overviewQ.error} onRetry={() => void overviewQ.refetch()} />
      ) : !overview ? <EmptyState title="No website information available" /> : (
        <View style={{ gap: spacing.md }}>
          <SurfaceGroup>
            <ListRow
              title={overview.websiteName}
              subtitle={`${overview.templateName}${overview.liveUrl ? ` • ${overview.liveUrl}` : ""}`}
              trailing={<StatusIndicator label={overview.statusLabel} tone={overview.statusCode === "PUBLISHED" ? "success" : overview.statusCode === "DOMAIN_PENDING" ? "warning" : "info"} showIcon={false} />}
              showDivider={false}
            />
          </SurfaceGroup>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.sm }}>
            <MetricTile label="Published pages" value={overview.publishedPages} hint={`${overview.draftPages} draft`} tone="success" />
            <MetricTile label="Setup progress" value={`${overview.setupProgressPct}%`} hint="Website checklist" tone="accent" />
            <MetricTile label="Media" value={`${overview.approvedMediaCount}/${overview.mediaCount}`} hint="Approved for public" tone="primary" />
            <MetricTile label="SEO progress" value={`${overview.seoProgressPct}%`} hint="Metadata coverage" tone="primary" />
          </View>

          <AppButton
            label="Mark mobile preview reviewed"
            variant="outline"
            loading={reviewedM.isPending}
            disabled={reviewedM.isPending || overview.entitlements?.readOnlyDueToBilling === true}
            onPress={() => { setToast(null); reviewedM.mutate(); }}
          />

          <View style={{ gap: spacing.sm }}>
            <SectionHeader title="Pages" />
            {pagesQ.isLoading ? <ListSkeleton rows={3} /> : pagesQ.isError ? (
              <ApiQueryErrorState error={pagesQ.error} onRetry={() => void pagesQ.refetch()} />
            ) : pages.length === 0 ? <EmptyState title="No website pages yet" /> : (
              <SurfaceGroup>
                {pages.map((page, idx, arr) => (
                  <ListRow
                    key={page.id}
                    title={page.title}
                    subtitle={`/${page.slug === "/" ? "" : page.slug}`}
                    trailing={<StatusIndicator label={page.status} tone={page.status === "PUBLISHED" ? "success" : "warning"} showIcon={false} />}
                    showDivider={idx < arr.length - 1}
                  />
                ))}
              </SurfaceGroup>
            )}
          </View>

          {(overview.setupChecklist ?? []).length > 0 ? (
            <View style={{ gap: spacing.sm }}>
              <SectionHeader title="Setup checklist" />
              <SurfaceGroup>
                {(overview.setupChecklist ?? []).map((item, idx, arr) => (
                  <ListRow
                    key={item.id}
                    title={item.label}
                    trailing={<StatusIndicator label={item.completed ? "Done" : "Pending"} tone={item.completed ? "success" : "warning"} showIcon={false} />}
                    showDivider={idx < arr.length - 1}
                  />
                ))}
              </SurfaceGroup>
            </View>
          ) : null}
        </View>
      )}
    </AppScreen>
  );
}
