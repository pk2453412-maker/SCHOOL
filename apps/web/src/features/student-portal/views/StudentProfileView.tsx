"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import {
  BadgeCheck,
  CalendarCheck,
  ChevronRight,
  CreditCard,
  FileBadge,
  FolderOpen,
  IdCard,
  MessageSquareText,
  PencilLine,
  Settings,
  type LucideIcon,
} from "lucide-react";
import { Button, Dialog, DialogContent, DialogHeader, DialogTitle } from "@arclivo/ui";
import { portalApi } from "@arclivo/api-client";
import {
  canRequestStudentCorrection,
  studentCorrectionFields,
  studentCorrection,
  type StudentCorrectionField,
  type StudentProfileRecord,
} from "@arclivo/portal-core";
import {
  StatusIndicator,
  StudentPageHeader,
  StudentSection,
  useStudentAccess,
  useStudentT,
} from "../StudentPrimitives";

export interface StudentProfileViewData extends StudentProfileRecord {
  admissionNumber: string;
  schoolName: string;
  branchName: string | null;
  academicSession: string | null;
  admissionDate: string;
  photoUrl: string | null;
  guardians: Array<{ fullName: string; relationship: string; isPrimaryContact: boolean }>;
}

const inputClass =
  "min-h-11 w-full rounded-lg border border-input bg-background px-3 py-2 text-base text-foreground sm:text-sm";

