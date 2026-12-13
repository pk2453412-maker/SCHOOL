"use client";

import { useState } from "react";
import Link from "next/link";
import { Badge, Button, Card, CardContent, EmptyState } from "@arclivo/ui";

export function SchoolUsersDirectoryClient({
  currentMembershipId,
  canSuspend,
  initialUsers,
}: {
  currentMembershipId: string;
  canSuspend: boolean;
  initialUsers: Array<{
    id: string;
    userId: string;
    displayName: string;
    email: string | null;
    membershipType: string;
    status: string;
    roleNames: string[];
    branchNames: string[];
  }>;
}) {
  const [users, setUsers] = useState(initialUsers);
  const [busyId, setBusyId] = useState<string | null>(null);

  const toggleStatus = async (membershipId: string, currentStatus: string) => {
    const nextStatus = currentStatus === "SUSPENDED" ? "ACTIVE" : "SUSPENDED";
    setBusyId(membershipId);
    try {
      const res = await fetch("/api/v1/school/settings/users", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ membershipId, status: nextStatus }),
      });
      if (res.ok) {
        setUsers((prev) =>
          prev.map((u) => (u.id === membershipId ? { ...u, status: nextStatus } : u)),
        );
      }
    } finally {
      setBusyId(null);
    }
  };

  if (users.length === 0) {
    return (
      <EmptyState
        title="No authorized members found"
        description="Memberships matching your authorized branch scope will appear here."
      />
    );
  }

  return (
    <div className="space-y-2.5">
      {users.map((u) => (
        <Card key={u.id}>
          <CardContent className="flex flex-wrap items-center justify-between gap-3 p-4 text-xs">
            <div className="min-w-0 flex-1 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <Link href={`/portal/settings/users/${u.userId}`} className="text-sm font-semibold text-foreground hover:text-primary hover:underline">
                  {u.displayName}
                </Link>
                <Badge variant={u.status === "ACTIVE" ? "default" : u.status === "INVITED" ? "secondary" : "destructive"}>
                  {u.status}
                </Badge>
                <Badge variant="outline">{u.membershipType}</Badge>
              </div>
              <p className="text-muted-foreground">
                {u.email ?? "School username sign-in"} · Roles: {u.roleNames.join(", ") || "None"} · Branches: {u.branchNames.join(", ") || "School scope"}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Link href={`/portal/settings/users/${u.userId}`}>
                <Button type="button" size="sm" variant="outline">Details</Button>
              </Link>
              {canSuspend && u.id !== currentMembershipId && u.status !== "INVITED" && (
                <Button
                  type="button"
                  size="sm"
                  variant={u.status === "SUSPENDED" ? "outline" : "ghost"}
                  disabled={busyId === u.id}
                  onClick={() => void toggleStatus(u.id, u.status)}
                >
                  {u.status === "SUSPENDED" ? "Activate" : "Suspend"}
                </Button>
              )}
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
