import "server-only";
import { createHash } from "node:crypto";
import { writeAuditEvent } from "@arclivo/database/audit";
import type { $Enums, Prisma } from "@arclivo/database/client";
import {
  formatAccessionNumber,
  isValidIsbn10,
  isValidIsbn13,
  parseBookImportCsv,
} from "@arclivo/library/catalog";
import { calculateDueAt, calculateOverdueFine, getSchoolDayBoundaries } from "@arclivo/library/circulation";
import {
  barcodeLabelBatchSchema,
  bulkCreateCopiesSchema,
  libraryCsvImportSchema,
  libraryReportQuerySchema,
  markLoanLostSchema,
  receiveAcquisitionSchema,
  stockVerificationSchema,
  updateBookSchema,
  updateCopySchema,
  updateLibraryCategorySchema,
} from "@arclivo/library/schemas";
import {
  assertLibraryBranchAccess,
  LibraryServiceError,
  runLibraryTransaction,
  type LibraryTransactionScope,
} from "./library-auth";
import { generateBarcodeLabelsPdf } from "./library-barcode-pdf.service";
import { normalizeLibraryScan } from "@arclivo/portal-core";
import { lockCopyNumbers,copyCodeFilter,eligibleWaitingMember,activeReservationFilter, getLibraryBranchVisibility } from "./library.service";

function todayUtc(now = new Date()): Date {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
}

function normalizedName(value: string): string {
  return value.trim().replace(/\s+/g, " ").toLocaleLowerCase("en-US");
}

function splitIsbn(isbn: string | null | undefined): { isbn10: string | null; isbn13: string | null } {
  if (!isbn) return { isbn10: null, isbn13: null };
  return {
    isbn10: isValidIsbn10(isbn) ? isbn : null,
    isbn13: isValidIsbn13(isbn) ? isbn : null,
  };
}

function isUniqueConstraintError(error: unknown): boolean {
  return typeof error === "object" && error !== null && "code" in error && error.code === "P2002";
}

async function resolveLibraryAndAssertAccess(
  transaction: Prisma.TransactionClient,
  scope: LibraryTransactionScope,
  libraryId: string,
  permission: string,
) {
  const library = await transaction.library.findFirst({
    where: { id: libraryId, schoolId: scope.schoolId },
    select: { id: true, name: true, code: true, branchId: true, isActive: true },
  });
  if (!library) {
    throw new LibraryServiceError("Library not found in this school.", 404, "LIBRARY_NOT_FOUND");
  }
  await assertLibraryBranchAccess(transaction, scope, permission, library.branchId);
  return library;
}

async function visibleLibraryIds(
  transaction: Prisma.TransactionClient,
  scope: LibraryTransactionScope,
  libraryId?: string,
  permission = "library.view",
): Promise<string[] | null> {
  if (libraryId) {
    await resolveLibraryAndAssertAccess(transaction, scope, libraryId, permission);
    return [libraryId];
  }
  const visibility = await getLibraryBranchVisibility(transaction, scope, permission);
  if (!visibility.branchIds && visibility.includeUnassigned) return null;
  const libraries = await transaction.library.findMany({
    where: {
      schoolId: scope.schoolId,
      OR: [
        ...(visibility.includeUnassigned ? [{ branchId: null }] : []),
        ...(visibility.branchIds ? [{ branchId: { in: visibility.branchIds } }] : []),
      ],
    },
    select: { id: true },
  });
  return libraries.map(({ id }) => id);
}

async function resolveCurrencyCode(
  transaction: Prisma.TransactionClient,
  schoolId: string,
): Promise<string> {
  const school = await transaction.school.findUnique({
    where: { id: schoolId },
    select: { defaultCurrency: true },
  });
  if (!school) throw new LibraryServiceError("School currency is unavailable.", 409, "CURRENCY_UNAVAILABLE");
  return school.defaultCurrency;
}

/**
 * Generates sequential unique accession numbers & barcodes inside a transaction
 * without ever renumbering or reusing historical identifiers.
 */
async function nextCopyIdentifiers(
  transaction: Prisma.TransactionClient,
  input: {
    schoolId: string;
    libraryId: string;
    prefix: string;
    pattern: string;
    startSequence?: number;
    count: number;
  },
): Promise<Array<{ accessionNumber: string; barcode: string }>> {
  await lockCopyNumbers(transaction, input.schoolId);
  const existingCount = await transaction.libraryBookCopy.count({
    where: { schoolId: input.schoolId, libraryId: input.libraryId },
  });
  let seq = input.startSequence ?? existingCount + 1;
  const allocated: Array<{ accessionNumber: string; barcode: string }> = [];

  while (allocated.length < input.count) {
    const accessionNumber = formatAccessionNumber(input.pattern, seq, { prefix: input.prefix });
    const barcode = accessionNumber.replace(/[^A-Za-z0-9]/g, "").toUpperCase() || accessionNumber;
    seq += 1;

    if (
      accessionNumber.length > 64 ||
      !normalizeLibraryScan(accessionNumber, "copy") ||
      !normalizeLibraryScan(barcode, "copy")
    ) {
      throw new LibraryServiceError(
        "Choose a different accession prefix or pattern.",
        400,
        "INVALID_COPY_CODE",
      );
    }
    const collision = await transaction.libraryBookCopy.findFirst({
      where: {
        schoolId: input.schoolId,
        ...copyCodeFilter([accessionNumber, barcode]),
      },
      select: { id: true },
    });
    if (collision) continue;
    allocated.push({ accessionNumber, barcode });
  }
  return allocated;
}

const ALLOWED_COPY_STATUS_TRANSITIONS: Readonly<Record<$Enums.LibraryCopyStatus, readonly $Enums.LibraryCopyStatus[]>> = {
  AVAILABLE: ["AVAILABLE", "DAMAGED", "UNDER_REPAIR", "LOST", "WITHDRAWN"],
  ON_LOAN: ["ON_LOAN"], // Must go through return or mark-lost workflow!
  RESERVED: ["RESERVED"],
  DAMAGED: ["DAMAGED", "UNDER_REPAIR", "AVAILABLE", "LOST", "WITHDRAWN"],
  UNDER_REPAIR: ["UNDER_REPAIR", "AVAILABLE", "DAMAGED", "LOST", "WITHDRAWN"],
  LOST: ["LOST", "AVAILABLE", "WITHDRAWN"],
  WITHDRAWN: ["WITHDRAWN"],
};

export async function getLibraryBookDetail(titleId: string) {
  return runLibraryTransaction("library.view", async (transaction, scope) => {
    const visibility = await getLibraryBranchVisibility(transaction, scope, "library.view");
    const visibleCopies = visibility.branchIds || !visibility.includeUnassigned
      ? { library: { OR: [
          ...(visibility.includeUnassigned ? [{ branchId: null }] : []),
          ...(visibility.branchIds ? [{ branchId: { in: visibility.branchIds } }] : []),
        ] } }
      : {};
    const title = await transaction.libraryBookTitle.findFirst({
      where: { id: titleId, schoolId: scope.schoolId },
      include: {
        authors: { orderBy: { sortOrder: "asc" }, include: { author: true } },
        editions: {
          include: {
            category: true,
            copies: {
              where: visibleCopies,
              include: { library: { select: { id: true, name: true, code: true } } },
              orderBy: { accessionNumber: "asc" },
            },
          },
        },
      },
    });
    if (!title) {
      throw new LibraryServiceError("Book title not found.", 404, "BOOK_NOT_FOUND");
    }

    const allCopies = title.editions.flatMap((e) => e.copies);
    const counts = {
      total: allCopies.length,
      available: allCopies.filter((c) => c.status === "AVAILABLE").length,
      onLoan: allCopies.filter((c) => c.status === "ON_LOAN").length,
      reserved: allCopies.filter((c) => c.status === "RESERVED").length,
      damagedOrRepair: allCopies.filter((c) => c.status === "DAMAGED" || c.status === "UNDER_REPAIR").length,
      lost: allCopies.filter((c) => c.status === "LOST").length,
      withdrawn: allCopies.filter((c) => c.status === "WITHDRAWN").length,
    };

    return {
      ...title,
      editions: title.editions.map((e) => ({
        ...e,
        copies: e.copies.map((c) => ({
          ...c,
          acquisitionCostMinor: c.acquisitionCostMinor?.toString() ?? null,
        })),
      })),
      counts,
    };
  });
}

