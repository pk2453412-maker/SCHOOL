"use client";

import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  EmptyState,
  ErrorState,
  Input,
  Label,
  LoadingState,
  NativeSelect,
  Textarea,
} from "@arclivo/ui";
import { defaultRoleTemplates, getPermissionDefinition } from "@arclivo/permissions";
import { z } from "zod";

const responseSchema = z.object({
  roles: z.array(z.object({
    key: z.string(),
    displayName: z.string(),
    description: z.string(),
    isProtected: z.boolean(),
    requiresTwoFactor: z.boolean(),
    permissions: z.array(z.object({
      permission: z.object({ key: z.string(), status: z.string() }),
      allowedScopes: z.array(z.string()),
    })),
  })),
  assignments: z.array(z.object({
    id: z.uuid(),
    membershipId: z.uuid(),
    role: z.object({ key: z.string(), displayName: z.string(), isProtected: z.boolean() }),
    startsAt: z.string(),
    expiresAt: z.string().nullable(),
  })),
  memberships: z.array(z.object({
    id: z.uuid(),
    type: z.string(),
    user: z.object({ displayName: z.string(), email: z.string() }),
  })),
});

type RoleData = z.infer<typeof responseSchema>["roles"][number];
type AssignmentData = z.infer<typeof responseSchema>["assignments"][number];
type MembershipData = z.infer<typeof responseSchema>["memberships"][number];

const assignmentInputSchema = z.object({
  targetMembershipId: z.uuid(),
  roleKey: z.string().min(1),
  reason: z.string().trim().min(5).max(500),
  expiresAt: z.coerce.date().optional(),
});

