import type {
  AdmissionApplicationStatus,
  CmsApprovalStatus,
  Phase17AdmissionHandoffRecord,
} from "../types";

const ALLOWED_VIDEO_HOSTS = new Set([
  "www.youtube.com",
  "youtube.com",
  "youtu.be",
  "www.youtube-nocookie.com",
  "vimeo.com",
  "player.vimeo.com",
]);

const SENSITIVE_FIELD_PATTERNS = [
  /aadhaa?r/i,
  /ssn/i,
  /social.?security/i,
  /passport/i,
  /national.?id/i,
  /pan.?number/i,
  /tax.?id/i,
  /bank.?account/i,
  /routing.?number/i,
  /ifsc/i,
  /credit.?card/i,
  /medical/i,
  /diagnosis/i,
  /religion/i,
  /caste/i,
];

const VALID_CMS_TRANSITIONS: Record<CmsApprovalStatus, readonly CmsApprovalStatus[]> = {
  DRAFT: ["IN_REVIEW", "APPROVED", "ARCHIVED"],
  IN_REVIEW: ["APPROVED", "CHANGES_REQUESTED", "DRAFT", "ARCHIVED"],
  CHANGES_REQUESTED: ["DRAFT", "IN_REVIEW", "ARCHIVED"],
  APPROVED: ["DRAFT", "ARCHIVED"],
  ARCHIVED: ["DRAFT"],
};

const VALID_APPLICATION_TRANSITIONS: Record<
  AdmissionApplicationStatus,
  readonly AdmissionApplicationStatus[]
> = {
  SUBMITTED: ["UNDER_REVIEW", "ADDITIONAL_INFORMATION_REQUIRED", "SHORTLISTED", "REJECTED", "WITHDRAWN", "ARCHIVED"],
  UNDER_REVIEW: ["ADDITIONAL_INFORMATION_REQUIRED", "SHORTLISTED", "ACCEPTED_FOR_NEXT_STEP", "REJECTED", "WITHDRAWN", "ARCHIVED"],
  ADDITIONAL_INFORMATION_REQUIRED: ["UNDER_REVIEW", "SHORTLISTED", "REJECTED", "WITHDRAWN", "ARCHIVED"],
  SHORTLISTED: ["ACCEPTED_FOR_NEXT_STEP", "REJECTED", "WITHDRAWN", "ARCHIVED"],
  ACCEPTED_FOR_NEXT_STEP: ["REJECTED", "WITHDRAWN", "ARCHIVED"],
  REJECTED: ["ARCHIVED"],
  WITHDRAWN: ["ARCHIVED"],
  ARCHIVED: [],
};

export function canTransitionCmsStatus(from: CmsApprovalStatus, to: CmsApprovalStatus): boolean {
  if (from === to) return true;
  return VALID_CMS_TRANSITIONS[from]?.includes(to) ?? false;
}

export function canUserReviewOrApproveRevision(params: {
  authorUserId?: string | null;
  reviewerUserId: string;
  hasApprovePermission: boolean;
  enforceSeparationOfDuties?: boolean;
}): { allowed: boolean; reason?: string } {
  if (!params.hasApprovePermission) {
    return { allowed: false, reason: "Missing school.cms.content.approve permission" };
  }
  const enforceSeparation = params.enforceSeparationOfDuties ?? true;
  if (enforceSeparation && params.authorUserId && params.authorUserId === params.reviewerUserId) {
    return {
      allowed: false,
      reason: "Separation-of-duties policy blocks self-approval of your own authored revision",
    };
  }
  return { allowed: true };
}

/** Approval grants eligibility for future website release snapshots; it does NOT make drafts live automatically. */
export function isContentEligibleForPublicSnapshot(entry: {
  status: CmsApprovalStatus;
  archivedAt?: Date | string | null;
}): boolean {
  return entry.status === "APPROVED" && !entry.archivedAt;
}

export function isValidAdmissionStatusTransition(
  from: AdmissionApplicationStatus,
  to: AdmissionApplicationStatus,
): boolean {
  if (from === to) return true;
  return VALID_APPLICATION_TRANSITIONS[from]?.includes(to) ?? false;
}

/**
 * Clean Phase 17 handoff envelope confirming Phase 14 intake never auto-enrolls students,
 * never creates logins, never assigns roll numbers, and never creates fee invoices.
 */