function CorrectionForm({
  profile,
  close,
  submitted,
}: {
  profile: StudentProfileViewData;
  close: () => void;
  submitted: () => void;
}) {
  const { t } = useStudentT();
  const [field, setField] = useState<StudentCorrectionField>("name");
  const [value, setValue] = useState("");
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    const result = studentCorrection(profile, field, value, reason);
    if (!result.payload) return setError(result.error);
    setBusy(true);
    setError("");
    try {
      await portalApi.post("/api/v1/school/self-service/requests", result.payload);
      submitted();
    } catch {
      setError("Could not submit your request. Please try again.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !busy) close();
      }}
    >
      <DialogContent className="student-theme max-h-[90dvh] max-w-md overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{t("Request correction")}</DialogTitle>
        </DialogHeader>
        <form onSubmit={submit}>
          <fieldset className="min-w-0 space-y-4 text-sm" disabled={busy}>
            <p className="text-muted-foreground">
              {t("Your school office will review the change before updating your record.")}
            </p>
            <label className="grid gap-1.5">
              {t("Field to correct")}
              <select
                className={inputClass}
                value={field}
                onChange={(e) => {
                  setField(e.target.value as StudentCorrectionField);
                  setValue("");
                  setError("");
                }}
              >
                {Object.entries(studentCorrectionFields).map(([key, label]) => (
                  <option key={key} value={key}>
                    {t(label)}
                  </option>
                ))}
              </select>
            </label>
            <p className="bg-muted rounded-lg px-3 py-2 wrap-anywhere">
              <span className="text-muted-foreground block text-xs">{t("Current value")}</span>
              {profile[field] || t("Not recorded")}
            </p>
            <label className="grid gap-1.5">
              {t("Correct value")}
              <input
                className={inputClass}
                required
                maxLength={200}
                type={field === "email" ? "email" : "text"}
                value={value}
                onChange={(e) => setValue(e.target.value)}
              />
            </label>
            <label className="grid gap-1.5">
              {t("Reason")}
              <textarea
                className={inputClass}
                rows={3}
                required
                maxLength={500}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
              />
            </label>
            {error && (
              <p role="alert" className="text-destructive">
                {t(error)}
              </p>
            )}
            <div className="flex flex-wrap justify-end gap-2">
              <Button type="button" variant="outline" onClick={close}>
                {t("Cancel")}
              </Button>
              <Button type="submit" disabled={busy}>
                {t(busy ? "Submitting…" : "Submit request")}
              </Button>
            </div>
          </fieldset>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function StudentProfileView({ profile: initial }: { profile: StudentProfileViewData }) {
  const { t, locale } = useStudentT();
  const { canViewFees } = useStudentAccess();
  const [record, setRecord] = useState(initial);
  const [pending, setPending] = useState("");
  const [failed, setFailed] = useState("");
  const [photoError, setPhotoError] = useState(false);
  const [correcting, setCorrecting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  async function switchSession(id: string) {
    if (pending || !id) return;
    setPending(id);
    setFailed("");
    setSubmitted(false);
    try {
      const { profile } = await portalApi.get<{ profile: StudentProfileViewData }>(
        "/api/v1/school/self-service/student/profile?academicSessionId=" + encodeURIComponent(id),
      );
      if (profile.academicSessionId !== id || profile.studentId !== initial.studentId)
        throw new Error("Record mismatch");
      setRecord(profile);
    } catch {
      setFailed(id);
    } finally {
      setPending("");
    }
  }

  const editable = canRequestStudentCorrection(record);
  const initials =
    record.name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase())
      .join("") || "ST";
  const classLabel = [record.className, record.sectionName].filter(Boolean).join(" · ");
  const enrollmentFields = [
    ["Admission number", record.admissionNumber],
    ["Roll number", record.rollNumber],
    ["Class & section", classLabel],
    ["Branch", record.branchName],
    [
      "Admission date",
      new Date(record.admissionDate).toLocaleDateString(locale, {
        day: "numeric",
        month: "short",
        year: "numeric",
        timeZone: "UTC",
      }),
    ],
    ["Blood group", record.bloodGroup],
    ["Email", record.email],
  ] as const;
  const services: [string, string, LucideIcon][] = [
    ["Documents", "/portal/student/documents", FolderOpen],
    ["Certificates", "/portal/student/documents?tab=certificates", FileBadge],
    ["Attendance", "/portal/student/attendance", CalendarCheck],
    ["My requests", "/portal/account/requests", MessageSquareText],
    ["Settings", "/portal/student/settings", Settings],
  ];
  if (canViewFees) services.splice(3, 0, ["Fee Information", "/portal/student/fees", CreditCard]);

  return (
    <div className="space-y-4">
      <StudentPageHeader
        title={t("My Profile")}
        action={
          initial.availableSessions.length > 1 ? (
            <select
              aria-label={t("Academic session")}
              className={inputClass + " max-w-56"}
              value={pending || record.academicSessionId || ""}
              disabled={Boolean(pending)}
              onChange={(e) => void switchSession(e.target.value)}
            >
              {initial.availableSessions.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                  {s.isArchived ? " · " + t("Archived") : ""}
                </option>
              ))}
            </select>
          ) : undefined
        }
      />
      {failed && (
        <div role="alert" className="text-destructive flex flex-wrap items-center gap-3 text-sm">
          {t("Could not switch sessions. Your previous record is still shown.")}
          <Button size="sm" variant="outline" onClick={() => void switchSession(failed)}>
            {t("Retry")}
          </Button>
        </div>
      )}
      {pending ? (
        <p role="status">{t("Loading profile…")}</p>
      ) : (
        <>
          <section className="flex flex-wrap items-center gap-4 rounded-2xl bg-[#084c3b] p-4 text-white sm:gap-5 sm:p-6">
            <div className="grid size-14 shrink-0 place-items-center overflow-hidden rounded-full border border-white/25 bg-white/15 text-lg font-semibold sm:size-[72px]">
              {record.photoUrl && !photoError ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={record.photoUrl}
                  alt=""
                  className="size-full object-cover"
                  onError={() => setPhotoError(true)}
                />
              ) : (
                initials
              )}
            </div>
            <div className="min-w-0 flex-1 basis-40 space-y-1 wrap-anywhere">
              <p className="text-xs font-medium text-emerald-100">{record.schoolName}</p>
              <h2 className="text-xl font-semibold tracking-tight sm:text-2xl">{record.name}</h2>
              <p className="text-sm text-emerald-50">
                {[classLabel, record.academicSession].filter(Boolean).join(" · ")}
              </p>
            </div>
            <div className="flex w-full flex-wrap items-center justify-between gap-3 sm:w-auto">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5 text-xs font-medium">
                {editable && <BadgeCheck className="size-4" aria-hidden="true" />}
                {t(
                  record.isArchivedSession
                    ? "Archived"
                    : editable
                      ? "Active"
                      : record.studentStatus.replaceAll("_", " "),
                )}
              </span>
              {!record.isArchivedSession && (
                <Link
                  href="/portal/student/documents?tab=id-card"
                  className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-white px-4 text-sm font-semibold text-[#084c3b] hover:bg-emerald-50"
                >
                  <IdCard className="size-4" aria-hidden="true" />
                  {t("Digital ID")}
                </Link>
              )}
            </div>
          </section>
          {submitted && (
            <p role="status" className="bg-muted rounded-lg p-3 text-sm">
              {t("Profile correction request submitted.")}{" "}
              <Link
                className="text-primary font-semibold underline"
                href="/portal/account/requests"
              >
                {t("My requests")}
              </Link>
            </p>
          )}
          <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(16rem,30%)]">
            <div className="min-w-0 space-y-4">
              <StudentSection title={t("Enrollment details")}>
                <dl className="grid grid-cols-2 gap-x-4 gap-y-5 sm:grid-cols-3">
                  {enrollmentFields.map(([label, value]) => (
                    <div key={label} className={label === "Email" ? "col-span-full" : ""}>
                      <dt className="text-muted-foreground text-xs">{t(label)}</dt>
                      <dd className="mt-1 text-sm font-medium wrap-anywhere">
                        {value || t("Not recorded")}
                      </dd>
                    </div>
                  ))}
                </dl>
                <div className="border-border mt-5 border-t pt-3">
                  {editable ? (
                    <Button
                      variant="outline"
                      onClick={() => {
                        setSubmitted(false);
                        setCorrecting(true);
                      }}
                    >
                      <PencilLine className="size-4" aria-hidden="true" />
                      {t("Request correction")}
                    </Button>
                  ) : (
                    <p className="text-muted-foreground text-xs">
                      {t("Corrections require an active enrollment in the current session.")}
                    </p>
                  )}
                </div>
              </StudentSection>
              <StudentSection title={t("Linked guardians")}>
                {record.guardians.length ? (
                  <ul className="divide-border divide-y">
                    {record.guardians.map((g, i) => (
                      <li
                        key={i}
                        className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm first:pt-0 last:pb-0"
                      >
                        <div className="wrap-anywhere">
                          <p className="font-medium">{g.fullName}</p>
                          <p className="text-muted-foreground text-xs">
                            {t(g.relationship.replaceAll("_", " "))}
                          </p>
                        </div>
                        {g.isPrimaryContact && (
                          <StatusIndicator label={t("Primary contact")} tone="accent" />
                        )}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-muted-foreground text-sm">{t("No guardians linked.")}</p>
                )}
              </StudentSection>
            </div>
            <StudentSection title={t("School Services")} className="self-start">
              <ul className="divide-border -my-2 divide-y">
                {services.map(([label, href, Icon]) => (
                  <li key={href}>
                    <Link
                      href={href}
                      className="group hover:text-primary flex min-h-14 items-center gap-3 py-2 text-sm font-medium"
                    >
                      <span className="bg-primary/10 text-primary grid size-8 shrink-0 place-items-center rounded-lg">
                        <Icon className="size-4" aria-hidden="true" />
                      </span>
                      {t(label)}
                      <ChevronRight
                        className="text-muted-foreground ml-auto size-4"
                        aria-hidden="true"
                      />
                    </Link>
                  </li>
                ))}
              </ul>
            </StudentSection>
          </div>
          {correcting && (
            <CorrectionForm
              profile={record}
              close={() => setCorrecting(false)}
              submitted={() => {
                setCorrecting(false);
                setSubmitted(true);
              }}
            />
          )}
        </>
      )}
    </div>
  );
}