export async function resolveLibraryStudentCard(libraryId: string, rawCode: string) {
  // Treat the printed URL as data. Verification always happens in this tenant transaction.
  const url = URL.canParse(rawCode, "https://card.invalid")
    ? new URL(rawCode, "https://card.invalid")
    : null;
  const ref = url?.searchParams.get("ref") ?? "";
  const token = url?.searchParams.get("t") ?? "";
  if (
    !url ||
    !["https:", "http:"].includes(url.protocol) ||
    url.username ||
    url.password ||
    url.pathname !== "/api/v1/public/id-cards/verify" ||
    !/^[\w-]{1,64}$/.test(ref) ||
    !/^[\w-]{10,128}$/.test(token)
  ) {
    throw new LibraryServiceError(
      "Scan an official student card or search for the member manually.",
      400,
      "INVALID_CARD",
    );
  }

  return runLibraryTransaction("library.view", async (transaction, scope) => {
    await resolveLibraryAndAssertAccess(transaction, scope, libraryId, "library.view");
    const member = await transaction.libraryMember.findFirst({
      where: {
        schoolId: scope.schoolId,
        libraryId,
        student: {
          is: {
            archivedAt: null,
            status: "ACTIVE",
            identityCards: {
              some: {
                qrReferenceCode: ref,
                qrTokenHash: createHash("sha256").update(token).digest("hex"),
                status: "ACTIVE",
                revokedAt: null,
                OR: [
                  { expiresAt: null },
                  {
                    expiresAt: {
                      gte: getSchoolDayBoundaries(new Date(), scope.timezone).dateStartsAt,
                    },
                  },
                ],
              },
            },
          },
        },
      },
      select: { id: true },
    });
    if (!member) {
      throw new LibraryServiceError(
        "No valid student card matched a member of this library.",
        404,
        "MEMBER_NOT_FOUND",
      );
    }
    return { memberId: member.id };
  });
}

export async function updateLibraryBook(titleId: string, rawInput: unknown) {
  const input = updateBookSchema.parse(rawInput);
  return runLibraryTransaction("library.manage_books", async (transaction, scope) => {
    const existing = await transaction.libraryBookTitle.findFirst({
      where: { id: titleId, schoolId: scope.schoolId },
      select: { id: true },
    });
    if (!existing) {
      throw new LibraryServiceError("Book title not found.", 404, "BOOK_NOT_FOUND");
    }

    try {
      await transaction.libraryBookTitle.update({
        where: { id_schoolId: { id: titleId, schoolId: scope.schoolId } },
        data: {
          ...(input.title !== undefined ? { title: input.title } : {}),
          ...(input.subtitle !== undefined ? { subtitle: input.subtitle } : {}),
          ...(input.description !== undefined ? { description: input.description } : {}),
          ...(input.language !== undefined ? { language: input.language } : {}),
          ...(input.recommendedGrade !== undefined
            ? { recommendedGrade: input.recommendedGrade }
            : {}),
          ...(input.keywords !== undefined ? { keywords: input.keywords } : {}),
        },
      });

      if (input.authorNames) {
        await transaction.libraryBookTitleAuthor.deleteMany({
          where: { schoolId: scope.schoolId, titleId },
        });
        const authors = Array.from(
          new Map(input.authorNames.map((name) => [normalizedName(name), name])).values(),
        );
        for (const [idx, authorName] of authors.entries()) {
          const norm = normalizedName(authorName);
          const author = await transaction.libraryAuthor.upsert({
            where: { schoolId_normalizedName: { schoolId: scope.schoolId, normalizedName: norm } },
            create: { schoolId: scope.schoolId, name: authorName, normalizedName: norm },
            update: {},
          });
          await transaction.libraryBookTitleAuthor.create({
            data: { schoolId: scope.schoolId, titleId, authorId: author.id, sortOrder: idx },
          });
        }
      }

      if (
        !input.editionId &&
        [
          input.categoryId,
          input.isbn,
          input.publisherName,
          input.publicationYear,
          input.editionLabel,
        ].some((value) => value !== undefined)
      ) {
        throw new LibraryServiceError(
          "Select an edition to edit its details.",
          400,
          "EDITION_REQUIRED",
        );
      }
      if (input.editionId) {
        const edition = await transaction.libraryBookEdition.findFirst({
          where: { id: input.editionId, schoolId: scope.schoolId, titleId },
          select: { id: true },
        });
        if (!edition) {
          throw new LibraryServiceError(
            "Edition not found for this title.",
            404,
            "EDITION_NOT_FOUND",
          );
        }
        if (
          input.categoryId &&
          !(await transaction.libraryCategory.findFirst({
            where: { schoolId: scope.schoolId, id: input.categoryId, isActive: true },
            select: { id: true },
          }))
        ) {
          throw new LibraryServiceError(
            "Select an active category from this school.",
            404,
            "CATEGORY_NOT_FOUND",
          );
        }
        const isbnFields = input.isbn !== undefined ? splitIsbn(input.isbn) : {};
        await transaction.libraryBookEdition.update({
          where: { id_schoolId: { id: input.editionId, schoolId: scope.schoolId } },
          data: {
            ...(input.categoryId !== undefined ? { categoryId: input.categoryId } : {}),
            ...(input.publisherName !== undefined ? { publisherName: input.publisherName } : {}),
            ...(input.editionLabel !== undefined ? { editionLabel: input.editionLabel } : {}),
            ...(input.publicationYear !== undefined
              ? { publicationYear: input.publicationYear }
              : {}),
            ...isbnFields,
          },
        });
      }

      await writeAuditEvent(
        transaction,
        {
          schoolId: scope.schoolId,
          actorId: scope.actor.userId,
          actorMembershipId: scope.actor.membershipId!,
        },
        {
          action: "library.book_updated",
          entityType: "library_book_title",
          entityId: titleId,
          metadata: {},
        },
      );

      return transaction.libraryBookTitle.findFirst({
        where: { id: titleId, schoolId: scope.schoolId },
        include: {
          authors: { orderBy: { sortOrder: "asc" }, include: { author: true } },
          editions: { include: { category: true } },
        },
      });
    } catch (error) {
      if (isUniqueConstraintError(error)) {
        throw new LibraryServiceError(
          "Another edition already uses that ISBN.",
          409,
          "ISBN_EXISTS",
        );
      }
      throw error;
    }
  });
}

export async function updateLibraryCategory(categoryId: string, rawInput: unknown) {
  const input = updateLibraryCategorySchema.parse(rawInput);
  return runLibraryTransaction("library.manage_books", async (transaction, scope) => {
    const existing = await transaction.libraryCategory.findFirst({
      where: { id: categoryId, schoolId: scope.schoolId },
      select: { id: true },
    });
    if (!existing) {
      throw new LibraryServiceError("Category not found.", 404, "CATEGORY_NOT_FOUND");
    }
    if (input.parentId === categoryId) {
      throw new LibraryServiceError("A category cannot be its own parent.", 400, "INVALID_PARENT");
    }
    if (input.parentId) {
      const parent = await transaction.libraryCategory.findFirst({
        where: { id: input.parentId, schoolId: scope.schoolId },
        select: { id: true },
      });
      if (!parent) {
        throw new LibraryServiceError("Parent category not found.", 404, "CATEGORY_NOT_FOUND");
      }
    }
    try {
      const updated = await transaction.libraryCategory.update({
        where: { id_schoolId: { id: categoryId, schoolId: scope.schoolId } },
        data: {
          ...(input.name !== undefined ? { name: input.name } : {}),
          ...(input.code !== undefined ? { code: input.code.toUpperCase() } : {}),
          ...(input.parentId !== undefined ? { parentId: input.parentId } : {}),
          ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
        },
      });
      await writeAuditEvent(
        transaction,
        { schoolId: scope.schoolId, actorId: scope.actor.userId, actorMembershipId: scope.actor.membershipId! },
        {
          action: "library.category_updated",
          entityType: "library_category",
          entityId: categoryId,
          metadata: { isActive: updated.isActive },
        },
      );
      return updated;
    } catch (error) {
      if (isUniqueConstraintError(error)) {
        throw new LibraryServiceError("Category code already exists.", 409, "CATEGORY_EXISTS");
      }
      throw error;
    }
  });
}

export async function getLibraryCopyDetail(copyId: string) {
  return runLibraryTransaction("library.view", async (transaction, scope) => {
    const copy = await transaction.libraryBookCopy.findFirst({
      where: { id: copyId, schoolId: scope.schoolId },
      include: {
        library: { select: { id: true, name: true, code: true, branchId: true } },
        edition: { include: { title: true, category: true } },
        loans: {
          orderBy: { issuedAt: "desc" },
          take: 25,
          include: {
            member: {
              select: {
                id: true,
                membershipNo: true,
                memberType: true,
                student: { select: { preferredDisplayName: true } },
                employee: { select: { displayName: true } },
              },
            },
            renewals: { orderBy: { renewalNumber: "asc" } },
          },
        },
      },
    });
    if (!copy) {
      throw new LibraryServiceError("Physical copy not found.", 404, "COPY_NOT_FOUND");
    }
    await assertLibraryBranchAccess(transaction, scope, "library.view", copy.library.branchId);
    return {
      ...copy,
      acquisitionCostMinor: copy.acquisitionCostMinor?.toString() ?? null,
      loans: copy.loans.map((l) => ({
        ...l,
        fineQuotedMinor: l.fineQuotedMinor?.toString() ?? null,
        memberName: l.member.student?.preferredDisplayName ?? l.member.employee?.displayName ?? l.member.membershipNo,
      })),
    };
  });
}

