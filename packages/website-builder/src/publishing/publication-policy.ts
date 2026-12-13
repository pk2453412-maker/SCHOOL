import { collectSnapshotMediaAssetIds } from "../media/media-resolver";
import { getWebsiteComponentDefinition } from "../registry/component-registry";
import { releaseSnapshotSchema, type ReleaseSnapshot } from "../schemas/page.schema";
import { auditThemeContrast, normalizeWebsiteTheme } from "../themes/theme-compiler";
import { runDeterministicSeoAudit } from "../seo/auditing";
import { type WebsiteRedirectRule } from "../seo/redirects";
import { isReservedPageSlug, normalizePageSlug } from "../utils/safety";

export const RELEASE_LIFECYCLE_STATUSES = [
  "DRAFT",
  "VALIDATING",
  "VALIDATION_FAILED",
  "PENDING_APPROVAL",
  "APPROVED",
  "SCHEDULED",
  "PUBLISHING",
  "PUBLISHED",
  "SUPERSEDED",
  "FAILED",
  "CANCELLED",
  "ARCHIVED",
] as const;

export type ReleaseLifecycleStatus = (typeof RELEASE_LIFECYCLE_STATUSES)[number];

const RELEASE_TRANSITIONS: Record<ReleaseLifecycleStatus, readonly ReleaseLifecycleStatus[]> = {
  DRAFT: ["VALIDATING", "VALIDATION_FAILED", "PENDING_APPROVAL", "APPROVED", "PUBLISHED", "CANCELLED", "ARCHIVED"],
  VALIDATING: ["VALIDATION_FAILED", "PENDING_APPROVAL", "APPROVED", "DRAFT", "FAILED"],
  VALIDATION_FAILED: ["DRAFT", "VALIDATING", "CANCELLED", "ARCHIVED"],
  PENDING_APPROVAL: ["APPROVED", "DRAFT", "VALIDATION_FAILED", "CANCELLED"],
  APPROVED: ["SCHEDULED", "PUBLISHING", "PUBLISHED", "DRAFT", "CANCELLED"],
  SCHEDULED: ["PUBLISHING", "PUBLISHED", "APPROVED", "CANCELLED", "FAILED"],
  PUBLISHING: ["PUBLISHED", "FAILED"],
  PUBLISHED: ["SUPERSEDED", "ARCHIVED"],
  SUPERSEDED: ["APPROVED", "PUBLISHED", "ARCHIVED"],
  FAILED: ["DRAFT", "VALIDATING", "APPROVED", "CANCELLED"],
  CANCELLED: ["DRAFT", "ARCHIVED"],
  ARCHIVED: ["DRAFT"],
};

export function canTransitionReleaseStatus(from: string, to: ReleaseLifecycleStatus): boolean {
  const f = from as ReleaseLifecycleStatus;
  if (f === to) return true;
  return RELEASE_TRANSITIONS[f]?.includes(to) ?? false;
}

export function formatReleaseVersionLabel(version: number): string {
  return `v${Math.max(1, Math.floor(version))}`;
}

/** Deterministic sorted-key canonical serialization for approval integrity verification. */
export function canonicalStringifySnapshot(value: unknown): string {
  if (value === null || typeof value !== "object") {
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    return `[${value.map((item) => canonicalStringifySnapshot(item)).join(",")}]`;
  }
  const obj = value as Record<string, unknown>;
  const keys = Object.keys(obj).sort();
  return `{${keys.map((k) => `${JSON.stringify(k)}:${canonicalStringifySnapshot(obj[k])}`).join(",")}}`;
}

export interface ValidationIssueItem {
  severity: "blocking" | "warning" | "info";
  category: "configuration" | "content" | "media" | "infrastructure" | "seo" | "security";
  code: string;
  pageSlug?: string;
  sectionId?: string;
  message: string;
  remediation: string;
  editorPath?: string;
}

export interface ReleaseValidationReport {
  valid: boolean;
  checkedAt: string;
  totalChecks: number;
  passedChecks: number;
  blockingErrors: ValidationIssueItem[];
  warnings: ValidationIssueItem[];
  info: ValidationIssueItem[];
  seoScore: number;
}

