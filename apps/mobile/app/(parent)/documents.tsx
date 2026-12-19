import React from "react";
import { useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { mobileApi } from "@/api/session-client";
import { ChildSwitcher } from "@/components/navigation/workspace-bars";
import {
  ApiQueryErrorState,
  AppScreen,
  DocumentRow,
  EmptyState,
  ListSkeleton,
  ScreenHeader,
  SurfaceGroup,
} from "@/design-system";
import { useAuthStore } from "@/stores/auth.store";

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
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const selectedChildId = useAuthStore((s) => s.selectedChildId);
  const setSelectedChildId = useAuthStore((s) => s.setSelectedChildId);
  const epoch = useAuthStore((s) => s.workspaceEpoch);

  const childrenList = bootstrap?.workspaces.identities.children ?? [];
  const child = childrenList.find((item) => item.id === selectedChildId);
  const canAccessDocuments = Boolean(child && child.can_access_documents !== false);

  const query = useQuery({
    queryKey: ["parent-child-docs", selectedChildId, epoch],
    queryFn: ({ signal }) =>
      mobileApi.post<{ documents: ChildDocumentItem[] }>(
        "/api/v1/school/self-service/parent/documents",
        { studentId: selectedChildId },
        { signal },
      ),
    enabled: canAccessDocuments,
  });

  const docs = query.data?.documents ?? [];

  return (
    <AppScreen
      refreshing={query.isRefetching}
      onRefresh={canAccessDocuments ? () => void query.refetch() : undefined}
      header={<ScreenHeader title="Documents" showBack />}
    >
      <ChildSwitcher
        childrenList={childrenList}
        selectedChildId={selectedChildId}
        onSelectChild={setSelectedChildId}
      />

      {!canAccessDocuments ? (
        <EmptyState title="Document access unavailable" />
      ) : query.isLoading ? (
        <ListSkeleton rows={4} />
      ) : query.isError ? (
        <ApiQueryErrorState error={query.error} onRetry={() => void query.refetch()} />
      ) : docs.length === 0 ? (
        <EmptyState title="No released documents" />
      ) : (
        <SurfaceGroup>
          {docs.map((doc, idx) => {
            const assetId = doc.fileAssetId ?? doc.id;
            return (
              <DocumentRow
                key={doc.id}
                title={doc.title}
                subtitle={doc.category ?? "School Document"}
                actionLabel="Open"
                showDivider={idx < docs.length - 1}
                onPress={() =>
                  router.push({
                    pathname: "/(shared)/document-viewer",
                    params: {
                      title: doc.title,
                      path: `/api/v1/school/self-service/parent/documents/${encodeURIComponent(assetId)}`,
                      mimeType: doc.mimeType ?? "application/pdf",
                      sensitive: "1",
                    },
                  })
                }
              />
            );
          })}
        </SurfaceGroup>
      )}
    </AppScreen>
  );
}
