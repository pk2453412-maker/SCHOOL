import React from "react";
import { RoleWorkspaceShell } from "@/components/workspace/RoleWorkspaceShell";
import { InventoryDesk } from "@/features/operations/inventory-desk";
import { TARGET_12_ROLE_REGISTRY } from "@/features/workspace/role-registry";

export default function InventoryManagerRoleShellScreen() {
  return (
    <RoleWorkspaceShell spec={TARGET_12_ROLE_REGISTRY.INVENTORY_MANAGER}>
      <InventoryDesk />
    </RoleWorkspaceShell>
  );
}
