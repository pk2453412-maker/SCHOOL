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
    cursor: z.string().uuid().optional(),
    limit: listLimitSchema,
  })
  .strict();

export const listLibraryLoansQuerySchema = z
  .object({
    status: z.enum(libraryLoanStatuses).optional(),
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
