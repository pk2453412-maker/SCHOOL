import React from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { buildQueryPath } from "@arclivo/api-client";
import { FileText } from "lucide-react-native";
import { mobileApi } from "@/api/session-client";
import { AppEmptyState, AppErrorState, AppSkeleton } from "@/components/feedback/states";
import { ChildSwitcher } from "@/components/navigation/workspace-bars";
import { AppButton, AppCard, AppHeader, AppScreen } from "@/components/ui/primitives";
import { useAuthStore } from "@/stores/auth.store";
import { useAppTheme } from "@/theme/ThemeProvider";

interface ChildDocumentItem {
  id: string;
  fileAssetId?: string;
  title: string;
  category?: string;
  mimeType?: string;
  createdAt?: string;
}

export default function ParentDocumentsScreen() {
  const router = useRouter();
  const { colors } = useAppTheme();
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const selectedChildId = useAuthStore((s) => s.selectedChildId);
  const setSelectedChildId = useAuthStore((s) => s.setSelectedChildId);
  const epoch = useAuthStore((s) => s.workspaceEpoch);

  const childrenList = bootstrap?.workspaces.identities.children ?? [];

  const query = useQuery({
    queryKey: ["parent-child-docs", selectedChildId, epoch],
    queryFn: () =>
      mobileApi.get<{ documents?: ChildDocumentItem[]; items?: ChildDocumentItem[] }>(
        buildQueryPath("/api/v1/school/self-service/parent/documents", { studentId: selectedChildId }),
      ),
    enabled: Boolean(selectedChildId),
  });

  const docs = query.data?.documents ?? query.data?.items ?? [];

  return (
    <AppScreen
      refreshing={query.isRefetching}
      onRefresh={() => void query.refetch()}
      header={<AppHeader title="Verified Child Documents" showBack />}
    >
      <ChildSwitcher
        childrenList={childrenList}
        selectedChildId={selectedChildId}
        onSelectChild={setSelectedChildId}
      />

      {query.isLoading ? (
        <AppSkeleton lines={4} height={42} />
      ) : query.isError ? (
        <AppErrorState message="Could not load child documents." onRetry={() => void query.refetch()} />
      ) : docs.length === 0 ? (
        <AppEmptyState
          title="No released documents"
          description="Official certificates, report cards, and fee receipts released to your verified guardian account appear here."
        />
      ) : (
        <View style={{ gap: 10 }}>
          {docs.map((doc) => {
            const assetId = doc.fileAssetId ?? doc.id;
            return (
              <AppCard key={doc.id} title={doc.title} subtitle={doc.category ?? "School Document"}>
                <AppButton
                  label="Open Securely"
                  variant="secondary"
                  onPress={() =>
                    router.push({
                      pathname: "/(shared)/document-viewer",
                      params: {
                        title: doc.title,
                        path: `/api/v1/school/self-service/parent/documents/${assetId}?studentId=${encodeURIComponent(selectedChildId ?? "")}`,
                        mimeType: doc.mimeType ?? "application/pdf",
                        sensitive: "1",
                      },
                    })
                  }
                  icon={<FileText size={15} color={colors.accent} />}
                />
              </AppCard>
            );
          })}
        </View>
      )}
    </AppScreen>
  );
}
