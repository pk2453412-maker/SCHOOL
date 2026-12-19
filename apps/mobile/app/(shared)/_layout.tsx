import { Stack } from "expo-router";
import { WorkspaceRouteGuard } from "@/navigation/guards";

export default function SharedLayout() {
  return (
    <WorkspaceRouteGuard group="SHARED">
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="notifications" />
        <Stack.Screen name="notification-preferences" />
        <Stack.Screen name="document-viewer" />
        <Stack.Screen name="scanner" />
        <Stack.Screen name="operations" />
        <Stack.Screen name="settings" />
        <Stack.Screen name="security" />
        <Stack.Screen name="offline-queue" />
        <Stack.Screen name="requests" />
        <Stack.Screen name="dev-diagnostics" />
      </Stack>
    </WorkspaceRouteGuard>
  );
}
