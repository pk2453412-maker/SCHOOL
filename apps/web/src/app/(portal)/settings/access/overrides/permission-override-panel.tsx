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
  Textarea,
} from "@arclivo/ui";
import { permissionRegistry } from "@arclivo/permissions";
import { z } from "zod";

const overrideSchema = z.object({
  id: z.uuid(),
  membershipId: z.uuid(),
  member: z.object({ user: z.object({ displayName: z.string() }) }),
  requestedByMembershipId: z.uuid().nullable(),
  permission: z.object({ key: z.string(), displayName: z.string() }),
  effect: z.enum(["ALLOW", "DENY"]),
  scope: z.enum(["SCHOOL", "BRANCH"]),
  branchId: z.string().nullable(),
  reason: z.string(),
  status: z.enum(["PENDING", "APPROVED", "REJECTED", "REVOKED"]),
  startsAt: z.string(),
  expiresAt: z.string(),
  approvedAt: z.string().nullable(),
  decisionReason: z.string().nullable(),
  revokedAt: z.string().nullable(),
});

const membershipOptionSchema = z.object({
  id: z.uuid(),
  user: z.object({ displayName: z.string() }),
  branches: z.array(z.object({
    branch: z.object({ id: z.uuid(), name: z.string(), code: z.string() }),
  })),
});

const responseSchema = z.object({
  overrides: z.array(overrideSchema),
  memberships: z.array(membershipOptionSchema),
  branches: z.array(z.object({ id: z.uuid(), name: z.string(), code: z.string() })),
});

type Override = z.infer<typeof overrideSchema>;
type MembershipOption = z.infer<typeof membershipOptionSchema>;

const availablePermissions = permissionRegistry.filter((permission) =>
  permission.contexts.includes("SCHOOL") &&
  permission.status === "IMPLEMENTED" &&
  permission.delegable &&
  permission.risk !== "CRITICAL" &&
  permission.allowedScopes.some((scope) => scope === "SCHOOL" || scope === "BRANCH"),
);

function formatDate(value: string | null): string {
  if (!value) return "Not available";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "Date unavailable" : date.toLocaleString();
}

