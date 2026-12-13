import { Stack } from "expo-router";

export default function AuthLayout() {
  return (
    <Stack screenOptions={{ headerShown: false, animation: "fade" }}>
      <Stack.Screen name="school-select" />
      <Stack.Screen name="login" />
      <Stack.Screen name="two-factor" />
      <Stack.Screen name="activate" />
      <Stack.Screen name="forgot-password" />
    </Stack>
  );
}