export function PlatformRoleManagementPanel({
  canAssign,
  canManageProtectedRoles,
}: {
  canAssign: boolean;
  canManageProtectedRoles: boolean;
}) {
  const [roles, setRoles] = useState<RoleData[]>([]);
  const [assignments, setAssignments] = useState<AssignmentData[]>([]);
  const [memberships, setMemberships] = useState<MembershipData[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [targetMembershipId, setTargetMembershipId] = useState("");
  const [roleKey, setRoleKey] = useState("");
  const [reason, setReason] = useState("");
  const [expiresAt, setExpiresAt] = useState("");
  const [revokeReasons, setRevokeReasons] = useState<Record<string, string>>({});

  const templatesByKey = useMemo(
    () => new Map(defaultRoleTemplates.filter((role) => role.context === "PLATFORM").map((role) => [role.key, role])),
    [],
  );
  const membershipsById = useMemo(
    () => new Map(memberships.map((membership) => [membership.id, membership])),
    [memberships],
  );

  const loadData = useCallback(async () => {
    setIsLoading(true);
    setLoadError(null);
    try {
      const response = await fetch("/api/platform/roles", { cache: "no-store" });
      const payload: unknown = await response.json();
      const parsed = responseSchema.safeParse(payload);
      if (!response.ok || !parsed.success) {
        setLoadError("Platform role data is unavailable. Try again.");
        return;
      }
      setRoles(parsed.data.roles);
      setAssignments(parsed.data.assignments);
      setMemberships(parsed.data.memberships);
      const firstRole = parsed.data.roles[0];
      if (firstRole) setRoleKey((current) => current || firstRole.key);
      const firstMembership = parsed.data.memberships[0];
      if (firstMembership) {
        setTargetMembershipId((current) => current || firstMembership.id);
      }
    } catch {
      setLoadError("Platform role data could not be loaded. Check your connection and try again.");
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void Promise.resolve().then(loadData);
  }, [loadData]);

  async function submitAssignment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);
    const parsed = assignmentInputSchema.safeParse({
      targetMembershipId,
      roleKey,
      reason,
      ...(expiresAt ? { expiresAt } : {}),
    });
    if (!parsed.success) {
      setFormError("Select an active platform member and role, and provide a reason of at least five characters.");
      return;
    }
    setIsSaving(true);
    try {
      const response = await fetch("/api/platform/roles", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(parsed.data),
      });
      const payload = await response.json() as { error?: string };
      if (!response.ok) {
        setFormError(payload.error ?? "The role could not be assigned.");
        return;
      }
      setReason("");
      setExpiresAt("");
      await loadData();
    } catch {
      setFormError("The role could not be assigned. Check your connection and try again.");
    } finally {
      setIsSaving(false);
    }
  }

  async function revokeAssignment(assignment: AssignmentData) {
    const revokeReason = revokeReasons[assignment.id] ?? "";
    if (revokeReason.trim().length < 5) {
      setFormError("Enter a reason of at least five characters before revoking an assignment.");
      return;
    }
    setFormError(null);
    setIsSaving(true);
    try {
      const response = await fetch(
        `/api/platform/role-assignments/${assignment.id}/revoke`,
        {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ reason: revokeReason }),
        },
      );
      const payload = await response.json() as { error?: string };
      if (!response.ok) {
        setFormError(payload.error ?? "The role assignment could not be revoked.");
        return;
      }
      setRevokeReasons((current) => ({ ...current, [assignment.id]: "" }));
      await loadData();
    } catch {
      setFormError("The role assignment could not be revoked. Check your connection and try again.");
    } finally {
      setIsSaving(false);
    }
  }

  if (isLoading) return <LoadingState label="Loading platform roles" />;
  if (loadError) return <ErrorState title="Unable to load platform roles" description={loadError} onRetry={() => void loadData()} />;

  return (
    <div className="space-y-6">
      {formError ? <p role="alert" className="rounded-md border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">{formError}</p> : null}

      <Card>
        <CardHeader>
          <CardTitle>Default platform roles</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {roles.length === 0 ? (
            <div className="md:col-span-2 xl:col-span-3">
              <EmptyState title="Role templates are unavailable" description="Initialize the versioned authorization catalog before managing platform access." />
            </div>
          ) : roles.map((role) => {
            const template = templatesByKey.get(role.key);
            const grants = template?.permissions ?? [];
            return (
              <article key={role.key} className="rounded-lg border border-border bg-card p-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="font-semibold text-foreground">{role.displayName}</h3>
                    <p className="mt-1 text-sm text-muted-foreground">{role.description}</p>
                  </div>
                  {role.requiresTwoFactor ? <Badge variant="warning">2FA required</Badge> : null}
                </div>
                <p className="mt-3 text-xs text-muted-foreground">
                  {grants.filter(({ permissionKey }) => getPermissionDefinition(permissionKey)?.status === "IMPLEMENTED").length} enabled permission(s); planned permissions remain inactive.
                </p>
                <ul className="mt-2 space-y-1">
                  {grants.map(({ permissionKey }) => {
                    const permission = getPermissionDefinition(permissionKey);
                    return (
                      <li key={permissionKey} className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-mono text-foreground">{permissionKey}</span>
                        <Badge variant={permission?.status === "IMPLEMENTED" ? "success" : "secondary"}>
                          {permission?.status === "IMPLEMENTED" ? "Enabled" : "Planned"}
                        </Badge>
                      </li>
                    );
                  })}
                </ul>
              </article>
            );
          })}
        </CardContent>
      </Card>

      {canAssign ? (
        <Card>
          <CardHeader><CardTitle>Assign a platform role</CardTitle>
            <p className="text-sm text-muted-foreground">Review the member’s responsibilities before assigning access. Admin accounts require an enrolled authenticator.</p>
          </CardHeader>
          <CardContent>
            <form className="grid gap-4 md:grid-cols-2" onSubmit={(event) => void submitAssignment(event)}>
              <div className="space-y-2">
                <Label htmlFor="platform-target">Platform member</Label>
                <NativeSelect id="platform-target" value={targetMembershipId} onChange={(event) => setTargetMembershipId(event.target.value)} required>
                  {memberships.map((membership) => (
                    <option key={membership.id} value={membership.id}>
                      {membership.user.displayName} — {membership.user.email}
                    </option>
                  ))}
                </NativeSelect>
              </div>
              <div className="space-y-2">
                <Label htmlFor="platform-role">Role template</Label>
                <NativeSelect id="platform-role" value={roleKey} onChange={(event) => setRoleKey(event.target.value)} required>
                  {roles.map((role) => (
                    <option
                      key={role.key}
                      value={role.key}
                      disabled={role.isProtected && !canManageProtectedRoles}
                    >
                      {role.displayName}{role.isProtected ? " (protected)" : ""}
                    </option>
                  ))}
                </NativeSelect>
              </div>
              <div className="space-y-2">
                <Label htmlFor="platform-assignment-reason">Reason</Label>
                <Textarea id="platform-assignment-reason" value={reason} onChange={(event) => setReason(event.target.value)} maxLength={500} required />
              </div>
              <div className="space-y-2">
                <Label htmlFor="platform-assignment-expiry">Optional expiration</Label>
                <Input id="platform-assignment-expiry" type="datetime-local" value={expiresAt} onChange={(event) => setExpiresAt(event.target.value)} />
              </div>
              <div className="md:col-span-2">
                <Button type="submit" disabled={isSaving || memberships.length === 0 || !roleKey}>
                  {isSaving ? "Saving…" : "Assign role"}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      ) : (
        <p className="rounded-md border border-border bg-muted/40 p-3 text-sm text-muted-foreground">
          Assignment changes require the platform assignment permission and recent two-factor verification.
        </p>
      )}

      <Card>
        <CardHeader><CardTitle>Platform role assignments</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          {assignments.length === 0 ? (
            <EmptyState title="No active assignments" description="No active platform role assignments are available in this context." />
          ) : assignments.map((assignment) => {
            const membership = membershipsById.get(assignment.membershipId);
            const legacy = !roles.some((role) => role.key === assignment.role.key);
            const canRevoke = canAssign && (!assignment.role.isProtected || canManageProtectedRoles);
            return (
              <div key={assignment.id} id={assignment.role.key === "SALES_EXECUTIVE" ? "member-" + assignment.membershipId : undefined} className="scroll-mt-20 rounded-lg border border-border p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="font-medium text-foreground">{assignment.role.displayName}</p>
                    <p className="mt-1 text-sm text-muted-foreground">
                      {membership ? `${membership.user.displayName} — ${membership.user.email}` : assignment.membershipId}
                    </p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      Expires {assignment.expiresAt ? new Date(assignment.expiresAt).toLocaleString() : "never"}
                    </p>
                  </div>
                  <Badge variant={legacy ? "warning" : "success"}>{legacy ? "Legacy · review required" : "Active"}</Badge>
                </div>
                {canRevoke ? (
                  <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                    <Input
                      aria-label={`Revocation reason for ${assignment.role.displayName}`}
                      placeholder="Reason for revocation"
                      value={revokeReasons[assignment.id] ?? ""}
                      onChange={(event) => setRevokeReasons((current) => ({ ...current, [assignment.id]: event.target.value }))}
                      maxLength={500}
                    />
                    <Button type="button" variant="outline" disabled={isSaving} onClick={() => void revokeAssignment(assignment)}>
                      Revoke
                    </Button>
                  </div>
                ) : null}
              </div>
            );
          })}
        </CardContent>
      </Card>
    </div>
  );
}