export async function lookupLibraryCopyByCode(rawCode: string) {
  const code = rawCode.trim();
  if (!code || code.length > 100) {
    throw new LibraryServiceError(
      "A barcode or accession number is required.",
      400,
      "CODE_REQUIRED",
    );
  }
  return runLibraryTransaction("library.view", async (transaction, scope) => {
    const allowedIds = await visibleLibraryIds(transaction, scope);
    const where = {
      schoolId: scope.schoolId,
      ...(allowedIds ? { libraryId: { in: allowedIds } } : {}),
    };
    const include = {
      library: { select: { id: true, name: true, code: true, branchId: true } },
      edition: { include: { title: true, category: true } },
      loans: {
        where: { status: "ACTIVE" },
        take: 1,
        include: {
          member: {
            select: {
              id: true,
              membershipNo: true,
              memberType: true,
              status: true,
              validFrom: true,
              validUntil: true,
              student: { select: { preferredDisplayName: true } },
              employee: { select: { displayName: true } },
            },
          },
          renewals: {
            select: { renewalNumber: true },
            orderBy: { renewalNumber: "desc" },
            take: 1,
          },
        },
      },
    } satisfies Prisma.LibraryBookCopyInclude;
    // A reader cannot distinguish an accession number from another copy’s barcode.
    const matches = await transaction.libraryBookCopy.findMany({
      where: {
        ...where,
        ...copyCodeFilter([code.replace(/^LIB:/i,"")]),
      },
      include,
      take: 2,
    });
    if (matches.length > 1) {
      throw new LibraryServiceError(
        "More than one visible copy matched this code. Use a unique copy barcode.",
        409,
        "AMBIGUOUS_COPY_CODE",
      );
    }
    const copy = matches[0];
    if (!copy) {
      throw new LibraryServiceError(
        "No registered physical copy matched that barcode or accession number.",
        404,
        "COPY_NOT_FOUND",
      );
    }
    await assertLibraryBranchAccess(transaction, scope, "library.view", copy.library.branchId);
    const activeLoan = copy.loans[0] ?? null;
    const now = new Date();
    const today = getSchoolDayBoundaries(now, scope.timezone).dateStartsAt;
    const edition = {
      schoolId: scope.schoolId,
      libraryId: copy.libraryId,
      editionId: copy.editionId,
    };
    let priorityMemberId: string | null = null;
    if (["RESERVED", "AVAILABLE"].includes(copy.status)) {
      const ready =
        copy.status === "RESERVED"
          ? await transaction.libraryReservation.findFirst({
              where: {
                ...edition,
                copyId: copy.id,
                status: "READY",
                OR: [{ readyUntil: null }, { readyUntil: { gt: now } }],
              },
              select: { memberId: true },
            })
          : null;
      const first =
        ready ??
        (await transaction.libraryReservation.findFirst({
          where: { ...edition, status: "WAITING", ...eligibleWaitingMember(today) },
          orderBy: [{ createdAt: "asc" }, { id: "asc" }],
          select: { memberId: true },
        }));
      priorityMemberId = first?.memberId ?? null;
    }
    const renewalCount = activeLoan?.renewals[0]?.renewalNumber ?? 0;
    let renewalBlock: string | null = null;
    let renewalDueAt: string | null = null;
    let fineQuote: { amountMinor: string; currencyCode: string } | null = null;
    if (activeLoan) {
      const member = activeLoan.member;
      const policy = await transaction.libraryPolicy.findFirst({
        where: {
          schoolId: scope.schoolId,
          libraryId: copy.libraryId,
          memberType: member.memberType,
          isActive: true,
        },
      });
      if (!policy) renewalBlock = "No active borrowing policy";
      else {
        const quote = calculateOverdueFine({
          dueAt: activeLoan.dueAt,
          returnedAt: today,
          graceDays: policy.graceDays,
          fineMinorPerDay: policy.fineMinorPerDay,
        });
        fineQuote = {
          amountMinor: quote.amountMinor.toString(),
          currencyCode: policy.fineCurrencyCode,
        };
        if (
          member.status !== "ACTIVE" ||
          member.validFrom > today ||
          (member.validUntil && member.validUntil < today)
        )
          renewalBlock = "Membership is not active";
        else if (renewalCount >= policy.maxRenewals) renewalBlock = "Renewal limit reached";
        else if (
          await transaction.libraryReservation.count({
            where: { ...edition, ...activeReservationFilter(now) },
          })
        )
          renewalBlock = "A reservation prevents renewal";
        else
          renewalDueAt = calculateDueAt(
            activeLoan.dueAt > today ? activeLoan.dueAt : today,
            policy.loanDays,
          ).toISOString();
      }
    }
    return {
      copy: {
        id: copy.id,
        priorityMemberId,
        libraryId: copy.libraryId,
        libraryName: copy.library.name,
        accessionNumber: copy.accessionNumber,
        barcode: copy.barcode,
        status: copy.status,
        condition: copy.condition,
        rack: copy.rack,
        shelf: copy.shelf,
        title: copy.edition.title.title,
        editionLabel: copy.edition.editionLabel,
        categoryName: copy.edition.category?.name ?? null,
      },
      activeLoan: activeLoan
        ? {
            id: activeLoan.id,
            issuedAt: activeLoan.issuedAt.toISOString(),
            dueAt: activeLoan.dueAt.toISOString(),
            renewalCount,
            renewalBlock,
            renewalDueAt,
            fineQuote,
            memberId: activeLoan.member.id,
            membershipNo: activeLoan.member.membershipNo,
            memberType: activeLoan.member.memberType,
            memberName:
              activeLoan.member.student?.preferredDisplayName ??
              activeLoan.member.employee?.displayName ??
              activeLoan.member.membershipNo,
          }
        : null,
    };
  });
}

export async function updateLibraryCopy(copyId: string, rawInput: unknown) {
  const input = updateCopySchema.parse(rawInput);
  return runLibraryTransaction("library.manage_books", async (transaction, scope) => {
    const existing = await transaction.libraryBookCopy.findFirst({
      where: { id: copyId, schoolId: scope.schoolId },
      include: { library: { select: { branchId: true } } },
    });
    if (!existing) {
      throw new LibraryServiceError("Physical copy not found.", 404, "COPY_NOT_FOUND");
    }
    await assertLibraryBranchAccess(
      transaction,
      scope,
      "library.manage_books",
      existing.library.branchId,
    );

    if (input.status && input.status !== existing.status) {
      const allowed = ALLOWED_COPY_STATUS_TRANSITIONS[existing.status] ?? [];
      if (!allowed.includes(input.status)) {
        throw new LibraryServiceError(
          `Cannot change copy status from ${existing.status} to ${input.status}. Use return or mark-lost for active loans.`,
          409,
          "INVALID_STATUS_TRANSITION",
        );
      }
    }

    const status = input.status ?? existing.status;
    const condition = input.condition ?? existing.condition;
    if (
      (["AVAILABLE","RESERVED"].includes(status) && condition === "DAMAGED") ||
      (status === "DAMAGED" && condition !== "DAMAGED")
    )
      throw new LibraryServiceError(
        "Set the condition and availability together for damaged copies.",
        409,
        "COPY_CONDITION_CONFLICT",
      );
    if (existing.status === "ON_LOAN" && condition !== existing.condition)
      throw new LibraryServiceError("Record the condition on return.", 409, "COPY_ON_LOAN");
    const changed = await transaction.libraryBookCopy.updateMany({
      where: {
        id: copyId,
        schoolId: scope.schoolId,
        status: existing.status,
        updatedAt: existing.updatedAt,
      },
      data: {
        ...(input.shelf !== undefined ? { shelf: input.shelf } : {}),
        ...(input.rack !== undefined ? { rack: input.rack } : {}),
        ...(input.condition !== undefined ? { condition: input.condition } : {}),
        ...(input.status !== undefined ? { status: input.status } : {}),
      },
    });
    if (changed.count !== 1) {
      throw new LibraryServiceError(
        "Copy status changed. Reload the copy before editing it.",
        409,
        "COPY_CHANGED",
      );
    }
    const updated = await transaction.libraryBookCopy.findUniqueOrThrow({
      where: { id_schoolId: { id: copyId, schoolId: scope.schoolId } },
    });

    await writeAuditEvent(
      transaction,
      {
        schoolId: scope.schoolId,
        actorId: scope.actor.userId,
        actorMembershipId: scope.actor.membershipId!,
      },
      {
        action: "library.copy_updated",
        entityType: "library_book_copy",
        entityId: copyId,
        metadata: {
          previousStatus: existing.status,
          nextStatus: updated.status,
          condition: updated.condition,
          reason: input.reason ?? "",
        },
      },
    );

    return { ...updated, acquisitionCostMinor: updated.acquisitionCostMinor?.toString() ?? null };
  });
}

