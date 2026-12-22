"use client";

import Link from "next/link";
import { ListChecks } from "lucide-react";
import { TeacherLessonPlansPanel } from "@/features/self-service/TeacherLessonPlansPanel";
import { TeacherPageHeader, useTeacherT } from "../TeacherPrimitives";

export function TeacherLessonPlansView() {
  const { t } = useTeacherT();
  return (
    <div className="space-y-6">
      <TeacherPageHeader
        title={t("Lesson Plans")}
        subtitle="Create and manage lesson plans for your assigned classes and subjects"
        action={
          <Link
            href="/portal/lms/syllabus"
            className="inline-flex min-h-9 items-center gap-1.5 rounded-md border border-border bg-card px-3 text-xs font-medium text-foreground hover:bg-muted"
          >
            <ListChecks className="size-3.5" aria-hidden="true" />
            {t("Subjects & Syllabus")}
          </Link>
        }
      />
      <TeacherLessonPlansPanel />
    </div>
  );
}
