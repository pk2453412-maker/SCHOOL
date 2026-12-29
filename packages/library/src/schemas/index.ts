import { z } from "zod";
import { isValidIsbn, normalizeIsbn } from "../catalog/index";
import {
  libraryCopyConditions,
  libraryCopyStatuses,
  libraryLoanStatuses,
  libraryMemberTypes,
  libraryReservationStatuses,
} from "../types/index";

const listLimitSchema = z.coerce.number().int().min(1).max(100).optional();

export const listLibraryBooksQuerySchema = z
  .object({
    search: z.string().trim().max(100).optional(),
    cursor: z.string().uuid().optional(),
    limit: listLimitSchema,
  })
  .strict();

export const listLibraryCopiesQuerySchema = z
  .object({
    search: z.string().trim().max(100).optional(),
    libraryId: z.string().uuid(),
    status: z.enum(libraryCopyStatuses).optional(),
    cursor: z.string().uuid().optional(),
    limit: listLimitSchema,
  })
  .strict();

export const listLibraryMembersQuerySchema = z
  .object({
    libraryId: z.string().uuid(),
    membershipNo: z.string().trim().max(64).optional(),
    search: z.string().trim().max(100).optional(),
    cursor: z.string().uuid().optional(),
    limit: listLimitSchema,
  })
  .strict();

export const listLibraryLoansQuerySchema = z
  .object({
    status: z.enum(libraryLoanStatuses).optional(),
    dueToday: z.enum(["true"]).optional(),
    overdue: z.enum(["true"]).optional(),
    cursor: z.string().uuid().optional(),
    limit: listLimitSchema,
  })
  .strict();

export const listLibraryReservationsQuerySchema = z
  .object({
    libraryId: z.string().uuid().optional(),
    status: z.enum(libraryReservationStatuses).optional(),
    cursor: z.string().uuid().optional(),
    limit: listLimitSchema,
  })
  .strict();

export const isbnSchema = z
  .string()
  .trim()
  .transform(normalizeIsbn)
  .refine(isValidIsbn, "ISBN must have a valid ISBN-10 or ISBN-13 checksum.");

export const createLibrarySchema = z
  .object({
    branchId: z.string().uuid().nullable().optional(),
    code: z
      .string()
      .trim()
      .min(2)
      .max(32)
      .regex(/^[A-Za-z0-9_-]+$/),
    name: z.string().trim().min(2).max(160),
  })
  .strict();

export const createLibraryCategorySchema = z
  .object({
    parentId: z.string().uuid().nullable().optional(),
    name: z.string().trim().min(2).max(120),
    code: z
      .string()
      .trim()
      .min(2)
      .max(40)
      .regex(/^[A-Za-z0-9_-]+$/),
  })
  .strict();

export const createBookSchema = z
  .object({
    title: z.string().trim().min(1).max(240),
    subtitle: z.string().trim().max(240).optional(),
    description: z.string().trim().max(5000).optional(),
    language: z.string().trim().max(40).optional(),
    recommendedGrade: z.string().trim().max(80).optional(),
    keywords: z.array(z.string().trim().min(1).max(60)).max(30).default([]),
    authorNames: z.array(z.string().trim().min(1).max(160)).max(20).default([]),
    categoryId: z.string().uuid().nullable().optional(),
    publisherName: z.string().trim().max(160).optional(),
    editionLabel: z.string().trim().max(80).optional(),
    publicationYear: z.number().int().min(1000).max(9999).nullable().optional(),
    isbn: isbnSchema.nullable().optional(),
  })
  .strict();

export const createCopySchema = z
  .object({
    libraryId: z.string().uuid(),
    editionId: z.string().uuid(),
    accessionNumber: z.string().trim().min(1).max(64),
    barcode: z.string().trim().min(1).max(100),
    shelf: z.string().trim().max(80).optional(),
    rack: z.string().trim().max(80).optional(),
    purchasedAt: z.string().date().nullable().optional(),
    acquisitionCostMinor: z
      .string()
      .regex(/^(0|[1-9]\d{0,14})$/)
      .nullable()
      .optional(),
    condition: z.enum(libraryCopyConditions).default("GOOD"),
  })
  .strict();

