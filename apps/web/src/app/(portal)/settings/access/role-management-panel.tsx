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
  PageContainer,
  PageHeader,
  Textarea,
} from "@arclivo/ui";
import { permissionRegistry } from "@arclivo/permissions";
import {
  customRoleInputSchema,
  roleAssignmentInputSchema,
  revokeRoleAssignmentInputSchema,
} from "@arclivo/permissions/validations";
import { z } from "zod";

const scopeChoices = ["SCHOOL", "BRANCH"] as const;
type ScopeChoice = (typeof scopeChoices)[number];
type GrantDraft = { permissionKey: string; scopes: ScopeChoice[] };

const roleSummarySchema = z.object({
  id: z.uuid(),
  key: z.string(),
  displayName: z.string(),
  description: z.string(),
  isSystem: z.boolean(),
  isCustom: z.boolean(),
  isProtected: z.boolean(),
  requiresTwoFactor: z.boolean(),
  activeAssignmentCount: z.number().int().nonnegative(),
  permissions: z.array(z.object({
    permission: z.object({ key: z.string(), status: z.string() }),
    allowedScopes: z.array(z.string()),
  })),
});

type RoleSummary = z.infer<typeof roleSummarySchema>;

const roleCatalogSchema = z.object({ roles: z.array(roleSummarySchema) });
const assignmentOptionsSchema = z.object({
  memberships: z.array(z.object({
    id: z.uuid(),
    membershipType: z.string(),
    user: z.object({ displayName: z.string() }),
  })),
  branches: z.array(z.object({ id: z.uuid(), code: z.string(), name: z.string() })),
  roles: z.array(z.object({
    id: z.uuid(),
    key: z.string(),
    displayName: z.string(),
    requiresTwoFactor: z.boolean(),
    branchRequired: z.boolean(),
    allowedBranchIds: z.array(z.uuid()),
  })),
});
const assignmentSchema = z.object({
  id: z.uuid(),
  startsAt: z.string(),
  expiresAt: z.string().nullable(),
  role: z.object({ id: z.uuid(), key: z.string(), displayName: z.string() }),
  membership: z.object({
    id: z.uuid(),
    membershipType: z.string(),
    user: z.object({ displayName: z.string() }),
  }),
  branch: z.object({ id: z.uuid(), name: z.string(), code: z.string() }).nullable(),
});
const assignmentsResponseSchema = z.object({
  assignments: z.array(assignmentSchema),
  options: assignmentOptionsSchema,
});

const manageablePermissions = permissionRegistry.filter(
  (permission) =>
    permission.contexts.includes("SCHOOL") &&
    permission.status === "IMPLEMENTED" &&
    permission.delegable &&
    permission.allowedScopes.some((scope) => scopeChoices.includes(scope as ScopeChoice)),
);