export interface MediaAssetValidationState {
  id: string;
  schoolId: string;
  isPublicActive: boolean;
  consentStatus: "NOT_REQUIRED" | "PENDING" | "VERIFIED" | "REVOKED";
  approvedForPublic: boolean;
}

export function validateReleaseCandidate(input: {
  snapshot: ReleaseSnapshot;
  expectedSchoolId: string;
  schoolStatus: string;
  subscriptionEligible: boolean;
  primaryHostname: string | null;
  mediaStates: ReadonlyMap<string, MediaAssetValidationState>;
  redirects?: readonly WebsiteRedirectRule[];
  entitledPremiumComponents?: boolean;
  unapprovedCmsReferences?: readonly string[];
}): ReleaseValidationReport {
  const blockingErrors: ValidationIssueItem[] = [];
  const warnings: ValidationIssueItem[] = [];
  const info: ValidationIssueItem[] = [];
  let passedChecks = 0;
  let totalChecks = 0;

  // 1. Infrastructure & School Operational Policy
  totalChecks += 1;
  if (input.schoolStatus === "SUSPENDED") {
    blockingErrors.push({
      severity: "blocking",
      category: "infrastructure",
      code: "SCHOOL_SUSPENDED",
      message: "School account is suspended and cannot publish a website.",
      remediation: "Restore school active operational status before publishing.",
    });
  } else {
    passedChecks += 1;
  }

  totalChecks += 1;
  if (!input.subscriptionEligible) {
    blockingErrors.push({
      severity: "blocking",
      category: "infrastructure",
      code: "SUBSCRIPTION_INELIGIBLE",
      message: "Active website builder subscription is required before publication.",
      remediation: "Verify billing subscription status or entitlement override.",
    });
  } else {
    passedChecks += 1;
  }

  totalChecks += 1;
  if (!input.primaryHostname) {
    warnings.push({
      severity: "warning",
      category: "infrastructure",
      code: "MISSING_PRIMARY_DOMAIN",
      message: "No verified active domain is attached; public delivery waits until domain activation.",
      remediation: "Attach and verify a primary school subdomain or custom domain.",
    });
  } else {
    passedChecks += 1;
  }

  // 2. Snapshot Schema Integrity
  totalChecks += 1;
  const parsedSnapshot = releaseSnapshotSchema.safeParse(input.snapshot);
  if (!parsedSnapshot.success) {
    blockingErrors.push({
      severity: "blocking",
      category: "configuration",
      code: "INVALID_SNAPSHOT_SCHEMA",
      message: "Candidate snapshot failed schema validation.",
      remediation: "Review theme, header, footer, or page structures in the builder.",
    });
  } else {
    passedChecks += 1;
  }

  // 3. Page Slugs, Duplicates & Component Registry Validation
  const seenSlugs = new Set<string>();
  for (const page of input.snapshot.pages) {
    totalChecks += 1;
    const norm = normalizePageSlug(page.slug);
    if (!norm.valid || (norm.slug && isReservedPageSlug(norm.slug))) {
      blockingErrors.push({
        severity: "blocking",
        category: "security",
        code: "RESERVED_OR_INVALID_SLUG",
        pageSlug: page.slug,
        message: `Page slug "${page.slug}" uses a reserved or invalid path.`,
        remediation: "Rename the page slug to a safe public path.",
        editorPath: `/pages`,
      });
    } else if (seenSlugs.has(norm.slug)) {
      blockingErrors.push({
        severity: "blocking",
        category: "configuration",
        code: "DUPLICATE_PAGE_SLUG",
        pageSlug: page.slug,
        message: `Duplicate page slug "/${norm.slug}" detected.`,
        remediation: "Assign distinct slugs to every published page.",
        editorPath: `/pages`,
      });
    } else {
      seenSlugs.add(norm.slug);
      passedChecks += 1;
    }

    for (const sec of page.content.sections) {
      if (sec.enabled === false) continue;
      totalChecks += 1;
      const key = sec.component ?? sec.componentId ?? "";
      const def = getWebsiteComponentDefinition(key);
      if (!def) {
        blockingErrors.push({
          severity: "blocking",
          category: "configuration",
          code: "UNREGISTERED_COMPONENT",
          pageSlug: page.slug || "/",
          sectionId: sec.id,
          message: `Component "${key}" is not registered.`,
          remediation: "Replace unsupported component with a registered variant.",
        });
      } else {
        if (def.isPremium && input.entitledPremiumComponents === false) {
          blockingErrors.push({
            severity: "blocking",
            category: "infrastructure",
            code: "COMPONENT_NOT_ENTITLED",
            pageSlug: page.slug || "/",
            sectionId: sec.id,
            message: `Premium component "${def.displayName}" exceeds current subscription entitlements.`,
            remediation: "Remove the premium component or upgrade plan.",
          });
        } else {
          const propParse = def.configSchema.safeParse(sec.props ?? sec.config ?? {});
          if (!propParse.success) {
            blockingErrors.push({
              severity: "blocking",
              category: "configuration",
              code: "INVALID_SECTION_CONFIG",
              pageSlug: page.slug || "/",
              sectionId: sec.id,
              message: `Section "${def.displayName}" configuration failed schema validation.`,
              remediation: "Open Visual Builder inspector and repair required fields.",
            });
          } else {
            passedChecks += 1;
          }
        }
      }
    }
  }

  // 4. Content & Consent Approvals
  if (input.unapprovedCmsReferences && input.unapprovedCmsReferences.length > 0) {
    totalChecks += 1;
    blockingErrors.push({
      severity: "blocking",
      category: "content",
      code: "UNAPPROVED_CMS_CONTENT",
      message: `Unapproved CMS items referenced: ${input.unapprovedCmsReferences.slice(0, 5).join(", ")}.`,
      remediation: "Approve referenced drafts in CMS Approvals before publishing.",
    });
  } else {
    totalChecks += 1;
    passedChecks += 1;
  }

  // 5. Media Ownership, Readiness & Revoked Consent
  const referencedMediaIds = collectSnapshotMediaAssetIds({
    logoAssetId: input.snapshot.school?.logoAssetId ?? null,
    faviconAssetId: input.snapshot.school?.faviconAssetId ?? null,
    headerLogoAssetId: input.snapshot.header.config.logoAssetId ?? null,
    pages: input.snapshot.pages,
  });

  for (const assetId of referencedMediaIds) {
    totalChecks += 1;
    const state = input.mediaStates.get(assetId);
    if (!state || state.schoolId !== input.expectedSchoolId || !state.isPublicActive) {
      blockingErrors.push({
        severity: "blocking",
        category: "media",
        code: "MEDIA_MISSING_OR_WRONG_TENANT",
        message: `Referenced asset ${assetId} is missing, private, or does not belong to this school.`,
        remediation: "Replace with an approved school website asset.",
        editorPath: "/media",
      });
    } else if (state.consentStatus === "REVOKED" || !state.approvedForPublic) {
      blockingErrors.push({
        severity: "blocking",
        category: "security",
        code: "MEDIA_CONSENT_REVOKED_OR_UNAPPROVED",
        message: `Asset ${assetId} lacks public approval or has revoked consent.`,
        remediation: "Remove revoked image or obtain verified publication consent.",
        editorPath: "/cms/media-consents",
      });
    } else {
      passedChecks += 1;
    }
  }

  // 6. Theme Accessibility Contrast & SEO Audit
  const contrastReport = auditThemeContrast(normalizeWebsiteTheme(input.snapshot.theme));
  totalChecks += 1;
  if (!contrastReport.passed) {
    warnings.push({
      severity: "warning",
      category: "seo",
      code: "LOW_THEME_CONTRAST",
      message: `Theme contrast warnings detected (${contrastReport.issues.length} issue(s)).`,
      remediation: "Adjust theme foreground/background colors in Appearance settings.",
      editorPath: "/appearance",
    });
  } else {
    passedChecks += 1;
  }

  const seoReport = runDeterministicSeoAudit({
    snapshot: input.snapshot,
    canonicalHostname: input.primaryHostname,
    websitePublished: true,
    redirects: input.redirects,
  });

  for (const finding of seoReport.findings) {
    totalChecks += 1;
    if (finding.severity === "blocking") {
      blockingErrors.push({
        severity: "blocking",
        category: "seo",
        code: finding.code,
        pageSlug: finding.pageSlug,
        message: finding.message,
        remediation: finding.remediation,
      });
    } else if (finding.severity === "warning") {
      warnings.push({
        severity: "warning",
        category: "seo",
        code: finding.code,
        pageSlug: finding.pageSlug,
        message: finding.message,
        remediation: finding.remediation,
      });
    } else {
      info.push({
        severity: "info",
        category: "seo",
        code: finding.code,
        pageSlug: finding.pageSlug,
        message: finding.message,
        remediation: finding.remediation,
      });
    }
  }

  return {
    valid: blockingErrors.length === 0,
    checkedAt: new Date().toISOString(),
    totalChecks,
    passedChecks,
    blockingErrors,
    warnings,
    info,
    seoScore: seoReport.score,
  };
}

