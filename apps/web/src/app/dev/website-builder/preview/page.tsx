"use client";

import { useMemo, useState } from "react";
import { NativeSelect, PageContainer, PageHeader } from "@arclivo/ui";
import { buildDemoSchoolSnapshot, demoSchoolConfigs } from "@arclivo/website-builder";
import { WebsitePreviewToolbar } from "@/components/website-builder/WebsitePreviewToolbar";

export default function WebsiteBuilderResponsivePreviewPage() {
  const [schoolSlug, setSchoolSlug] = useState(demoSchoolConfigs[0]!.slug);
  const built = useMemo(() => buildDemoSchoolSnapshot(schoolSlug), [schoolSlug]);

  return (
    <PageContainer className="space-y-5">
      <PageHeader
        eyebrow="Responsive Viewport Matrix"
        title="Multi-School Responsive Preview"
        description="Switch between all four fictional demonstration schools and test 1440px, 1280px, 768px, 390px, and 360px breakpoints."
      />

      <WebsitePreviewToolbar
        snapshot={built.snapshot}
        schoolName={built.config.name}
        mode="preview"
        extraControls={
          <NativeSelect
            aria-label="Select demonstration school"
            value={schoolSlug}
            onChange={(e) => setSchoolSlug(e.target.value)}
            className="h-9 min-w-52"
          >
            {demoSchoolConfigs.map((school) => (
              <option key={school.slug} value={school.slug}>
                {school.name} — {school.templateKey}
              </option>
            ))}
          </NativeSelect>
        }
      />
    </PageContainer>
  );
}
