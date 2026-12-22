import React from "react";
import { RoleWorkspaceShell } from "@/components/workspace/RoleWorkspaceShell";
import { HostelDesk } from "@/features/operations/hostel-desk";
import { TARGET_12_ROLE_REGISTRY } from "@/features/workspace/role-registry";

export default function HostelWardenRoleShellScreen() {
  return (
    <RoleWorkspaceShell spec={TARGET_12_ROLE_REGISTRY.HOSTEL_WARDEN}>
      <HostelDesk />
    </RoleWorkspaceShell>
  );
}
