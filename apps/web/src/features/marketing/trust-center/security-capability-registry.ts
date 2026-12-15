export type SecurityCapabilityStatus =
  | "IMPLEMENTED"
  | "VERIFIED"
  | "PARTIALLY_IMPLEMENTED"
  | "PLANNED"
  | "NOT_VERIFIED"
  | "NOT_APPLICABLE";

export interface SecurityCapabilityRecord {
  id: string;
  code: string;
  capability: string;
  publicDescription: string;
  status: SecurityCapabilityStatus;
  verificationEvidence: string;
  lastReviewed: string;
  publicVisible: true;
  ownerRole: string;
}

export const SECURITY_CAPABILITY_REGISTRY: readonly SecurityCapabilityRecord[] = [
  {
    id: "rls-tenant-isolation",
    code: "SEC-01",
    capability: "Multi-Tenant PostgreSQL Row-Level Security",
    publicDescription:
      "Tenant operational tables bind row visibility to transaction-local institution settings under non-superuser PostgreSQL runtime roles.",
    status: "VERIFIED",
    verificationEvidence:
      "Verified in dedicated migration/RLS repository test suites (apps/web & packages/database) against isolated PostgreSQL 17 schemas.",
    lastReviewed: "2026-12-15",
    publicVisible: true,
    ownerRole: "Platform Architecture",
  },
  {
    id: "auth-session-mfa",
    code: "SEC-02",
    capability: "Session Governance, Role Scoping & Recovery Boundaries",
    publicDescription:
      "School memberships stay separated from platform admin operations with server-side session checks, password policy validation, and two-factor support where configured.",
    status: "IMPLEMENTED",
    verificationEvidence:
      "Enforced via @arclivo/auth & @arclivo/permissions guards across web routes and API endpoints; enterprise SAML SSO is not claimed.",
    lastReviewed: "2026-12-15",
    publicVisible: true,
    ownerRole: "Authentication Engineering",
  },
  {
    id: "rbac-mutations",
    code: "SEC-03",
    capability: "Server-Verified RBAC & Teacher Class Scopes",
    publicDescription:
      "Every API mutation verifies role permissions, branch access, teacher class allocation, and verified guardian-child links independently of browser UI.",
    status: "VERIFIED",
    verificationEvidence:
      "Verified across role-boundary unit/security tests (teacher, student, parent, accountant, employee, platform staff).",
    lastReviewed: "2026-12-15",
    publicVisible: true,
    ownerRole: "Authorization Layer",
  },
  {
    id: "private-storage",
    code: "SEC-04",
    capability: "Private Student Document Vault vs Public Website Media",
    publicDescription:
      "Student records, fee receipts, employee payslips, and learning PDFs remain isolated behind authenticated permission checks separate from public site media.",
    status: "IMPLEMENTED",
    verificationEvidence:
      "Implemented in @arclivo/storage + authenticated document download handlers; staging VPS mount verification required per deployment.",
    lastReviewed: "2026-12-15",
    publicVisible: true,
    ownerRole: "Storage Engineering",
  },
  {
    id: "ssrf-public-tools",
    code: "SEC-05",
    capability: "SSRF Defense on Public Website Audits & Fetches",
    publicDescription:
      "Public website hygiene checks validate protocols, reject loopback/private/link-local/IMDS IPv4 and IPv6 addresses, check resolved DNS records, and revalidate redirects.",
    status: "VERIFIED",
    verificationEvidence:
      "Verified via apps/web/src/server/marketing/website-audit.service.test.ts against SSRF vectors and redirect chains.",
    lastReviewed: "2026-12-15",
    publicVisible: true,
    ownerRole: "Public Web Engineering",
  },
  {
    id: "mobile-apk-pwa",
    code: "SEC-06",
    capability: "Android Signed APK & Safari iPhone PWA Boundaries",
    publicDescription:
      "School branding uses per-tenant Android package identities and Safari PWA manifests; production APK signing keys stay separated inside build environments.",
    status: "PARTIALLY_IMPLEMENTED",
    verificationEvidence:
      "White-label branding & manifest engines passed monorepo unit tests; dedicated Android build host signing remains pending commissioning.",
    lastReviewed: "2026-12-15",
    publicVisible: true,
    ownerRole: "Mobile Distribution",
  },
  {
    id: "encrypted-backups",
    code: "SEC-07",
    capability: "Encrypted Backup & Restore Verification Pipeline",
    publicDescription:
      "VPS backup scripts (`scripts/backup-vps.sh`) and manifest freshness checks (`evaluateBackupFreshness`) track database dumps and storage snapshots.",
    status: "PARTIALLY_IMPLEMENTED",
    verificationEvidence:
      "Manifest evaluator tested cleanly; scheduled daily restoration verification requires live production VPS disk & systemd commissioning.",
    lastReviewed: "2026-12-15",
    publicVisible: true,
    ownerRole: "Platform Reliability",
  },
  {
    id: "external-status-probe",
    code: "SEC-08",
    capability: "Independent Off-VPS Availability Monitoring",
    publicDescription:
      "In-app runtime checks probe local PostgreSQL/Redis connectivity; independent off-host synthetic availability monitoring requires external probe commissioning.",
    status: "NOT_VERIFIED",
    verificationEvidence:
      "Local process checks never assert public Internet reachability when isolated monitoring collectors are not configured.",
    lastReviewed: "2026-12-15",
    publicVisible: true,
    ownerRole: "Platform Reliability",
  },
  {
    id: "third-party-certifications",
    code: "SEC-09",
    capability: "SOC 2 Type II / ISO 27001 / Government Certifications",
    publicDescription:
      "Arclivo School Cloud holds zero unverified third-party audit badges and explicitly prohibits claiming unobtained certifications.",
    status: "NOT_APPLICABLE",
    verificationEvidence:
      "Strict compliance honesty policy enforced across all public documentation and interfaces.",
    lastReviewed: "2026-12-15",
    publicVisible: true,
    ownerRole: "Governance Policy",
  },
] as const;

export const BACKUP_TRANSPARENCY_STAGES = [
  {
    stage: "01 · Backup Configuration",
    status: "IMPLEMENTED",
    detail:
      "Repository provides automated pg_dump and storage tar archive scripts plus systemd timer templates (`scripts/backup-vps.sh`, `systemd/arclivo-backup.timer`).",
  },
  {
    stage: "02 · Encrypted Snapshot Manifests",
    status: "IMPLEMENTED",
    detail:
      "Manifest evaluation inspects encrypted archive presence and verification timestamps via `evaluateBackupFreshness()`.",
  },
  {
    stage: "03 · Isolated Physical Restoration",
    status: "PARTIALLY_IMPLEMENTED",
    detail:
      "Verified physical restore recovered 47 historical migrations and seed records in test labs; live school restoration drills execute per commissioned VPS.",
  },
  {
    stage: "04 · Contractual RTO / RPO SLAs",
    status: "NOT_VERIFIED",
    detail:
      "No synthetic uptime or guaranteed RPO/RTO SLA figures are advertised prior to live production monitoring baselines.",
  },
] as const;