export function isApprovalValidForRelease(params: {
  approvalStatus: string;
  approvedHash: string;
  candidateValidationHash: string | null | undefined;
  submittedByUserId: string;
  approvedByUserId: string;
  requireSeparationOfDuties?: boolean;
}): { valid: boolean; reason?: string } {
  if (params.approvalStatus !== "APPROVED") {
    return { valid: false, reason: "Candidate release does not hold APPROVED state." };
  }
  if (!params.candidateValidationHash || params.approvedHash !== params.candidateValidationHash) {
    return { valid: false, reason: "Draft configuration changed after approval; renewed approval is required." };
  }
  if (params.requireSeparationOfDuties && params.submittedByUserId === params.approvedByUserId) {
    return { valid: false, reason: "Separation of duties blocks self-approval of submitted website release." };
  }
  return { valid: true };
}

export interface ReleaseComparisonDiff {
  addedPages: string[];
  removedPages: string[];
  changedPages: Array<{
    slug: string;
    title: string;
    addedSections: string[];
    removedSections: string[];
    reordered: boolean;
    seoChanged: boolean;
    cmsBindingsChanged: boolean;
  }>;
  themeChanged: boolean;
  headerChanged: boolean;
  footerChanged: boolean;
  navigationChanged: boolean;
  mediaAdded: string[];
  mediaRemoved: string[];
}

