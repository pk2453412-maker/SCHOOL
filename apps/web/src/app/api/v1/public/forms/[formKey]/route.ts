import { NextResponse } from "next/server";
import { resolveVerifiedPublicSchoolContext } from "@/server/cms/cms-auth";

export const dynamic = "force-dynamic";

const FORM_METADATA: Record<string, { title: string; fields: string[] }> = {
  "admission-enquiry": {
    title: "Admission Enquiry",
    fields: ["guardianName", "email", "phone", "interestedClass", "message"],
  },
  "admission-application": {
    title: "Online Admission Application",
    fields: ["studentName", "applyingClass", "guardianName", "guardianPhone", "addressSummary", "previousSchool"],
  },
  "contact-enquiry": {
    title: "Contact Enquiry",
    fields: ["senderName", "email", "phone", "category", "subject", "message"],
  },
  "career-application": {
    title: "Career Application",
    fields: ["jobOpeningId", "applicantName", "email", "phone", "qualifications", "experienceSummary"],
  },
  "alumni-registration": {
    title: "Alumni Registration",
    fields: ["fullName", "graduationYear", "email", "professionOrAchievement"],
  },
};

export async function GET(_request: Request, context: { params: Promise<{ formKey: string }> }) {
  const ctx = await resolveVerifiedPublicSchoolContext();
  if (!ctx) {
    return NextResponse.json({ error: { code: "UNKNOWN_SCHOOL_HOST", message: "School domain unavailable." } }, { status: 404 });
  }
  const { formKey } = await context.params;
  const form = FORM_METADATA[formKey];
  if (!form) {
    return NextResponse.json({ error: { code: "FORM_NOT_FOUND", message: "Requested public form does not exist." } }, { status: 404 });
  }
  return NextResponse.json({ data: { schoolSlug: ctx.schoolSlug, formKey, ...form } });
}
