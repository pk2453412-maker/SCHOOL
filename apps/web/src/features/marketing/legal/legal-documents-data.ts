export interface LegalDocumentDefinition {
  type: "PRIVACY" | "TERMS" | "DATA_PROTECTION" | "REFUND_POLICY";
  route: string;
  title: string;
  versionLabel: string;
  approvalStatus: "DRAFT_PENDING_REVIEW" | "REVIEW_REQUIRED";
  lastUpdated: string;
  reviewNotice: string;
  summary: string;
  sections: readonly {
    id: string;
    heading: string;
    body: readonly string[];
  }[];
}

export const legalDocumentsCatalog: Record<LegalDocumentDefinition["type"], LegalDocumentDefinition> = {
  PRIVACY: {
    type: "PRIVACY",
    route: "/privacy",
    title: "Privacy & Child Safeguarding Policy",
    versionLabel: "v1.0-draft-review",
    approvalStatus: "DRAFT_PENDING_REVIEW",
    lastUpdated: "2026-12-14",
    reviewNotice:
      "Institutional Review Notice: This document outlines technical platform data flows and safeguarding safeguards prepared for authorized legal and business sign-off prior to commercial launch. It does not constitute statutory legal certification.",
    summary:
      "Data controller/fiduciary separation, consultation form handling, guardian verification invariants, and student data protection architecture.",
    sections: [
      {
        id: "roles",
        heading: "1. Institutional Controller & Technology Processor Roles",
        body: [
          "Participating educational institutions act as the data fiduciary/controller governing student, guardian, faculty, academic, and financial records entered into their campus workspace.",
          "Arclivo operates as a tenant-isolated technology platform processing records strictly under configured school authorization rules and platform service terms.",
        ],
      },
      {
        id: "marketing-vs-school",
        heading: "2. Marketing Inquiry Data vs Student Records",
        body: [
          "Public marketing forms (`/book-demo` and `/contact`) collect institutional business contact details solely to coordinate product consultations or reply to institutional inquiries.",
          "Public consultation forms never collect student personal records, academic scores, or guardian documents, and promotional updates require a separate optional opt-in choice.",
        ],
      },
      {
        id: "safeguarding",
        heading: "3. Children’s Privacy & Verified Guardianship",
        body: [
          "Student profiles are never published in public directories on school websites or marketing domains. Student accounts are school-provisioned without unrestricted minor self-registration.",
          "Parent portal and mobile access depend exclusively on school-verified guardian links—never inferred from matching surnames or contact numbers.",
          "No third-party behavioral advertising trackers or continuous student device location tracking are bundled inside Arclivo applications.",
        ],
      },
      {
        id: "retention-rights",
        heading: "4. Storage Protection, Access Controls & Inquiries",
        body: [
          "Private academic files, receipts, and personnel records are isolated in authenticated storage distinct from public school website media.",
          "School leaders administer record corrections and account access within their tenant portal. Institutional privacy inquiries may be submitted via `/contact` pending publication of verified grievance officer contact details prior to commercial launch.",
        ],
      },
    ],
  },
  TERMS: {
    type: "TERMS",
    route: "/terms",
    title: "Platform Terms of Service",
    versionLabel: "v1.0-draft-review",
    approvalStatus: "DRAFT_PENDING_REVIEW",
    lastUpdated: "2026-12-14",
    reviewNotice:
      "Commercial & Legal Review Notice: These Platform Terms reflect implemented operational boundaries and are staged pending authorized legal counsel finalization regarding jurisdiction and commercial schedules.",
    summary:
      "Authorized institutional usage, credential responsibility, financial record integrity, and intellectual property boundaries.",
    sections: [
      {
        id: "authorized-access",
        heading: "1. Authorized Institutional Access & Security",
        body: [
          "Access to Arclivo workspaces is restricted to provisioned school leaders, staff, faculty, students, and verified guardians holding valid memberships.",
          "Client-side route modifications do not grant permissions; every workspace mutation is verified on the backend against role grants, branch scope, and session expiry.",
        ],
      },
      {
        id: "financial-records",
        heading: "2. Financial & Academic Record Integrity",
        body: [
          "Tuition receipts issue exclusively after verified gateway or accounts settlement confirmation paired with double-entry ledger posting.",
          "Historical examination approvals, closed academic sessions, and audited journals cannot be silently erased outside audited institutional correction processes.",
        ],
      },
      {
        id: "content-websites",
        heading: "3. School Websites, Mobile Assets & Acceptable Use",
        body: [
          "Schools remain responsible for all content published onto custom school domains, downloadable circulars, and branding marks uploaded into website or mobile studios.",
          "Attempts to probe cross-tenant boundaries, upload unsafe executable payloads, or automate unauthorized scraping are strictly prohibited.",
        ],
      },
    ],
  },
  DATA_PROTECTION: {
    type: "DATA_PROTECTION",
    route: "/data-protection",
    title: "Data Protection & Architecture Practices",
    versionLabel: "v1.0-draft-review",
    approvalStatus: "REVIEW_REQUIRED",
    lastUpdated: "2026-12-14",
    reviewNotice:
      "Technical Accuracy Statement: Describes implemented software isolation mechanisms alongside operational prerequisites required during live infrastructure commissioning.",
    summary:
      "How Arclivo scopes tenant queries with Row-Level Security, isolates private files, governs retention, and separates administrative access.",
    sections: [
      {
        id: "isolation",
        heading: "1. School-Scoped Database Execution",
        body: [
          "Tenant operational requests wrap PostgreSQL queries inside transaction-local context boundaries paired with composite `[id, schoolId]` relationships and Row-Level Security policies.",
          "Live runtime verification of RLS policies with restricted non-superuser PostgreSQL credentials is a mandatory release gate on any staging or production database host.",
        ],
      },
      {
        id: "files",
        heading: "2. Private File Handling & Public Asset Separation",
        body: [
          "Public campus imagery resides strictly inside explicit public website buckets, separate from confidential student PDFs, medical notes, payslips, and signing configurations.",
          "Downloads verify tenant ownership and session identity before streaming bytes directly from persistent storage.",
        ],
      },
      {
        id: "retention-backup",
        heading: "3. Retention, Exports & Backup Verification Status",
        body: [
          "Authorized school operators generate formula-escaped tabular exports cleanly inside scoped permissions across attendance, finance, and student registers.",
          "Retention durations follow institutional academic mandates and pending commercial terms. Encrypted offsite backup restoration drills and automated disposal schedules must be commissioned on the target production Linux VPS prior to live customer onboarding.",
        ],
      },
      {
        id: "correction-termination",
        heading: "4. Record Correction, Access Rights & Account Termination",
        body: [
          "Guardians and staff submit factual identity or enrollment corrections through their institution administrator inside the school portal; audited fee journals preserve immutable adjustment logs instead of silent erasure.",
          "Upon school account closure or membership revocation, active authentication sessions terminate immediately and tenant export packages are coordinated with authorized institutional leadership under formal offboarding review.",
        ],
      },
    ],
  },
  REFUND_POLICY: {
    type: "REFUND_POLICY",
    route: "/refund-policy",
    title: "Subscription Cancellation & Refund Policy",
    versionLabel: "v1.0-draft-pending-approval",
    approvalStatus: "DRAFT_PENDING_REVIEW",
    lastUpdated: "2026-12-14",
    reviewNotice:
      "Commercial Approval Dependency: Exact subscription refund windows, setup fee classifications, and cancellation cutoffs remain draft policy framework items pending finalized commercial launch approval.",
    summary:
      "Commercial separation between school tuition payments and SaaS billing, duplicate payment resolution, and pending commercial terms.",
    sections: [
      {
        id: "billing-separation",
        heading: "1. Separation From Family Tuition Payments",
        body: [
          "Subscription billing between Arclivo School Cloud and a school is strictly separate from tuition fee payments collected by a school from parents and students.",
          "Tuition fee refunds are governed solely by the participating school’s own published fee refund policy and processed inside school accounting approval workflows.",
        ],
      },
      {
        id: "subscription-billing",
        heading: "2. SaaS Subscription & Service Fee Structure",
        body: [
          "Recurring software subscriptions track agreed billing cycles under verified `SchoolSubscription` contracts, while optional migration, website onboarding, or custom build configurations are itemized separately.",
          "Specific refundable trial windows or cancellation notice periods are defined per approved commercial order and awaiting standardized publication review prior to open self-serve checkout.",
        ],
      },
      {
        id: "duplicate-settlements",
        heading: "3. Duplicate Settlement Resolution",
        body: [
          "Duplicate gateway charge callbacks are guarded via backend idempotency checks; any verified duplicate settlement identified through reconciliation is eligible for audited credit adjustment or refund review.",
          "Institutions may raise billing questions directly through Platform Support or `/contact`.",
        ],
      },
    ],
  },
};