export const createMemberSchema = z
  .object({
    libraryId: z.string().uuid(),
    studentId: z.string().uuid().optional(),
    employeeId: z.string().uuid().optional(),
    memberType: z.enum(libraryMemberTypes),
    membershipNo: z.string().trim().min(1).max(64),
    validFrom: z.string().date(),
    validUntil: z.string().date().nullable().optional(),
  })
  .strict()
  .refine((value) => Number(Boolean(value.studentId)) + Number(Boolean(value.employeeId)) === 1, {
    message: "Exactly one existing student or employee identity must be linked.",
  })
  .refine(
    (value) => (value.studentId ? value.memberType === "STUDENT" : value.memberType !== "STUDENT"),
    {
      message:
        "Student identities require STUDENT membership; employee identities require TEACHER or STAFF membership.",
    },
  )
  .refine((value) => value.validUntil == null || value.validUntil >= value.validFrom, {
    message: "Membership expiry cannot precede its start date.",
  });

export const upsertLibraryPolicySchema = z
  .object({
    libraryId: z.string().uuid(),
    memberType: z.enum(libraryMemberTypes),
    maxLoans: z.number().int().min(1).max(100),
    loanDays: z.number().int().min(1).max(365),
    maxRenewals: z.number().int().min(0).max(20),
    graceDays: z.number().int().min(0).max(365),
    reservationHoldHours: z.number().int().min(1).max(720).default(48),
    fineMinorPerDay: z.string().regex(/^(0|[1-9]\d{0,14})$/),
  })
  .strict();

export const issueLibraryLoanSchema = z
  .object({
    memberId: z.string().uuid(),
    copyId: z.string().uuid(),
    idempotencyKey: z.string().trim().min(8).max(128),
  })
  .strict();

export const returnLibraryLoanSchema = z
  .object({
    condition: z.enum(libraryCopyConditions),
  })
  .strict();

export const returnLibraryCopyByBarcodeSchema = z
  .object({
    barcode: z.string().trim().min(1).max(100),
    condition: z.enum(libraryCopyConditions),
  })
  .strict();

export const cancelLibraryReservationSchema = z
  .object({
    reason: z.string().trim().max(300).optional(),
  })
  .strict();

export const reserveLibraryBookSchema = z
  .object({
    memberId: z.string().uuid(),
    editionId: z.string().uuid(),
    libraryId: z.string().uuid(),
    idempotencyKey: z.string().trim().min(8).max(128),
  })
  .strict();

export type CreateLibraryInput = z.infer<typeof createLibrarySchema>;
export type CreateBookInput = z.infer<typeof createBookSchema>;
export type CreateCopyInput = z.infer<typeof createCopySchema>;
export type CreateMemberInput = z.infer<typeof createMemberSchema>;
export type IssueLibraryLoanInput = z.infer<typeof issueLibraryLoanSchema>;

export const updateBookSchema = z
  .object({
    title: z.string().trim().min(1).max(240).optional(),
    subtitle: z.string().trim().max(240).nullable().optional(),
    description: z.string().trim().max(5000).nullable().optional(),
    language: z.string().trim().max(40).nullable().optional(),
    recommendedGrade: z.string().trim().max(80).nullable().optional(),
    keywords: z.array(z.string().trim().min(1).max(60)).max(30).optional(),
    authorNames: z.array(z.string().trim().min(1).max(160)).max(20).optional(),
    editionId: z.string().uuid().optional(),
    categoryId: z.string().uuid().nullable().optional(),
    publisherName: z.string().trim().max(160).nullable().optional(),
    editionLabel: z.string().trim().max(80).nullable().optional(),
    publicationYear: z.number().int().min(1000).max(9999).nullable().optional(),
    isbn: isbnSchema.nullable().optional(),
  })
  .strict();

export const updateLibraryCategorySchema = z
  .object({
    name: z.string().trim().min(2).max(120).optional(),
    code: z
      .string()
      .trim()
      .min(2)
      .max(40)
      .regex(/^[A-Za-z0-9_-]+$/)
      .optional(),
    parentId: z.string().uuid().nullable().optional(),
    isActive: z.boolean().optional(),
  })
  .strict();

