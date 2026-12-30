import { DashboardLauncher } from "./DashboardLauncher";

type WorkspaceAccess =
  | {
      workspace: "school";
      roleKeys: readonly string[];
      permissions: readonly string[];
      ownerScope?: string;
    }
  | { workspace: "platform"; role: string; permissions: ReadonlySet<string>; adminScope?: string };

// Server component. Only pass the guide variant to the browser, never the grants.
// Destination pages and APIs still enforce their own authorization.
export function WorkspaceAssistant(props: WorkspaceAccess) {
  if (props.workspace === "school") {
    if (
      !props.roleKeys.includes("SCHOOL_OWNER") ||
      !props.permissions.includes("school.support.view_own")
    )
      return null;
    return <DashboardLauncher audience="owner" ownerScope={props.ownerScope} />;
  }
  if (props.role !== "Admin" || !props.permissions.has("platform.support.view")) return null;
  return <DashboardLauncher audience="admin" adminScope={props.adminScope} />;
}
