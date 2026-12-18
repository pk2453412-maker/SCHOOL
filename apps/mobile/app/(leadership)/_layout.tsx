import React from "react";
import { Stack } from "expo-router";
import { WorkspaceRouteGuard } from "@/navigation/guards";

export default function LeadershipStackLayout() {
  return (
    <WorkspaceRouteGuard group="LEADERSHIP">
      <Stack screenOptions={{ headerShown: false }} />
    </WorkspaceRouteGuard>
  );
}
