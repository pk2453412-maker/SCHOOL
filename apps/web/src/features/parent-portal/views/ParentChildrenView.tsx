"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, CheckCircle2, Users } from "lucide-react";
import { useParentContext } from "../ParentContextProvider";
import {
  ParentEmptyState,
  ParentPageHeader,
  ParentStatusIndicator,
  useParentT,
} from "../ParentPrimitives";

function initialsFor(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  return ((parts[0]?.[0] ?? "") + (parts[1]?.[0] ?? parts[0]?.[1] ?? "")).toUpperCase() || "S";
}

export function ParentChildrenView() {
  const { t } = useParentT();
  const router = useRouter();
  const { childrenList, activeChildId, setActiveChildId } = useParentContext();

  const handleOpenDashboard = (studentId: string) => {
    setActiveChildId(studentId);
    router.push("/portal/parent");
  };

  return (
    <div className="space-y-5">
      <ParentPageHeader
        title={t("My Children")}
        subtitle={
          childrenList.length === 1
            ? "1 verified child linked to your guardian account."
            : `${childrenList.length} verified children linked to your guardian account.`
        }
      />

      {childrenList.length === 0 ? (
        <section
          data-slot="surface"
          className="max-w-2xl rounded-[10px] border border-border bg-card p-5 sm:p-6"
        >
          <ParentEmptyState
            title={t("No linked child")}
            description="No verified student relationship is currently linked to this account. Contact the school office to complete verification."
            action={
              <Link
                href="/portal/account/requests"
                className="inline-flex min-h-9 items-center gap-1.5 rounded-md bg-primary px-3.5 text-sm font-medium text-primary-foreground hover:opacity-90"
              >
                <Users className="size-4" aria-hidden="true" />
                Request account linking
              </Link>
            }
          />
        </section>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {childrenList.map((child) => {
            const isSelected = child.id === activeChildId;
            const classLine = [child.className, child.sectionName].filter(Boolean).join("–");
            const enabledAccess = [
              child.permissions.academics ? "Academics" : null,
              child.permissions.attendance ? "Attendance" : null,
              child.permissions.fees ? "Fees" : null,
              child.permissions.documents ? "Documents" : null,
            ].filter((x): x is string => Boolean(x));

            return (
              <article
                key={child.id}
                data-slot="surface"
                className={`flex min-w-0 flex-col justify-between rounded-[10px] border bg-card p-4 sm:p-5 ${
                  isSelected ? "border-primary/50" : "border-border"
                }`}
              >
                <div className="space-y-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-3">
                      {child.photoUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={child.photoUrl}
                          alt={child.name}
                          className="size-12 shrink-0 rounded-full object-cover"
                        />
                      ) : (
                        <span className="inline-flex size-12 shrink-0 items-center justify-center rounded-full bg-accent text-sm font-semibold text-accent-foreground">
                          {initialsFor(child.name)}
                        </span>
                      )}
                      <div className="min-w-0">
                        <h2 className="truncate text-base font-semibold text-foreground">
                          {child.name}
                        </h2>
                        <p className="truncate text-xs text-muted-foreground">
                          {classLine ? `Class ${classLine}` : "Class not assigned"}
                          {child.branchName ? ` · ${child.branchName}` : ""}
                        </p>
                      </div>
                    </div>
                    {isSelected ? (
                      <ParentStatusIndicator label="Selected" tone="accent" />
                    ) : child.enrollmentStatus ? (
                      <ParentStatusIndicator
                        label={child.enrollmentStatus.replace(/_/g, " ")}
                        tone={child.enrollmentStatus === "ACTIVE" ? "success" : "neutral"}
                      />
                    ) : null}
                  </div>

                  <dl className="grid grid-cols-2 gap-x-4 gap-y-2.5 border-y border-border py-3 text-xs">
                    <div className="min-w-0">
                      <dt className="text-muted-foreground">Admission No.</dt>
                      <dd className="tabular-nums truncate font-medium text-foreground">
                        {child.admissionNumber}
                      </dd>
                    </div>
                    <div className="min-w-0">
                      <dt className="text-muted-foreground">Roll No.</dt>
                      <dd className="tabular-nums truncate font-medium text-foreground">
                        {child.rollNumber ?? "—"}
                      </dd>
                    </div>
                    <div className="min-w-0">
                      <dt className="text-muted-foreground">Academic Session</dt>
                      <dd className="truncate font-medium text-foreground">
                        {child.academicSessionName ?? "—"}
                      </dd>
                    </div>
                    <div className="min-w-0">
                      <dt className="text-muted-foreground">Relationship</dt>
                      <dd className="truncate font-medium text-foreground">
                        {child.relationshipType.replace(/_/g, " ")}
                      </dd>
                    </div>
                  </dl>

                  <div className="space-y-1.5">
                    <p className="text-[11px] font-medium text-muted-foreground">
                      Authorized portal access
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {enabledAccess.length > 0 ? (
                        enabledAccess.map((label) => (
                          <span
                            key={label}
                            className="inline-flex items-center gap-1 rounded-md border border-border bg-background px-2 py-0.5 text-[11px] text-foreground"
                          >
                            <CheckCircle2 className="size-3 text-[var(--success)]" aria-hidden="true" />
                            {label}
                          </span>
                        ))
                      ) : (
                        <span className="text-xs text-muted-foreground">Basic profile only</span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => handleOpenDashboard(child.id)}
                    className="inline-flex min-h-9 items-center gap-1.5 rounded-md bg-primary px-3.5 text-xs font-medium text-primary-foreground transition-opacity hover:opacity-90 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                  >
                    {t("Open child dashboard")}
                    <ArrowRight className="size-3.5" aria-hidden="true" />
                  </button>
                  <Link
                    href="/portal/account/requests"
                    className="text-xs font-medium text-muted-foreground hover:text-foreground hover:underline"
                  >
                    Request correction
                  </Link>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
