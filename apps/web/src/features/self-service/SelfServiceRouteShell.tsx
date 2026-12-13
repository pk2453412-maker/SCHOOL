"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { SelfServicePortalShell } from "./SelfServicePortalShell";
import { PortalLocaleProvider } from "./PortalLocaleProvider";
import type { SelfServiceChromeWorkspace } from "./SelfServicePortalShell";

export function SelfServiceRouteShell({
  workspace,
  children,
}: {
  workspace: SelfServiceChromeWorkspace;
  children: ReactNode;
}) {
  const pathname = usePathname() ?? "/portal/self-service";
  const match = pathname.match(/^\/portal\/(student|parent|teacher|employee)(?:\/|$)/);
  const kind = match?.[1]?.toUpperCase() as
    "STUDENT" | "PARENT" | "TEACHER" | "EMPLOYEE" | undefined;
  return (
    <PortalLocaleProvider>
      <SelfServicePortalShell workspace={workspace} kind={kind ?? null} currentPath={pathname}>
        {children}
      </SelfServicePortalShell>
    </PortalLocaleProvider>
  );
}
