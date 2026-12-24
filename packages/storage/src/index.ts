import { randomUUID } from "node:crypto";
import { chmod, lstat, mkdir, realpath } from "node:fs/promises";
import { isAbsolute, relative, resolve, sep, win32 } from "node:path";

export type StorageVisibility = "public" | "private";
export type PublicSchoolCategory = "branding" | "website" | "gallery" | "banners" | "downloads" | "disclosures" | "videos";
export type PrivateSchoolCategory =
  | "students"
  | "teachers"
  | "staff"
  | "documents"
  | "receipts"
  | "report-cards"
  | "certificates"
  | "support"
  | "website-cms"
  | "finance"
  | "payroll"
  | "examinations"
  | "lms"
  | "communication"
  | "reports"
  | "transport";

export type WebsiteCmsPrivateBucket =
  | "admission-applications"
  | "career-applications"
  | "alumni-registrations"
  | "draft-media"
  | "temporary-uploads";

export type StudentPrivateBucket =
  | "profile"
  | "admission"
  | "identity"
  | "previous-education"
  | "certificates"
  | "other-documents"
  | "id-cards"
  | "exports"
  | "imports";

export type EmployeePrivateBucket =
  | "profile"
  | "qualifications"
  | "experience"
  | "employment"
  | "contracts"
  | "identity"
  | "compensation"
  | "certificates"
  | "id-cards"
  | "offers"
  | "exports"
  | "imports";

export type AcademicPrivateBucket =
  | "timetables"
  | "exports"
  | "imports"
  | "reports";

export type AttendancePrivateBucket =
  | "registers"
  | "leave-documents"
  | "qr"
  | "exports"
  | "imports"
  | "reports";

export type FinancePrivateBucket =
  | "receipts"
  | "vouchers"
  | "income-proofs"
  | "expense-bills"
  | "bank-statements"
  | "payment-proofs"
  | "exports"
  | "imports";

export type PayrollPrivateBucket =
  | "payslips"
  | "adjustments"
  | "disbursements"
  | "settlements"
  | "exports";

export type ExaminationsPrivateBucket =
  | "admit-cards"
  | "report-cards"
  | "seating-plans"
  | "exports"
  | "imports"
  | "corrections";

export type LmsPrivateBucket =
  | "courses"
  | "lessons"
  | "notes"
  | "worksheets"
  | "videos"
  | "audio"
  | "assignments"
  | "submissions"
  | "feedback"
  | "exports";

export type CommunicationPrivateBucket =
  | "attachments"
  | "campaigns"
  | "templates"
  | "announcements"
  | "exports";

export type ReportPrivateBucket =
  | "exports"
  | "scheduled"
  | "pdf"
  | "xlsx"
  | "csv";

export type TransportPrivateBucket =
  | "vehicles"
  | "vehicle-documents"
  | "driver-documents"
  | "checklists"
  | "fuel-receipts"
  | "maintenance-invoices"
  | "incidents"
  | "handover"
  | "exports";

export interface StoredFileMetadata {
  id: string;
  schoolId: string;
  branchId?: string;
  originalName: string;
  storageKey: string;
  mimeType: string;
  sizeBytes: number;
  checksumSha256?: string;
  visibility: StorageVisibility;
  category: PublicSchoolCategory | PrivateSchoolCategory;
  lifecycleStatus: "uploading" | "active" | "quarantined" | "deleted";
  createdAt: Date;
}

const schoolIdPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const publicCategories = ["branding", "website", "gallery", "banners", "downloads", "disclosures", "videos"] as const satisfies readonly PublicSchoolCategory[];
const privateCategories = [
  "students",
  "teachers",
  "staff",
  "documents",
  "receipts",
  "report-cards",
  "certificates",
  "support",
  "website-cms",
  "finance",
  "payroll",
  "examinations",
  "lms",
  "communication",
  "reports",
  "transport",
] as const satisfies readonly PrivateSchoolCategory[];
const websiteCmsBuckets = [
  "admission-applications",
  "career-applications",
  "alumni-registrations",
  "draft-media",
  "temporary-uploads",
] as const satisfies readonly WebsiteCmsPrivateBucket[];

