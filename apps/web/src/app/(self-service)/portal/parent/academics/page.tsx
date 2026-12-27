"use client";

import { useState } from "react";
import { useParentContext } from "@/features/parent-portal/ParentContextProvider";
import { useParentT } from "@/features/parent-portal/ParentPrimitives";
import { ParentExaminationsView } from "@/features/parent-portal/views/ParentExaminationsView";
import { ParentSubjectsView } from "@/features/parent-portal/views/ParentSubjectsView";
import { ParentLearningView } from "@/features/parent-portal/views/ParentLearningView";
import { ParentHomeworkView } from "@/features/parent-portal/views/ParentHomeworkView";
import { ParentTimetableView } from "@/features/parent-portal/views/ParentTimetableView";

const sections = [
  ["Subjects", ParentSubjectsView],
  ["Homework", ParentHomeworkView],
  ["Learning Resources", ParentLearningView],
  ["Examinations & Results", ParentExaminationsView],
  ["Timetable", ParentTimetableView],
] as const;

export default function ParentAcademicsPage() {
  const { activeChild } = useParentContext();
  const { t } = useParentT();
  const [index, select] = useState(0);
  if (!activeChild?.permissions.academics) return null;
  const View = sections[index]?.[1] ?? ParentSubjectsView;
  return (
    <div className="space-y-4">
      <div className="parent-academic-tabs" role="group" aria-label={t("Academics")}>
        {sections.map(([name], i) => (
          <button key={name} type="button" aria-pressed={i === index} onClick={() => select(i)}>
            {t(name)}
          </button>
        ))}
      </div>
      <View key={activeChild.id} />
    </div>
  );
}