export async function bulkAddLibraryCopies(rawInput: unknown) {
  const input = bulkCreateCopiesSchema.parse(rawInput);
  return runLibraryTransaction("library.manage_books", async (transaction, scope) => {
    const library = await resolveLibraryAndAssertAccess(
      transaction,
      scope,
      input.libraryId,
      "library.manage_books",
    );
    const edition = await transaction.libraryBookEdition.findFirst({
      where: { id: input.editionId, schoolId: scope.schoolId },
      select: { id: true, title: { select: { title: true } } },
    });
    if (!edition) {
      throw new LibraryServiceError("Book edition not found.", 404, "EDITION_NOT_FOUND");
    }
    if (!library.isActive)
      throw new LibraryServiceError("This library is inactive.", 409, "LIBRARY_INACTIVE");
    const currencyCode = await resolveCurrencyCode(transaction, scope.schoolId);
    const identifiers = await nextCopyIdentifiers(transaction, {
      schoolId: scope.schoolId,
      libraryId: library.id,
      prefix: input.accessionPrefix,
      pattern: input.accessionPattern,
      startSequence: input.startSequence,
      count: input.quantity,
    });

    const created: Array<{ id: string; accessionNumber: string; barcode: string; status: string }> =
      [];
    for (const idPair of identifiers) {
      const row = await transaction.libraryBookCopy.create({
        data: {
          schoolId: scope.schoolId,
          libraryId: library.id,
          editionId: edition.id,
          accessionNumber: idPair.accessionNumber,
          barcode: idPair.barcode,
          shelf: input.shelf ?? null,
          rack: input.rack ?? null,
          purchasedAt: input.purchasedAt ? new Date(`${input.purchasedAt}T00:00:00.000Z`) : null,
          acquisitionCostMinor: input.acquisitionCostMinor
            ? BigInt(input.acquisitionCostMinor)
            : null,
          currencyCode: input.acquisitionCostMinor ? currencyCode : null,
          condition: input.condition,
          status: input.condition === "DAMAGED" ? "DAMAGED" : "AVAILABLE",
        },
        select: { id: true, accessionNumber: true, barcode: true, status: true },
      });
      created.push(row);
    }

    await writeAuditEvent(
      transaction,
      {
        schoolId: scope.schoolId,
        actorId: scope.actor.userId,
        actorMembershipId: scope.actor.membershipId!,
      },
      {
        action: "library.copies_bulk_added",
        entityType: "library_book_edition",
        entityId: edition.id,
        metadata: { libraryId: library.id, count: created.length },
      },
    );

    return { created, title: edition.title.title };
  });
}

export async function getLibraryLocationsSummary(libraryId?: string) {
  return runLibraryTransaction("library.view", async (transaction, scope) => {
    const allowedIds = await visibleLibraryIds(transaction, scope, libraryId);
    const copies = await transaction.libraryBookCopy.findMany({
      where: { schoolId: scope.schoolId, ...(allowedIds ? { libraryId: { in: allowedIds } } : {}) },
      select: {
        libraryId: true,
        rack: true,
        shelf: true,
        status: true,
        library: { select: { name: true, code: true } },
      },
    });
    const buckets = new Map<
      string,
      {
        key: string;
        libraryId: string;
        libraryName: string;
        rack: string;
        shelf: string;
        total: number;
        available: number;
        onLoan: number;
        reserved: number;
        issues: number;
      }
    >();

    for (const c of copies) {
      const rack = c.rack?.trim() || "Unassigned";
      const shelf = c.shelf?.trim() || "Unassigned";
      const key = `${c.libraryId}::${rack}::${shelf}`;
      const existing = buckets.get(key) ?? {
        key,
        libraryId: c.libraryId,
        libraryName: c.library.name,
        rack,
        shelf,
        total: 0,
        available: 0,
        onLoan: 0,
        reserved: 0,
        issues: 0,
      };
      existing.total += 1;
      if (c.status === "AVAILABLE") existing.available += 1;
      else if (c.status === "ON_LOAN") existing.onLoan += 1;
      else if (c.status === "RESERVED") existing.reserved += 1;
      else existing.issues += 1;
      buckets.set(key, existing);
    }

    return Array.from(buckets.values()).sort((a, b) => a.key.localeCompare(b.key));
  });
}

export async function getLibraryMemberDetail(memberId: string) {
  return runLibraryTransaction("library.view", async (transaction, scope) => {
    const member = await transaction.libraryMember.findFirst({
      where: { id: memberId, schoolId: scope.schoolId },
      include: {
        library: { select: { id: true, name: true, code: true, branchId: true } },
        student: {
          select: { id: true, preferredDisplayName: true, admissionNumber: true, status: true },
        },
        employee: { select: { id: true, displayName: true, employeeCode: true } },
        loans: {
          orderBy: { issuedAt: "desc" },
          take: 50,
          include: {
            copy: { include: { edition: { include: { title: true } } } },
            renewals: { select: { id: true } },
          },
        },
        reservations: {
          orderBy: { createdAt: "desc" },
          take: 25,
          include: { edition: { include: { title: true } } },
        },
      },
    });
    if (!member) {
      throw new LibraryServiceError("Library member not found.", 404, "MEMBER_NOT_FOUND");
    }
    await assertLibraryBranchAccess(transaction, scope, "library.view", member.library.branchId);

    const policy = await transaction.libraryPolicy.findFirst({
      where: {
        schoolId: scope.schoolId,
        libraryId: member.libraryId,
        memberType: member.memberType,
        isActive: true,
      },
    });
    const today = getSchoolDayBoundaries(new Date(), scope.timezone).dateStartsAt;
    const memberLoans = { schoolId: scope.schoolId, memberId: member.id };
    const activeLoanCount = await transaction.libraryLoan.count({
      where: { ...memberLoans, status: "ACTIVE" },
    });
    const overdueCount = await transaction.libraryLoan.count({
      where: { ...memberLoans, status: "ACTIVE", dueAt: { lt: today } },
    });
    const quotes = await transaction.libraryLoan.aggregate({
      where: memberLoans,
      _sum: { fineQuotedMinor: true },
    });

    return {
      schoolDate: today.toISOString().slice(0, 10),
      issueDueAt: policy ? calculateDueAt(today, policy.loanDays).toISOString() : null,
      member: {
        id: member.id,
        libraryId: member.libraryId,
        updatedAt: member.updatedAt.toISOString(),
        membershipNo: member.membershipNo,
        memberType: member.memberType,
        status: member.status,
        validFrom: member.validFrom.toISOString().slice(0, 10),
        validUntil: member.validUntil ? member.validUntil.toISOString().slice(0, 10) : null,
        libraryName: member.library.name,
        displayName:
          member.student?.preferredDisplayName ??
          member.employee?.displayName ??
          member.membershipNo,
        identityCode: member.student?.admissionNumber ?? member.employee?.employeeCode ?? null,
      },
      policy: policy
        ? {
            maxLoans: policy.maxLoans,
            loanDays: policy.loanDays,
            maxRenewals: policy.maxRenewals,
            graceDays: policy.graceDays,
            fineMinorPerDay: policy.fineMinorPerDay.toString(),
            fineCurrencyCode: policy.fineCurrencyCode,
          }
        : null,
      eligibility: {
        activeLoanCount,
        overdueCount,
        remainingCapacity: policy ? Math.max(0, policy.maxLoans - activeLoanCount) : null,
        totalQuotedFinesMinor: (quotes._sum.fineQuotedMinor ?? 0n).toString(),
      },
      loans: member.loans.map((l) => ({
        id: l.id,
        status: l.status,
        issuedAt: l.issuedAt.toISOString(),
        dueAt: l.dueAt.toISOString(),
        returnedAt: l.returnedAt ? l.returnedAt.toISOString() : null,
        isOverdue: l.status === "ACTIVE" && l.dueAt < today,
        renewalCount: l.renewals.length,
        fineQuotedMinor: l.fineQuotedMinor?.toString() ?? null,
        title: l.copy.edition.title.title,
        accessionNumber: l.copy.accessionNumber,
        barcode: l.copy.barcode,
      })),
      reservations: member.reservations.map((r) => ({
        id: r.id,
        status: r.status,
        createdAt: r.createdAt.toISOString(),
        readyUntil: r.readyUntil ? r.readyUntil.toISOString() : null,
        title: r.edition.title.title,
      })),
    };
  });
}

