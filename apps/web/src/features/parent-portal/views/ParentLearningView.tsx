"use client";

import { StudentLearningPanel } from "@/features/self-service/StudentLearningPanel";
import { useParentContext } from "../ParentContextProvider";
import {
  ParentEmptyState,
  ParentPageHeader,
  ParentSection,
  useParentT,
} from "../ParentPrimitives";

export function ParentLearningView() {
  const { t } = useParentT();
  const { activeChild } = useParentContext();

  if (!activeChild || !activeChild.permissions.academics) {
    return (
      <div className="space-y-5">
        <ParentPageHeader title={t("Learning Resources")} />
        <ParentSection title="Academic access unavailable">
          <ParentEmptyState
            title="Learning resource access is not enabled for this child"
            description="Contact the school office to verify guardian academic permissions."
          />
        </ParentSection>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <ParentPageHeader
        title={t("Learning Resources")}
        subtitle={`Published courses, lessons, and study materials for ${activeChild.name}.`}
      />
      <StudentLearningPanel key={activeChild.id} studentId={activeChild.id} />
    </div>
  );
}