export function compareWebsiteReleases(
  previousSnapshot: ReleaseSnapshot,
  candidateSnapshot: ReleaseSnapshot,
): ReleaseComparisonDiff {
  const prevBySlug = new Map(previousSnapshot.pages.map((p) => [p.slug || "/", p]));
  const nextBySlug = new Map(candidateSnapshot.pages.map((p) => [p.slug || "/", p]));

  const addedPages = [...nextBySlug.keys()].filter((slug) => !prevBySlug.has(slug));
  const removedPages = [...prevBySlug.keys()].filter((slug) => !nextBySlug.has(slug));
  const changedPages: ReleaseComparisonDiff["changedPages"] = [];

  for (const [slug, nextPage] of nextBySlug.entries()) {
    const prevPage = prevBySlug.get(slug);
    if (!prevPage) continue;

    const prevSecIds = prevPage.content.sections.map((s) => s.id);
    const nextSecIds = nextPage.content.sections.map((s) => s.id);
    const prevSet = new Set(prevSecIds);
    const nextSet = new Set(nextSecIds);

    const addedSections = nextSecIds.filter((id) => !prevSet.has(id));
    const removedSections = prevSecIds.filter((id) => !nextSet.has(id));
    const sharedPrev = prevSecIds.filter((id) => nextSet.has(id));
    const sharedNext = nextSecIds.filter((id) => prevSet.has(id));
    const reordered = JSON.stringify(sharedPrev) !== JSON.stringify(sharedNext);

    const seoChanged =
      (prevPage.seoTitle ?? "") !== (nextPage.seoTitle ?? "") ||
      (prevPage.seoDescription ?? "") !== (nextPage.seoDescription ?? "") ||
      (prevPage.seoImageAssetId ?? "") !== (nextPage.seoImageAssetId ?? "");

    const prevCms = canonicalStringifySnapshot(prevPage.content.sections.map((s) => s.dataSource ?? null));
    const nextCms = canonicalStringifySnapshot(nextPage.content.sections.map((s) => s.dataSource ?? null));
    const cmsBindingsChanged = prevCms !== nextCms;

    const contentModified =
      canonicalStringifySnapshot(prevPage.content.sections) !== canonicalStringifySnapshot(nextPage.content.sections);

    if (addedSections.length || removedSections.length || reordered || seoChanged || cmsBindingsChanged || contentModified) {
      changedPages.push({
        slug,
        title: nextPage.title,
        addedSections,
        removedSections,
        reordered,
        seoChanged,
        cmsBindingsChanged,
      });
    }
  }

  const prevMedia = new Set(
    collectSnapshotMediaAssetIds({
      logoAssetId: previousSnapshot.school?.logoAssetId ?? null,
      faviconAssetId: previousSnapshot.school?.faviconAssetId ?? null,
      headerLogoAssetId: previousSnapshot.header.config.logoAssetId ?? null,
      pages: previousSnapshot.pages,
    }),
  );
  const nextMedia = new Set(
    collectSnapshotMediaAssetIds({
      logoAssetId: candidateSnapshot.school?.logoAssetId ?? null,
      faviconAssetId: candidateSnapshot.school?.faviconAssetId ?? null,
      headerLogoAssetId: candidateSnapshot.header.config.logoAssetId ?? null,
      pages: candidateSnapshot.pages,
    }),
  );

  return {
    addedPages,
    removedPages,
    changedPages,
    themeChanged: canonicalStringifySnapshot(previousSnapshot.theme) !== canonicalStringifySnapshot(candidateSnapshot.theme),
    headerChanged: canonicalStringifySnapshot(previousSnapshot.header) !== canonicalStringifySnapshot(candidateSnapshot.header),
    footerChanged: canonicalStringifySnapshot(previousSnapshot.footer) !== canonicalStringifySnapshot(candidateSnapshot.footer),
    navigationChanged:
      canonicalStringifySnapshot(previousSnapshot.navigation) !== canonicalStringifySnapshot(candidateSnapshot.navigation),
    mediaAdded: [...nextMedia].filter((id) => !prevMedia.has(id)),
    mediaRemoved: [...prevMedia].filter((id) => !nextMedia.has(id)),
  };
}