export async function listLibraryOverdueLoans(libraryId?: string) {
  return runLibraryTransaction("library.view", async (transaction, scope) => {
    const allowedIds = await visibleLibraryIds(transaction, scope, libraryId);
    const today = getSchoolDayBoundaries(new Date(), scope.timezone).dateStartsAt;
    const loans = await transaction.libraryLoan.findMany({
      where: {
        schoolId: scope.schoolId,
        status: "ACTIVE",
        dueAt: { lt: today },
        ...(allowedIds ? { libraryId: { in: allowedIds } } : {}),
      },
      orderBy: { dueAt: "asc" },
      include: {
        library: { select: { id: true, name: true } },
        member: {
          select: {
            id: true,
            membershipNo: true,
            memberType: true,
            student: { select: { preferredDisplayName: true } },
            employee: { select: { displayName: true } },
          },
        },
        copy: {
          include: {
            edition: { include: { title: true, category: true } },
          },
        },
      },
    });
    const policies = await transaction.libraryPolicy.findMany({
      where: { schoolId: scope.schoolId, isActive: true },
    });
    const currencyCode = await resolveCurrencyCode(transaction, scope.schoolId);

    const items = loans.map((l) => {
      const policy = policies.find((p) => p.libraryId === l.libraryId && p.memberType === l.member.memberType);
      const quote = calculateOverdueFine({
        dueAt: l.dueAt,
        returnedAt: today,
        graceDays: policy?.graceDays ?? 0,
        fineMinorPerDay: policy?.fineMinorPerDay ?? 0n,
      });
      const elapsedDays = Math.max(0, Math.floor((today.getTime() - todayUtc(l.dueAt).getTime()) / 86_400_000));
      const bucket = elapsedDays <= 7 ? "1-7" : elapsedDays <= 30 ? "8-30" : "31+";
      return {
        id: l.id,
        libraryId: l.libraryId,
        libraryName: l.library.name,
        bookTitle: l.copy.edition.title.title,
        categoryName: l.copy.edition.category?.name ?? null,
        accessionNumber: l.copy.accessionNumber,
        barcode: l.copy.barcode,
        memberId: l.member.id,
        membershipNo: l.member.membershipNo,
        memberType: l.member.memberType,
        memberName: l.member.student?.preferredDisplayName ?? l.member.employee?.displayName ?? l.member.membershipNo,
        issuedAt: l.issuedAt.toISOString(),
        dueAt: l.dueAt.toISOString(),
        elapsedDays,
        overdueDaysAfterGrace: quote.overdueDays,
        estimatedFineMinor: quote.amountMinor.toString(),
        currencyCode: policy?.fineCurrencyCode ?? currencyCode,
        agingBucket: bucket,
      };
    });

    return {
      currencyCode,
      items,
      aging: {
        days1to7: items.filter((i) => i.agingBucket === "1-7").length,
        days8to30: items.filter((i) => i.agingBucket === "8-30").length,
        days31Plus: items.filter((i) => i.agingBucket === "31+").length,
      },
      totalEstimatedMinor: items.reduce((s, i) => s + BigInt(i.estimatedFineMinor), 0n).toString(),
    };
  });
}

export async function markLibraryLoanLost(loanId: string, rawInput: unknown) {
  const input = markLoanLostSchema.parse(rawInput ?? {});
  return runLibraryTransaction("library.return", async (transaction, scope) => {
    const loan = await transaction.libraryLoan.findFirst({
      where: { id: loanId, schoolId: scope.schoolId },
      include: { library: { select: { branchId: true } }, copy: { select: { id: true, accessionNumber: true } } },
    });
    if (!loan) {
      throw new LibraryServiceError("Loan not found.", 404, "LOAN_NOT_FOUND");
    }
    await assertLibraryBranchAccess(transaction, scope, "library.return", loan.library.branchId);
    // Match circulation's copy-before-loan lock order so a return cannot race a loss.
    await transaction.$queryRaw`
      SELECT "id" FROM "library_book_copies"
      WHERE "id" = ${loan.copyId}::uuid AND "school_id" = ${scope.schoolId}::uuid
      FOR UPDATE
    `;
    const changed = await transaction.libraryLoan.updateMany({
      where: { id: loan.id, schoolId: scope.schoolId, status: "ACTIVE" },
      data: { status: "LOST", returnedAt: new Date() },
    });
    if (changed.count !== 1) {
      throw new LibraryServiceError("Only active loans can be marked lost.", 409, "LOAN_NOT_ACTIVE");
    }
    const copyChanged = await transaction.libraryBookCopy.updateMany({
      where: { id: loan.copyId, schoolId: scope.schoolId, status: "ON_LOAN" },
      data: { status: "LOST" },
    });
    if (copyChanged.count !== 1) {
      throw new LibraryServiceError("This copy is no longer on loan.", 409, "COPY_CHANGED");
    }

    await writeAuditEvent(
      transaction,
      { schoolId: scope.schoolId, actorId: scope.actor.userId, actorMembershipId: scope.actor.membershipId! },
      {
        action: "library.loan_marked_lost",
        entityType: "library_loan",
        entityId: loan.id,
        metadata: { copyId: loan.copyId, accessionNumber: loan.copy.accessionNumber, notes: input.notes ?? "" },
      },
    );

    return { loanId: loan.id, copyId: loan.copyId, status: "LOST" };
  });
}

export async function listLibraryFinesSummary(libraryId?: string) {
  return runLibraryTransaction("library.view", async (transaction, scope) => {
    const allowedIds = await visibleLibraryIds(transaction, scope, libraryId);
    const currencyCode = await resolveCurrencyCode(transaction, scope.schoolId);
    const quotedLoans = await transaction.libraryLoan.findMany({
      where: {
        schoolId: scope.schoolId,
        fineQuotedMinor: { gt: 0n },
        ...(allowedIds ? { libraryId: { in: allowedIds } } : {}),
      },
      orderBy: { returnedAt: "desc" },
      include: {
        member: {
          select: {
            membershipNo: true,
            memberType: true,
            student: { select: { preferredDisplayName: true } },
            employee: { select: { displayName: true } },
          },
        },
        copy: { include: { edition: { include: { title: true } } } },
      },
    });
    const overdue = await listLibraryOverdueLoansInternal(transaction, scope.schoolId, currencyCode, allowedIds, scope.timezone);

    const totalReturnedQuoted = quotedLoans.reduce((s, l) => s + (l.fineQuotedMinor ?? 0n), 0n);
    return {
      currencyCode,
      postingStatus: "QUOTE_ONLY",
      returnedQuotesTotalMinor: totalReturnedQuoted.toString(),
      accruedOverdueTotalMinor: overdue.totalEstimatedMinor,
      returnedQuotes: quotedLoans.map((l) => ({
        id: l.id,
        bookTitle: l.copy.edition.title.title,
        accessionNumber: l.copy.accessionNumber,
        membershipNo: l.member.membershipNo,
        memberType: l.member.memberType,
        memberName: l.member.student?.preferredDisplayName ?? l.member.employee?.displayName ?? l.member.membershipNo,
        dueAt: l.dueAt.toISOString(),
        returnedAt: l.returnedAt ? l.returnedAt.toISOString() : null,
        amountMinor: (l.fineQuotedMinor ?? 0n).toString(),
      })),
      accruedOverdue: overdue.items.filter((i) => BigInt(i.estimatedFineMinor) > 0n),
    };
  });
}

async function listLibraryOverdueLoansInternal(
  transaction: Prisma.TransactionClient,
  schoolId: string,
  currencyCode: string,
  allowedIds: string[] | null,
  timezone: string,
) {
  const today = getSchoolDayBoundaries(new Date(), timezone).dateStartsAt;
  const loans = await transaction.libraryLoan.findMany({
    where: {
      schoolId,
      status: "ACTIVE",
      dueAt: { lt: today },
      ...(allowedIds ? { libraryId: { in: allowedIds } } : {}),
    },
    include: {
      member: {
        select: {
          membershipNo: true,
          memberType: true,
          student: { select: { preferredDisplayName: true } },
          employee: { select: { displayName: true } },
        },
      },
      copy: { include: { edition: { include: { title: true } } } },
    },
  });
  const policies = await transaction.libraryPolicy.findMany({ where: { schoolId, isActive: true } });
  const items = loans.map((l) => {
    const policy = policies.find((p) => p.libraryId === l.libraryId && p.memberType === l.member.memberType);
    const quote = calculateOverdueFine({
      dueAt: l.dueAt,
      returnedAt: today,
      graceDays: policy?.graceDays ?? 0,
      fineMinorPerDay: policy?.fineMinorPerDay ?? 0n,
    });
    return {
      id: l.id,
      bookTitle: l.copy.edition.title.title,
      accessionNumber: l.copy.accessionNumber,
      membershipNo: l.member.membershipNo,
      memberType: l.member.memberType,
      memberName: l.member.student?.preferredDisplayName ?? l.member.employee?.displayName ?? l.member.membershipNo,
      dueAt: l.dueAt.toISOString(),
      overdueDaysAfterGrace: quote.overdueDays,
      estimatedFineMinor: quote.amountMinor.toString(),
    };
  });
  return {
    currencyCode,
    items,
    totalEstimatedMinor: items.reduce((s, i) => s + BigInt(i.estimatedFineMinor), 0n).toString(),
  };
}

