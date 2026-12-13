"use client";

import { useState } from "react";
import { Mail, ShieldOff, UserCheck } from "lucide-react";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Checkbox,
  InlineAlert,
  Input,
  Label,
  NativeSelect,
} from "@arclivo/ui";

export function GuardianForm({ studentId, onSaved }: { studentId: string; onSaved?: () => void }) {
  const [fullName, setFullName] = useState("");
  const [relationshipType, setRelationshipType] = useState("PARENT");
  const [phoneE164, setPhoneE164] = useState("");
  const [email, setEmail] = useState("");
  const [canViewAcademic, setCanViewAcademic] = useState(true);
  const [canViewFees, setCanViewFees] = useState(true);
  const [canViewDocuments, setCanViewDocuments] = useState(false);
  const [isAuthorizedPickup, setIsAuthorizedPickup] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const res = await fetch(`/api/v1/school/students/${studentId}/guardians`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName,
          relationshipType,
          phoneE164: phoneE164 || null,
          email: email || null,
          canViewAcademic,
          canViewFees,
          canViewDocuments,
          isAuthorizedPickup,
        }),
      });
      if (!res.ok) {
        const json = (await res.json()) as { error?: { message: string } };
        setError(json.error?.message ?? "Could not add guardian.");
        return;
      }
      setFullName("");
      setPhoneE164("");
      setEmail("");
      onSaved?.();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not add guardian.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-sm font-medium">Add / Link Guardian</CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-3 text-xs">
          {error ? (
            <InlineAlert variant="destructive" title="Error">
              {error}
            </InlineAlert>
          ) : null}
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <Label>Full Name</Label>
              <Input value={fullName} onChange={(e) => setFullName(e.target.value)} required />
            </div>
            <div>
              <Label>Relationship</Label>
              <NativeSelect
                value={relationshipType}
                onChange={(e) => setRelationshipType(e.target.value)}
              >
                <option value="PARENT">Parent</option>
                <option value="FATHER">Father</option>
                <option value="MOTHER">Mother</option>
                <option value="LEGAL_GUARDIAN">Legal Guardian</option>
                <option value="OTHER">Other Guardian</option>
              </NativeSelect>
            </div>
            <div>
              <Label>Phone</Label>
              <Input value={phoneE164} onChange={(e) => setPhoneE164(e.target.value)} />
            </div>
            <div>
              <Label>Email</Label>
              <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
            </div>
          </div>
          <div className="flex flex-wrap gap-4">
            <label className="flex items-center gap-1.5">
              <Checkbox
                checked={canViewAcademic}
                onCheckedChange={(v) => setCanViewAcademic(Boolean(v))}
              />{" "}
              Academic Access
            </label>
            <label className="flex items-center gap-1.5">
              <Checkbox checked={canViewFees} onCheckedChange={(v) => setCanViewFees(Boolean(v))} />{" "}
              Fee Access
            </label>
            <label className="flex items-center gap-1.5">
              <Checkbox
                checked={canViewDocuments}
                onCheckedChange={(v) => setCanViewDocuments(Boolean(v))}
              />{" "}
              Document Access
            </label>
            <label className="flex items-center gap-1.5">
              <Checkbox
                checked={isAuthorizedPickup}
                onCheckedChange={(v) => setIsAuthorizedPickup(Boolean(v))}
              />{" "}
              Authorized Pickup
            </label>
          </div>
          <Button type="submit" size="sm" disabled={saving}>
            {saving ? "Saving..." : "Link Guardian"}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}