export function evaluateRollbackEligibility(input: {
  targetReleaseVersion: number;
  targetSnapshot: ReleaseSnapshot;
  expectedSchoolId: string;
  mediaStates: ReadonlyMap<string, MediaAssetValidationState>;
  currentActiveReleaseId: string | null;
  targetReleaseId: string;
}): { eligible: boolean; reasons: string[] } {
  const reasons: string[] = [];
  if (input.currentActiveReleaseId === input.targetReleaseId) {
    reasons.push("Selected release is already active.");
  }

  const parsed = releaseSnapshotSchema.safeParse(input.targetSnapshot);
  if (!parsed.success) {
    reasons.push("Historical release snapshot fails current structural schema verification.");
  }

  for (const page of input.targetSnapshot.pages) {
    for (const sec of page.content.sections) {
      const key = sec.component ?? sec.componentId ?? "";
      if (!getWebsiteComponentDefinition(key)) {
        reasons.push(`Component "${key}" from v${input.targetReleaseVersion} is no longer supported.`);
      }
    }
  }

  const assetIds = collectSnapshotMediaAssetIds({
    logoAssetId: input.targetSnapshot.school?.logoAssetId ?? null,
    faviconAssetId: input.targetSnapshot.school?.faviconAssetId ?? null,
    headerLogoAssetId: input.targetSnapshot.header.config.logoAssetId ?? null,
    pages: input.targetSnapshot.pages,
  });

  for (const assetId of assetIds) {
    const state = input.mediaStates.get(assetId);
    if (!state || state.schoolId !== input.expectedSchoolId || !state.isPublicActive) {
      reasons.push(`Media asset ${assetId} referenced by v${input.targetReleaseVersion} is missing or deleted.`);
    } else if (state.consentStatus === "REVOKED" || !state.approvedForPublic) {
      reasons.push(
        `Publication consent for asset ${assetId} has been revoked; historical release v${input.targetReleaseVersion} cannot restore revoked media.`,
      );
    }
  }

  return { eligible: reasons.length === 0, reasons };
}
