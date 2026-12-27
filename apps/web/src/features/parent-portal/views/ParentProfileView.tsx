"use client";

import { useState } from "react";
import { portalApi } from "@arclivo/api-client";
import { correctionFields, profileCorrection } from "@arclivo/portal-core";
import Link from "next/link";
import { Mail, Phone, ShieldCheck, Users } from "lucide-react";
import { useParentContext } from "../ParentContextProvider";
import {
  ParentEmptyState,
  ParentPageHeader,
  ParentSection,
  ParentStatusIndicator,
  useParentT,
} from "../ParentPrimitives";

export function ParentProfileView({
  fallbackName,
  fallbackEmail,
}: {
  fallbackName: string;
  fallbackEmail: string;
}) {
  const { t } = useParentT();
  const { parentContext, childrenList, activeChild } = useParentContext();
  const [open, setOpen] = useState(false);
  const [target, setTarget] = useState<"GUARDIAN" | "STUDENT">("GUARDIAN");
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ error: boolean; text: string } | null>(null);
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!activeChild || busy) return;
    const form = new FormData(e.currentTarget);
    const get = (key: string) => String(form.get(key) ?? "").trim();
    setBusy(true);
    setFeedback(null);
    try {
      const profile = await portalApi.get<Parameters<typeof profileCorrection>[0]>(
        "/api/v1/school/self-service/parent/profile?studentId=" +
          encodeURIComponent(activeChild.id),
      );
      if (profile.student.id !== activeChild.id) throw new Error(t("Select the child again."));
      await portalApi.post(
        "/api/v1/school/self-service/requests",
        profileCorrection(profile, target, get("field"), get("value"), get("reason")),
      );
      setFeedback({ error: false, text: t("Correction submitted for school review.") });
      setOpen(false);
    } catch (cause) {
      setFeedback({
        error: true,
        text: cause instanceof Error ? cause.message : t("Could not submit correction."),
      });
    } finally {
      setBusy(false);
    }
  }

  const guardianName = parentContext?.guardianName ?? fallbackName;
  const guardianEmail = parentContext?.guardianEmail ?? fallbackEmail;
  const guardianPhone = parentContext?.guardianPhone ?? null;

  return (
    <div className="max-w-3xl space-y-5">
      <ParentPageHeader
        title={t("My Profile")}
        subtitle="Your registered guardian contact information and verified student relationships."
        action={
          activeChild ? (
            <button
              type="button"
              className="bg-primary text-primary-foreground rounded-lg px-4 py-3 text-sm"
              aria-expanded={open}
              disabled={busy}
              onClick={() => {
                setOpen(!open);
                setFeedback(null);
              }}
            >
              {open ? t("Cancel") : t("Request profile correction")}
            </button>
          ) : (
            <Link href="/portal/account/requests">{t("My Requests")}</Link>
          )
        }
      />

      {feedback ? (
        <p
          role={feedback.error ? "alert" : "status"}
          className={feedback.error ? "text-destructive" : "text-primary"}
        >
          {feedback.text}
        </p>
      ) : null}
      {open && activeChild ? (
        <ParentSection title={t("Request profile correction")} meta={activeChild.name}>
          <form className="parent-leave-form grid gap-4 text-sm sm:grid-cols-2" onSubmit={submit}>
            <label>
              {t("Record")}
              <select
                value={target}
                disabled={busy}
                onChange={(e) => setTarget(e.target.value as typeof target)}
              >
                <option value="GUARDIAN">{guardianName}</option>
                <option value="STUDENT">{activeChild.name}</option>
              </select>
            </label>
            <label>
              {t("Field to correct")}
              <select key={target} name="field" required disabled={busy}>
                {correctionFields[target].map((f) => (
                  <option value={f.value} key={f.value}>
                    {t(f.label)}
                  </option>
                ))}
              </select>
            </label>
            <label key={"value" + target}>
              {t("Requested value")}
              <input name="value" required disabled={busy} />
            </label>
            <label key={"reason" + target}>
              {t("Reason")}
              <input name="reason" required maxLength={500} disabled={busy} />
            </label>
            <button
              className="bg-primary text-primary-foreground rounded-lg p-3"
              type="submit"
              disabled={busy}
            >
              {busy ? t("Submitting…") : t("Submit request")}
            </button>
            <Link className="text-primary self-center" href="/portal/account/requests">
              {t("My Requests")}
            </Link>
          </form>
        </ParentSection>
      ) : null}
      <ParentSection title="Guardian Information">
        <div className="bg-accent/50 mb-4 flex items-center gap-3 rounded-xl p-4">
          <span className="bg-primary text-primary-foreground grid size-12 shrink-0 place-items-center rounded-full text-lg font-semibold">
            {guardianName.trim().slice(0, 1).toUpperCase()}
          </span>
          <div>
            <p className="font-semibold">{guardianName}</p>
            <p className="text-muted-foreground text-xs">
              {activeChild
                ? [
                    activeChild.name,
                    activeChild.className,
                    activeChild.sectionName,
                    activeChild.academicSessionName,
                  ]
                    .filter(Boolean)
                    .join(" · ")
                : t("Guardian")}
            </p>
          </div>
        </div>
        <dl className="grid grid-cols-1 gap-4 text-sm sm:grid-cols-2">
          <div className="space-y-1">
            <dt className="text-muted-foreground text-xs">Full Name</dt>
            <dd className="text-foreground font-medium">{guardianName}</dd>
          </div>
          <div className="space-y-1">
            <dt className="text-muted-foreground text-xs">Portal Role</dt>
            <dd className="text-foreground font-medium">Parent / Guardian</dd>
          </div>
          <div className="space-y-1">
            <dt className="text-muted-foreground flex items-center gap-1.5 text-xs">
              <Mail className="size-3.5" aria-hidden="true" />
              Email Address
            </dt>
            <dd className="text-foreground font-medium break-all">{guardianEmail || "—"}</dd>
          </div>
          <div className="space-y-1">
            <dt className="text-muted-foreground flex items-center gap-1.5 text-xs">
              <Phone className="size-3.5" aria-hidden="true" />
              Registered Phone
            </dt>
            <dd className="text-foreground font-medium tabular-nums">
              {guardianPhone ?? "Not on file"}
            </dd>
          </div>
        </dl>
        <p className="border-border text-muted-foreground mt-4 border-t pt-3 text-xs">
          Changes to verified phone numbers, email addresses, or legal names require school office
          verification through a correction request.
        </p>
      </ParentSection>

      <ParentSection
        title="Linked Children"
        meta={`${childrenList.length} verified ${childrenList.length === 1 ? "relationship" : "relationships"}`}
        actionLabel="Manage view"
        actionHref="/portal/parent/children"
      >
        {childrenList.length === 0 ? (
          <ParentEmptyState
            title={t("No linked child")}
            description="No verified child is linked to this guardian profile yet."
          />
        ) : (
          <ul className="divide-border divide-y">
            {childrenList.map((child) => (
              <li
                key={child.id}
                className="flex flex-wrap items-center justify-between gap-2 py-2.5 first:pt-0 last:pb-0"
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <Users className="text-primary size-4 shrink-0" aria-hidden="true" />
                  <div className="min-w-0">
                    <p className="text-foreground truncate text-sm font-medium">{child.name}</p>
                    <p className="text-muted-foreground truncate text-xs">
                      {[child.className, child.sectionName].filter(Boolean).join("–") ||
                        child.admissionNumber}
                      {child.academicSessionName ? ` · ${child.academicSessionName}` : ""}
                    </p>
                  </div>
                </div>
                {child.id === activeChild?.id ? (
                  <ParentStatusIndicator label={t("Selected")} tone="success" />
                ) : null}
                <ParentStatusIndicator
                  label={child.relationshipType.replace(/_/g, " ")}
                  tone={child.isPrimaryContact ? "accent" : "neutral"}
                />
              </li>
            ))}
          </ul>
        )}
      </ParentSection>

      <ParentSection title="Account Security">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <ShieldCheck className="text-primary mt-0.5 size-4 shrink-0" aria-hidden="true" />
            <div>
              <p className="text-foreground text-sm font-medium">
                Password & Two-Factor Authentication
              </p>
              <p className="text-muted-foreground text-xs">
                Review active sessions and security settings in your account security page.
              </p>
            </div>
          </div>
          <Link
            href="/portal/account/security"
            className="border-border bg-card text-foreground hover:bg-muted inline-flex min-h-9 items-center rounded-md border px-3 text-xs font-medium"
          >
            Open security
          </Link>
        </div>
      </ParentSection>
    </div>
  );
}