export async function receiveAcquisitionBatch(rawInput: unknown) {
  const input = receiveAcquisitionSchema.parse(rawInput);
  return runLibraryTransaction("library.manage_books", async (transaction, scope) => {
    const library = await resolveLibraryAndAssertAccess(
      transaction,
      scope,
      input.libraryId,
      "library.manage_books",
    );
    const currencyCode = await resolveCurrencyCode(transaction, scope.schoolId);
    const receivedDate = new Date(`${input.receivedDate}T00:00:00.000Z`);

    await lockCopyNumbers(transaction, scope.schoolId);
    const [repeat] = await transaction.$queryRaw<Array<{ id: string }>>`
      SELECT id FROM public.read_library_operation_history('library.acquisition_received', ARRAY[${library.id}]::text[])
      WHERE lower(metadata->>'referenceNo')=lower(${input.referenceNo}) AND metadata->>'receivedDate'=${input.receivedDate}
      LIMIT 1
    `;
    if (repeat)
      throw new LibraryServiceError(
        "Receipt already recorded. Check recent acquisitions.",
        409,
        "DUPLICATE_RECEIPT",
      );
    let totalCopies = 0;
    let totalCostMinor = 0n;
    const createdCopies: Array<{
      id: string;
      accessionNumber: string;
      barcode: string;
      title: string;
    }> = [];

    for (const item of input.items) {
      const edition = await transaction.libraryBookEdition.findFirst({
        where: { id: item.editionId, schoolId: scope.schoolId },
        select: { id: true, title: { select: { title: true } } },
      });
      if (!edition) {
        throw new LibraryServiceError(
          `Edition ${item.editionId} not found.`,
          404,
          "EDITION_NOT_FOUND",
        );
      }
      const ids = await nextCopyIdentifiers(transaction, {
        schoolId: scope.schoolId,
        libraryId: library.id,
        prefix: item.accessionPrefix,
        pattern: "{PREFIX}-{SEQ:6}",
        count: item.quantity,
      });
      const unitCost = item.unitCostMinor ? BigInt(item.unitCostMinor) : null;
      for (const pair of ids) {
        const copy = await transaction.libraryBookCopy.create({
          data: {
            schoolId: scope.schoolId,
            libraryId: library.id,
            editionId: edition.id,
            accessionNumber: pair.accessionNumber,
            barcode: pair.barcode,
            rack: item.rack ?? null,
            shelf: item.shelf ?? null,
            purchasedAt: receivedDate,
            acquisitionCostMinor: unitCost,
            currencyCode: unitCost !== null ? currencyCode : null,
            condition: item.condition,
            status: item.condition === "DAMAGED" ? "DAMAGED" : "AVAILABLE",
          },
          select: { id: true, accessionNumber: true, barcode: true },
        });
        createdCopies.push({ ...copy, title: edition.title.title });
        totalCopies += 1;
        if (unitCost !== null) totalCostMinor += unitCost;
      }
    }

    await writeAuditEvent(
      transaction,
      {
        schoolId: scope.schoolId,
        actorId: scope.actor.userId,
        actorMembershipId: scope.actor.membershipId!,
      },
      {
        action: "library.acquisition_received",
        entityType: "library",
        entityId: library.id,
        metadata: {
          referenceNo: input.referenceNo,
          method: input.method,
          supplierOrDonor: input.supplierOrDonor ?? "",
          receivedDate: input.receivedDate,
          totalCopies,
          totalCostMinor: totalCostMinor.toString(),
          currencyCode,
          notes: input.notes ?? "",
        },
      },
    );

    return {
      referenceNo: input.referenceNo,
      method: input.method,
      totalCopies,
      totalCostMinor: totalCostMinor.toString(),
      currencyCode,
      createdCopies,
    };
  });
}

export async function listAcquisitionHistory(libraryId?: string) {
  return runLibraryTransaction("library.view", async (transaction, scope) => {
    const allowedIds = await visibleLibraryIds(transaction, scope, libraryId);
    const rows = await transaction.$queryRaw<
      Array<{
        id: string;
        entity_id: string | null;
        metadata: Record<string, unknown>;
        created_at: Date;
      }>
    >`
      SELECT "id", "entity_id", "metadata", "created_at"
      FROM public.read_library_operation_history('library.acquisition_received', ${allowedIds}::text[])
    `;
    return rows.map((r) => ({
      id: r.id,
      libraryId: r.entity_id,
      createdAt: r.created_at.toISOString(),
      referenceNo: String(r.metadata?.referenceNo ?? "—"),
      method: String(r.metadata?.method ?? "PURCHASE"),
      supplierOrDonor: String(r.metadata?.supplierOrDonor ?? ""),
      receivedDate: String(r.metadata?.receivedDate ?? ""),
      totalCopies: Number(r.metadata?.totalCopies ?? 0),
      totalCostMinor: String(r.metadata?.totalCostMinor ?? "0"),
      currencyCode: String(r.metadata?.currencyCode ?? "INR"),
      notes: String(r.metadata?.notes ?? ""),
    }));
  });
}

export async function runStockVerification(rawInput: unknown) {
  const input = stockVerificationSchema.parse(rawInput);
  return runLibraryTransaction("library.manage_books", async (transaction, scope) => {
    const library = await resolveLibraryAndAssertAccess(
      transaction,
      scope,
      input.libraryId,
      "library.manage_books",
    );
    const expectedCopies = await transaction.libraryBookCopy.findMany({
      where: {
        schoolId: scope.schoolId,
        libraryId: library.id,
        status: { not: "WITHDRAWN" },
        ...(input.rackScope ? { rack: { equals: input.rackScope, mode: "insensitive" } } : {}),
        ...(input.shelfScope ? { shelf: { equals: input.shelfScope, mode: "insensitive" } } : {}),
      },
      include: { edition: { include: { title: true } } },
    });

    const allLibCopies =
      input.rackScope || input.shelfScope
        ? await transaction.libraryBookCopy.findMany({
            where: {
              schoolId: scope.schoolId,
              libraryId: library.id,
              status: { not: "WITHDRAWN" },
            },
            include: { edition: { include: { title: true } } },
          })
        : expectedCopies;

    const codeSet = new Map<string, number>();
    for (const raw of input.scannedCodes) {
      const k = (normalizeLibraryScan(raw, "copy") ?? raw.trim()).toUpperCase();
      if (!k) continue;
      codeSet.set(k, (codeSet.get(k) ?? 0) + 1);
    }

    const expectedIds = new Set(expectedCopies.map((c) => c.id));
    const lookupByCode = new Map<string, (typeof allLibCopies)[number] | null>();
    for (const c of allLibCopies) {
      for (const code of new Set([c.barcode.toUpperCase(), c.accessionNumber.toUpperCase()])) {
        lookupByCode.set(code, lookupByCode.has(code) ? null : c);
      }
    }

    const matchedIds = new Set<string>();
    const verified: Array<{
      accessionNumber: string;
      barcode: string;
      title: string;
      status: string;
      condition: string;
    }> = [];
    const locationMismatches: Array<{
      accessionNumber: string;
      barcode: string;
      title: string;
      actualRack: string | null;
      actualShelf: string | null;
    }> = [];
    const unknownCodes: string[] = [];
    const duplicateScans: string[] = [];

    for (const [code, count] of codeSet.entries()) {
      for (let n = 1; n < count; n++) duplicateScans.push(code);
      const copy = lookupByCode.get(code);
      if (!copy) {
        unknownCodes.push(code);
        continue;
      }
      if (matchedIds.has(copy.id)) {
        duplicateScans.push(code);
        continue;
      }
      matchedIds.add(copy.id);
      if (expectedIds.has(copy.id)) {
        verified.push({
          accessionNumber: copy.accessionNumber,
          barcode: copy.barcode,
          title: copy.edition.title.title,
          status: copy.status,
          condition: copy.condition,
        });
      } else {
        locationMismatches.push({
          accessionNumber: copy.accessionNumber,
          barcode: copy.barcode,
          title: copy.edition.title.title,
          actualRack: copy.rack,
          actualShelf: copy.shelf,
        });
      }
    }

    const unverifiedOnLoan = expectedCopies
      .filter((c) => !matchedIds.has(c.id) && c.status === "ON_LOAN")
      .map((c) => ({
        accessionNumber: c.accessionNumber,
        barcode: c.barcode,
        title: c.edition.title.title,
      }));
    const knownLost = expectedCopies
      .filter((c) => !matchedIds.has(c.id) && c.status === "LOST")
      .map((c) => ({ accessionNumber: c.accessionNumber, title: c.edition.title.title }));
    const missingPending = expectedCopies
      .filter((c) => !matchedIds.has(c.id) && c.status !== "ON_LOAN" && c.status !== "LOST")
      .map((c) => ({
        accessionNumber: c.accessionNumber,
        barcode: c.barcode,
        title: c.edition.title.title,
        status: c.status,
        rack: c.rack,
        shelf: c.shelf,
      }));
    const damagedInScope = expectedCopies
      .filter(
        (c) => c.condition === "DAMAGED" || c.status === "DAMAGED" || c.status === "UNDER_REPAIR",
      )
      .map((c) => ({
        accessionNumber: c.accessionNumber,
        title: c.edition.title.title,
        status: c.status,
        condition: c.condition,
      }));

    if (input.commitAudit) {
      await writeAuditEvent(
        transaction,
        {
          schoolId: scope.schoolId,
          actorId: scope.actor.userId,
          actorMembershipId: scope.actor.membershipId!,
        },
        {
          action: "library.stock_verification",
          entityType: "library",
          entityId: library.id,
          metadata: {
            sessionTitle: input.sessionTitle,
            rackScope: input.rackScope ?? "ALL",
            shelfScope: input.shelfScope ?? "ALL",
            expectedCount: expectedCopies.length,
            verifiedCount: verified.length,
            onLoanCount: unverifiedOnLoan.length,
            pendingCount: missingPending.length,
            knownLostCount: knownLost.length,
            mismatchCount: locationMismatches.length,
            unknownCount: unknownCodes.length,
            notes: input.notes ?? "",
          },
        },
      );
    }

    return {
      sessionTitle: input.sessionTitle,
      libraryName: library.name,
      summary: {
        expectedCount: expectedCopies.length,
        verifiedCount: verified.length,
        onLoanCount: unverifiedOnLoan.length,
        pendingCount: missingPending.length,
        knownLostCount: knownLost.length,
        mismatchCount: locationMismatches.length,
        unknownCount: unknownCodes.length,
        duplicateScanCount: duplicateScans.length,
        damagedCount: damagedInScope.length,
      },
      verified,
      unverifiedOnLoan,
      missingPending,
      knownLost,
      locationMismatches,
      unknownCodes,
      duplicateScans,
      damagedInScope,
    };
  });
}