export function RoleManagementPanel({
  canCreateRoles,
  canUpdateRoles,
  canAssign,
  canArchive,
  canRevoke,
}: {
  canCreateRoles: boolean;
  canUpdateRoles: boolean;
  canAssign: boolean;
  canArchive: boolean;
  canRevoke: boolean;
}) {
  const [roles, setRoles] = useState<RoleSummary[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [displayName, setDisplayName] = useState("");
  const [description, setDescription] = useState("");
  const [editingRoleId, setEditingRoleId] = useState<string | null>(null);
  const [cloneRoleId, setCloneRoleId] = useState("");
  const [grants, setGrants] = useState<GrantDraft[]>([]);
  const [assignmentOptions, setAssignmentOptions] = useState<z.infer<typeof assignmentOptionsSchema> | null>(null);
  const [assignments, setAssignments] = useState<z.infer<typeof assignmentSchema>[]>([]);
  const [assignmentError, setAssignmentError] = useState<string | null>(null);
  const [isAssigning, setIsAssigning] = useState(false);
  const [targetMembershipId, setTargetMembershipId] = useState("");
  const [assignmentRoleId, setAssignmentRoleId] = useState("");
  const [assignmentBranchId, setAssignmentBranchId] = useState("");
  const [assignmentReason, setAssignmentReason] = useState("");
  const [assignmentExpiresAt, setAssignmentExpiresAt] = useState("");
  const [revokeReasons, setRevokeReasons] = useState<Record<string, string>>({});

  const rolesById = useMemo(() => new Map(roles.map((role) => [role.id, role])), [roles]);
  const selectedAssignmentRole = assignmentOptions?.roles.find((role) => role.id === assignmentRoleId);

  const loadRoles = useCallback(async () => {
    setIsLoading(true);
    setLoadError(null);
    try {
      const response = await fetch("/api/portal/roles", { cache: "no-store" });
      const payload: unknown = await response.json();
      const parsed = roleCatalogSchema.safeParse(payload);
      if (!response.ok || !parsed.success) {
        setLoadError("Role data is unavailable. Try again.");
        return;
      }
      setRoles(parsed.data.roles);
      if (canAssign) {
        const assignmentsResponse = await fetch("/api/portal/role-assignments", { cache: "no-store" });
        const assignmentPayload: unknown = await assignmentsResponse.json();
        const assignmentData = assignmentsResponseSchema.safeParse(assignmentPayload);
        if (!assignmentsResponse.ok || !assignmentData.success) {
          setAssignmentError("Role assignments could not be loaded.");
        } else {
          setAssignments(assignmentData.data.assignments);
          setAssignmentOptions(assignmentData.data.options);
          setAssignmentError(null);
        }
      }
    } catch {
      setLoadError("Role data could not be loaded. Check your connection and try again.");
    } finally {
      setIsLoading(false);
    }
  }, [canAssign]);

  useEffect(() => {
    void Promise.resolve().then(loadRoles);
  }, [loadRoles]);

  function togglePermission(permissionKey: string, checked: boolean) {
    setGrants((current) => {
      if (!checked) return current.filter((grant) => grant.permissionKey !== permissionKey);
      const definition = manageablePermissions.find((permission) => permission.key === permissionKey);
      const defaultScope = definition?.allowedScopes.find(
        (scope): scope is ScopeChoice => scopeChoices.includes(scope as ScopeChoice),
      );
      return [...current, { permissionKey, scopes: defaultScope ? [defaultScope] : [] }];
    });
  }

  function toggleScope(permissionKey: string, scope: ScopeChoice, checked: boolean) {
    setGrants((current) =>
      current.map((grant) => {
        if (grant.permissionKey !== permissionKey) return grant;
        const scopes = checked
          ? [...new Set([...grant.scopes, scope])]
          : grant.scopes.filter((value) => value !== scope);
        return { ...grant, scopes };
      }),
    );
  }

  function selectClone(roleId: string) {
    setEditingRoleId(null);
    setCloneRoleId(roleId);
    const role = rolesById.get(roleId);
    if (!role) {
      setGrants([]);
      return;
    }
    setGrants(role.permissions
      .filter(({ permission }) => manageablePermissions.some((candidate) => candidate.key === permission.key))
      .map(({ permission, allowedScopes }) => ({
        permissionKey: permission.key,
        scopes: allowedScopes.filter((scope): scope is ScopeChoice =>
          scopeChoices.includes(scope as ScopeChoice),
        ),
      }))
      .filter((grant) => grant.scopes.length > 0));
  }

  function editRole(role: RoleSummary) {
    setEditingRoleId(role.id);
    setDisplayName(role.displayName);
    setDescription(role.description);
    setCloneRoleId("");
    setGrants(
      role.permissions
        .filter(({ permission }) => manageablePermissions.some((candidate) => candidate.key === permission.key))
        .map(({ permission, allowedScopes }) => ({
          permissionKey: permission.key,
          scopes: allowedScopes.filter((scope): scope is ScopeChoice =>
            scopeChoices.includes(scope as ScopeChoice),
          ),
        }))
        .filter((grant) => grant.scopes.length > 0),
    );
    setFormError(null);
  }

  function resetRoleForm() {
    setEditingRoleId(null);
    setDisplayName("");
    setDescription("");
    setCloneRoleId("");
    setGrants([]);
    setFormError(null);
  }

  async function createRole(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);
    const validation = customRoleInputSchema.safeParse({
      displayName,
      description,
      ...(cloneRoleId ? { cloneRoleId } : {}),
      grants,
    });
    if (!validation.success) {
      setFormError(validation.error.issues[0]?.message ?? "Review the role details and permissions.");
      return;
    }
    setIsSaving(true);
    try {
      const response = await fetch(
        editingRoleId ? `/api/portal/roles/${editingRoleId}` : "/api/portal/roles",
        {
        method: editingRoleId ? "PATCH" : "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(validation.data),
        },
      );
      const payload: unknown = await response.json();
      if (!response.ok) {
        const message = payload && typeof payload === "object" && "error" in payload && typeof payload.error === "string"
          ? payload.error
          : "The role could not be saved.";
        setFormError(message);
        return;
      }
      resetRoleForm();
      await loadRoles();
    } catch {
      setFormError("The role could not be saved. Check your connection and try again.");
    } finally {
      setIsSaving(false);
    }
  }

  async function assignRole(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setAssignmentError(null);
    const validation = roleAssignmentInputSchema.safeParse({
      membershipId: targetMembershipId,
      roleId: assignmentRoleId,
      ...(assignmentBranchId ? { branchId: assignmentBranchId } : {}),
      reason: assignmentReason,
      ...(assignmentExpiresAt ? { expiresAt: new Date(assignmentExpiresAt).toISOString() } : {}),
    });
    if (!validation.success) {
      setAssignmentError(validation.error.issues[0]?.message ?? "Review the assignment details.");
      return;
    }
    setIsAssigning(true);
    try {
      const response = await fetch("/api/portal/role-assignments", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(validation.data),
      });
      const payload: unknown = await response.json();
      if (!response.ok) {
        const message = payload && typeof payload === "object" && "error" in payload && typeof payload.error === "string"
          ? payload.error
          : "The role could not be assigned.";
        setAssignmentError(message);
        return;
      }
      setTargetMembershipId("");
      setAssignmentRoleId("");
      setAssignmentBranchId("");
      setAssignmentReason("");
      setAssignmentExpiresAt("");
      await loadRoles();
    } catch {
      setAssignmentError("The role could not be assigned. Check your connection and try again.");
    } finally {
      setIsAssigning(false);
    }
  }

  async function revokeAssignment(assignmentId: string) {
    const reason = revokeReasons[assignmentId] ?? "";
    const validation = revokeRoleAssignmentInputSchema.safeParse({ reason });
    if (!validation.success) {
      setAssignmentError(validation.error.issues[0]?.message ?? "A revocation reason is required.");
      return;
    }
    setAssignmentError(null);
    try {
      const response = await fetch(`/api/portal/role-assignments/${assignmentId}/revoke`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(validation.data),
      });
      const payload: unknown = await response.json();
      if (!response.ok) {
        const message = payload && typeof payload === "object" && "error" in payload && typeof payload.error === "string"
          ? payload.error
          : "The role assignment could not be revoked.";
        setAssignmentError(message);
        return;
      }
      await loadRoles();
    } catch {
      setAssignmentError("The role assignment could not be revoked. Check your connection and try again.");
    }
  }

  async function archiveRole(role: RoleSummary) {
    if (!window.confirm(`Archive the custom role "${role.displayName}"?`)) return;
    setFormError(null);
    try {
      const response = await fetch(`/api/portal/roles/${role.id}`, { method: "DELETE" });
      const payload: unknown = await response.json();
      if (!response.ok) {
        const message = payload && typeof payload === "object" && "error" in payload && typeof payload.error === "string"
          ? payload.error
          : "The role could not be archived.";
        setFormError(message);
        return;
      }
      await loadRoles();
    } catch {
      setFormError("The role could not be archived. Check your connection and try again.");
    }
  }

  return (
    <PageContainer>
      <PageHeader
        eyebrow="School administration"
        title="Roles and permissions"
        description="Review the current role templates and create tenant-scoped custom roles. Unimplemented modules remain unavailable."
      />

      {isLoading ? (
        <LoadingState label="Loading roles" />
      ) : loadError ? (
        <ErrorState title="Unable to load roles" description={loadError} onRetry={() => void loadRoles()} />
      ) : (
        <div className="grid gap-6 xl:grid-cols-[minmax(0,1.15fr)_minmax(20rem,0.85fr)]">
          <Card>
            <CardHeader>
              <CardTitle>Role catalog</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {roles.length === 0 ? (
                <EmptyState
                  title="No role templates available"
                  description="The versioned authorization catalog must be seeded before roles can be managed."
                />
              ) : (
                roles.map((role) => (
                  <article key={role.id} className="rounded-lg border border-border p-4">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0">
                        <h2 className="font-medium text-foreground">{role.displayName}</h2>
                        <p className="mt-1 text-sm text-muted-foreground">{role.description}</p>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <Badge variant={role.isCustom ? "info" : "secondary"}>
                          {role.isCustom ? "Custom" : "System template"}
                        </Badge>
                        {role.requiresTwoFactor && <Badge variant="warning">2FA required</Badge>}
                        {role.isCustom && (
                          <>
                            {canUpdateRoles && (
                              <Button variant="outline" size="sm" onClick={() => editRole(role)}>
                                Edit
                              </Button>
                            )}
                            {canArchive && (
                              <Button variant="outline" size="sm" onClick={() => void archiveRole(role)}>
                                Archive
                              </Button>
                            )}
                          </>
                        )}
                      </div>
                    </div>
                    <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                      <span>{role.activeAssignmentCount} active assignments</span>
                      <span aria-hidden="true">·</span>
                      <span>{role.permissions.length} registered grants</span>
                      {role.isProtected && <span className="text-warning">Protected template</span>}
                    </div>
                  </article>
                ))
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>{editingRoleId ? "Edit custom role" : "Create custom role"}</CardTitle>
            </CardHeader>
            <CardContent>
              {((editingRoleId && canUpdateRoles) || (!editingRoleId && canCreateRoles)) ? (
                <form className="space-y-4" onSubmit={createRole}>
                <div className="space-y-2">
                  <Label htmlFor="role-name">Role name</Label>
                  <Input id="role-name" value={displayName} onChange={(event) => setDisplayName(event.target.value)} required minLength={2} maxLength={120} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="role-description">Description</Label>
                  <Textarea id="role-description" value={description} onChange={(event) => setDescription(event.target.value)} required maxLength={500} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="role-clone">Clone a school role template (optional)</Label>
                  <select
                    id="role-clone"
                    value={cloneRoleId}
                    onChange={(event) => selectClone(event.target.value)}
                    disabled={Boolean(editingRoleId)}
                    className="h-9 w-full rounded-md border border-input bg-card px-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <option value="">Start from blank</option>
                    {roles.map((role) => <option key={role.id} value={role.id}>{role.displayName}</option>)}
                  </select>
                </div>

                <fieldset className="space-y-3">
                  <legend className="text-sm font-medium text-foreground">Delegable implemented permissions</legend>
                  {manageablePermissions.length === 0 ? (
                    <p className="text-sm text-muted-foreground">No implemented delegable permissions are currently available.</p>
                  ) : manageablePermissions.map((permission) => {
                    const selected = grants.find((grant) => grant.permissionKey === permission.key);
                    return (
                      <div key={permission.key} className="rounded-md border border-border p-3">
                        <label className="flex cursor-pointer items-start gap-2 text-sm">
                          <input
                            type="checkbox"
                            checked={Boolean(selected)}
                            onChange={(event) => togglePermission(permission.key, event.target.checked)}
                            className="mt-0.5 size-4 rounded border-input accent-primary focus-visible:ring-2 focus-visible:ring-ring"
                          />
                          <span>
                            <span className="block font-medium text-foreground">{permission.displayName}</span>
                            <span className="block text-xs text-muted-foreground">{permission.description}</span>
                          </span>
                        </label>
                        {selected && (
                          <div className="mt-3 flex flex-wrap gap-x-4 gap-y-2 pl-6">
                            {scopeChoices.filter((scope) => permission.allowedScopes.includes(scope)).map((scope) => (
                              <label key={scope} className="flex items-center gap-2 text-xs text-muted-foreground">
                                <input
                                  type="checkbox"
                                  checked={selected.scopes.includes(scope)}
                                  onChange={(event) => toggleScope(permission.key, scope, event.target.checked)}
                                  className="size-3.5 accent-primary focus-visible:ring-2 focus-visible:ring-ring"
                                />
                                {scope === "SCHOOL" ? "Entire school" : "Assigned branches"}
                              </label>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </fieldset>

                {formError && <p className="text-sm text-destructive" role="alert">{formError}</p>}
                <div className="flex flex-wrap gap-2">
                  <Button type="submit" loading={isSaving} loadingLabel="Saving role" disabled={isLoading || isSaving}>
                    {editingRoleId ? "Save changes" : "Create role"}
                  </Button>
                  {editingRoleId && (
                    <Button type="button" variant="outline" onClick={resetRoleForm} disabled={isSaving}>
                      Cancel edit
                    </Button>
                  )}
                </div>
                </form>
              ) : (
                <p className="text-sm text-muted-foreground">
                  Role changes require school-wide delegation authority and recent second-factor verification.
                </p>
              )}
            </CardContent>
          </Card>

          {canAssign && (
            <Card>
              <CardHeader>
                <CardTitle>Assign a role</CardTitle>
              </CardHeader>
              <CardContent className="space-y-5">
                {assignmentOptions ? (
                  <>
                    <form className="space-y-4" onSubmit={assignRole}>
                      <div className="space-y-2">
                        <Label htmlFor="assignment-member">School member</Label>
                        <select
                          id="assignment-member"
                          required
                          value={targetMembershipId}
                          onChange={(event) => setTargetMembershipId(event.target.value)}
                          className="h-9 w-full rounded-md border border-input bg-card px-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        >
                          <option value="">Select a member</option>
                          {assignmentOptions.memberships.map((member) => (
                            <option key={member.id} value={member.id}>
                              {member.user.displayName} · {member.membershipType.replaceAll("_", " ")}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="assignment-role">Role</Label>
                        <select
                          id="assignment-role"
                          required
                          value={assignmentRoleId}
                          onChange={(event) => {
                            setAssignmentRoleId(event.target.value);
                            setAssignmentBranchId("");
                          }}
                          className="h-9 w-full rounded-md border border-input bg-card px-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        >
                          <option value="">Select a role</option>
                          {assignmentOptions.roles.map((role) => (
                            <option key={role.id} value={role.id}>
                              {role.displayName}
                              {role.branchRequired ? " · branch required" : ""}
                              {role.requiresTwoFactor ? " · 2FA required" : ""}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="assignment-branch">
                          {selectedAssignmentRole?.branchRequired ? "Branch" : "Branch restriction (optional)"}
                        </Label>
                        <select
                          id="assignment-branch"
                          required={selectedAssignmentRole?.branchRequired ?? false}
                          value={assignmentBranchId}
                          onChange={(event) => setAssignmentBranchId(event.target.value)}
                          className="h-9 w-full rounded-md border border-input bg-card px-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        >
                          <option value="">
                            {selectedAssignmentRole?.branchRequired ? "Select a branch" : "No branch restriction"}
                          </option>
                          {assignmentOptions.branches
                            .filter((branch) =>
                              !selectedAssignmentRole?.branchRequired ||
                              selectedAssignmentRole.allowedBranchIds.includes(branch.id),
                            )
                            .map((branch) => (
                            <option key={branch.id} value={branch.id}>{branch.name} · {branch.code}</option>
                            ))}
                        </select>
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="assignment-reason">Reason</Label>
                        <Textarea id="assignment-reason" value={assignmentReason} onChange={(event) => setAssignmentReason(event.target.value)} required minLength={8} maxLength={500} />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="assignment-expiration">Expires at (optional)</Label>
                        <Input id="assignment-expiration" type="datetime-local" value={assignmentExpiresAt} onChange={(event) => setAssignmentExpiresAt(event.target.value)} />
                      </div>
                      {assignmentError && <p className="text-sm text-destructive" role="alert">{assignmentError}</p>}
                      <Button type="submit" loading={isAssigning} loadingLabel="Assigning role" disabled={isAssigning}>
                        Assign role
                      </Button>
                    </form>

                    <div className="space-y-3 border-t border-border pt-5">
                      <h3 className="text-sm font-semibold text-foreground">Active role assignments</h3>
                      {assignments.length === 0 ? (
                        <EmptyState title="No active assignments" description="Role assignments will appear here after they are added." />
                      ) : assignments.map((assignment) => (
                        <article key={assignment.id} className="rounded-md border border-border p-3">
                          <div className="flex flex-wrap items-start justify-between gap-3">
                            <div>
                              <p className="text-sm font-medium text-foreground">{assignment.membership.user.displayName}</p>
                              <p className="mt-1 text-xs text-muted-foreground">
                                {assignment.role.displayName}
                                {assignment.branch ? ` · ${assignment.branch.name}` : " · All permitted branches"}
                              </p>
                            </div>
                            <Badge variant="outline">
                              {assignment.expiresAt ? `Expires ${new Date(assignment.expiresAt).toLocaleDateString()}` : "No expiry"}
                            </Badge>
                          </div>
                          <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                            <Input
                              aria-label={`Revocation reason for ${assignment.membership.user.displayName}`}
                              value={revokeReasons[assignment.id] ?? ""}
                              onChange={(event) => setRevokeReasons((current) => ({ ...current, [assignment.id]: event.target.value }))}
                              placeholder="Required reason for revocation"
                              maxLength={500}
                            />
                            {canRevoke && (
                              <Button variant="outline" onClick={() => void revokeAssignment(assignment.id)}>
                                Revoke
                              </Button>
                            )}
                          </div>
                        </article>
                      ))}
                    </div>
                  </>
                ) : (
                  <ErrorState
                    title="Assignments unavailable"
                    description={assignmentError ?? "You do not have permission to manage school-wide role assignments."}
                    onRetry={() => void loadRoles()}
                  />
                )}
              </CardContent>
            </Card>
          )}
        </div>
      )}
    </PageContainer>
  );
}
