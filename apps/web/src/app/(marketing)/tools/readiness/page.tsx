import { buildLocalizedMarketingMetadata } from "@/features/marketing/localization";
import { ReadinessAssessmentClient } from "@/features/marketing/tools";

export const metadata = buildLocalizedMarketingMetadata({
  path: "/tools/readiness",
  title: "School Digital Readiness Assessment — Free 0–100 Audit | Arclivo",
  description:
    "Self-assess campus readiness across admissions, attendance, fee journals, LMS, security, and websites with instant scoring and printable reports.",
  hasHindiTranslation: true,
});

export default function ReadinessToolRoute() {
  return <ReadinessAssessmentClient />;
}