export async function listStockVerificationHistory(libraryId?: string) {
  return runLibraryTransaction("library.view", async (transaction, scope) => {
    const allowedIds = await visibleLibraryIds(transaction, scope, libraryId);
    const rows = await transaction.$queryRaw<
      Array<{
        id: string;
        entity_id: string | null;
        metadata: Record<string, unknown>;
        created_at: Date;
      }>
    >`
      SELECT "id", "entity_id", "metadata", "created_at"
      FROM public.read_library_operation_history('library.stock_verification', ${allowedIds}::text[])
    `;
    return rows.map((r) => ({
      id: r.id,
      createdAt: r.created_at.toISOString(),
      sessionTitle: String(r.metadata?.sessionTitle ?? "Verification"),
      rackScope: String(r.metadata?.rackScope ?? "ALL"),
      shelfScope: String(r.metadata?.shelfScope ?? "ALL"),
      expectedCount: Number(r.metadata?.expectedCount ?? 0),
      verifiedCount: Number(r.metadata?.verifiedCount ?? 0),
      pendingCount: Number(r.metadata?.pendingCount ?? 0),
      mismatchCount: Number(r.metadata?.mismatchCount ?? 0),
      unknownCount: Number(r.metadata?.unknownCount ?? 0),
    }));
  });
}

export async function previewOrCommitLibraryCsvImport(rawInput: unknown) {
  const input = libraryCsvImportSchema.parse(rawInput);
  return runLibraryTransaction("library.manage_books", async (transaction, scope) => {
    const library = await resolveLibraryAndAssertAccess(transaction, scope, input.libraryId, "library.manage_books");
    const parsed = parseBookImportCsv(input.csvText);

    if (input.mode === "preview") {
      return {
        mode: "preview" as const,
        validRowCount: parsed.rows.length,
        errorCount: parsed.errors.length,
        rows: parsed.rows.slice(0, 100),
        errors: parsed.errors,
        importedTitles: 0,
        importedCopies: 0,
      };
    }

    let importedTitles = 0;
    let importedCopies = 0;
    const runtimeErrors = [...parsed.errors];
    const currencyCode = await resolveCurrencyCode(transaction, scope.schoolId);

    for (const row of parsed.rows) {
      try {
        const isbnFields = splitIsbn(row.isbn);
        let edition = row.isbn
          ? await transaction.libraryBookEdition.findFirst({
              where: {
                schoolId: scope.schoolId,
                OR: [
                  ...(isbnFields.isbn10 ? [{ isbn10: isbnFields.isbn10 }] : []),
                  ...(isbnFields.isbn13 ? [{ isbn13: isbnFields.isbn13 }] : []),
                ],
              },
              select: { id: true, titleId: true },
            })
          : null;

        if (!edition) {
          let categoryId: string | null = null;
          if (row.categoryCode) {
            const cat = await transaction.libraryCategory.findFirst({
              where: { schoolId: scope.schoolId, code: { equals: row.categoryCode, mode: "insensitive" } },
              select: { id: true },
            });
            categoryId = cat?.id ?? null;
          }
          const createdTitle = await transaction.libraryBookTitle.create({
            data: {
              schoolId: scope.schoolId,
              title: row.title,
              subtitle: row.subtitle ?? null,
              language: row.language ?? null,
              recommendedGrade: row.recommendedGrade ?? null,
            },
            select: { id: true },
          });
          for (let i = 0; i < row.authors.length; i += 1) {
            const authorName = row.authors[i]!;
            const norm = normalizedName(authorName);
            const author = await transaction.libraryAuthor.upsert({
              where: { schoolId_normalizedName: { schoolId: scope.schoolId, normalizedName: norm } },
              create: { schoolId: scope.schoolId, name: authorName, normalizedName: norm },
              update: { name: authorName },
            });
            await transaction.libraryBookTitleAuthor.create({
              data: { schoolId: scope.schoolId, titleId: createdTitle.id, authorId: author.id, sortOrder: i },
            });
          }
          edition = await transaction.libraryBookEdition.create({
            data: {
              schoolId: scope.schoolId,
              titleId: createdTitle.id,
              categoryId,
              publisherName: row.publisherName ?? null,
              editionLabel: row.editionLabel ?? null,
              publicationYear: row.publicationYear ?? null,
              ...isbnFields,
            },
            select: { id: true, titleId: true },
          });
          importedTitles += 1;
        }

        const autoIds = await nextCopyIdentifiers(transaction, {
          schoolId: scope.schoolId,
          libraryId: library.id,
          prefix: input.accessionPrefix,
          pattern: "{PREFIX}-{SEQ:6}",
          count: row.quantity,
        });

        for (let q = 0; q < row.quantity; q += 1) {
          const explicitAccession = q === 0 && row.accessionNumber ? row.accessionNumber : autoIds[q]!.accessionNumber;
          const explicitBarcode = q === 0 && row.barcode ? row.barcode : autoIds[q]!.barcode;
          await transaction.libraryBookCopy.create({
            data: {
              schoolId: scope.schoolId,
              libraryId: library.id,
              editionId: edition.id,
              accessionNumber: explicitAccession,
              barcode: explicitBarcode,
              rack: row.rack ?? null,
              shelf: row.shelf ?? null,
              purchasedAt: row.purchasedAt ? new Date(`${row.purchasedAt}T00:00:00.000Z`) : null,
              currencyCode: row.acquisitionCost ? currencyCode : null,
              condition: row.condition,
              status: row.condition === "DAMAGED" ? "DAMAGED" : "AVAILABLE",
            },
          });
          importedCopies += 1;
        }
      } catch (err) {
        runtimeErrors.push({
          rowNumber: row.rowNumber,
          field: "row",
          message: err instanceof Error ? err.message : "Could not import row.",
        });
      }
    }

    await writeAuditEvent(
      transaction,
      { schoolId: scope.schoolId, actorId: scope.actor.userId, actorMembershipId: scope.actor.membershipId! },
      {
        action: "library.csv_imported",
        entityType: "library",
        entityId: library.id,
        metadata: { importedTitles, importedCopies, rejectedRows: runtimeErrors.length },
      },
    );

    return {
      mode: "commit" as const,
      validRowCount: parsed.rows.length,
      errorCount: runtimeErrors.length,
      rows: [],
      errors: runtimeErrors,
      importedTitles,
      importedCopies,
    };
  });
}

