"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Checkbox,
  EmptyState,
  ErrorState,
  Input,
  Label,
  LoadingState,
  Textarea,
} from "@arclivo/ui";
import { permissionRegistry } from "@arclivo/permissions";
import { z } from "zod";

const grantSchema = z.object({
  id: z.uuid(),
  schoolId: z.uuid(),
  platformMembershipId: z.uuid(),
  ticketReference: z.string(),
  justification: z.string(),
  status: z.enum(["PENDING", "APPROVED", "ACTIVE", "REVOKED", "EXPIRED", "REJECTED"]),
  workflowVersion: z.number().int(),
  startsAt: z.string().nullable(),
  expiresAt: z.string(),
  revokedAt: z.string().nullable(),
  permissions: z.array(z.object({
    scopes: z.array(z.string()),
    branchId: z.string().nullable(),
    permission: z.object({ key: z.string(), displayName: z.string() }),
  })),
});

const grantsResponseSchema = z.object({ grants: z.array(grantSchema) });
type SupportGrant = z.infer<typeof grantSchema>;

const availablePermissions = permissionRegistry.filter((permission) =>
  permission.contexts.includes("SCHOOL") &&
  permission.status === "IMPLEMENTED" &&
  permission.action === "view" &&
  permission.risk === "LOW" &&
  permission.allowedScopes.includes("SCHOOL"),
);

function formatDate(value: string | null): string {
  if (!value) return "Not started";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "Date unavailable" : date.toLocaleString();
}

