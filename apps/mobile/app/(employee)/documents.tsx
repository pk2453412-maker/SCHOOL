import React from "react";
import { useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { mobileApi } from "@/api/session-client";
import {
  ApiQueryErrorState,
  AppScreen,
  DocumentRow,
  EmptyState,
  ListSkeleton,
  ScreenHeader,
  SurfaceGroup,
} from "@/design-system";
import { useAppLocale } from "@/localization/i18n";
import { useAuthStore } from "@/stores/auth.store";

export default function EmployeeDocumentsScreen() {
  const router = useRouter();
  const { t } = useAppLocale();
  const epoch = useAuthStore((s) => s.workspaceEpoch);

  const query = useQuery({
    queryKey: ["employee-documents", epoch],
    queryFn: () =>
      mobileApi.get<{
        documents?: Array<{ id: string; title: string; category?: string; mimeType?: string }>;
      }>("/api/v1/school/self-service/employee/documents"),
  });

  const docs = query.data?.documents ?? [];

  return (
    <AppScreen
      refreshing={query.isRefetching}
      onRefresh={() => void query.refetch()}
      header={<ScreenHeader title={t("Documents")} showBack />}
    >
      {query.isLoading ? (
        <ListSkeleton rows={4} />
      ) : query.isError ? (
        <ApiQueryErrorState error={query.error} onRetry={() => void query.refetch()} />
      ) : docs.length === 0 ? (
        <EmptyState title="No HR documents" />
      ) : (
        <SurfaceGroup>
          {docs.map((doc, idx) => (
            <DocumentRow
              key={doc.id}
              title={doc.title}
              subtitle={doc.category ?? "HR Document"}
              actionLabel="Open"
              showDivider={idx < docs.length - 1}
              onPress={() =>
                router.push({
                  pathname: "/(shared)/document-viewer",
                  params: {
                    title: doc.title,
                    path: `/api/v1/school/self-service/employee/documents/${doc.id}`,
                    mimeType: doc.mimeType ?? "application/pdf",
                    sensitive: "1",
                  },
                })
              }
            />
          ))}
        </SurfaceGroup>
      )}
    </AppScreen>
  );
}
