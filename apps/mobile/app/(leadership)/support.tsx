import React, { useState } from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createIdempotencyKey } from "@arclivo/api-client";
import { LifeBuoy, Plus } from "lucide-react-native";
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
  StatusIndicator,
  SurfaceGroup,
  Toast,
  useAppTheme,
} from "@/design-system";
import { useAppLocale } from "@/localization/i18n";
import { getFallbackRouteForUnauthenticated } from "@/navigation/guards";
import { useMobileCapabilities } from "@/permissions/role-capabilities";
import { useAuthStore } from "@/stores/auth.store";

interface SupportTicketRow {
  id: string;
  ticketNumber: string;
  subject: string;
  priority: string;
  status: string;
  category?: { name: string } | null;
}

interface SupportCatRow {
  id: string;
  name: string;
}

export default function LeadershipSupportScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { colors, spacing } = useAppTheme();
  const { t } = useAppLocale();
  const schoolId = useAuthStore((s) => s.bootstrap?.school.id);
  const epoch = useAuthStore((s) => s.workspaceEpoch);
  const caps = useMobileCapabilities();

  const [createOpen, setCreateOpen] = useState(false);
  const [categoryId, setCategoryId] = useState("");
  const [subject, setSubject] = useState("");
  const [description, setDescription] = useState("");
  const [notice, setNotice] = useState<{ text: string; tone: "success" | "error" } | null>(null);

  const q = useQuery({
    queryKey: ["leadership-support-tickets", schoolId, epoch],
    queryFn: () => mobileApi.get<{ items?: SupportTicketRow[] }>("/api/v1/school/support/tickets"),
    enabled: caps.canViewSupport,
  });

  const catsQ = useQuery({
    queryKey: ["leadership-support-cats", schoolId],
    queryFn: () => mobileApi.get<SupportCatRow[]>("/api/v1/school/support/categories"),
    enabled: caps.canCreateSupport && createOpen,
  });

  const createM = useMutation({
    mutationFn: () => {
      const catId = categoryId || catsQ.data?.[0]?.id;
      if (!catId || subject.trim().length < 3 || description.trim().length < 10) {
        throw new Error("Enter subject and description (min 10 characters).");
      }
      return mobileApi.post("/api/v1/school/support/tickets", {
        categoryId: catId,
        subject: subject.trim(),
        description: description.trim(),
        priority: "MEDIUM",
        idempotencyKey: createIdempotencyKey("tkt"),
      });
    },
    onSuccess: () => {
      setCreateOpen(false);
      setSubject("");
      setDescription("");
      setNotice({ text: "Support request submitted.", tone: "success" });
      void queryClient.invalidateQueries({ queryKey: ["leadership-support-tickets"] });
    },
    onError: (err) => {
      setNotice({ text: t(toConciseErrorMessage(err, "Could not create ticket.")), tone: "error" });
    },
  });

  if (!caps.canViewSupport) {
    return (
      <AppScreen header={<AppHeader title={t("Support")} showBack />}>
        <PermissionDeniedState message={t("You don't have access.")} />
      </AppScreen>
    );
  }

  const tickets = q.data?.items ?? [];

  return (
    <AppScreen
      refreshing={q.isRefetching}
      onRefresh={() => void q.refetch()}
      header={
        <AppHeader
          title={t("Support")}
          showBack
          rightAction={
            caps.canCreateSupport ? (
              <IconButton
                accessibilityLabel="New Support Ticket"
                icon={<Plus size={20} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                onPress={() => setCreateOpen(true)}
              />
            ) : undefined
          }
        />
      }
    >
      {notice ? <Toast message={notice.text} tone={notice.tone} onDismiss={() => setNotice(null)} /> : null}

      {q.isLoading ? (
        <DirectorySkeleton rows={5} />
      ) : q.isError ? (
        <ApiQueryErrorState
          error={q.error}
          onRetry={() => void q.refetch()}
          onSignIn={() => router.replace(getFallbackRouteForUnauthenticated())}
        />
      ) : tickets.length === 0 ? (
        <EmptyState title="No support requests" />
      ) : (
        <SurfaceGroup>
          {tickets.map((tk, idx) => (
            <ListRow
              key={tk.id}
              title={`${tk.ticketNumber} • ${tk.subject}`}
              subtitle={tk.category?.name ?? tk.priority}
              leading={<LifeBuoy size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
              trailing={
                <StatusIndicator
                  label={tk.status.replace(/_/g, " ")}
                  tone={tk.status === "RESOLVED" || tk.status === "CLOSED" ? "success" : "warning"}
                />
              }
              showDivider={idx < tickets.length - 1}
            />
          ))}
        </SurfaceGroup>
      )}

      <BottomSheet visible={createOpen} title="Create Support Request" onClose={() => setCreateOpen(false)}>
        <View style={{ gap: spacing.md }}>
          {(catsQ.data?.length ?? 0) > 0 ? (
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.xs }}>
              {catsQ.data!.map((cat) => (
                <FilterChip
                  key={cat.id}
                  label={cat.name}
                  selected={(categoryId || catsQ.data?.[0]?.id) === cat.id}
                  onPress={() => setCategoryId(cat.id)}
                />
              ))}
            </View>
          ) : null}
          <TextInputField label="Subject *" value={subject} onChangeText={setSubject} placeholder="Brief summary" />
          <TextInputField label="Details *" value={description} onChangeText={setDescription} placeholder="Describe the issue..." multiline />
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
