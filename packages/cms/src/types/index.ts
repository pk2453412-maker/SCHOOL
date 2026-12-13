export type CmsApprovalStatus =
  | "DRAFT"
  | "IN_REVIEW"
  | "CHANGES_REQUESTED"
  | "APPROVED"
  | "ARCHIVED";

export type SupportedLocaleCode = "en" | "hi" | (string & {});

export type CmsCollectionModuleKey =
  | "school-info"
  | "principal-director"
  | "management"
  | "teachers"
  | "academics"
  | "curriculum"
  | "facilities"
  | "notices"
  | "events"
  | "calendar"
  | "achievements"
  | "testimonials"
  | "gallery-albums"
  | "videos"
  | "fees"
  | "downloads"
  | "disclosures"
  | "careers"
  | "alumni"
  | "privacy-policy"
  | "custom";

export type CmsMediaConsentStatus = "NOT_REQUIRED" | "PENDING" | "VERIFIED" | "REVOKED";

export type AdmissionEnquiryStatus =
  | "NEW"
  | "CONTACTED"
  | "FOLLOW_UP"
  | "INTERESTED"
  | "CONVERTED_TO_APPLICATION"
  | "CLOSED";

export type AdmissionApplicationStatus =
  | "SUBMITTED"
  | "UNDER_REVIEW"
  | "ADDITIONAL_INFORMATION_REQUIRED"
  | "SHORTLISTED"
  | "ACCEPTED_FOR_NEXT_STEP"
  | "REJECTED"
  | "WITHDRAWN"
  | "ARCHIVED";

export type ContactEnquiryStatus = "NEW" | "ASSIGNED" | "IN_PROGRESS" | "RESOLVED" | "CLOSED";

export type PublicFormFieldType =
  | "text"
  | "email"
  | "phone"
  | "date"
  | "number"
  | "select"
  | "radio"
  | "checkbox"
  | "textarea"
  | "file";

export interface PublicFormFieldDefinition {
  key: string;
  label: string;
  type: PublicFormFieldType;
  required: boolean;
  step?: number;
  placeholder?: string;
  helpText?: string;
  options?: readonly string[];
  maxLength?: number;
}

export interface RichTextTextSpan {
  text: string;
  bold?: boolean;
  italic?: boolean;
  href?: string;
}

export interface RichTextBlock {
  type: "heading" | "paragraph" | "blockquote" | "bullet-list" | "ordered-list" | "table" | "image";
  level?: 2 | 3 | 4;
  align?: "left" | "center" | "right";
  spans?: readonly RichTextTextSpan[];
  items?: readonly (readonly RichTextTextSpan[])[];
  rows?: readonly (readonly string[])[];
  imageAssetId?: string;
  caption?: string;
  alt?: string;
}

export interface RichTextDocument {
  schemaVersion: 1;
  blocks: readonly RichTextBlock[];
}

export interface CmsContentEntryRecord {
  id: string;
  schoolId: string;
  branchId?: string | null;
  moduleKey: CmsCollectionModuleKey;
  slug?: string | null;
  locale: string;
  title: string;
  summary?: string | null;
  status: CmsApprovalStatus;
  featured: boolean;
  currentVersion: number;
  payload: Record<string, unknown>;
  createdById?: string | null;
  updatedAt: string;
}

export interface CmsRevisionRecord {
  id: string;
  entryId: string;
  version: number;
  status: CmsApprovalStatus;
  changeSummary?: string | null;
  snapshot: Record<string, unknown>;
  authorUserId?: string | null;
  createdAt: string;
}

export interface CmsDashboardMetrics {
  configuredPages: number;
  approvedContentCount: number;
  draftContentCount: number;
  inReviewCount: number;
  publishedNoticesCount: number;
  upcomingEventsCount: number;
  galleryAlbumsCount: number;
  trackedMediaBytes: number;
  newAdmissionApplicationsCount: number;
  pendingContactEnquiriesCount: number;
  newCareerApplicationsCount: number;
}

export interface Phase17AdmissionHandoffRecord {
  applicationId: string;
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
  enrollmentConverted: false;
  handoffReady: boolean;
}
