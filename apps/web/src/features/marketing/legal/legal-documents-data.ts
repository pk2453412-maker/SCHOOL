export interface LegalDocumentDefinition {
  type:
    | "PRIVACY"
    | "TERMS"
    | "DATA_PROTECTION"
    | "REFUND_POLICY"
    | "CANCELLATION_POLICY"
    | "COOKIE_POLICY"
    | "ACCEPTABLE_USE";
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
  CANCELLATION_POLICY: {
    type: "CANCELLATION_POLICY",
    route: "/cancellation-policy",
    title: "Subscription Cancellation Policy",
    versionLabel: "Draft Framework v1.0",
    approvalStatus: "DRAFT_PENDING_REVIEW",
    lastUpdated: "Pending legal review",
    reviewNotice:
      "Commercial Policy Draft: Specific notice periods, academic-year lock-in terms, and final cancellation procedures remain subject to an institution's executed subscription agreement until countersigned.",
    summary:
      "How schools request subscription non-renewal, pause, or cancellation, and how institutional data export is coordinated prior to tenant archival.",
    sections: [
      {
        id: "cancellation-requests",
        heading: "1. Initiating Non-Renewal or Cancellation",
        body: [
          "Authorized school owners or institutional administrators may initiate a non-renewal or cancellation inquiry prior to the upcoming billing cycle through authenticated Platform Support or `/contact`.",
          "Because Arclivo School Cloud operates across academic terms, billing frequency commitments (monthly, quarterly, half-yearly, or annual) follow the active subscription order.",
        ],
      },
      {
        id: "effect-on-access",
        heading: "2. Service Continuity & Data Export Window",
        body: [
          "Following confirmed cancellation or non-renewal, schools retain scheduled access through the conclusion of the settled billing interval unless an immediate closure is mutually instructed.",
          "Authorized administrators should coordinate export of student rosters, attendance registers, fee ledgers, and academic records before tenant deactivation begins.",
        ],
      },
      {
        id: "related-settlements",
        heading: "3. Unsettled Invoices & Refund Eligibility",
        body: [
          "Any verified overpayments or duplicate settlement callbacks remain governed by the Refund Policy (`/refund-policy`). Pending usage fees accrued before the cancellation effective date remain settleable per agreement.",
        ],
      },
    ],
  },
  COOKIE_POLICY: {
    type: "COOKIE_POLICY",
    route: "/cookie-policy",
    title: "Cookie & Local Storage Policy",
    versionLabel: "Technical Baseline v1.0",
    approvalStatus: "REVIEW_REQUIRED",
    lastUpdated: "Pending legal review",
    reviewNotice:
      "Technical Disclosure Draft: Describes verified cookies and browser storage used across public marketing pages and authenticated application portals.",
    summary:
      "How Arclivo School Cloud distinguishes public marketing browsing from strictly necessary authentication and tenant-routing storage inside school workspaces.",
    sections: [
      {
        id: "public-marketing-pages",
        heading: "1. Public Marketing Pages",
        body: [
          "Public marketing routes do not load third-party advertising networks, behavioral retargeting pixels, or cross-site ad cookies.",
          "Optional referral attribution parameters passed through `/book-demo`, `/request-quote`, `/request-callback`, or `/contact` (?ref=) are processed only within form state when voluntarily submitted.",
        ],
      },
      {
        id: "strictly-necessary-auth",
        heading: "2. Strictly Necessary Authentication & Portal Storage",
        body: [
          "When users sign in to an authenticated school portal, platform portal, or sales partner console via `/login`, the platform issues session tokens strictly necessary to authenticate identity, enforce school-scoped access, and prevent cross-site request forgery.",
          "Installed PWAs cache permitted static shell assets locally via service workers to maintain fast launch behavior for authorized school users.",
        ],
      },
      {
        id: "browser-controls",
        heading: "3. Managing Browser Cookies",
        body: [
          "Visitors can clear or block cookies through standard browser settings at any time; blocking strictly necessary authentication cookies will prevent sign-in to protected school and partner portals.",
        ],
      },
    ],
  },
  ACCEPTABLE_USE: {
    type: "ACCEPTABLE_USE",
    route: "/acceptable-use",
    title: "Acceptable Use Policy",
    versionLabel: "Platform Standard v1.0",
    approvalStatus: "REVIEW_REQUIRED",
    lastUpdated: "Pending legal review",
    reviewNotice:
      "Governance Policy Draft: Operational acceptable-use standards are aligned with backend rate limiting, tenant isolation, and messaging consent enforcement pending formal legal sign-off.",
    summary:
      "Permitted institutional usage boundaries covering lawful student data handling, authenticated portal conduct, communication rules, and platform security integrity.",
    sections: [
      {
        id: "authorized-institutional-use",
        heading: "1. Authorized Educational Operations",
        body: [
          "Institutions, employees, parents, students, and authorized partners may use Arclivo School Cloud solely for legitimate educational administration, academic delivery, school communication, and institutional website operations.",
          "Schools remain responsible for verifying that uploaded student records, guardian contacts, notices, and media assets comply with applicable educational regulations and institutional permissions.",
        ],
      },
      {
        id: "prohibited-conduct",
        heading: "2. Prohibited Technical & Communication Conduct",
        body: [
          "Users must not attempt to bypass PostgreSQL Row-Level Security tenant isolation, probe internal endpoints, share portal credentials, automate bulk scraping of directory records, or transmit abusive or unsolicited promotional broadcasts.",
          "Public enquiry endpoints are protected by rate limits, validation guards, and honeypot verification; abusive submission scripts may be automatically blocked.",
        ],
      },
      {
        id: "enforcement-reporting",
        heading: "3. Security Reporting & Review",
        body: [
          "Suspected credential compromise, unauthorized access attempts, or abusive content should be reported promptly via `/contact` or authenticated school administration channels for investigation.",
        ],
      },
    ],
  },
};
