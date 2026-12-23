import React from "react";
import { HostelHomeScreen } from "./screens/HostelHomeScreen";
import { HostelRoomsHubScreen } from "./screens/HostelRoomsHubScreen";
import { HostelAttendanceModuleScreen } from "./screens/HostelAttendanceModuleScreen";
import { HostelRequestsModuleScreen } from "./screens/HostelRequestsModuleScreen";
import { HostelOperationsPart1 } from "./screens/HostelOperationsPart1";

export type HostelTab = "home" | "hostel" | "attendance" | "requests" | "more";

export function HostelWorkspace({ tab = "home" }: { tab?: HostelTab }) {
  switch (tab) {
    case "home":
      return <HostelHomeScreen />;
    case "hostel":
      return <HostelRoomsHubScreen mode="all" />;
    case "attendance":
      return <HostelAttendanceModuleScreen mode="daily" />;
    case "requests":
      return <HostelRequestsModuleScreen mode="all" />;
    case "more":
      return <HostelOperationsPart1 mode="hub" />;
  }
}