export const updateCopySchema = z
  .object({
    shelf: z.string().trim().max(80).nullable().optional(),
    rack: z.string().trim().max(80).nullable().optional(),
    condition: z.enum(libraryCopyConditions).optional(),
    status: z.enum(libraryCopyStatuses).optional(),
    reason: z.string().trim().max(400).optional(),
  })
  .strict();

export const bulkCreateCopiesSchema = z
  .object({
    libraryId: z.string().uuid(),
    editionId: z.string().uuid(),
    quantity: z.number().int().min(1).max(100),
    accessionPrefix: z.string().trim().min(1).max(20).regex(/^[A-Za-z0-9_-]+$/).default("LIB"),
    accessionPattern: z.string().trim().min(3).max(40).default("{PREFIX}-{SEQ:6}"),
    startSequence: z.number().int().min(1).max(9999999).optional(),
    shelf: z.string().trim().max(80).optional(),
    rack: z.string().trim().max(80).optional(),
    purchasedAt: z.string().date().nullable().optional(),
    acquisitionCostMinor: z
      .string()
      .regex(/^(0|[1-9]\d{0,14})$/)
      .nullable()
      .optional(),
    condition: z.enum(libraryCopyConditions).default("NEW"),
  })
  .strict();

export const markLoanLostSchema = z
  .object({
    notes: z.string().trim().max(500).optional(),
  })
  .strict();

export const receiveAcquisitionSchema = z
  .object({
    libraryId: z.string().uuid(),
    method: z.enum(["PURCHASE", "DONATION", "TRANSFER", "REPLACEMENT", "OTHER"]),
    referenceNo: z.string().trim().min(1).max(80),
    supplierOrDonor: z.string().trim().max(160).optional(),
    receivedDate: z.string().date(),
    notes: z.string().trim().max(500).optional(),
    items: z
      .array(
        z.object({
          editionId: z.string().uuid(),
          quantity: z.number().int().min(1).max(100),
          unitCostMinor: z
            .string()
            .regex(/^(0|[1-9]\d{0,14})$/)
            .nullable()
            .optional(),
          accessionPrefix: z.string().trim().min(1).max(20).default("LIB"),
          rack: z.string().trim().max(80).optional(),
          shelf: z.string().trim().max(80).optional(),
          condition: z.enum(libraryCopyConditions).default("NEW"),
        }),
      )
      .min(1)
      .max(50),
  })
  .strict();

export const stockVerificationSchema = z
  .object({
    libraryId: z.string().uuid(),
    sessionTitle: z.string().trim().min(2).max(160),
    rackScope: z.string().trim().max(80).optional(),
    shelfScope: z.string().trim().max(80).optional(),
    scannedCodes: z.array(z.string().trim().min(1).max(104)).min(1).max(2000),
    notes: z.string().trim().max(500).optional(),
    commitAudit: z.boolean().default(true),
  })
  .strict();

export const barcodeLabelBatchSchema = z
  .object({
    libraryId: z.string().uuid(),
    copyIds: z.array(z.string().uuid()).min(1).max(200),
    preset: z.enum(["A4_3x8", "A4_2x7", "A4_4x10", "SINGLE"]).default("A4_3x8"),
    showTitle: z.boolean().default(true),
    showLocation: z.boolean().default(true),
  })
  .strict();

export const libraryCsvImportSchema = z
  .object({
    libraryId: z.string().uuid(),
    mode: z.enum(["preview", "commit"]).default("preview"),
    csvText: z.string().min(1).max(500_000),
    accessionPrefix: z.string().trim().min(1).max(20).default("LIB"),
  })
  .strict();

export const libraryReportQuerySchema = z
  .object({
    libraryId: z.string().uuid().optional(),
    fromDate: z.string().date().optional(),
    toDate: z.string().date().optional(),
    categoryId: z.string().uuid().optional(),
    memberType: z.enum(libraryMemberTypes).optional(),
    format: z.enum(["json", "csv", "pdf"]).optional(),
    reportType: z
      .enum(["summary", "inventory", "circulation", "overdue", "categories", "locations", "fines", "acquisitions"])
      .optional(),
  })
  .strict();
