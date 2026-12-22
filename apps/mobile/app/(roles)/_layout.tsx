import React from "react";
import { Stack } from "expo-router";
import { WorkspaceRouteGuard } from "@/navigation/guards";

export default function RolesStackLayout() {
  return (
    <WorkspaceRouteGuard group="ROLES">
      <Stack screenOptions={{ headerShown: false }} />
    </WorkspaceRouteGuard>
  );
}
