"use client";

import { useState } from "react";
import Link from "next/link";
import { IdCard, MessageSquareText } from "lucide-react";
import {
  StatusIndicator,
  StudentPageHeader,
  StudentSection,
  useStudentT,
} from "../StudentPrimitives";

export interface StudentProfileViewData {
  name: string;
  admissionNumber: string;
  rollNumber: string | null;
  schoolName: string;
  branchName: string | null;
  className: string | null;
  sectionName: string | null;
  academicSession: string | null;
  studentStatus: string;
  enrollmentStatus: string | null;
  admissionDate: string;
  email: string | null;
  bloodGroup: string | null;
  photoUrl: string | null;
  guardians: Array<{
    fullName: string;
    relationship: string;
    isPrimaryContact: boolean;
  }>;
}

export function StudentProfileView({ profile }: { profile: StudentProfileViewData }) {
  const { t } = useStudentT();
  const [photoError, setPhotoError] = useState(false);

  const initials = profile.name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("") || "ST";

  const classLabel = profile.className
    ? `${profile.className}${profile.sectionName ? ` ${profile.sectionName}` : ""}`
    : "Not assigned";

  const enrollmentFields = [
    ["School", profile.schoolName],
    ["Branch", profile.branchName ?? "Main Campus"],
    ["Class & section", classLabel],
    ["Academic session", profile.academicSession ?? "Not available"],
    ["Admission number", profile.admissionNumber],
    ["Roll number", profile.rollNumber ?? "Not assigned"],
    ["Admission date", profile.admissionDate],
    ["Email", profile.email ?? "Not available"],
    ["Blood group", profile.bloodGroup ?? "Not recorded"],
  ] as const;

  return (
    <div className="space-y-5">
      <StudentPageHeader
        title={t("My Profile")}
        subtitle="Your official student identity and enrollment details."
        action={
          <div className="flex flex-wrap gap-2">
            <Link
              href="/portal/student/documents?tab=id-card"
              className="inline-flex min-h-9 items-center gap-1.5 rounded-md border border-border bg-card px-3 text-xs font-medium text-foreground hover:bg-muted"
            >
              <IdCard className="size-4 text-muted-foreground" aria-hidden="true" />
              {t("Digital ID")}
            </Link>
            <Link
              href="/portal/account/requests"
              className="inline-flex min-h-9 items-center gap-1.5 rounded-md border border-border bg-card px-3 text-xs font-medium text-foreground hover:bg-muted"
            >
              <MessageSquareText className="size-4 text-muted-foreground" aria-hidden="true" />
              Request correction
            </Link>
          </div>
        }
      />

      <div
        data-slot="surface"
        className="flex flex-wrap items-center gap-4 rounded-[10px] border border-border bg-card p-5"
      >
        <div className="flex size-16 shrink-0 items-center justify-center overflow-hidden rounded-full border border-border bg-[var(--accent)] text-lg font-semibold text-[var(--accent-foreground)]">
          {profile.photoUrl && !photoError ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={profile.photoUrl}
              alt={profile.name}
              className="size-full object-cover"
              onError={() => setPhotoError(true)}
            />
          ) : (
            <span>{initials}</span>
          )}
        </div>
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="truncate text-xl font-semibold text-foreground">{profile.name}</h2>
            <StatusIndicator
              label={profile.studentStatus.replaceAll("_", " ").toLowerCase()}
              tone="success"
            />
          </div>
          <p className="text-sm text-muted-foreground">
            {classLabel} · Admission #{profile.admissionNumber}
          </p>
        </div>
      </div>

      <StudentSection
        title="Enrollment details"
        meta="Official records are managed by your school office. Submit a request to update incorrect details."
      >
        <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {enrollmentFields.map(([label, value]) => (
            <div key={label} className="space-y-0.5">
              <dt className="text-xs text-muted-foreground">{label}</dt>
              <dd className="text-sm font-medium text-foreground">{value}</dd>
            </div>
          ))}
        </dl>
      </StudentSection>

      {profile.guardians.length > 0 ? (
        <StudentSection title="Linked guardians">
          <ul className="divide-y divide-border">
            {profile.guardians.map((g, idx) => (
              <li key={`${g.fullName}-${idx}`} className="flex flex-wrap items-center justify-between gap-2 py-2.5 first:pt-0 last:pb-0 text-sm">
                <div>
                  <p className="font-medium text-foreground">{g.fullName}</p>
                  <p className="text-xs text-muted-foreground">
                    {g.relationship.replaceAll("_", " ")}
                  </p>
                </div>
                {g.isPrimaryContact ? (
                  <StatusIndicator label="Primary contact" tone="accent" />
                ) : null}
              </li>
            ))}
          </ul>
        </StudentSection>
      ) : null}
    </div>
  );
}
