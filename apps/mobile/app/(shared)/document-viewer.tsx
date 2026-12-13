import React from "react";
import { Text, View } from "react-native";
import { useLocalSearchParams } from "expo-router";
import { DocumentViewer } from "@/components/forms/media-security-widgets";
import { AppErrorState } from "@/components/feedback/states";
import { AppHeader, AppScreen } from "@/components/ui/primitives";
import { useAppTheme } from "@/theme/ThemeProvider";

export default function DocumentViewerScreen() {
  const { colors } = useAppTheme();
  const { title, path, mimeType, sensitive } = useLocalSearchParams<{
    title?: string;
    path?: string;
    mimeType?: string;
    sensitive?: string;
  }>();

  return (
    <AppScreen header={<AppHeader title={title ?? "Secure Document"} showBack />}>
      {!path || !path.startsWith("/api/v1/") ? (
        <AppErrorState message="Document path is invalid or outside authorized ERP storage routes." />
      ) : (
        <View style={{ gap: 12 }}>
          <DocumentViewer
            title={title ?? "Document"}
            path={path}
            mimeType={mimeType ?? "application/pdf"}
            sensitive={sensitive !== "0"}
          />
          <Text style={{ fontSize: 12, color: colors.textSecondary, lineHeight: 18 }}>
            Private files are streamed only after server-side permission and tenant checks, saved into temporary app-private storage, and purged automatically on sign-out.
          </Text>
        </View>
      )}
    </AppScreen>
  );
}
