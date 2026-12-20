"use client";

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
  const { parentContext, childrenList } = useParentContext();

  const guardianName = parentContext?.guardianName ?? fallbackName;
  const guardianEmail = parentContext?.guardianEmail ?? fallbackEmail;
  const guardianPhone = parentContext?.guardianPhone ?? null;

  return (
    <div className="max-w-3xl space-y-5">
      <ParentPageHeader
        title={t("My Profile")}
        subtitle="Your registered guardian contact information and verified student relationships."
        action={
          <Link
            href="/portal/account/requests"
            className="inline-flex min-h-9 items-center rounded-md border border-border bg-card px-3 text-xs font-medium text-foreground hover:bg-muted"
          >
            Request profile correction
          </Link>
        }
      />

      <ParentSection title="Guardian Information">
        <dl className="grid grid-cols-1 gap-4 text-sm sm:grid-cols-2">
          <div className="space-y-1">
            <dt className="text-xs text-muted-foreground">Full Name</dt>
            <dd className="font-medium text-foreground">{guardianName}</dd>
          </div>
          <div className="space-y-1">
            <dt className="text-xs text-muted-foreground">Portal Role</dt>
            <dd className="font-medium text-foreground">Parent / Guardian</dd>
          </div>
          <div className="space-y-1">
            <dt className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <Mail className="size-3.5" aria-hidden="true" />
              Email Address
            </dt>
            <dd className="break-all font-medium text-foreground">{guardianEmail || "—"}</dd>
          </div>
          <div className="space-y-1">
            <dt className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <Phone className="size-3.5" aria-hidden="true" />
              Registered Phone
            </dt>
            <dd className="tabular-nums font-medium text-foreground">{guardianPhone ?? "Not on file"}</dd>
          </div>
        </dl>
        <p className="mt-4 border-t border-border pt-3 text-xs text-muted-foreground">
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
          <ul className="divide-y divide-border">
            {childrenList.map((child) => (
              <li
                key={child.id}
                className="flex flex-wrap items-center justify-between gap-2 py-2.5 first:pt-0 last:pb-0"
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <Users className="size-4 shrink-0 text-primary" aria-hidden="true" />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-foreground">{child.name}</p>
                    <p className="truncate text-xs text-muted-foreground">
                      {[child.className, child.sectionName].filter(Boolean).join("–") || child.admissionNumber}
                      {child.academicSessionName ? ` · ${child.academicSessionName}` : ""}
                    </p>
                  </div>
                </div>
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
            <ShieldCheck className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
            <div>
              <p className="text-sm font-medium text-foreground">Password & Two-Factor Authentication</p>
              <p className="text-xs text-muted-foreground">
                Review active sessions and security settings in your account security page.
              </p>
            </div>
          </div>
          <Link
            href="/portal/account/security"
            className="inline-flex min-h-9 items-center rounded-md border border-border bg-card px-3 text-xs font-medium text-foreground hover:bg-muted"
          >
            Open security
          </Link>
        </div>
      </ParentSection>
    </div>
  );
}
