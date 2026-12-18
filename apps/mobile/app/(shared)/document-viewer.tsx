import React from "react";
import { View } from "react-native";
import { useLocalSearchParams } from "expo-router";
import { DocumentViewer } from "@/components/forms/media-security-widgets";
import {
  AppScreen,
  AppText,
  ErrorState,
  ScreenHeader,
  useAppTheme,
} from "@/design-system";

export default function DocumentViewerScreen() {
  const { spacing } = useAppTheme();
  const { title, path, mimeType, sensitive } = useLocalSearchParams<{
    title?: string;
    path?: string;
    mimeType?: string;
    sensitive?: string;
  }>();

  return (
    <AppScreen header={<ScreenHeader title={title ?? "Document"} showBack />}>
      {!path || !path.startsWith("/api/v1/") ? (
        <ErrorState title="Document unavailable" message="Invalid storage path." />
      ) : (
        <View style={{ gap: spacing.md }}>
          <DocumentViewer
            title={title ?? "Document"}
            path={path}
            mimeType={mimeType ?? "application/pdf"}
            sensitive={sensitive !== "0"}
          />
          <AppText variant="micro" tone="secondary">
            Files are streamed with permission checks and purged from temporary cache on sign-out.
          </AppText>
        </View>
      )}
    </AppScreen>
  );
}