export async function generateLibraryBarcodeBatchPdf(rawInput: unknown): Promise<{ pdf: Buffer; count: number }> {
  const input = barcodeLabelBatchSchema.parse(rawInput);
  return runLibraryTransaction("library.view", async (transaction, scope) => {
    const library = await resolveLibraryAndAssertAccess(transaction, scope, input.libraryId, "library.view");
    const school = await transaction.school.findFirst({
      where: { id: scope.schoolId },
      select: { name: true },
    });
    const copies = await transaction.libraryBookCopy.findMany({
      where: { schoolId: scope.schoolId, libraryId: library.id, id: { in: input.copyIds } },
      orderBy: { accessionNumber: "asc" },
      include: { edition: { include: { title: true } } },
    });
    if (copies.length === 0) {
      throw new LibraryServiceError("No matching copies found for barcode printing.", 404, "COPIES_NOT_FOUND");
    }
    const pdf = await generateBarcodeLabelsPdf({
      preset: input.preset,
      showTitle: input.showTitle,
      showLocation: input.showLocation,
      items: copies.map((c) => ({
        accessionNumber: c.accessionNumber,
        barcode: c.barcode,
        title: c.edition.title.title,
        libraryName: library.name,
        schoolName: school?.name ?? "Arclivo School",
        rack: c.rack,
        shelf: c.shelf,
      })),
    });
    return { pdf, count: copies.length };
  });
}

export async function getLibraryReports(
  input: {
    libraryId?: string;
    fromDate?: string;
    toDate?: string;
  },
  forExport = false,
) {
  const params = libraryReportQuerySchema.parse(input);
  return runLibraryTransaction("library.view", async (transaction, scope) => {
    let allowedIds = await visibleLibraryIds(transaction, scope, params.libraryId);
    if (forExport) {
      const exportIds = await visibleLibraryIds(
        transaction,
        scope,
        params.libraryId,
        "library.export",
      );
      if (exportIds)
        allowedIds = allowedIds ? allowedIds.filter((id) => exportIds.includes(id)) : exportIds;
      if (allowedIds?.length === 0)
        throw new LibraryServiceError("Report export unavailable.", 403, "FORBIDDEN");
    }
    const school = await transaction.school.findFirst({
      where: { id: scope.schoolId },
      select: { name: true },
    });
    const currencyCode = await resolveCurrencyCode(transaction, scope.schoolId);
    const now = new Date();
    const today = getSchoolDayBoundaries(now, scope.timezone).dateStartsAt;
    const last = params.toDate ? new Date(params.toDate) : today;
    const first = params.fromDate
      ? new Date(params.fromDate)
      : new Date(last.getTime() - 29 * 86400000);
    const from = getSchoolDayBoundaries(now, scope.timezone, first).startsAt;
    const to = new Date(getSchoolDayBoundaries(now, scope.timezone, last).endsAt.getTime() - 1);
    const dayFormat = new Intl.DateTimeFormat("sv-SE", {
      timeZone: scope.timezone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    });
    const libFilter = allowedIds ? { libraryId: { in: allowedIds } } : {};
    if (from > to) {
      throw new LibraryServiceError(
        "Start date must precede or equal the end date.",
        400,
        "INVALID_REPORT_PERIOD",
      );
    }

    const copies = await transaction.libraryBookCopy.findMany({
      where: { schoolId: scope.schoolId, ...libFilter },
      select: {
        status: true,
        condition: true,
        acquisitionCostMinor: true,
        rack: true,
        shelf: true,
        edition: { select: { titleId: true, category: { select: { id: true, name: true } } } },
      },
    });
    const titlesCount = allowedIds
      ? new Set(copies.map((c) => c.edition.titleId)).size
      : await transaction.libraryBookTitle.count({ where: { schoolId: scope.schoolId } });
    const loansInRange = await transaction.libraryLoan.findMany({
      where: {
        schoolId: scope.schoolId,
        ...libFilter,
        OR: [{ issuedAt: { gte: from, lte: to } }, { returnedAt: { gte: from, lte: to } }],
      },
      select: {
        id: true,
        issuedAt: true,
        returnedAt: true,
        status: true,
        dueAt: true,
        fineQuotedMinor: true,
        member: { select: { memberType: true } },
        copy: {
          select: {
            edition: {
              select: {
                title: { select: { id: true, title: true } },
                category: { select: { name: true } },
              },
            },
          },
        },
      },
    });
    const overdue = await listLibraryOverdueLoansInternal(
      transaction,
      scope.schoolId,
      currencyCode,
      allowedIds,
      scope.timezone,
    );

    const statusCounts: Record<string, number> = {};
    const conditionCounts: Record<string, number> = {};
    const categoryCopyCounts = new Map<string, number>();
    let acquisitionTotalMinor = 0n;
    for (const c of copies) {
      statusCounts[c.status] = (statusCounts[c.status] ?? 0) + 1;
      conditionCounts[c.condition] = (conditionCounts[c.condition] ?? 0) + 1;
      const catName = c.edition.category?.name ?? "Uncategorized";
      categoryCopyCounts.set(catName, (categoryCopyCounts.get(catName) ?? 0) + 1);
      if (c.acquisitionCostMinor) acquisitionTotalMinor += c.acquisitionCostMinor;
    }

    const dailyMap = new Map<string, { date: string; issued: number; returned: number }>();
    const popularMap = new Map<string, { title: string; loans: number }>();
    const memberTypeCounts: Record<string, number> = {};
    let quotedFinesInRangeMinor = 0n;
    let issuedInRange = 0;
    let returnedInRange = 0;

    for (const l of loansInRange) {
      if (l.issuedAt >= from && l.issuedAt <= to) {
        issuedInRange += 1;
        const day = dayFormat.format(l.issuedAt);
        const entry = dailyMap.get(day) ?? { date: day, issued: 0, returned: 0 };
        entry.issued += 1;
        dailyMap.set(day, entry);
        const title = l.copy.edition.title;
        const popular = popularMap.get(title.id) ?? { title: title.title, loans: 0 };
        popular.loans += 1;
        popularMap.set(title.id, popular);
        memberTypeCounts[l.member.memberType] = (memberTypeCounts[l.member.memberType] ?? 0) + 1;
      }
      if (l.status === "RETURNED" && l.returnedAt && l.returnedAt >= from && l.returnedAt <= to) {
        returnedInRange += 1;
        const rDay = dayFormat.format(l.returnedAt);
        const rEntry = dailyMap.get(rDay) ?? { date: rDay, issued: 0, returned: 0 };
        rEntry.returned += 1;
        dailyMap.set(rDay, rEntry);
        if (l.fineQuotedMinor) quotedFinesInRangeMinor += l.fineQuotedMinor;
      }
    }

    return {
      schoolName: school?.name ?? "Arclivo School",
      currencyCode,
      fromDate: first.toISOString().slice(0, 10),
      toDate: last.toISOString().slice(0, 10),
      inventory: {
        titles: titlesCount,
        totalCopies: copies.length,
        available: statusCounts.AVAILABLE ?? 0,
        onLoan: statusCounts.ON_LOAN ?? 0,
        reserved: statusCounts.RESERVED ?? 0,
        damaged: statusCounts.DAMAGED ?? 0,
        underRepair: statusCounts.UNDER_REPAIR ?? 0,
        lost: statusCounts.LOST ?? 0,
        withdrawn: statusCounts.WITHDRAWN ?? 0,
        acquisitionTotalMinor: acquisitionTotalMinor.toString(),
        statusCounts,
        conditionCounts,
      },
      circulation: {
        issuedInRange,
        returnedInRange,
        overdueActive: overdue.items.length,
        accruedOverdueFineMinor: overdue.totalEstimatedMinor,
        quotedFinesInRangeMinor: quotedFinesInRangeMinor.toString(),
        memberTypeCounts,
        dailyTrend: Array.from(dailyMap.values()).sort((a, b) => a.date.localeCompare(b.date)),
        popularTitles: Array.from(popularMap.values())
          .sort((a, b) => b.loans - a.loans)
          .slice(0, 10),
      },
      categories: Array.from(categoryCopyCounts.entries())
        .map(([name, copyCount]) => ({ name, copyCount }))
        .sort((a, b) => b.copyCount - a.copyCount),
    };
  });
}
