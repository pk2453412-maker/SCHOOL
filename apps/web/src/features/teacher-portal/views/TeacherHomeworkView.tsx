"use client";

import Link from "next/link";
import { ClipboardCheck, FileText } from "lucide-react";
import { TeacherHomeworkPanel } from "@/features/self-service/TeacherHomeworkPanel";
import { TeacherPageHeader, useTeacherT } from "../TeacherPrimitives";

export function TeacherHomeworkView() {
  const { t } = useTeacherT();
  return (
    <div className="space-y-6">
      <TeacherPageHeader
        title={t("Homework & Review")}
        subtitle="Create homework drafts for assigned classes and review submitted student work"
        action={
          <div className="flex flex-wrap gap-2">
            <Link
              href="/portal/lms/submissions"
              className="inline-flex min-h-9 items-center gap-1.5 rounded-md border border-border bg-card px-3 text-xs font-medium text-foreground hover:bg-muted"
            >
              <ClipboardCheck className="size-3.5" aria-hidden="true" />
              {t("Review Submissions")}
            </Link>
            <Link
              href="/portal/lms/assignments"
              className="inline-flex min-h-9 items-center gap-1.5 rounded-md border border-border bg-card px-3 text-xs font-medium text-foreground hover:bg-muted"
            >
              <FileText className="size-3.5" aria-hidden="true" />
              All Assignments
            </Link>
          </div>
        }
      />
      <TeacherHomeworkPanel />
    </div>
  );
}