export function buildPhase17AdmissionHandoffPayload(input: {
  id: string;
  schoolId: string;
  branchId?: string | null;
  referenceNumber: string;
  academicSession: string;
  applyingClass: string;
  studentName: string;
  guardianName: string;
  guardianEmail?: string | null;
  guardianPhone: string;
  status: AdmissionApplicationStatus;
  formVersion: number;
}): Phase17AdmissionHandoffRecord {
  return {
    applicationId: input.id,
    schoolId: input.schoolId,
    branchId: input.branchId ?? null,
    referenceNumber: input.referenceNumber,
    academicSession: input.academicSession,
    applyingClass: input.applyingClass,
    studentName: input.studentName,
    guardianName: input.guardianName,
    guardianEmail: input.guardianEmail ?? null,
    guardianPhone: input.guardianPhone,
    status: input.status,
    formVersion: input.formVersion,
    enrollmentConverted: false,
    handoffReady: input.status === "ACCEPTED_FOR_NEXT_STEP",
  };
}

export function assertSafeAdmissionFormFields(fieldKeys: readonly string[]): {
  safe: boolean;
  blockedKeys: string[];
} {
  const blockedKeys = fieldKeys.filter((key) =>
    SENSITIVE_FIELD_PATTERNS.some((pattern) => pattern.test(key)),
  );
  return { safe: blockedKeys.length === 0, blockedKeys };
}

export function resolveAllowlistedVideoEmbed(rawUrl: string): {
  allowed: boolean;
  embedUrl?: string;
  provider?: "youtube" | "vimeo";
} {
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== "https:") return { allowed: false };
    const host = parsed.hostname.toLowerCase();
    if (!ALLOWED_VIDEO_HOSTS.has(host)) return { allowed: false };

    if (host.includes("youtu.be")) {
      const id = parsed.pathname.replace(/^\//, "").split("/")[0];
      if (!id || !/^[A-Za-z0-9_-]{6,20}$/.test(id)) return { allowed: false };
      return {
        allowed: true,
        provider: "youtube",
        embedUrl: `https://www.youtube-nocookie.com/embed/${id}`,
      };
    }

    if (host.includes("youtube")) {
      const id =
        parsed.searchParams.get("v") ??
        (parsed.pathname.startsWith("/embed/") ? parsed.pathname.slice(7).split("/")[0] : undefined);
      if (!id || !/^[A-Za-z0-9_-]{6,20}$/.test(id)) return { allowed: false };
      return {
        allowed: true,
        provider: "youtube",
        embedUrl: `https://www.youtube-nocookie.com/embed/${id}`,
      };
    }

    if (host.includes("vimeo.com")) {
      const id = parsed.pathname.split("/").filter(Boolean).pop();
      if (!id || !/^\d{4,16}$/.test(id)) return { allowed: false };
      return {
        allowed: true,
        provider: "vimeo",
        embedUrl: `https://player.vimeo.com/video/${id}`,
      };
    }

    return { allowed: false };
  } catch {
    return { allowed: false };
  }
}

/** Protects spreadsheet exports against CSV formula injection (CWE-1236). */
export function escapeCsvCell(value: string | number | boolean | null | undefined): string {
  const str = value === null || value === undefined ? "" : String(value);
  const formulaSafe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${formulaSafe.replaceAll('"', '""')}"`;
}

export function parseCsvRowsForImport(
  csvText: string,
  allowedHeaders: readonly string[],
  maxRows = 200,
): {
  headers: string[];
  rows: Array<Record<string, string>>;
  rejectedRows: Array<{ rowNumber: number; reason: string }>;
} {
  const lines = csvText
    .replace(/\r\n/g, "\n")
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
  if (lines.length < 2) {
    return { headers: [], rows: [], rejectedRows: [{ rowNumber: 1, reason: "CSV requires header row and at least one data row" }] };
  }

  const parseLine = (line: string) =>
    line.split(",").map((cell) => cell.trim().replace(/^"|"$/g, "").replaceAll('""', '"'));

  const headers = parseLine(lines[0]!).filter((h) => allowedHeaders.includes(h));
  const rawHeaders = parseLine(lines[0]!);
  const rows: Array<Record<string, string>> = [];
  const rejectedRows: Array<{ rowNumber: number; reason: string }> = [];

  for (let i = 1; i < Math.min(lines.length, maxRows + 1); i++) {
    const cells = parseLine(lines[i]!);
    if (cells.length !== rawHeaders.length) {
      rejectedRows.push({ rowNumber: i + 1, reason: "Column count mismatch" });
      continue;
    }
    const record: Record<string, string> = {};
    for (let c = 0; c < rawHeaders.length; c++) {
      const h = rawHeaders[c]!;
      if (allowedHeaders.includes(h)) {
        const val = cells[c] ?? "";
        if (/<script|javascript\s*:/i.test(val)) {
          rejectedRows.push({ rowNumber: i + 1, reason: `Unsafe markup rejected in column "${h}"` });
          break;
        }
        record[h] = val;
      }
    }
    if (Object.keys(record).length > 0) rows.push(record);
  }

  return { headers, rows, rejectedRows };
}
