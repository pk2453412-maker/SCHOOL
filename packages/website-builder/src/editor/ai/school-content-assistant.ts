import type { WebsiteSchoolPublicInfo } from "../../types";

export interface SuggestedSectionCopyPatch {
  patch: Record<string, unknown>;
  note: string;
}

function cleanText(input: string, maxLen = 600): string {
  return input.replace(/[<>]/g, "").trim().slice(0, maxLen);
}

/**
 * Generates editable, honest draft copy suggestions strictly from the school's
 * authorized profile fields without fabricating affiliations, exam results,
 * awards, or facilities. Requires zero paid external AI APIs.
 */
export function generateSafeSchoolDraftCopy(options: {
  componentKey: string;
  school: WebsiteSchoolPublicInfo;
  currentProps?: Record<string, unknown>;
}): SuggestedSectionCopyPatch {
  const { componentKey, school, currentProps = {} } = options;
  const schoolName = cleanText(school.schoolName || "Our School", 120);
  const tagline = cleanText(
    school.tagline || "A supportive campus dedicated to foundational learning and student wellbeing",
    160,
  );
  const address = cleanText(school.address || "", 180);
  const hours = cleanText(school.officeHours || "Monday to Friday during listed office hours", 120);
  const patch: Record<string, unknown> = {};

  const supportsKey = (key: string) =>
    Object.prototype.hasOwnProperty.call(currentProps, key);

  if (componentKey.startsWith("hero.")) {
    if (supportsKey("eyebrow") || !currentProps.eyebrow) {
      patch.eyebrow = `Welcome to ${schoolName}`;
    }
    patch.heading = `${schoolName}: ${tagline}`;
    if (supportsKey("description") || !currentProps.description) {
      patch.description =
        `Explore our academic programs, campus facilities, published notices, and admissions steps at ${schoolName}. Review details carefully before publishing.`;
    }
    return {
      patch,
      note: "Drafted hero headline and summary from your authorized school profile.",
    };
  }

  if (componentKey === "principal-message" || componentKey === "about.founder-message") {
    patch.heading = `From the Principal's Desk — ${schoolName}`;
    const msg =
      `At ${schoolName}, our educators partner closely with families to build strong academic foundations, curiosity, and respectful conduct across every grade. We welcome parents to connect with our campus office during school hours.`;
    if (supportsKey("message")) patch.message = msg;
    else if (supportsKey("quote")) patch.quote = msg;
    else patch.description = msg;
    return {
      patch,
      note: "Created editable leadership message draft. Personalize with your Principal's actual remarks.",
    };
  }

  if (componentKey.startsWith("admissions.") || componentKey === "admission-cta") {
    patch.heading = `Admissions Information — ${schoolName}`;
    const body =
      `Families interested in enrolling at ${schoolName} can review grade eligibility, prepare required verification documents, and schedule a guided campus visit (${hours}).`;
    if (supportsKey("body")) patch.body = body;
    else patch.description = body;
    return {
      patch,
      note: "Drafted accurate admissions overview without unverified seat or cutoff claims.",
    };
  }

  if (componentKey.startsWith("contact") || componentKey === "contact") {
    patch.heading = `Contact ${schoolName}`;
    patch.description = address
      ? `Visit the ${schoolName} campus reception at ${address} or reach our administration desk during ${hours}.`
      : `Connect with the ${schoolName} administration office during ${hours} for parent and admissions support.`;
    return {
      patch,
      note: "Updated contact introduction using your verified campus profile details.",
    };
  }

  if (componentKey.startsWith("about") || componentKey === "rich-text") {
    patch.heading = `About ${schoolName}`;
    const intro = `${schoolName} brings together dedicated educators, structured classrooms, and transparent parent communication powered by Arclivo School Cloud. ${tagline}.`;
    if (supportsKey("body")) patch.body = intro;
    else patch.description = intro;
    return {
      patch,
      note: "Drafted neutral school introduction ready for your team to customize.",
    };
  }

  // Generic safe enhancement for any heading + description section
  if (typeof currentProps.heading === "string" || !currentProps.heading) {
    patch.heading = currentProps.heading
      ? cleanText(String(currentProps.heading), 160)
      : `${schoolName} Overview`;
  }
  if (supportsKey("description")) {
    patch.description = `Official ${schoolName} updates and resources published by school administration.`;
  }
  return {
    patch,
    note: "Generated an editable draft from your verified school profile (review before publishing).",
  };
}
