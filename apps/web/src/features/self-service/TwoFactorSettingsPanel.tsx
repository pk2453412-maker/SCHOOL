"use client";

import { useState } from "react";
import { Button, Card, CardContent, CardHeader, CardTitle, Input, Label } from "@arclivo/ui";
import { usePortalLocale } from "./PortalLocaleProvider";

type Enrollment = { otpauthUri: string; recoveryCodes: string[] };

async function requestJson<T>(method: "POST" | "PATCH" | "DELETE", body: unknown): Promise<T> {
  const response = await fetch("/api/v1/school/settings/security/two-factor", {
    method,
    credentials: "same-origin",
    cache: "no-store",
    headers: { "content-type": "application/json", accept: "application/json" },
    body: JSON.stringify(body),
  });
  const result = (await response.json().catch(() => null)) as
    | { data?: T | null; error?: { message?: string } | null }
    | null;
  if (!response.ok || !result?.data) throw new Error(result?.error?.message ?? "The security request failed.");
  return result.data;
}

export function TwoFactorSettingsPanel({ initialEnabled }: { initialEnabled: boolean }) {
  const { t } = usePortalLocale();
  const [enabled, setEnabled] = useState(initialEnabled);
  const [enrollment, setEnrollment] = useState<Enrollment | null>(null);
  const [recoveryCodes, setRecoveryCodes] = useState<string[]>([]);
  const [currentPassword, setCurrentPassword] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await action();
    } catch (cause: unknown) {
      setError(cause instanceof Error ? t(cause.message) : t("The security request failed."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card>
      <CardHeader><CardTitle className="text-base">{t("Authenticator app and recovery codes")}</CardTitle></CardHeader>
      <CardContent className="space-y-4">
        <p className="text-sm" role="status">{t("Two-factor authentication is")} {enabled ? t("enabled") : t("not enabled")} {t("for this account.")}</p>
        {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
        {notice ? <p role="status" className="text-sm text-primary">{notice}</p> : null}

        {!enabled && !enrollment ? (
          <form className="grid max-w-md gap-3" onSubmit={(event) => {
            event.preventDefault();
            void run(async () => {
              const result = await requestJson<Enrollment>("POST", { operation: "setup", currentPassword });
              setEnrollment(result);
              setRecoveryCodes(result.recoveryCodes);
              setCode("");
            });
          }}>
            <div className="grid gap-1.5">
              <Label htmlFor="mfa-setup-password">{t("Current password")}</Label>
              <Input id="mfa-setup-password" type="password" autoComplete="current-password" required value={currentPassword} onChange={(event) => setCurrentPassword(event.currentTarget.value)} />
            </div>
            <Button type="submit" disabled={busy}>{busy ? t("Starting setup…") : t("Set up authenticator")}</Button>
          </form>
        ) : null}

        {enrollment ? (
          <div className="space-y-4 rounded-md border p-4">
            <div className="space-y-2">
              <p className="text-sm font-medium">{t("Add this account to your authenticator app")}</p>
              <p className="text-muted-foreground text-xs">{t("Scan the URI with your authenticator or enter the secret shown in the URI manually. The secret is shown only during setup.")}</p>
              <code className="block overflow-x-auto rounded bg-muted p-3 text-xs">{enrollment.otpauthUri}</code>
            </div>
            <div className="grid max-w-md gap-1.5">
              <Label htmlFor="mfa-setup-code">{t("Six-digit authenticator code")}</Label>
              <Input id="mfa-setup-code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} value={code} onChange={(event) => setCode(event.currentTarget.value.replace(/\D/g, "").slice(0, 6))} />
              <Button type="button" disabled={busy || code.length !== 6} onClick={() => void run(async () => {
                await requestJson("PATCH", { operation: "verify", code });
                setEnabled(true);
                setEnrollment(null);
                setCurrentPassword("");
                setCode("");
                setNotice(t("Authenticator enabled. Save your recovery codes in a secure place."));
              })}>{busy ? t("Verifying…") : t("Verify and enable")}</Button>
            </div>
          </div>
        ) : null}

        {recoveryCodes.length > 0 ? (
          <section className="space-y-2 rounded-md border border-amber-500/40 bg-amber-500/5 p-4" aria-labelledby="mfa-recovery-heading">
            <h3 id="mfa-recovery-heading" className="font-medium">{t("Save these one-time recovery codes")}</h3>
            <p className="text-muted-foreground text-xs">{t("Each code works once. They cannot be viewed again after you leave this page.")}</p>
            <ul className="grid grid-cols-2 gap-2 font-mono text-sm sm:grid-cols-3">
              {recoveryCodes.map((recoveryCode) => <li key={recoveryCode} className="rounded bg-background p-2">{recoveryCode}</li>)}
            </ul>
          </section>
        ) : null}

        {enabled ? (
          <div className="space-y-4">
            <form className="grid max-w-md gap-3" onSubmit={(event) => {
              event.preventDefault();
              void run(async () => {
                const result = await requestJson<{ recoveryCodes: string[] }>("PATCH", {
                  operation: "rotate_recovery", currentPassword, code,
                });
                setRecoveryCodes(result.recoveryCodes);
                setCode("");
                setCurrentPassword("");
                setNotice(t("Recovery codes replaced. Save the new codes now; the previous codes no longer work."));
              });
            }}>
              <h3 className="font-medium">{t("Replace recovery codes")}</h3>
              <Label htmlFor="mfa-rotate-password">{t("Current password")}</Label>
              <Input id="mfa-rotate-password" type="password" autoComplete="current-password" required value={currentPassword} onChange={(event) => setCurrentPassword(event.currentTarget.value)} />
              <Label htmlFor="mfa-rotate-code">{t("Authenticator code")}</Label>
              <Input id="mfa-rotate-code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} required value={code} onChange={(event) => setCode(event.currentTarget.value.replace(/\D/g, "").slice(0, 6))} />
              <Button type="submit" variant="outline" disabled={busy || code.length !== 6}>{busy ? t("Replacing…") : t("Replace recovery codes")}</Button>
            </form>
            <form className="grid max-w-md gap-3 border-t pt-4" onSubmit={(event) => {
              event.preventDefault();
              void run(async () => {
                await requestJson("DELETE", { currentPassword, code });
                setEnabled(false);
                setRecoveryCodes([]);
                setCurrentPassword("");
                setCode("");
                setNotice(t("Two-factor authentication was disabled."));
              });
            }}>
              <h3 className="font-medium">{t("Turn off two-factor authentication")}</h3>
              <Label htmlFor="mfa-disable-password">{t("Current password")}</Label>
              <Input id="mfa-disable-password" type="password" autoComplete="current-password" required value={currentPassword} onChange={(event) => setCurrentPassword(event.currentTarget.value)} />
              <Label htmlFor="mfa-disable-code">{t("Authenticator code")}</Label>
              <Input id="mfa-disable-code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} required value={code} onChange={(event) => setCode(event.currentTarget.value.replace(/\D/g, "").slice(0, 6))} />
              <Button type="submit" variant="destructive" disabled={busy || code.length !== 6}>{busy ? t("Updating…") : t("Turn off two-factor authentication")}</Button>
            </form>
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}
