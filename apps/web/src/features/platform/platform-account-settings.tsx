"use client";

import { useState } from "react";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, InlineAlert } from "@arclivo/ui";

export interface PlatformSessionItem {
  id: string;
  deviceType: string;
  deviceName: string | null;
  ipAddress: string | null;
  authenticationLevel: string;
  lastActivityAt: Date | string;
  expiresAt: Date | string;
  current: boolean;
}

export function PlatformAccountSettingsClient({
  initialSessions,
}: {
  initialSessions: PlatformSessionItem[];
}) {
  const [sessions, setSessions] = useState(initialSessions);
  const [revokingId, setRevokingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  async function revokeOthers() {
    if (revokingId || !window.confirm("Sign out all other listed devices? This session will stay active.")) return;
    const otherSessions = sessions.filter((session) => !session.current);
    setRevokingId("all");
    setError(null);
    setFeedback(null);
    const revoked = new Set<string>();
    for (const session of otherSessions) {
      try {
        const response = await fetch("/api/v1/platform/account/sessions", {
          method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ sessionId: session.id }),
        });
        if (response.ok && (await response.json()).data?.revoked === true) revoked.add(session.id);
      } catch {
        // Remaining sessions stay visible and can be retried.
      }
    }
    setSessions((current) => current.filter((session) => !revoked.has(session.id)));
    if (revoked.size === otherSessions.length) setFeedback("Signed out other sessions.");
    else setError("Some sessions could not be revoked. Please try again.");
    setRevokingId(null);
  }

  async function revokeSession(sessionId: string) {
    if (revokingId || !window.confirm("Sign out this device? It will need to sign in again.")) return;
    setRevokingId(sessionId);
    setError(null);
    setFeedback(null);
    try {
      const res = await fetch("/api/v1/platform/account/sessions", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionId }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok || body.data?.revoked !== true) {
        setError(body.error?.message ?? "Could not revoke session.");
        return;
      }
      setSessions((prev) => prev.filter((s) => s.id !== sessionId));
      setFeedback("Session revoked.");
    } catch {
      setError("Network error while revoking session.");
    } finally {
      setRevokingId(null);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Active authenticated sessions ({sessions.length})</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {sessions.some((session) => !session.current) && <Button variant="outline" size="sm" type="button"
          disabled={revokingId !== null} onClick={() => void revokeOthers()}>Sign out other devices</Button>}
        {error && <InlineAlert variant="warning">{error}</InlineAlert>}
        {feedback && <InlineAlert variant="success">{feedback}</InlineAlert>}
        {sessions.length === 0 ? (
          <p className="text-sm text-muted-foreground">No active sessions found.</p>
        ) : (
          <ul className="divide-y divide-border">
            {sessions.map((session) => (
              <li
                key={session.id}
                className="flex flex-col gap-2 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0 space-y-1 break-words text-sm">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-medium">
                      {session.deviceName || session.deviceType || "Web session"}
                    </span>
                    {session.current && <Badge variant="success">Current session</Badge>}
                    <Badge variant="outline">{session.authenticationLevel}</Badge>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    IP: {session.ipAddress ?? "Unavailable"} · Last active:{" "}
                    {new Intl.DateTimeFormat(undefined, {
                      dateStyle: "medium",
                      timeStyle: "short", timeZone: "UTC",
                    }).format(new Date(session.lastActivityAt))} UTC
                  </p>
                </div>
                {!session.current && (
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={revokingId !== null}
                    loading={revokingId === session.id}
                    loadingLabel="Revoking..."
                    onClick={() => void revokeSession(session.id)}
                  >
                    Revoke session
                  </Button>
                )}
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
