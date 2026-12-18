import type { NavigationResolutionSection } from "@/features/navigation/erp-module-registry";

export interface ClientSchoolWorkspaceData {
  status: "READY";
  context: {
    userId: string;
    schoolId: string;
    branchId: string | null;
    branchScopeMode: "SINGLE_BRANCH" | "ALL_AUTHORIZED";
    authorizedBranchIds: string[];
    academicSessionId: string | null;
    membershipId: string;
    roleIds: string[];
    roleKeys: string[];
    roleNames: string[];
    permissions: string[];
    schoolWidePermissions: string[];
    enabledFeatures: string[];
    timezone: string;
    locale: string;
    currency: string;
    schoolStatus: string;
    hasSchoolWideAccess: boolean;
    policyVersion: number;
  };
  user: {
    id: string;
    fullName: string;
    email: string;
    initials: string;
    membershipType: string;
    membershipStatus: string;
    twoFactorVerified: boolean;
    requiresTwoFactor: boolean;
  };
  branding: {
    schoolId: string;
    schoolName: string;
    shortName: string;
    schoolCode: string;
    schoolSlug: string;
    schoolStatus: string;
    monogram: string;
    logoAssetId: string | null;
    logoUrl: string | null;
    tagline: string | null;
    boardAffiliation: string | null;
    mediumOfInstruction: string | null;
    websiteUrl: string | null;
  };
  currentBranch: {
    id: string;
    code: string;
    name: string;
    isPrimary: boolean;
    city: string | null;
    stateProvince: string | null;
    countryCode: string | null;
    timezone: string | null;
  } | null;
  authorizedBranches: Array<{
    id: string;
    code: string;
    name: string;
    isPrimary: boolean;
    city: string | null;
    stateProvince: string | null;
    countryCode: string | null;
    timezone: string | null;
  }>;
  canSwitchBranch: boolean;
  canViewAllBranches: boolean;
  currentSession: {
    id: string;
    code: string;
    name: string;
    startDate: string;
    endDate: string;
    status: string;
    isCurrent: boolean;
    isLocked: boolean;
    isArchived: boolean;
  } | null;
  availableSessions: Array<{
    id: string;
    code: string;
    name: string;
    startDate: string;
    endDate: string;
    status: string;
    isCurrent: boolean;
    isLocked: boolean;
    isArchived: boolean;
  }>;
  canViewHistoricalSessions: boolean;
  isHistoricalSessionViewing: boolean;
  isLockedSessionViewing: boolean;
  availableWorkspaces: Array<{
    schoolId: string;
    schoolName: string;
    schoolCode: string;
    schoolSlug: string;
    schoolStatus: string;
    logoAssetId: string | null;
    membershipId: string;
    membershipType: string;
    membershipStatus: string;
    roleNames: string[];
    isCurrent: boolean;
  }>;
  navigationSections: NavigationResolutionSection[];
  favoriteModuleKeys: string[];
  recentPaths: string[];
  sidebarCollapsed: boolean;
  unreadNotificationCount: number;
  subscriptionSummary: {
    planName: string | null;
    planKey: string | null;
    status: string | null;
    renewsAt: string | null;
  };
  websiteSummary?: SchoolWebsiteSidebarSummary;
  noAuthorizedBranch: boolean;
}

export type SchoolWebsiteStatusCode =
  | "NOT_CREATED"
  | "DRAFT"
  | "PUBLISHED"
  | "UNPUBLISHED_CHANGES"
  | "DOMAIN_PENDING";

export interface SchoolWebsiteSidebarSummary {
  hasWebsite: boolean;
  websiteId: string | null;
  websiteName: string | null;
  status: SchoolWebsiteStatusCode;
  statusLabel: string;
  domainPending: boolean;
  liveUrl: string | null;
  primaryHostname: string | null;
  pagesCount: number;
}
