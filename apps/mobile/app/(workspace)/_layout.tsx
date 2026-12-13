import { Stack } from "expo-router";

export default function WorkspaceLayout() {
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="select" />
      <Stack.Screen name="maintenance" />
      <Stack.Screen name="force-update" />
    </Stack>
  );
}