const studentPrivateBuckets = [
  "profile",
  "admission",
  "identity",
  "previous-education",
  "certificates",
  "other-documents",
  "id-cards",
  "exports",
  "imports",
] as const satisfies readonly StudentPrivateBucket[];

export function getStorageRoot(root = process.env.STORAGE_ROOT ?? "../../storage"): string {
  if (!root.trim()) {
    throw new Error("STORAGE_ROOT must not be empty");
  }
  return isAbsolute(root) ? resolve(root) : resolve(process.cwd(), root);
}

export function createRandomFileId(): string {
  return randomUUID();
}

function validateStorageScope(
  visibility: StorageVisibility,
  schoolId: string,
  category: PublicSchoolCategory | PrivateSchoolCategory,
): void {
  if (!schoolIdPattern.test(schoolId)) {
    throw new Error("A valid school UUID is required");
  }
  const allowedCategories: readonly string[] = visibility === "public" ? publicCategories : privateCategories;
  if (!allowedCategories.includes(category)) {
    throw new Error("Storage category is not valid for the selected visibility");
  }
}

export function createSchoolStorageKey(
  visibility: "public",
  schoolId: string,
  category: PublicSchoolCategory,
): string;
export function createSchoolStorageKey(
  visibility: "private",
  schoolId: string,
  category: PrivateSchoolCategory,
): string;
export function createSchoolStorageKey(
  visibility: StorageVisibility,
  schoolId: string,
  category: PublicSchoolCategory | PrivateSchoolCategory,
): string {
  validateStorageScope(visibility, schoolId, category);
  return [visibility, "schools", schoolId, category, createRandomFileId()].join("/");
}

export function resolveSchoolStorageKey(
  root: string,
  visibility: "public",
  schoolId: string,
  category: PublicSchoolCategory,
  fileId: string,
): string;
export function resolveSchoolStorageKey(
  root: string,
  visibility: "private",
  schoolId: string,
  category: PrivateSchoolCategory,
  fileId: string,
): string;
export function resolveSchoolStorageKey(
  root: string,
  visibility: StorageVisibility,
  schoolId: string,
  category: PublicSchoolCategory | PrivateSchoolCategory,
  fileId: string,
): string {
  validateStorageScope(visibility, schoolId, category);
  if (!schoolIdPattern.test(fileId)) {
    throw new Error("A valid randomized file UUID is required");
  }
  return resolveSafeStoragePath(root, visibility, "schools", schoolId, category, fileId);
}