export function SupportAccessPanel({
  canRequest,
  canApprove,
  canRevoke,
}: {
  canRequest: boolean;
  canApprove: boolean;
  canRevoke: boolean;
}) {
  const [grants, setGrants] = useState<SupportGrant[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [schoolId, setSchoolId] = useState("");
  const [ticketReference, setTicketReference] = useState("");
  const [justification, setJustification] = useState("");
  const [expiresAt, setExpiresAt] = useState("");
  const [selectedPermissions, setSelectedPermissions] = useState<string[]>([]);
  const [decisionReasons, setDecisionReasons] = useState<Record<string, string>>({});
  const [decisionErrors, setDecisionErrors] = useState<Record<string, string>>({});
  const [pendingGrantId, setPendingGrantId] = useState<string | null>(null);

  const loadGrants = useCallback(async () => {
    setIsLoading(true);
    setLoadError(null);
    try {
      const response = await fetch("/api/platform/support-access", { cache: "no-store" });
      const payload: unknown = await response.json();
      const parsed = grantsResponseSchema.safeParse(payload);
      if (!response.ok || !parsed.success) {
        setLoadError("Support-access requests could not be loaded. Try again.");
        return;
      }
      setGrants(parsed.data.grants);
    } catch {
      setLoadError("Support-access requests could not be loaded. Check your connection and try again.");
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void Promise.resolve().then(loadGrants);
  }, [loadGrants]);

  function togglePermission(key: string) {
    setSelectedPermissions((current) =>
      current.includes(key) ? current.filter((entry) => entry !== key) : [...current, key],
    );
  }

  async function submitRequest(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);
    setIsSubmitting(true);
    try {
      const response = await fetch("/api/platform/support-access", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          schoolId,
          ticketReference,
          justification,
          permissions: selectedPermissions.map((permissionKey) => ({ permissionKey, scope: "SCHOOL" })),
          expiresAt: expiresAt ? new Date(expiresAt).toISOString() : "",
        }),
      });
      const payload: unknown = await response.json();
      if (!response.ok) {
        const parsed = z.object({ error: z.string() }).safeParse(payload);
        setFormError(parsed.success ? parsed.data.error : "Support access could not be requested.");
        return;
      }
      setTicketReference("");
      setJustification("");
      setExpiresAt("");
      setSelectedPermissions([]);
      await loadGrants();
    } catch {
      setFormError("Support access could not be requested. Check your connection and try again.");
    } finally {
      setIsSubmitting(false);
    }
  }

  async function decide(grantId: string, decision: "approve" | "reject" | "revoke") {
    setDecisionErrors((current) => ({ ...current, [grantId]: "" }));
    setPendingGrantId(grantId);
    try {
      const response = await fetch(`/api/platform/support-access/${grantId}/${decision}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ reason: decisionReasons[grantId] ?? "" }),
      });
      const payload: unknown = await response.json();
      if (!response.ok) {
        const parsed = z.object({ error: z.string() }).safeParse(payload);
        setDecisionErrors((current) => ({
          ...current,
          [grantId]: parsed.success ? parsed.data.error : "The support-access decision could not be saved.",
        }));
        return;
      }
      setDecisionReasons((current) => ({ ...current, [grantId]: "" }));
      await loadGrants();
    } catch {
      setDecisionErrors((current) => ({
        ...current,
        [grantId]: "The support-access decision could not be saved. Check your connection and try again.",
      }));
    } finally {
      setPendingGrantId(null);
    }
  }

  return (
    <div className="space-y-6">
      {canRequest && (
        <Card>
          <CardHeader>
            <CardTitle>Request scoped support access</CardTitle>
            <p className="text-sm text-muted-foreground">
              Access is limited to approved, low-risk read permissions for one school and expires within two hours. An independent platform member must approve.
            </p>
          </CardHeader>
          <CardContent>
            <form className="grid gap-4 md:grid-cols-2" onSubmit={submitRequest}>
              <div className="space-y-2">
                <Label htmlFor="support-school-id">School ID</Label>
                <Input
                  id="support-school-id"
                  required
                  pattern="[0-9a-fA-F-]{36}"
                  value={schoolId}
                  onChange={(event) => setSchoolId(event.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="support-ticket">Support ticket reference</Label>
                <Input
                  id="support-ticket"
                  required
                  minLength={3}
                  maxLength={100}
                  value={ticketReference}
                  onChange={(event) => setTicketReference(event.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="support-expires">Expires at</Label>
                <Input
                  id="support-expires"
                  type="datetime-local"
                  required
                  value={expiresAt}
                  onChange={(event) => setExpiresAt(event.target.value)}
                />
              </div>
              <fieldset className="space-y-2 md:col-span-2">
                <legend className="text-sm font-medium">Requested read permissions</legend>
                <div className="grid gap-2 sm:grid-cols-2">
                  {availablePermissions.map((permission) => (
                    <Label key={permission.key} className="flex items-center gap-2 text-sm">
                      <Checkbox
                        checked={selectedPermissions.includes(permission.key)}
                        onCheckedChange={() => togglePermission(permission.key)}
                      />
                      {permission.displayName}
                    </Label>
                  ))}
                </div>
              </fieldset>
              <div className="space-y-2 md:col-span-2">
                <Label htmlFor="support-justification">Business justification</Label>
                <Textarea
                  id="support-justification"
                  required
                  minLength={20}
                  maxLength={1000}
                  value={justification}
                  onChange={(event) => setJustification(event.target.value)}
                  placeholder="Explain why this time-limited school access is necessary."
                />
              </div>
              <div>
                <Button
                  type="submit"
                  disabled={isSubmitting || selectedPermissions.length === 0 || !expiresAt}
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
        <LoadingState label="Loading support-access requests" />
      ) : loadError ? (
        <ErrorState title="Unable to load support access" description={loadError} onRetry={() => void loadGrants()} />
      ) : grants.length === 0 ? (
        <EmptyState title="No support-access requests" description="Requests and pending approvals will appear here." />
      ) : (
        <div className="space-y-4">
          {grants.map((grant) => {
            const canDecide = grant.status === "PENDING" && grant.workflowVersion === 2 && canApprove;
            const canEnd = grant.status === "ACTIVE" && canRevoke;
            return (
              <Card key={grant.id}>
                <CardHeader>
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <CardTitle>Ticket {grant.ticketReference}</CardTitle>
                    <Badge variant={grant.status === "ACTIVE" ? "success" : "secondary"}>{grant.status}</Badge>
                  </div>
                  <p className="text-sm text-muted-foreground">{grant.justification}</p>
                  <p className="text-xs text-muted-foreground">
                    School {grant.schoolId} · Expires {formatDate(grant.expiresAt)}
                  </p>
                </CardHeader>
                <CardContent className="space-y-3">
                  <ul className="list-inside list-disc text-sm">
                    {grant.permissions.map((permission) => (
                      <li key={`${permission.permission.key}:${permission.branchId ?? "school"}`}>
                        {permission.permission.displayName} · {permission.scopes.join(", ")}
                      </li>
                    ))}
                  </ul>
                  {grant.workflowVersion === 1 && grant.status === "PENDING" && (
                    <p className="text-sm text-muted-foreground">
                      This legacy request is not approvable. Submit a new request under the current approval workflow.
                    </p>
                  )}
                  {(canDecide || canEnd) && (
                    <div className="space-y-2">
                      <Label htmlFor={`support-decision-${grant.id}`}>Decision reason</Label>
                      <Textarea
                        id={`support-decision-${grant.id}`}
                        required
                        minLength={5}
                        maxLength={500}
                        value={decisionReasons[grant.id] ?? ""}
                        onChange={(event) => setDecisionReasons((current) => ({
                          ...current,
                          [grant.id]: event.target.value,
                        }))}
                        placeholder="Record the reason for this decision."
                      />
                      <div className="flex flex-wrap gap-2">
                        {canDecide && (
                          <>
                            <Button
                              type="button"
                              disabled={pendingGrantId !== null || (decisionReasons[grant.id] ?? "").trim().length < 5}
                              onClick={() => void decide(grant.id, "approve")}
                            >
                              Approve
                            </Button>
                            <Button
                              type="button"
                              variant="destructive"
                              disabled={pendingGrantId !== null || (decisionReasons[grant.id] ?? "").trim().length < 5}
                              onClick={() => void decide(grant.id, "reject")}
                            >
                              Reject
                            </Button>
                          </>
                        )}
                        {canEnd && (
                          <Button
                            type="button"
                            variant="destructive"
                            disabled={pendingGrantId !== null || (decisionReasons[grant.id] ?? "").trim().length < 5}
                            onClick={() => void decide(grant.id, "revoke")}
                          >
                            Revoke access
                          </Button>
                        )}
                      </div>
                      {decisionErrors[grant.id] && (
                        <p className="text-sm text-destructive" role="alert">{decisionErrors[grant.id]}</p>
                      )}
                    </div>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
