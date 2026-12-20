"use client";

import Link from "next/link";
import { ChevronRight, MessageSquareText } from "lucide-react";
import { ParentPageHeader, ParentSection, useParentT } from "../ParentPrimitives";

const PARENT_FAQS = [
  {
    q: "How do I switch between my children?",
    a: "Use the child selector at the top of the sidebar (or header on tablet/mobile), or visit My Children and choose Open child dashboard. All metrics and pages refresh for the selected child.",
  },
  {
    q: "Why don't I see fees, attendance, or academic results for one child?",
    a: "Access is controlled by your school's verified guardian relationship permissions. If a section should be enabled for your account, submit a request or contact the school office.",
  },
  {
    q: "How do I update my phone number or request a correction to my child's record?",
    a: "Official student and guardian details are updated only after school verification. Submit a correction request under My Requests with the supporting information.",
  },
  {
    q: "How do I download a fee receipt or report card?",
    a: "Open Payments & Receipts for verified fee receipts, or Academics & Results / Documents for published report cards and issued certificates.",
  },
  {
    q: "What should I do if a linked child is missing from my account?",
    a: "Visit My Requests to ask the school administration to verify and link your guardian relationship.",
  },
];

export function ParentHelpView({ schoolName }: { schoolName: string }) {
  const { t } = useParentT();

  return (
    <div className="max-w-3xl space-y-5">
      <ParentPageHeader
        title={t("Help & Support")}
        subtitle={`Guidance for parents and guardians at ${schoolName}.`}
      />

      <ParentSection title="Frequently Asked Questions">
        <dl className="divide-y divide-border">
          {PARENT_FAQS.map((item) => (
            <div key={item.q} className="space-y-1 py-3 first:pt-0 last:pb-0">
              <dt className="text-sm font-medium text-foreground">{item.q}</dt>
              <dd className="text-xs leading-relaxed text-muted-foreground sm:text-sm">
                {item.a}
              </dd>
            </div>
          ))}
        </dl>
      </ParentSection>

      <ParentSection title="Contact School Support">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <MessageSquareText className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
            <div>
              <p className="text-sm font-medium text-foreground">Submit a request to {schoolName}</p>
              <p className="text-xs text-muted-foreground">
                Track account linking, profile corrections, and general guardian inquiries.
              </p>
            </div>
          </div>
          <Link
            href="/portal/account/requests"
            className="inline-flex min-h-9 items-center gap-1 rounded-md bg-primary px-3.5 text-xs font-medium text-primary-foreground hover:opacity-90"
          >
            Open My Requests
            <ChevronRight className="size-3.5" aria-hidden="true" />
          </Link>
        </div>
      </ParentSection>
    </div>
  );
}