export function sanitizeFilename(filename: string): string {
  const leafName = filename.replace(/\\/g, "/").split("/").pop() ?? "";
  const sanitized = leafName
    .normalize("NFKC")
    .replace(/[<>:"/\\|?*\u0000-\u001f\u007f]/g, "_")
    .replace(/^\.+/, "")
    .trim()
    .replace(/[. ]+$/, "");

  return sanitized || "file";
}

export function assertUploadSize(
  sizeBytes: number,
  maxUploadSizeMb = Number(process.env.MAX_UPLOAD_SIZE_MB ?? "20"),
) {
  if (!Number.isSafeInteger(sizeBytes) || sizeBytes < 0) {
    throw new RangeError("Upload size must be a non-negative safe integer");
  }
  if (!Number.isInteger(maxUploadSizeMb) || maxUploadSizeMb < 1 || maxUploadSizeMb > 1024) {
    throw new RangeError("Configured upload limit must be between 1 and 1024 MB");
  }
  if (sizeBytes > maxUploadSizeMb * 1024 * 1024) {
    throw new RangeError("Upload exceeds the configured size limit");
  }
}

export function resolveSafeStoragePath(root: string, ...segments: string[]): string {
  if (segments.length === 0 || segments.some((segment) => isAbsolute(segment) || win32.isAbsolute(segment))) {
    throw new Error("A relative storage path is required");
  }

  const absoluteRoot = resolve(root);
  const target = resolve(absoluteRoot, ...segments);
  const targetRelativeToRoot = relative(absoluteRoot, target);
  if (
    targetRelativeToRoot === "" ||
    targetRelativeToRoot === ".." ||
    targetRelativeToRoot.startsWith(`..${sep}`) ||
    isAbsolute(targetRelativeToRoot)
  ) {
    throw new Error("Storage path escapes the configured root");
  }

  return target;
}

export function getSchoolStorageDirectory(
  root: string,
  visibility: "public",
  schoolId: string,
  category: PublicSchoolCategory,
): string;
export function getSchoolStorageDirectory(
  root: string,
  visibility: "private",
  schoolId: string,
  category: PrivateSchoolCategory,
): string;
export function getSchoolStorageDirectory(
  root: string,
  visibility: StorageVisibility,
  schoolId: string,
  category: PublicSchoolCategory | PrivateSchoolCategory,
): string {
  validateStorageScope(visibility, schoolId, category);
  return resolveSafeStoragePath(root, visibility, "schools", schoolId, category);
}

export async function ensureStorageDirectory(directory: string, root: string): Promise<void> {
  const absoluteRoot = resolve(root);
  const safeDirectory = resolveSafeStoragePath(
    absoluteRoot,
    relative(absoluteRoot, resolve(directory)),
  );
  await mkdir(absoluteRoot, { recursive: true });

  const realRoot = await realpath(absoluteRoot);
  const relativeDirectory = relative(absoluteRoot, safeDirectory);
  const firstSegment = relativeDirectory.split(sep)[0];
  const mode = firstSegment === "public" ? 0o750 : 0o700;
  let currentDirectory = realRoot;
  for (const segment of relativeDirectory.split(sep)) {
    const nextDirectory = resolve(currentDirectory, segment);
    try {
      await mkdir(nextDirectory, { mode });
    } catch (error) {
      if (typeof error !== "object" || error === null || !("code" in error) || error.code !== "EEXIST") {
        throw error;
      }
    }

    const details = await lstat(nextDirectory);
    if (!details.isDirectory() || details.isSymbolicLink()) {
      throw new Error("Storage paths must not contain symbolic links or non-directory entries");
    }
    if (process.platform !== "win32") {
      await chmod(nextDirectory, mode);
    }
    const realDirectory = await realpath(nextDirectory);
    const relativeRealDirectory = relative(realRoot, realDirectory);
    if (
      relativeRealDirectory === ".." ||
      relativeRealDirectory.startsWith(`..${sep}`) ||
      isAbsolute(relativeRealDirectory)
    ) {
      throw new Error("Storage directory resolves outside the configured root");
    }
    currentDirectory = realDirectory;
  }
}

export async function ensureStorageRoots(root = getStorageRoot()): Promise<void> {
  await mkdir(root, { recursive: true });
  await Promise.all(
    ["public", "private", "temp", "backups"].map((area) =>
      ensureStorageDirectory(resolveSafeStoragePath(root, area), root),
    ),
  );
}

export function createWebsiteCmsPrivateStorageKey(
  schoolId: string,
  bucket: WebsiteCmsPrivateBucket,
): { storageKey: string; fileId: string } {
  if (!schoolIdPattern.test(schoolId)) {
    throw new Error("A valid school UUID is required");
  }
  if (!websiteCmsBuckets.includes(bucket)) {
    throw new Error("Unsupported CMS private storage bucket");
  }
  const fileId = createRandomFileId();
  return {
    fileId,
    storageKey: ["private", "schools", schoolId, "website-cms", bucket, fileId].join("/"),
  };
}

export function resolveWebsiteCmsPrivateStoragePath(
  root: string,
  schoolId: string,
  bucket: WebsiteCmsPrivateBucket,
  fileId: string,
): string {
  if (!schoolIdPattern.test(schoolId)) {
    throw new Error("A valid school UUID is required");
  }
  if (!websiteCmsBuckets.includes(bucket)) {
    throw new Error("Unsupported CMS private storage bucket");
  }
  if (!schoolIdPattern.test(fileId)) {
    throw new Error("A valid randomized file UUID is required");
  }
  return resolveSafeStoragePath(root, "private", "schools", schoolId, "website-cms", bucket, fileId);
}

export function createStudentPrivateStorageKey(
  schoolId: string,
  studentId: string,
  bucket: StudentPrivateBucket,
): { storageKey: string; fileId: string } {
  if (!schoolIdPattern.test(schoolId) || !schoolIdPattern.test(studentId)) {
    throw new Error("Valid school and student UUIDs are required");
  }
  if (!studentPrivateBuckets.includes(bucket)) {
    throw new Error("Unsupported student private storage bucket");
  }
  const fileId = createRandomFileId();
  return {
    fileId,
    storageKey: ["private", "schools", schoolId, "students", studentId, bucket, fileId].join("/"),
  };
}

export function resolveStudentPrivateStoragePath(
  root: string,
  schoolId: string,
  studentId: string,
  bucket: StudentPrivateBucket,
  fileId: string,
): string {
  if (!schoolIdPattern.test(schoolId) || !schoolIdPattern.test(studentId) || !schoolIdPattern.test(fileId)) {
    throw new Error("Valid school, student, and file UUIDs are required");
  }
  if (!studentPrivateBuckets.includes(bucket)) {
    throw new Error("Unsupported student private storage bucket");
  }
  return resolveSafeStoragePath(root, "private", "schools", schoolId, "students", studentId, bucket, fileId);
}

const employeePrivateBuckets: readonly EmployeePrivateBucket[] = [
  "profile",
  "qualifications",
  "experience",
  "employment",
  "contracts",
  "identity",
  "compensation",
  "certificates",
  "id-cards",
  "offers",
  "exports",
  "imports",
];

export function createEmployeePrivateStorageKey(
  schoolId: string,
  employeeId: string,
  bucket: EmployeePrivateBucket,
): { storageKey: string; fileId: string } {
  if (!schoolIdPattern.test(schoolId) || !schoolIdPattern.test(employeeId)) {
    throw new Error("Valid school and employee UUIDs are required");
  }
  if (!employeePrivateBuckets.includes(bucket)) {
    throw new Error("Unsupported employee private storage bucket");
  }
  const fileId = createRandomFileId();
  return {
    fileId,
    storageKey: ["private", "schools", schoolId, "employees", employeeId, bucket, fileId].join("/"),
  };
}

export function resolveEmployeePrivateStoragePath(
  root: string,
  schoolId: string,
  employeeId: string,
  bucket: EmployeePrivateBucket,
  fileId: string,
): string {
  if (!schoolIdPattern.test(schoolId) || !schoolIdPattern.test(employeeId) || !schoolIdPattern.test(fileId)) {
    throw new Error("Valid school, employee, and file UUIDs are required");
  }
  if (!employeePrivateBuckets.includes(bucket)) {
    throw new Error("Unsupported employee private storage bucket");
  }
  return resolveSafeStoragePath(root, "private", "schools", schoolId, "employees", employeeId, bucket, fileId);
}

const academicPrivateBuckets: readonly AcademicPrivateBucket[] = [
  "timetables",
  "exports",
  "imports",
  "reports",
];

export function createAcademicPrivateStorageKey(
  schoolId: string,
  bucket: AcademicPrivateBucket,
): { storageKey: string; fileId: string } {
  if (!schoolIdPattern.test(schoolId)) {
    throw new Error("Valid school UUID is required");
  }
  if (!academicPrivateBuckets.includes(bucket)) {
    throw new Error("Unsupported academic private storage bucket");
  }
  const fileId = createRandomFileId();
  return {
    fileId,
    storageKey: ["private", "schools", schoolId, "academics", bucket, fileId].join("/"),
  };
}

export function resolveAcademicPrivateStoragePath(
  root: string,
  schoolId: string,
  bucket: AcademicPrivateBucket,
  fileId: string,
): string {
  if (!schoolIdPattern.test(schoolId) || !schoolIdPattern.test(fileId)) {
    throw new Error("Valid school and file UUIDs are required");
  }
  if (!academicPrivateBuckets.includes(bucket)) {
    throw new Error("Unsupported academic private storage bucket");
  }
  return resolveSafeStoragePath(root, "private", "schools", schoolId, "academics", bucket, fileId);
}

const attendancePrivateBuckets: readonly AttendancePrivateBucket[] = [
  "registers",
  "leave-documents",
  "qr",
  "exports",
  "imports",
  "reports",
];

export function createAttendancePrivateStorageKey(
  schoolId: string,
  bucket: AttendancePrivateBucket,
): { storageKey: string; fileId: string } {
  if (!schoolIdPattern.test(schoolId)) {
    throw new Error("Valid school UUID is required");
  }
  if (!attendancePrivateBuckets.includes(bucket)) {
    throw new Error("Unsupported attendance private storage bucket");
  }
  const fileId = createRandomFileId();
  return {
    fileId,
    storageKey: ["private", "schools", schoolId, "attendance", bucket, fileId].join("/"),
  };
}

export function resolveAttendancePrivateStoragePath(
  root: string,
  schoolId: string,
  bucket: AttendancePrivateBucket,
  fileId: string,
): string {
  if (!schoolIdPattern.test(schoolId) || !schoolIdPattern.test(fileId)) {
    throw new Error("Valid school and file UUIDs are required");
  }
  if (!attendancePrivateBuckets.includes(bucket)) {
    throw new Error("Unsupported attendance private storage bucket");
  }
  return resolveSafeStoragePath(root, "private", "schools", schoolId, "attendance", bucket, fileId);
}

const financePrivateBuckets: readonly FinancePrivateBucket[] = [
  "receipts",
  "vouchers",
  "income-proofs",
  "expense-bills",
  "bank-statements",
  "payment-proofs",
  "exports",
  "imports",
];

export function createFinancePrivateStorageKey(
  schoolId: string,
  bucket: FinancePrivateBucket,
): { storageKey: string; fileId: string } {
  if (!schoolIdPattern.test(schoolId)) {
    throw new Error("Valid school UUID is required");
  }
  if (!financePrivateBuckets.includes(bucket)) {
    throw new Error("Unsupported finance private storage bucket");
  }
  const fileId = createRandomFileId();
  return {
    fileId,
    storageKey: ["private", "schools", schoolId, "finance", bucket, fileId].join("/"),
  };
}

export function resolveFinancePrivateStoragePath(
  root: string,
  schoolId: string,
  bucket: FinancePrivateBucket,
  fileId: string,
): string {
  if (!schoolIdPattern.test(schoolId) || !schoolIdPattern.test(fileId)) {
    throw new Error("Valid school and file UUIDs are required");
  }
  if (!financePrivateBuckets.includes(bucket)) {
    throw new Error("Unsupported finance private storage bucket");
  }
  return resolveSafeStoragePath(root, "private", "schools", schoolId, "finance", bucket, fileId);
}

const payrollPrivateBuckets: readonly PayrollPrivateBucket[] = [
  "payslips",
  "adjustments",
  "disbursements",
  "settlements",
  "exports",
];

export function createPayrollPrivateStorageKey(
  schoolId: string,
  bucket: PayrollPrivateBucket,
): { storageKey: string; fileId: string } {
  if (!schoolIdPattern.test(schoolId)) {
    throw new Error("Valid school UUID is required");
  }
  if (!payrollPrivateBuckets.includes(bucket)) {
    throw new Error("Unsupported payroll private storage bucket");
  }
  const fileId = createRandomFileId();
  return {
    fileId,
    storageKey: ["private", "schools", schoolId, "payroll", bucket, fileId].join("/"),
  };
}

export function resolvePayrollPrivateStoragePath(
  root: string,
  schoolId: string,
  bucket: PayrollPrivateBucket,
  fileId: string,
): string {
  if (!schoolIdPattern.test(schoolId) || !schoolIdPattern.test(fileId)) {
    throw new Error("Valid school and file UUIDs are required");
  }
  if (!payrollPrivateBuckets.includes(bucket)) {
    throw new Error("Unsupported payroll private storage bucket");
  }
  return resolveSafeStoragePath(root, "private", "schools", schoolId, "payroll", bucket, fileId);
}

const examinationsPrivateBuckets: readonly ExaminationsPrivateBucket[] = [
  "admit-cards",
  "report-cards",
  "seating-plans",
  "exports",
  "imports",
  "corrections",
];

export function createExaminationsPrivateStorageKey(
  schoolId: string,
  bucket: ExaminationsPrivateBucket,
): { storageKey: string; fileId: string } {
  if (!schoolIdPattern.test(schoolId)) {
    throw new Error("Valid school UUID is required");
  }
  if (!examinationsPrivateBuckets.includes(bucket)) {
    throw new Error("Unsupported examinations private storage bucket");
  }
  const fileId = createRandomFileId();
  return {
    fileId,
    storageKey: ["private", "schools", schoolId, "examinations", bucket, fileId].join("/"),
  };
}

export function resolveExaminationsPrivateStoragePath(
  root: string,
  schoolId: string,
  bucket: ExaminationsPrivateBucket,
  fileId: string,
): string {
  if (!schoolIdPattern.test(schoolId) || !schoolIdPattern.test(fileId)) {
    throw new Error("Valid school and file UUIDs are required");
  }
  if (!examinationsPrivateBuckets.includes(bucket)) {
    throw new Error("Unsupported examinations private storage bucket");
  }
  return resolveSafeStoragePath(root, "private", "schools", schoolId, "examinations", bucket, fileId);
}

const lmsPrivateBuckets: readonly LmsPrivateBucket[] = [
  "courses",
  "lessons",
  "notes",
  "worksheets",
  "videos",
  "audio",
  "assignments",
  "submissions",
  "feedback",
  "exports",
];

export function createLmsPrivateStorageKey(
  schoolId: string,
  bucket: LmsPrivateBucket,
): { storageKey: string; fileId: string } {
  if (!schoolIdPattern.test(schoolId)) {
    throw new Error("Valid school UUID is required");
  }
  if (!lmsPrivateBuckets.includes(bucket)) {
    throw new Error("Unsupported LMS private storage bucket");
  }
  const fileId = createRandomFileId();
  return {
    fileId,
    storageKey: ["private", "schools", schoolId, "lms", bucket, fileId].join("/"),
  };
}

export function resolveLmsPrivateStoragePath(
  root: string,
  schoolId: string,
  bucket: LmsPrivateBucket,
  fileId: string,
): string {
  if (!schoolIdPattern.test(schoolId) || !schoolIdPattern.test(fileId)) {
    throw new Error("Valid school and file UUIDs are required");
  }
  if (!lmsPrivateBuckets.includes(bucket)) {
    throw new Error("Unsupported LMS private storage bucket");
  }
  return resolveSafeStoragePath(root, "private", "schools", schoolId, "lms", bucket, fileId);
}

const communicationPrivateBuckets: readonly CommunicationPrivateBucket[] = [
  "attachments",
  "campaigns",
  "templates",
  "announcements",
  "exports",
];

export function createCommunicationPrivateStorageKey(
  schoolId: string,
  bucket: CommunicationPrivateBucket,
): { storageKey: string; fileId: string } {
  if (!schoolIdPattern.test(schoolId)) {
    throw new Error("A valid school UUID is required");
  }
  if (!communicationPrivateBuckets.includes(bucket)) {
    throw new Error("Unsupported communication private storage bucket");
  }
  const fileId = createRandomFileId();
  return {
    fileId,
    storageKey: `private/schools/${schoolId}/communication/${bucket}/${fileId}`,
  };
}

export function resolveCommunicationPrivateStoragePath(
  root: string,
  schoolId: string,
  bucket: CommunicationPrivateBucket,
  fileId: string,
): string {
  if (!schoolIdPattern.test(schoolId) || !schoolIdPattern.test(fileId)) {
    throw new Error("Valid school and file UUIDs are required");
  }
  if (!communicationPrivateBuckets.includes(bucket)) {
    throw new Error("Unsupported communication private storage bucket");
  }
  return resolveSafeStoragePath(root, "private", "schools", schoolId, "communication", bucket, fileId);
}

const reportPrivateBuckets: readonly ReportPrivateBucket[] = [
  "exports",
  "scheduled",
  "pdf",
  "xlsx",
  "csv",
];

export function createReportPrivateStorageKey(
  schoolId: string,
  bucket: ReportPrivateBucket,
): { storageKey: string; fileId: string } {
  if (!schoolIdPattern.test(schoolId)) {
    throw new Error("A valid school UUID is required");
  }
  if (!reportPrivateBuckets.includes(bucket)) {
    throw new Error("Unsupported report private storage bucket");
  }
  const fileId = createRandomFileId();
  return {
    fileId,
    storageKey: `private/schools/${schoolId}/reports/${bucket}/${fileId}`,
  };
}

export function resolveReportPrivateStoragePath(
  root: string,
  schoolId: string,
  bucket: ReportPrivateBucket,
  fileId: string,
): string {
  if (!schoolIdPattern.test(schoolId) || !schoolIdPattern.test(fileId)) {
    throw new Error("Valid school and file UUIDs are required");
  }
  if (!reportPrivateBuckets.includes(bucket)) {
    throw new Error("Unsupported report private storage bucket");
  }
  return resolveSafeStoragePath(root, "private", "schools", schoolId, "reports", bucket, fileId);
}

const transportPrivateBuckets: readonly TransportPrivateBucket[] = [
  "vehicles",
  "vehicle-documents",
  "driver-documents",
  "checklists",
  "fuel-receipts",
  "maintenance-invoices",
  "incidents",
  "handover",
  "exports",
];

export function createTransportPrivateStorageKey(
  schoolId: string,
  bucket: TransportPrivateBucket,
): { storageKey: string; fileId: string } {
  if (!schoolIdPattern.test(schoolId)) {
    throw new Error("A valid school UUID is required");
  }
  if (!transportPrivateBuckets.includes(bucket)) {
    throw new Error("Unsupported transport private storage bucket");
  }
  const fileId = createRandomFileId();
  return {
    fileId,
    storageKey: `private/schools/${schoolId}/transport/${bucket}/${fileId}`,
  };
}

export function resolveTransportPrivateStoragePath(
  root: string,
  schoolId: string,
  bucket: TransportPrivateBucket,
  fileId: string,
): string {
  if (!schoolIdPattern.test(schoolId) || !schoolIdPattern.test(fileId)) {
    throw new Error("Valid school and file UUIDs are required");
  }
  if (!transportPrivateBuckets.includes(bucket)) {
    throw new Error("Unsupported transport private storage bucket");
  }
  return resolveSafeStoragePath(root, "private", "schools", schoolId, "transport", bucket, fileId);
}

/**
 * Inspects file magic bytes to verify declared MIME type and reject disguised binaries/scripts.
 */
export function inspectUploadedFileSignature(
  mimeType: string,
  bytes: Uint8Array,
): { valid: boolean; reason?: string } {
  if (bytes.length < 4) {
    return { valid: false, reason: "File header too short to verify content signature" };
  }
  // Reject Windows PE, Unix ELF, Mach-O executables, and shell shebang scripts immediately
  if (
    (bytes[0] === 0x4d && bytes[1] === 0x5a) ||
    (bytes[0] === 0x7f && bytes[1] === 0x45 && bytes[2] === 0x4c && bytes[3] === 0x46) ||
    (bytes[0] === 0x23 && bytes[1] === 0x21)
  ) {
    return { valid: false, reason: "Executable or script payloads are blocked by security policy" };
  }
  if (mimeType === "application/pdf") {
    const ok = bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46;
    return ok ? { valid: true } : { valid: false, reason: "PDF signature mismatch" };
  }
  if (mimeType === "image/jpeg") {
    const ok = bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
    return ok ? { valid: true } : { valid: false, reason: "JPEG signature mismatch" };
  }
  if (mimeType === "image/png") {
    const ok =
      bytes.length >= 8 &&
      bytes[0] === 0x89 &&
      bytes[1] === 0x50 &&
      bytes[2] === 0x4e &&
      bytes[3] === 0x47 &&
      bytes[4] === 0x0d &&
      bytes[5] === 0x0a &&
      bytes[6] === 0x1a &&
      bytes[7] === 0x0a;
    return ok ? { valid: true } : { valid: false, reason: "PNG signature mismatch" };
  }
  if (mimeType === "image/webp") {
    const ok =
      bytes.length >= 12 &&
      bytes[0] === 0x52 &&
      bytes[1] === 0x49 &&
      bytes[2] === 0x46 &&
      bytes[3] === 0x46 &&
      bytes[8] === 0x57 &&
      bytes[9] === 0x45 &&
      bytes[10] === 0x42 &&
      bytes[11] === 0x50;
    return ok ? { valid: true } : { valid: false, reason: "WEBP signature mismatch" };
  }
  if (mimeType === "video/mp4") {
    const ok = bytes.length >= 8 && bytes[4] === 0x66 && bytes[5] === 0x74 && bytes[6] === 0x79 && bytes[7] === 0x70;
    return ok ? { valid: true } : { valid: false, reason: "MP4 signature mismatch" };
  }
  if (mimeType === "video/webm") {
    const ok = bytes.length >= 4 && bytes[0] === 0x1a && bytes[1] === 0x45 && bytes[2] === 0xdf && bytes[3] === 0xa3;
    return ok ? { valid: true } : { valid: false, reason: "WEBM signature mismatch" };
  }
  if (mimeType === "audio/mpeg") {
    const isId3 = bytes[0] === 0x49 && bytes[1] === 0x44 && bytes[2] === 0x33;
    const isFrame = bytes[0] === 0xff && (bytes[1]! & 0xe0) === 0xe0;
    return isId3 || isFrame ? { valid: true } : { valid: false, reason: "MP3 audio signature mismatch" };
  }
  if (mimeType === "application/msword" || mimeType === "application/vnd.openxmlformats-officedocument.wordprocessingml.document" || mimeType === "application/vnd.openxmlformats-officedocument.presentationml.presentation") {
    const isZip = bytes[0] === 0x50 && bytes[1] === 0x4b && bytes[2] === 0x03 && bytes[3] === 0x04;
    const isOle = bytes[0] === 0xd0 && bytes[1] === 0xcf && bytes[2] === 0x11 && bytes[3] === 0xe0;
    return isZip || isOle ? { valid: true } : { valid: false, reason: "Office document signature mismatch" };
  }
  if (mimeType === "text/csv" || mimeType === "application/csv") {
    const hasNull = bytes.some((b) => b === 0x00);
    return hasNull ? { valid: false, reason: "Binary null byte detected in CSV payload" } : { valid: true };
  }
  if (mimeType === "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet") {
    const ok = bytes.length >= 4 && bytes[0] === 0x50 && bytes[1] === 0x4b && bytes[2] === 0x03 && bytes[3] === 0x04;
    return ok ? { valid: true } : { valid: false, reason: "XLSX ZIP signature mismatch" };
  }
  return { valid: false, reason: "Unsupported MIME type" };
}

export async function ensureSchoolStorageDirectories(
  root: string,
  schoolId: string,
): Promise<void> {
  if (!schoolIdPattern.test(schoolId)) {
    throw new Error("A valid school UUID is required");
  }
  await ensureStorageRoots(root);
  const directories = [
    ...publicCategories.map((category) =>
      getSchoolStorageDirectory(root, "public", schoolId, category),
    ),
    ...privateCategories.map((category) =>
      getSchoolStorageDirectory(root, "private", schoolId, category),
    ),
    ...websiteCmsBuckets.map((bucket) =>
      resolveSafeStoragePath(root, "private", "schools", schoolId, "website-cms", bucket),
    ),
    ...academicPrivateBuckets.map((bucket) =>
      resolveSafeStoragePath(root, "private", "schools", schoolId, "academics", bucket),
    ),
    ...attendancePrivateBuckets.map((bucket) =>
      resolveSafeStoragePath(root, "private", "schools", schoolId, "attendance", bucket),
    ),
    ...financePrivateBuckets.map((bucket) =>
      resolveSafeStoragePath(root, "private", "schools", schoolId, "finance", bucket),
    ),
    ...payrollPrivateBuckets.map((bucket) =>
      resolveSafeStoragePath(root, "private", "schools", schoolId, "payroll", bucket),
    ),
    ...examinationsPrivateBuckets.map((bucket) =>
      resolveSafeStoragePath(root, "private", "schools", schoolId, "examinations", bucket),
    ),
    ...lmsPrivateBuckets.map((bucket) =>
      resolveSafeStoragePath(root, "private", "schools", schoolId, "lms", bucket),
    ),
    ...communicationPrivateBuckets.map((bucket) =>
      resolveSafeStoragePath(root, "private", "schools", schoolId, "communication", bucket),
    ),
    ...reportPrivateBuckets.map((bucket) =>
      resolveSafeStoragePath(root, "private", "schools", schoolId, "reports", bucket),
    ),
    ...transportPrivateBuckets.map((bucket) =>
      resolveSafeStoragePath(root, "private", "schools", schoolId, "transport", bucket),
    ),
  ];
  await Promise.all(directories.map((directory) => ensureStorageDirectory(directory, root)));
}