export function GuardianRelationshipManager({
  studentId,
  guardians,
  onMutated,
}: {
  studentId: string;
  guardians: Array<{
    relationship_id: string;
    guardian_id: string;
    full_name: string;
    phone: string;
    email: string | null;
    relationship_type: string;
    is_primary_contact: boolean;
    is_authorized_pickup: boolean;
    can_access_academics: boolean;
    can_access_fees: boolean;
    can_access_documents: boolean;
    relationship_status: string;
    account_status: string | null;
  }>;
  onMutated?: () => void;
}) {
  const [msg, setMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const togglePermission = async (relationshipId: string, patch: Record<string, unknown>) => {
    setMsg(null);
    setError(null);
    try {
      const res = await fetch(`/api/v1/school/students/${studentId}/guardians`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ relationshipId, permissions: patch }),
      });
      if (!res.ok) {
        const payload = (await res.json().catch(() => null)) as {
          error?: { message?: string };
        } | null;
        setError(payload?.error?.message ?? "Guardian permission could not be updated.");
        return;
      }
      setMsg("Guardian permission updated.");
      onMutated?.();
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Guardian permission could not be updated.",
      );
    }
  };

  const inviteGuardian = async (g: (typeof guardians)[number]) => {
    setMsg(null);
    if (!g.email) {
      setMsg("Add a verified guardian email before sending portal invitation.");
      return;
    }
    const res = await fetch(`/api/v1/school/students/${studentId}/invite`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        accountType: "GUARDIAN",
        guardianId: g.guardian_id,
        email: g.email,
        fullName: g.full_name,
      }),
    });
    if (res.ok) {
      setMsg(
        `Invitation created for ${g.full_name}. Activation link expires automatically (no shared default passwords).`,
      );
      onMutated?.();
    }
  };

  return (
    <div className="space-y-3">
      {error ? (
        <InlineAlert variant="destructive" title="Update failed">
          {error}
        </InlineAlert>
      ) : null}
      {msg ? (
        <InlineAlert variant="info" title="Guardian Access">
          {msg}
        </InlineAlert>
      ) : null}
      {guardians.map((g) => (
        <Card key={g.relationship_id}>
          <CardContent className="flex flex-col gap-3 p-4 text-xs sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-foreground font-semibold">{g.full_name}</span>
                <Badge variant="outline">{g.relationship_type}</Badge>
                {g.is_primary_contact ? <Badge>Primary</Badge> : null}
                {g.relationship_status === "REVOKED" ? (
                  <Badge variant="outline">REVOKED</Badge>
                ) : null}
              </div>
              <p className="text-muted-foreground">
                {g.phone} {g.email ? `· ${g.email}` : ""}
              </p>
              <div className="flex flex-wrap gap-3 pt-1">
                <span>Academic: {g.can_access_academics ? "Yes" : "No"}</span>
                <span>Fees: {g.can_access_fees ? "Yes" : "No"}</span>
                <span>Documents: {g.can_access_documents ? "Yes" : "No"}</span>
                <span>Pickup: {g.is_authorized_pickup ? "Yes" : "No"}</span>
                <span>Portal Account: {g.account_status ?? "Not invited"}</span>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() =>
                  togglePermission(g.relationship_id, { canViewFees: !g.can_access_fees })
                }
              >
                Toggle Fee Scope
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() =>
                  togglePermission(g.relationship_id, {
                    canViewDocuments: !g.can_access_documents,
                  })
                }
              >
                Toggle Document Scope
              </Button>
              {g.relationship_status !== "REVOKED" ? (
                <>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => inviteGuardian(g)}
                  >
                    <Mail className="mr-1 size-3.5" aria-hidden="true" />
                    {g.account_status ? "Account Linked" : "Invite Parent"}
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    onClick={() =>
                      togglePermission(g.relationship_id, {
                        isRevoked: true,
                        revocationReason: "Revoked by school admin",
                      })
                    }
                  >
                    <ShieldOff className="mr-1 size-3.5" aria-hidden="true" /> Revoke
                  </Button>
                </>
              ) : (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => togglePermission(g.relationship_id, { isRevoked: false })}
                >
                  <UserCheck className="mr-1 size-3.5" aria-hidden="true" /> Restore
                </Button>
              )}
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