export function PermissionOverridePanel({ canManage }: { canManage: boolean }) {
  const [overrides, setOverrides] = useState<Override[]>([]);
  const [memberships, setMemberships] = useState<MembershipOption[]>([]);
  const [branches, setBranches] = useState<Array<{ id: string; name: string; code: string }>>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [membershipId, setMembershipId] = useState("");
  const [permissionKey, setPermissionKey] = useState("");
  const [effect, setEffect] = useState<"ALLOW" | "DENY">("ALLOW");
  const [scope, setScope] = useState<"SCHOOL" | "BRANCH">("SCHOOL");
  const [branchId, setBranchId] = useState("");
  const [expiresAt, setExpiresAt] = useState("");
  const [reason, setReason] = useState("");
  const [decisionReasons, setDecisionReasons] = useState<Record<string, string>>({});
  const [decisionErrors, setDecisionErrors] = useState<Record<string, string>>({});
  const [pendingOverrideId, setPendingOverrideId] = useState<string | null>(null);

  const selectedPermission = useMemo(
    () => availablePermissions.find((permission) => permission.key === permissionKey),
    [permissionKey],
  );
  const selectedMembership = memberships.find((membership) => membership.id === membershipId);
  const allowedScopes = selectedPermission?.allowedScopes.filter(
    (candidate): candidate is "SCHOOL" | "BRANCH" =>
      candidate === "SCHOOL" || candidate === "BRANCH",
  ) ?? [];
  const targetBranches = selectedMembership?.branches.map(({ branch }) => branch) ?? [];

  useEffect(() => {
    void Promise.resolve().then(() => {
      if (!allowedScopes.includes(scope)) {
        setScope(allowedScopes[0] ?? "SCHOOL");
        setBranchId("");
      }
    });
  }, [allowedScopes, scope]);

  const loadOverrides = useCallback(async () => {
    setIsLoading(true);
    setLoadError(null);
    try {
      const response = await fetch("/api/portal/permission-overrides", { cache: "no-store" });
      const payload: unknown = await response.json();
      const parsed = responseSchema.safeParse(payload);
      if (!response.ok || !parsed.success) {
        setLoadError("Permission overrides could not be loaded. Try again.");
        return;
      }
      setOverrides(parsed.data.overrides);
      setMemberships(parsed.data.memberships);
      setBranches(parsed.data.branches);
    } catch {
      setLoadError("Permission overrides could not be loaded. Check your connection and try again.");
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void Promise.resolve().then(loadOverrides);
  }, [loadOverrides]);

  async function submitRequest(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);
    setIsSubmitting(true);
    try {
      const response = await fetch("/api/portal/permission-overrides", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          membershipId,
          permissionKey,
          effect,
          scope,
          ...(scope === "BRANCH" ? { branchId } : {}),
          expiresAt: expiresAt ? new Date(expiresAt).toISOString() : "",
          reason,
        }),
      });
      const payload: unknown = await response.json();
      if (!response.ok) {
        const parsed = z.object({ error: z.string() }).safeParse(payload);
        setFormError(parsed.success ? parsed.data.error : "The permission override could not be requested.");
        return;
      }
      setReason("");
      setExpiresAt("");
      setBranchId("");
      await loadOverrides();
    } catch {
      setFormError("The permission override could not be requested. Check your connection and try again.");
    } finally {
      setIsSubmitting(false);
    }
  }

  async function decide(overrideId: string, decision: "approve" | "reject" | "revoke") {
    setDecisionErrors((current) => ({ ...current, [overrideId]: "" }));
    setPendingOverrideId(overrideId);
    try {
      const response = await fetch(`/api/portal/permission-overrides/${overrideId}/${decision}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ reason: decisionReasons[overrideId] ?? "" }),
      });
      const payload: unknown = await response.json();
      if (!response.ok) {
        const parsed = z.object({ error: z.string() }).safeParse(payload);
        setDecisionErrors((current) => ({
          ...current,
          [overrideId]: parsed.success ? parsed.data.error : "The decision could not be saved.",
        }));
        return;
      }
      setDecisionReasons((current) => ({ ...current, [overrideId]: "" }));
      await loadOverrides();
    } catch {
      setDecisionErrors((current) => ({
        ...current,
        [overrideId]: "The decision could not be saved. Check your connection and try again.",
      }));
    } finally {
      setPendingOverrideId(null);
    }
  }

  return (
    <div className="space-y-6">
      {canManage && (
        <Card>
          <CardHeader>
            <CardTitle>Request a temporary permission override</CardTitle>
            <p className="text-sm text-muted-foreground">
              Requests require a separate eligible approver, a documented reason, and a future expiration. Explicit denials take precedence over role grants.
            </p>
          </CardHeader>
          <CardContent>
            <form className="grid gap-4 md:grid-cols-2" onSubmit={submitRequest}>
              <div className="space-y-2">
                <Label htmlFor="override-membership">Target member</Label>
                <select
                  id="override-membership"
                  required
                  value={membershipId}
                  onChange={(event) => {
                    setMembershipId(event.target.value);
                    setBranchId("");
                  }}
                  className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <option value="">Select a member</option>
                  {memberships.map((member) => (
                    <option key={member.id} value={member.id}>
                      {member.user.displayName}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="override-permission">Permission</Label>
                <select
                  id="override-permission"
                  required
                  value={permissionKey}
                  onChange={(event) => setPermissionKey(event.target.value)}
                  className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <option value="">Select a permission</option>
                  {availablePermissions.map((permission) => (
                    <option key={permission.key} value={permission.key}>
                      {permission.displayName}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="override-effect">Effect</Label>
                <select
                  id="override-effect"
                  value={effect}
                  onChange={(event) => {
                    const parsed = z.enum(["ALLOW", "DENY"]).safeParse(event.target.value);
                    if (parsed.success) setEffect(parsed.data);
                  }}
                  className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <option value="ALLOW">Temporary allow</option>
                  <option value="DENY">Explicit deny</option>
                </select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="override-scope">Resource scope</Label>
                <select
                  id="override-scope"
                  value={scope}
                  onChange={(event) => {
                    const parsed = z.enum(["SCHOOL", "BRANCH"]).safeParse(event.target.value);
                    if (!parsed.success) return;
                    setScope(parsed.data);
                    setBranchId("");
                  }}
                  className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  {allowedScopes.map((candidate) => (
                    <option key={candidate} value={candidate}>{candidate}</option>
                  ))}
                </select>
              </div>
              {scope === "BRANCH" && (
                <div className="space-y-2">
                  <Label htmlFor="override-branch">Target branch</Label>
                  <select
                    id="override-branch"
                    required
                    value={branchId}
                    onChange={(event) => setBranchId(event.target.value)}
                    className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <option value="">Select a branch</option>
                    {targetBranches.map((branch) => (
                      <option key={branch.id} value={branch.id}>
                        {branch.name} ({branch.code})
                      </option>
                    ))}
                  </select>
                </div>
              )}
              <div className="space-y-2">
                <Label htmlFor="override-expires">Expires at</Label>
                <Input
                  id="override-expires"
                  type="datetime-local"
                  required
                  value={expiresAt}
                  onChange={(event) => setExpiresAt(event.target.value)}
                />
              </div>
              <div className="space-y-2 md:col-span-2">
                <Label htmlFor="override-reason">Reason</Label>
                <Textarea
                  id="override-reason"
                  required
                  minLength={5}
                  maxLength={500}
                  value={reason}
                  onChange={(event) => setReason(event.target.value)}
                  placeholder="Explain the temporary access need."
                />
              </div>
              <div>
                <Button
                  type="submit"
                  disabled={
                    isSubmitting ||
                    !membershipId ||
                    !permissionKey ||
                    !expiresAt ||
                    reason.trim().length < 5 ||
                    (scope === "BRANCH" && !branchId)
                  }
                >
                  {isSubmitting ? "Submitting request..." : "Submit for independent approval"}
                </Button>
              </div>
              {formError && <p className="text-sm text-destructive md:col-span-2" role="alert">{formError}</p>}
            </form>
          </CardContent>
        </Card>
      )}

      {isLoading ? (
        <LoadingState label="Loading permission overrides" />
      ) : loadError ? (
        <ErrorState title="Unable to load permission overrides" description={loadError} onRetry={() => void loadOverrides()} />
      ) : overrides.length === 0 ? (
        <EmptyState title="No permission overrides" description="Temporary access requests and decisions will appear here." />
      ) : (
        <div className="space-y-4">
          {overrides.map((override) => {
            const pending = override.status === "PENDING" && override.requestedByMembershipId !== null;
            const legacyPending = override.status === "PENDING" && override.requestedByMembershipId === null;
            const active = override.status === "APPROVED" && !override.revokedAt && new Date(override.expiresAt) > new Date();
            return (
              <Card key={override.id}>
                <CardHeader>
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <CardTitle>{override.permission.displayName}</CardTitle>
                    <Badge variant={override.effect === "DENY" ? "destructive" : "secondary"}>
                      {override.effect} · {override.status}
                    </Badge>
                  </div>
                  <p className="text-sm text-muted-foreground">
                    {override.member.user.displayName} · {override.scope}
                    {override.branchId ? ` · Branch ${override.branchId}` : ""}
                  </p>
                  <p className="text-sm text-muted-foreground">{override.reason}</p>
                  <p className="text-xs text-muted-foreground">
                    Expires {formatDate(override.expiresAt)}
                  </p>
                </CardHeader>
                {override.status === "PENDING" && override.requestedByMembershipId === null && (
                  <CardContent>
                    <p className="text-sm text-muted-foreground">
                      This legacy request has no recorded requester and cannot be approved. Submit a new request.
                    </p>
                  </CardContent>
                )}
                {(pending || legacyPending || active) && canManage && (
                  <CardContent className="space-y-3">
                    <div className="space-y-2">
                      <Label htmlFor={`override-decision-${override.id}`}>Decision reason</Label>
                      <Textarea
                        id={`override-decision-${override.id}`}
                        required
                        minLength={5}
                        maxLength={500}
                        value={decisionReasons[override.id] ?? ""}
                        onChange={(event) => setDecisionReasons((current) => ({
                          ...current,
                          [override.id]: event.target.value,
                        }))}
                        placeholder="Record the decision reason."
                      />
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {pending && (
                        <>
                          <Button
                            type="button"
                            disabled={pendingOverrideId !== null || (decisionReasons[override.id] ?? "").trim().length < 5}
                            onClick={() => void decide(override.id, "approve")}
                          >
                            Approve
                          </Button>
                          <Button
                            type="button"
                            variant="destructive"
                            disabled={pendingOverrideId !== null || (decisionReasons[override.id] ?? "").trim().length < 5}
                            onClick={() => void decide(override.id, "reject")}
                          >
                            Reject
                          </Button>
                        </>
                      )}
                      {legacyPending && (
                        <Button
                          type="button"
                          variant="destructive"
                          disabled={pendingOverrideId !== null || (decisionReasons[override.id] ?? "").trim().length < 5}
                          onClick={() => void decide(override.id, "reject")}
                        >
                          Close legacy request
                        </Button>
                      )}
                      {active && (
                        <Button
                          type="button"
                          variant="destructive"
                          disabled={pendingOverrideId !== null || (decisionReasons[override.id] ?? "").trim().length < 5}
                          onClick={() => void decide(override.id, "revoke")}
                        >
                          Revoke override
                        </Button>
                      )}
                    </div>
                    {decisionErrors[override.id] && (
                      <p className="text-sm text-destructive" role="alert">{decisionErrors[override.id]}</p>
                    )}
                  </CardContent>
                )}
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
