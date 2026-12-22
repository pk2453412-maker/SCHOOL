"use client";

import { TeacherMarksPanel } from "@/features/self-service/TeacherMarksPanel";
import { TeacherPageHeader, useTeacherT } from "../TeacherPrimitives";

export function TeacherMarksView() {
  const { t } = useTeacherT();
  return (
    <div className="space-y-6">
      <TeacherPageHeader
        title={t("Marks Entry")}
        subtitle="Enter, save drafts and submit examination marks for your assigned subjects"
      />
      <TeacherMarksPanel />
    </div>
  );
}
