"use client";

import Link from "next/link";
import { AlertTriangle, Building2, DatabaseZap, Lock, RefreshCw, ShieldAlert } from "lucide-react";
import { Button, Card, CardContent, CardHeader, CardTitle } from "@arclivo/ui";

export function WorkspaceStateScreen({
  kind,
  message,
  schoolName,
  availableWorkspaces = [],
}: {
  kind:
    | "UNAUTHENTICATED"
    | "NO_SCHOOL"
    | "MEMBERSHIP_INACTIVE"
    | "SCHOOL_NOT_FOUND"
    | "DATABASE_UNAVAILABLE"
    | "NO_AUTHORIZED_BRANCH";
  message: string;
  schoolName?: string;
  availableWorkspaces?: Array<{
    schoolId: string;
    schoolName: string;
    schoolCode: string;
    roleNames: string[];
  }>;
}) {
  const iconMap = {
    UNAUTHENTICATED: <Lock className="size-6 text-primary" aria-hidden="true" />,
    NO_SCHOOL: <Building2 className="size-6 text-primary" aria-hidden="true" />,
    MEMBERSHIP_INACTIVE: <ShieldAlert className="size-6 text-destructive" aria-hidden="true" />,
    SCHOOL_NOT_FOUND: <AlertTriangle className="size-6 text-destructive" aria-hidden="true" />,
    DATABASE_UNAVAILABLE: <DatabaseZap className="size-6 text-amber-600 dark:text-amber-400" aria-hidden="true" />,
    NO_AUTHORIZED_BRANCH: <Building2 className="size-6 text-amber-600 dark:text-amber-400" aria-hidden="true" />,
  };

  const titles = {
    UNAUTHENTICATED: "Sign in to Arclivo School Cloud",
    NO_SCHOOL: "No active school workspace selected",
    MEMBERSHIP_INACTIVE: "School membership inactive",
    SCHOOL_NOT_FOUND: "School workspace unavailable",
    DATABASE_UNAVAILABLE: "Workspace database temporarily unavailable",
    NO_AUTHORIZED_BRANCH: "No authorized campus branch assigned",
  };

  const handleSelectWorkspace = async (schoolId: string) => {
    const res = await fetch("/api/v1/school/workspace/switch-school", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ schoolId }),
    });
    if (res.ok) {
      window.location.assign("/portal");
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4 py-12 text-foreground">
      <Card className="w-full max-w-lg border-border">
        <CardHeader className="space-y-3 text-center">
          <div className="mx-auto flex size-12 items-center justify-center rounded-full border border-border bg-muted/50">
            {iconMap[kind]}
          </div>
          <CardTitle className="text-lg">
            {titles[kind]}
            {schoolName ? ` — ${schoolName}` : ""}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4 text-center">
          <p className="text-sm text-muted-foreground">{message}</p>

          {availableWorkspaces.length > 0 && (
            <div className="space-y-2 pt-2 text-left">
              <p className="text-xs font-medium text-muted-foreground">
                Select an authorized school workspace:
              </p>
              {availableWorkspaces.map((ws) => (
                <button
                  key={ws.schoolId}
                  type="button"
                  onClick={() => handleSelectWorkspace(ws.schoolId)}
                  className="flex w-full items-center justify-between rounded-md border border-border bg-card px-3 py-2 text-sm hover:bg-muted"
                >
                  <span className="font-medium">{ws.schoolName}</span>
                  <span className="text-xs text-muted-foreground">
                    {ws.schoolCode} · {ws.roleNames[0] ?? "Member"}
                  </span>
                </button>
              ))}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
            {kind === "UNAUTHENTICATED" ? (
              <Link href="/login">
                <Button>Sign in</Button>
              </Link>
            ) : (
              <Button variant="outline" onClick={() => window.location.reload()}>
                <RefreshCw className="mr-1.5 size-3.5" aria-hidden="true" />
                Retry
              </Button>
            )}
            <Link href="/login">
              <Button variant="ghost">Switch account</Button>
            </Link>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
