"use client";

import Link from "next/link";
import { ArrowRight, MessageSquareText } from "lucide-react";
import {
  StudentPageHeader,
  StudentSection,
  useStudentT,
} from "../StudentPrimitives";

const STUDENT_FAQS = [
  {
    q: "How do I update my name, class, or roll number?",
    a: "Official enrollment records cannot be edited directly. Submit a profile correction request in My Requests so your school office can verify and update it.",
  },
  {
    q: "Why don't I see a subject, exam result, or timetable?",
    a: "Only published schedules, assignments, and officially released results appear in your portal. Check with your class teacher if an item is still pending publication.",
  },
  {
    q: "How do I report an attendance correction?",
    a: "Click any marked date on your Attendance calendar and select Request correction, or submit an Attendance correction request in My Requests for school review.",
  },
  {
    q: "How do I request a bonafide or participation certificate?",
    a: "Open My Documents, select the Certificates tab, and choose Request certificate. Issued certificates and request statuses appear there once reviewed by your school.",
  },
  {
    q: "Can I use the portal in Hindi?",
    a: "Yes. Open Settings or your profile menu to switch the interface between English and Hindi.",
  },
] as const;

export function StudentHelpView() {
  const { t } = useStudentT();

  return (
    <div className="max-w-3xl space-y-5">
      <StudentPageHeader
        title={t("Help & Support")}
        subtitle="Answers to common questions and direct school support requests."
        action={
          <Link
            href="/portal/account/requests"
            className="inline-flex min-h-9 items-center gap-1.5 rounded-md border border-border bg-card px-3 text-xs font-medium text-foreground hover:bg-muted"
          >
            <MessageSquareText className="size-4 text-muted-foreground" aria-hidden="true" />
            Open My Requests
          </Link>
        }
      />

      <StudentSection title="Common questions">
        <dl className="divide-y divide-border">
          {STUDENT_FAQS.map((item) => (
            <div key={item.q} className="space-y-1 py-3.5 first:pt-0 last:pb-0">
              <dt className="text-sm font-semibold text-foreground">{item.q}</dt>
              <dd className="text-sm text-muted-foreground">{item.a}</dd>
            </div>
          ))}
        </dl>
      </StudentSection>

      <StudentSection title="Need help from your school?">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-muted-foreground">
            Submit a support, document, attendance, or profile correction request and track its status directly.
          </p>
          <Link
            href="/portal/account/requests"
            className="inline-flex min-h-9 items-center gap-1.5 rounded-md bg-[var(--primary)] px-3.5 text-xs font-medium text-[var(--primary-foreground)] hover:opacity-90"
          >
            Go to My Requests
            <ArrowRight className="size-3.5" aria-hidden="true" />
          </Link>
        </div>
      </StudentSection>
    </div>
  );
}
