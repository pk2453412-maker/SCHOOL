import React from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { FileText } from "lucide-react-native";
import { mobileApi } from "@/api/session-client";
import { AppEmptyState, AppErrorState, AppSkeleton } from "@/components/feedback/states";
import { AppButton, AppCard, AppHeader, AppScreen } from "@/components/ui/primitives";
import { useAuthStore } from "@/stores/auth.store";
import { useAppTheme } from "@/theme/ThemeProvider";

export default function EmployeeDocumentsScreen() {
  const router = useRouter();
  const { colors } = useAppTheme();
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
      header={<AppHeader title="Employee HR Documents" showBack />}
    >
      {query.isLoading ? (
        <AppSkeleton lines={4} height={42} />
      ) : query.isError ? (
        <AppErrorState message="Could not load HR documents." onRetry={() => void query.refetch()} />
      ) : docs.length === 0 ? (
        <AppEmptyState
          title="No HR documents"
          description="Appointment letters, contracts, and approved HR records will appear here."
        />
      ) : (
        <View style={{ gap: 10 }}>
          {docs.map((doc) => (
            <AppCard key={doc.id} title={doc.title} subtitle={doc.category ?? "HR Document"}>
              <AppButton
                label="Open Document"
                variant="secondary"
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
                icon={<FileText size={15} color={colors.accent} />}
              />
            </AppCard>
          ))}
        </View>
      )}
    </AppScreen>
  );
}
