import "server-only";
import {z} from "zod";
import {normalizeLibraryScan} from "@arclivo/portal-core";
import { latestLibraryActivity } from "./library-activity";
import { writeAuditEvent } from "@arclivo/database/audit";
import type { Prisma } from "@arclivo/database/client";
import { buildLibraryNotificationSeeds } from "@arclivo/notifications";
import { getEffectiveSchoolAuthorizationSummaryInTransaction } from "@arclivo/permissions/server";
import {
  getSchoolDayBoundaries,
  calculateDueAt,
  calculateOverdueFine,
  canRenewLoan,
  getCopyStatusAfterReturn,
} from "@arclivo/library/circulation";
import {
  createBookSchema,
  createLibraryCategorySchema,
  createCopySchema,
  createLibrarySchema,
  createMemberSchema,
  cancelLibraryReservationSchema,
  issueLibraryLoanSchema,
  reserveLibraryBookSchema,
  returnLibraryCopyByBarcodeSchema,
  returnLibraryLoanSchema,
  upsertLibraryPolicySchema,
} from "@arclivo/library/schemas";
import {
  assertLibraryBranchAccess,
  LibraryServiceError,
  runLibraryTransaction,
  type LibraryTransactionScope,
} from "./library-auth";

function normalizedName(value: string): string {
  return value.trim().replace(/\s+/g, " ").toLocaleLowerCase("en-US");
}

function isUniqueConstraintError(error: unknown): boolean {
  return typeof error === "object" && error !== null && "code" in error && error.code === "P2002";
}

// Membership and due dates are database DATEs, unlike the timestamps recorded on the loan.
function libraryCalendarDate(now: Date, scope: LibraryTransactionScope): Date {
  return getSchoolDayBoundaries(now, scope.timezone).dateStartsAt;
}

async function writeLibraryAudit(
  transaction: Prisma.TransactionClient,
  scope: LibraryTransactionScope,
  input: {
    action: string;
    entityType: string;
    entityId: string;
    branchId?: string | null;
    metadata?: Record<string, string | number | boolean | null>;
  },
): Promise<void> {
  await writeAuditEvent(
    transaction,
    {
      schoolId: scope.schoolId,
      actorId: scope.actor.userId,
      actorMembershipId: scope.actor.membershipId!,
    },
    {
      action: input.action,
      entityType: input.entityType,
      entityId: input.entityId,
      metadata: input.metadata ?? {},
    },
  );
}

async function notifyReservationReady(
  transaction: Prisma.TransactionClient,
  scope: LibraryTransactionScope,
  input: { reservationId: string; memberId: string; branchId: string | null; bookTitle: string },
): Promise<void> {
  const member = await transaction.libraryMember.findFirst({
    where: { id: input.memberId, schoolId: scope.schoolId },
    select: {
      student: {
        select: {
          accountLinks: { where: { status: "ACTIVE" }, select: { userId: true } },
        },
      },
      employee: {
        select: {
          accountLink: { select: { userId: true, status: true } },
        },
      },
    },
  });
  const recipientIds = new Set([
    ...(member?.student?.accountLinks.map((link) => link.userId) ?? []),
    ...(member?.employee?.accountLink?.status === "ACTIVE"
      ? [member.employee.accountLink.userId]
      : []),
  ]);
  if (recipientIds.size === 0) return;
  const preferences = await transaction.notificationPreference.findMany({
    where: { schoolId:scope.schoolId, userId:{in:Array.from(recipientIds)} },
    select:{userId:true,inAppEnabled:true,categories:true},
  });
  for(const pref of preferences){
    const categories=pref.categories;
    if(!pref.inAppEnabled || (categories && typeof categories==="object" && !Array.isArray(categories) && categories.library===false)) recipientIds.delete(pref.userId);
  }
  if (!recipientIds.size) return;
  const [seed] = buildLibraryNotificationSeeds({
    reservationId: input.reservationId,
    bookTitle: input.bookTitle,
    collectionPath: member?.student ? "/portal/student/library" : "/portal/account/notifications",
  });
  await transaction.schoolNotification.createMany({
    data: Array.from(recipientIds, (recipientUserId) => ({
      schoolId: scope.schoolId,
      branchId: input.branchId,
      recipientUserId,
      category: "library",
      severity: "INFO",
      ...seed,
    })),
    skipDuplicates: true,
  });
}

async function lockEditionAndMember(
  transaction: Prisma.TransactionClient,
  input: { schoolId: string; editionId: string; memberId: string },
): Promise<void> {
  await transaction.$queryRaw`
    SELECT "id" FROM "library_book_editions"
    WHERE "id" = ${input.editionId}::uuid AND "school_id" = ${input.schoolId}::uuid
    FOR UPDATE
  `;
  await transaction.$queryRaw`
    SELECT "id" FROM "library_members"
    WHERE "id" = ${input.memberId}::uuid AND "school_id" = ${input.schoolId}::uuid
    FOR UPDATE
  `;
}

async function lockCopy(
  transaction: Prisma.TransactionClient,
  input: { schoolId: string; copyId: string },
): Promise<void> {
  await transaction.$queryRaw`
    SELECT "id" FROM "library_book_copies"
    WHERE "id" = ${input.copyId}::uuid AND "school_id" = ${input.schoolId}::uuid
    FOR UPDATE
  `;
}

async function assertActiveMember(
  transaction: Prisma.TransactionClient,
  scope: LibraryTransactionScope,
  memberId: string,
  now: Date,
) {
  const member = await transaction.libraryMember.findFirst({
    where: { id: memberId, schoolId: scope.schoolId },
    select: {
      id: true,
      libraryId: true,
      memberType: true,
      status: true,
      validFrom: true,
      validUntil: true,
    },
  });
  const today = libraryCalendarDate(now, scope);
  if (
    !member ||
    member.status !== "ACTIVE" ||
    member.validFrom > today ||
    (member.validUntil !== null && member.validUntil < today)
  ) {
    throw new LibraryServiceError(
      "Library membership is inactive or outside its validity dates.",
      409,
      "MEMBERSHIP_INACTIVE",
    );
  }
  return member;
}

interface LibraryBranchVisibility {
  branchIds: string[] | null;
  includeUnassigned: boolean;
}

export async function getLibraryBranchVisibility(
  transaction: Prisma.TransactionClient,
  scope: LibraryTransactionScope,
  permission: string,
): Promise<LibraryBranchVisibility> {
  const summary = await getEffectiveSchoolAuthorizationSummaryInTransaction(
    transaction,
    scope.actor,
  );
  const schoolWide = summary.grants.some(
    (grant) => grant.permissionKey === permission && grant.scopes.includes("SCHOOL"),
  );
  if (scope.branchId) {
    return { branchIds: [scope.branchId], includeUnassigned: schoolWide };
  }
  if (schoolWide) {
    return { branchIds: null, includeUnassigned: true };
  }
  const memberships = await transaction.branchMembership.findMany({
    where: { schoolId: scope.schoolId, membershipId: scope.actor.membershipId!, isActive: true },
    select: { branchId: true },
  });
  return { branchIds: memberships.map(({ branchId }) => branchId), includeUnassigned: false };
}

export async function listLibraries(): Promise<unknown[]> {
  return runLibraryTransaction("library.view", async (transaction, scope) => {
    const visibility = await getLibraryBranchVisibility(transaction, scope, "library.view");
    const { defaultCurrency } = await transaction.school.findUniqueOrThrow({
      where: { id: scope.schoolId },
      select: { defaultCurrency: true },
    });
    const schoolDate = libraryCalendarDate(new Date(), scope).toISOString().slice(0, 10);
    const libraries = await transaction.library.findMany({
      where: {
        schoolId: scope.schoolId,
        isActive: true,
        ...(visibility.branchIds || !visibility.includeUnassigned
          ? {
              OR: [
                ...(visibility.includeUnassigned ? [{ branchId: null }] : []),
                ...(visibility.branchIds ? [{ branchId: { in: visibility.branchIds } }] : []),
              ],
            }
          : {}),
      },
      orderBy: [{ name: "asc" }],
      select: { id: true, code: true, name: true, branchId: true, isActive: true },
    });
    return libraries.map((library) => ({
      ...library,
      currencyCode: defaultCurrency,
      schoolDate,
      timezone: scope.timezone,
    }));
  });
}

export async function getLibraryOverview() {
  return runLibraryTransaction("library.view", async (transaction, scope) => {
    const visibility = await getLibraryBranchVisibility(transaction, scope, "library.view");
    const branchFilter =
      visibility.branchIds || !visibility.includeUnassigned
        ? {
            library: {
              OR: [
                ...(visibility.includeUnassigned ? [{ branchId: null }] : []),
                ...(visibility.branchIds ? [{ branchId: { in: visibility.branchIds } }] : []),
              ],
            },
          }
        : {};
    const now = new Date();
    const { dateStartsAt: today, dateEndsAt: tomorrow, startsAt, endsAt } =
      getSchoolDayBoundaries(now, scope.timezone);
    const libBranchWhere =
      visibility.branchIds || !visibility.includeUnassigned
        ? {
            OR: [
              ...(visibility.includeUnassigned ? [{ branchId: null }] : []),
              ...(visibility.branchIds ? [{ branchId: { in: visibility.branchIds } }] : []),
            ],
          }
        : {};

    const libraries = await transaction.library.count({
      where: {
        schoolId: scope.schoolId,
        isActive: true,
        ...libBranchWhere,
      },
    });
    const titles = await transaction.libraryBookTitle.count({
      where: { schoolId: scope.schoolId },
    });
    const copies = await transaction.libraryBookCopy.count({
      where: { schoolId: scope.schoolId, ...branchFilter },
    });
    const availableCopies = await transaction.libraryBookCopy.count({
      where: { schoolId: scope.schoolId, status: "AVAILABLE", ...branchFilter },
    });
    const lostOrDamagedCopies = await transaction.libraryBookCopy.count({
      where: {
        schoolId: scope.schoolId,
        status: { in: ["LOST", "DAMAGED", "UNDER_REPAIR"] },
        ...branchFilter,
      },
    });
    const activeLoans = await transaction.libraryLoan.count({
      where: { schoolId: scope.schoolId, status: "ACTIVE", ...branchFilter },
    });
    const overdueLoans = await transaction.libraryLoan.count({
      where: { schoolId: scope.schoolId, status: "ACTIVE", dueAt: { lt: today }, ...branchFilter },
    });
    const dueToday = await transaction.libraryLoan.count({
      where: {
        schoolId: scope.schoolId,
        status: "ACTIVE",
        dueAt: { gte: today, lt: tomorrow },
        ...branchFilter,
      },
    });
    const issuedToday = await transaction.libraryLoan.count({
      where: { schoolId: scope.schoolId, issuedAt: { gte: startsAt, lt: endsAt }, ...branchFilter },
    });
    const returnedToday = await transaction.libraryLoan.count({
      where: { schoolId: scope.schoolId, status: "RETURNED", returnedAt: { gte: startsAt, lt: endsAt }, ...branchFilter },
    });
    const readyReservations = await transaction.libraryReservation.count({
      where: { schoolId: scope.schoolId, status: "READY", ...branchFilter },
    });
    const waitingReservations = await transaction.libraryReservation.count({
      where: { schoolId: scope.schoolId, status: "WAITING", ...branchFilter },
    });
    const activeMembers = await transaction.libraryMember.count({
      where: { schoolId: scope.schoolId, status: "ACTIVE", ...branchFilter },
    });
    // A return may belong to a loan issued months ago. Merge both bounded
    // queries before trimming so it cannot disappear behind newer issues.
    const recentSelect = {
      id: true,
      status: true,
      issuedAt: true,
      dueAt: true,
      returnedAt: true,
      member: { select: { membershipNo: true, memberType: true } },
      copy: {
        select: {
          accessionNumber: true,
          barcode: true,
          edition: { select: { title: { select: { title: true } } } },
        },
      },
    } as const;
    const where = { schoolId: scope.schoolId, ...branchFilter };
    const issues = await transaction.libraryLoan.findMany({
      where, select: recentSelect, orderBy: [{ issuedAt: "desc" }, { id: "desc" }], take: 8,
    });
    const returns = await transaction.libraryLoan.findMany({
      where: { ...where, returnedAt: { not: null } },
      select: recentSelect, orderBy: [{ returnedAt: "desc" }, { id: "desc" }], take: 8,
    });
    const recentLoanRows = latestLibraryActivity([...issues, ...returns]);

    return {
      timezone: scope.timezone,
      asOf: now.toISOString(),
      libraries,
      titles,
      copies,
      availableCopies,
      lostOrDamagedCopies,
      activeLoans,
      overdueLoans,
      dueToday,
      issuedToday,
      returnedToday,
      readyReservations,
      waitingReservations,
      activeMembers,
      recentLoans: recentLoanRows.map((row) => ({
        id: row.id,
        status: row.status,
        issuedAt: row.issuedAt.toISOString(),
        dueAt: row.dueAt.toISOString(),
        returnedAt: row.returnedAt ? row.returnedAt.toISOString() : null,
        bookTitle: row.copy.edition.title.title,
        accessionNumber: row.copy.accessionNumber,
        barcode: row.copy.barcode,
        membershipNo: row.member.membershipNo,
        memberType: row.member.memberType,
      })),
    };
  });
}

export async function createLibrary(rawInput: unknown) {
  const input = createLibrarySchema.parse(rawInput);
  return runLibraryTransaction(
    "library.manage_books",
    async (transaction, scope) => {
      const library = await transaction.library.create({
        data: {
          schoolId: scope.schoolId,
          branchId: input.branchId ?? null,
          code: input.code,
          name: input.name,
        },
      });
      await writeLibraryAudit(transaction, scope, {
        action: "LIBRARY_CREATED",
        entityType: "library",
        entityId: library.id,
        branchId: library.branchId,
      });
      return library;
    },
    { requestedBranchId: input.branchId },
  );
}

export async function createLibraryCategory(rawInput: unknown) {
  const input = createLibraryCategorySchema.parse(rawInput);
  return runLibraryTransaction("library.manage_books", async (transaction, scope) => {
    if (input.parentId) {
      const parent = await transaction.libraryCategory.findFirst({
        where: { id: input.parentId, schoolId: scope.schoolId, isActive: true },
        select: { id: true },
      });
      if (!parent) {
        throw new LibraryServiceError(
          "Parent category does not exist in this school.",
          404,
          "CATEGORY_NOT_FOUND",
        );
      }
    }
    return transaction.libraryCategory.create({
      data: {
        schoolId: scope.schoolId,
        parentId: input.parentId ?? null,
        name: input.name,
        code: input.code,
      },
    });
  });
}

export async function listLibraryCategories() {
  return runLibraryTransaction("library.view", async (transaction, scope) =>
    transaction.libraryCategory.findMany({
      where: { schoolId: scope.schoolId, isActive: true },
      orderBy: [{ name: "asc" }],
      select: { id: true, parentId: true, name: true, code: true,isActive:true },
    }),
  );
}

export async function createLibraryBook(rawInput: unknown) {
  const input = createBookSchema.parse(rawInput);
  return runLibraryTransaction("library.manage_books", async (transaction, scope) => {
    if (input.categoryId) {
      const category = await transaction.libraryCategory.findFirst({
        where: { id: input.categoryId, schoolId: scope.schoolId, isActive: true },
        select: { id: true },
      });
      if (!category)
        throw new LibraryServiceError(
          "Book category does not exist in this school.",
          404,
          "CATEGORY_NOT_FOUND",
        );
    }

    try {
      const title = await transaction.libraryBookTitle.create({
        data: {
          schoolId: scope.schoolId,
          title: input.title,
          subtitle: input.subtitle,
          description: input.description,
          language: input.language,
          recommendedGrade: input.recommendedGrade,
          keywords: input.keywords,
        },
      });

      const uniqueAuthors = Array.from(
        new Map(input.authorNames.map((name) => [normalizedName(name), name])).values(),
      );
      for (const [sortOrder, authorName] of uniqueAuthors.entries()) {
        const normalized = normalizedName(authorName);
        const author = await transaction.libraryAuthor.upsert({
          where: {
            schoolId_normalizedName: { schoolId: scope.schoolId, normalizedName: normalized },
          },
          create: { schoolId: scope.schoolId, name: authorName, normalizedName: normalized },
          update: {},
          select: { id: true },
        });
        await transaction.libraryBookTitleAuthor.create({
          data: { schoolId: scope.schoolId, titleId: title.id, authorId: author.id, sortOrder },
        });
      }

      const isbn = input.isbn ?? null;
      const edition = await transaction.libraryBookEdition.create({
        data: {
          schoolId: scope.schoolId,
          titleId: title.id,
          categoryId: input.categoryId ?? null,
          publisherName: input.publisherName,
          editionLabel: input.editionLabel,
          publicationYear: input.publicationYear ?? null,
          isbn10: isbn?.length === 10 ? isbn : null,
          isbn13: isbn?.length === 13 ? isbn : null,
        },
        include: {
          title: {
            include: { authors: { include: { author: true }, orderBy: { sortOrder: "asc" } } },
          },
        },
      });
      await writeLibraryAudit(transaction, scope, {
        action: "LIBRARY_BOOK_EDITION_CREATED",
        entityType: "library_book_edition",
        entityId: edition.id,
        metadata: { authorCount: uniqueAuthors.length },
      });
      return edition;
    } catch (err) {
      if (isUniqueConstraintError(err))
        throw new LibraryServiceError(
          "Another edition already uses that ISBN.",
          409,
          "ISBN_EXISTS",
        );
      throw err;
    }
  });
}

function literalSearch(value: string) {
  return value.replace(/[\\%_]/g, "\\$&");
}
export async function listLibraryBooks(input: {
  search?: string;
  limit?: number;
  cursor?: string;
}) {
  const search = literalSearch(input.search?.trim().slice(0, 100) ?? "");
  const limit = Math.min(Math.max(input.limit ?? 50, 1), 100);
  return runLibraryTransaction("library.view", async (transaction, scope) => {
    const visibility = await getLibraryBranchVisibility(transaction, scope, "library.view");
    const visible: Prisma.LibraryBookCopyWhereInput = {
      schoolId: scope.schoolId,
      ...(visibility.branchIds
        ? {
            library: {
              OR: [
                { branchId: { in: visibility.branchIds } },
                ...(visibility.includeUnassigned ? [{ branchId: null }] : []),
              ],
            },
          }
        : {}),
    };
    const identifier = search?.replace(/^LIB:/i, "") || search;
    const titles = await transaction.libraryBookTitle.findMany({
      where: {
        schoolId: scope.schoolId,
        ...(search
          ? {
              OR: [
                {
                  editions: {
                    some: {
                      copies: {
                        some: {
                          ...visible,
                          OR: [
                            { barcode: { contains: identifier, mode: "insensitive" } },
                            { accessionNumber: { contains: identifier, mode: "insensitive" } },
                          ],
                        },
                      },
                    },
                  },
                },
                {
                  editions: {
                    some: { category: { is: { name: { contains: search, mode: "insensitive" } } } },
                  },
                },
                { title: { contains: search, mode: "insensitive" } },
                { subtitle: { contains: search, mode: "insensitive" } },
                {
                  authors: {
                    some: { author: { name: { contains: search, mode: "insensitive" } } },
                  },
                },
                {
                  editions: {
                    some: {
                      isbn10: { contains: search.replace(/[\s-]/g, "").toUpperCase() || search },
                    },
                  },
                },
                {
                  editions: {
                    some: { isbn13: { contains: search.replace(/[\s-]/g, "") || search } },
                  },
                },
              ],
            }
          : {}),
        ...(input.cursor ? { id: { lt: input.cursor } } : {}),
      },
      orderBy: [{ id: "desc" }],
      take: limit,
      select: {
        id: true,
        title: true,
        subtitle: true,
        language: true,
        recommendedGrade: true,
        authors: {
          orderBy: { sortOrder: "asc" },
          select: { author: { select: { id: true, name: true } } },
        },
        editions: {
          orderBy: { id: "asc" },
          select: {
            id: true,
            publisherName: true,
            editionLabel: true,
            publicationYear: true,
            isbn10: true,
            isbn13: true,
            category: { select: { id: true, name: true } },
          },
        },
      },
    });
    const ids = titles.flatMap((title) => title.editions.map((edition) => edition.id));
    const stock = ids.length
      ? await transaction.libraryBookCopy.groupBy({
          by: ["editionId", "status"],
          where: { ...visible, editionId: { in: ids } },
          _count: { _all: true },
        })
      : [];
    const totals = new Map<string, { total: number; available: number; onLoan: number }>();
    for (const row of stock) {
      const counts = totals.get(row.editionId) ?? { total: 0, available: 0, onLoan: 0 };
      counts.total += row._count._all;
      if (row.status === "AVAILABLE") counts.available += row._count._all;
      if (row.status === "ON_LOAN") counts.onLoan += row._count._all;
      totals.set(row.editionId, counts);
    }
    return titles.map((title) => ({
      ...title,
      counts: title.editions.reduce(
        (acc, e) => {
          const c = totals.get(e.id);
          if (c) {
            acc.total += c.total;
            acc.available += c.available;
            acc.onLoan += c.onLoan;
          }
          return acc;
        },
        { total: 0, available: 0, onLoan: 0 },
      ),
    }));
  });
}

export async function listLibraryCopies(input: {
  search?: string;
  libraryId: string;
  status?: "AVAILABLE" | "ON_LOAN" | "RESERVED" | "DAMAGED" | "LOST" | "UNDER_REPAIR" | "WITHDRAWN";
  cursor?: string;
  limit?: number;
}) {
  const limit = Math.min(Math.max(input.limit ?? 50, 1), 100);
  return runLibraryTransaction("library.view", async (transaction, scope) => {
    const library = await transaction.library.findFirst({
      where: { id: input.libraryId, schoolId: scope.schoolId, isActive: true },
      select: { id: true, branchId: true },
    });
    if (!library) throw new LibraryServiceError("Library not found.", 404, "LIBRARY_NOT_FOUND");
    await assertLibraryBranchAccess(transaction, scope, "library.view", library.branchId);
    const search = literalSearch(input.search?.trim() ?? "");
    const match = {
      contains: search?.replace(/^LIB:/i, "") || search,
      mode: "insensitive" as const,
    };
    return transaction.libraryBookCopy.findMany({
      where: {
        schoolId: scope.schoolId,
        libraryId: library.id,
        ...(search
          ? {
              OR: [
                { barcode: match },
                { accessionNumber: match },
                { edition: { title: { title: match } } },
                { rack: match },
                { shelf: match },
              ],
            }
          : {}),
        ...(input.status ? { status: input.status } : {}),
        ...(input.cursor ? { id: { lt: input.cursor } } : {}),
      },
      orderBy: [{ id: "desc" }],
      take: limit,
      select: {
        id: true,
        accessionNumber: true,
        barcode: true,
        shelf: true,
        rack: true,
        status: true,
        condition: true,
        edition: {
          select: {
            id: true,
            editionLabel: true,
            title: { select: { id: true, title: true } },
          },
        },
      },
    });
  });
}

// Barcodes share one school namespace, including generated and hand-entered labels.
export async function lockCopyNumbers(tx: Prisma.TransactionClient, schoolId: string) {
  await tx.$queryRaw`SELECT "id" FROM "schools" WHERE "id" = ${schoolId}::uuid FOR NO KEY UPDATE`;
}
export function copyCodeFilter(codes: string[]): Prisma.LibraryBookCopyWhereInput {
  const keys = Array.from(new Set(codes.flatMap((code) => [code, "LIB:" + code])));
  return {
    OR: keys.flatMap((code) => {
      const match = { equals: code.replace(/[\\%_]/g, "\\$&"), mode: "insensitive" as const };
      return [{ barcode: match }, { accessionNumber: match }];
    }),
  };
}
export async function addLibraryBookCopy(rawInput: unknown) {
  const input = createCopySchema.parse(rawInput);
  return runLibraryTransaction("library.manage_books", async (transaction, scope) => {
    const library = await transaction.library.findFirst({
      where: { id: input.libraryId, schoolId: scope.schoolId, isActive: true },
      select: { id: true, branchId: true },
    });
    if (!library) throw new LibraryServiceError("Library not found.", 404, "LIBRARY_NOT_FOUND");
    await assertLibraryBranchAccess(transaction, scope, "library.manage_books", library.branchId);
    const edition = await transaction.libraryBookEdition.findFirst({
      where: { id: input.editionId, schoolId: scope.schoolId },
      select: { id: true },
    });
    if (!edition)
      throw new LibraryServiceError("Book edition not found.", 404, "EDITION_NOT_FOUND");
    const barcode = normalizeLibraryScan(input.barcode, "copy");
    const accessionNumber = normalizeLibraryScan(input.accessionNumber, "copy");
    if (!barcode || !accessionNumber)
      throw new LibraryServiceError(
        "Use a physical copy code, without spaces or an ISBN.",
        400,
        "INVALID_COPY_CODE",
      );
    await lockCopyNumbers(transaction, scope.schoolId);
    if (
      await transaction.libraryBookCopy.findFirst({
        where: { schoolId: scope.schoolId, ...copyCodeFilter([barcode, accessionNumber]) },
        select: { id: true },
      })
    ) {
      throw new LibraryServiceError(
        "This barcode or accession number is already in use.",
        409,
        "COPY_CODE_EXISTS",
      );
    }
    const copy = await transaction.libraryBookCopy.create({
      data: {
        schoolId: scope.schoolId,
        libraryId: library.id,
        editionId: edition.id,
        accessionNumber,
        barcode,
        shelf: input.shelf,
        rack: input.rack,
        purchasedAt: input.purchasedAt ? new Date(`${input.purchasedAt}T00:00:00.000Z`) : null,
        acquisitionCostMinor: input.acquisitionCostMinor
          ? BigInt(input.acquisitionCostMinor)
          : null,
        currencyCode: input.acquisitionCostMinor
          ? (
              await transaction.school.findUniqueOrThrow({
                where: { id: scope.schoolId },
                select: { defaultCurrency: true },
              })
            ).defaultCurrency
          : null,
        condition: input.condition,
        status: input.condition === "DAMAGED" ? "DAMAGED" : "AVAILABLE",
      },
    });
    await writeLibraryAudit(transaction, scope, {
      action: "LIBRARY_COPY_REGISTERED",
      entityType: "library_book_copy",
      entityId: copy.id,
      branchId: library.branchId,
    });
    return { ...copy, acquisitionCostMinor: copy.acquisitionCostMinor?.toString() ?? null };
  });
}

async function memberLibrary(
  tx: Prisma.TransactionClient,
  scope: LibraryTransactionScope,
  libraryId: string,
) {
  const library = await tx.library.findFirst({
    where: { id: libraryId, schoolId: scope.schoolId, isActive: true },
    select: { id: true, branchId: true },
  });
  if (!library) throw new LibraryServiceError("Library not found.", 404, "LIBRARY_NOT_FOUND");
  await assertLibraryBranchAccess(tx, scope, "library.manage_books", library.branchId);
  return library;
}
function identityFilter(schoolId: string, branchId: string | null) {
  return {
    schoolId,
    status: "ACTIVE" as const,
    archivedAt: null,
    ...(branchId ? { currentBranchId: branchId } : {}),
  };
}
const candidateQuery = z
  .object({
    libraryId: z.uuid(),
    memberType: z.enum(["STUDENT", "TEACHER", "STAFF"]),
    search: z.string().trim().min(2).max(100),
    cursor: z.uuid().optional(),
  })
  .strict();

export async function findLibraryCandidates(raw: unknown) {
  const { libraryId, memberType, search, cursor } = candidateQuery.parse(raw);
  return runLibraryTransaction("library.manage_books", async (tx, scope) => {
    const library = await memberLibrary(tx, scope, libraryId);
    const where = {
      ...identityFilter(scope.schoolId, library.branchId),
      libraryMemberships: { none: { libraryId } },
      ...(cursor ? { id: { gt: cursor } } : {}),
    };
    const match = { contains: search.replace(/[\\%_]/g, "\\$&"), mode: "insensitive" as const };
    const page = { orderBy: { id: "asc" as const }, take: 21 };
    const rows =
      memberType === "STUDENT"
        ? (
            await tx.student.findMany({
              ...page,
              where: {
                ...where,
                OR: [{ preferredDisplayName: match }, { admissionNumber: match }],
              },
              select: { id: true, preferredDisplayName: true, admissionNumber: true },
            })
          ).map((r) => ({ id: r.id, name: r.preferredDisplayName, code: r.admissionNumber }))
        : (
            await tx.employee.findMany({
              ...page,
              where: {
                ...where,
                ...(memberType === "TEACHER" ? { isTeacher: true } : {}),
                OR: [{ displayName: match }, { employeeCode: match }],
              },
              select: { id: true, displayName: true, employeeCode: true },
            })
          ).map((r) => ({ id: r.id, name: r.displayName, code: r.employeeCode }));
    return {
      candidates: rows.slice(0, 20),
      nextCursor: rows.length > 20 ? rows[19]!.id : null,
      schoolDate: libraryCalendarDate(new Date(), scope).toISOString().slice(0, 10),
    };
  });
}

// Serialize membership-number checks, including case variants, within one library.
async function checkMembership(
  tx: Prisma.TransactionClient,
  schoolId: string,
  libraryId: string,
  number: string,
  identity: { studentId?: string; employeeId?: string; exclude?: string },
) {
  await tx.$queryRaw`SELECT "id" FROM "libraries" WHERE "school_id" = ${schoolId}::uuid AND "id" = ${libraryId}::uuid FOR UPDATE`;
  const existing = await tx.libraryMember.findFirst({
    where: {
      schoolId,
      libraryId,
      ...(identity.exclude ? { id: { not: identity.exclude } } : {}),
      OR: [
        { membershipNo: { equals: number.replace(/[\\%_]/g, "\\$&"), mode: "insensitive" } },
        ...(identity.studentId ? [{ studentId: identity.studentId }] : []),
        ...(identity.employeeId ? [{ employeeId: identity.employeeId }] : []),
      ],
    },
    select: { id: true },
  });
  if (existing)
    throw new LibraryServiceError(
      "This person or membership number is already registered in this library.",
      409,
      "MEMBER_EXISTS",
    );
}
const memberEdit = z
  .object({
    membershipNo: z.string().trim().min(1).max(64),
    validFrom: z.iso.date(),
    validUntil: z.iso.date().nullable(),
    status: z.enum(["ACTIVE", "SUSPENDED", "EXPIRED", "CLOSED"]),
    updatedAt: z.iso.datetime(),
  })
  .strict()
  .refine(
    (d) => !d.validUntil || d.validUntil >= d.validFrom,
    "Expiry must be on or after the start date.",
  );

export async function updateLibraryMember(id: string, raw: unknown) {
  const input = memberEdit.parse(raw);
  return runLibraryTransaction("library.manage_books", async (tx, scope) => {
    const schoolId = scope.schoolId;
    const current = await tx.libraryMember.findFirst({
      where: { schoolId, id },
      select: { libraryId: true },
    });
    if (!current) throw new LibraryServiceError("Member not found.", 404, "MEMBER_NOT_FOUND");
    const library = await memberLibrary(tx, scope, current.libraryId);
    await checkMembership(tx, schoolId, current.libraryId, input.membershipNo, { exclude: id });
    const changed = await tx.libraryMember.updateMany({
      where: { id, schoolId, updatedAt: new Date(input.updatedAt) },
      data: {
        membershipNo: input.membershipNo,
        validFrom: new Date(input.validFrom),
        validUntil: input.validUntil ? new Date(input.validUntil) : null,
        status: input.status,
      },
    });
    if (changed.count !== 1)
      throw new LibraryServiceError(
        "Membership changed. Reopen the member before editing.",
        409,
        "MEMBER_CHANGED",
      );
    if (
      input.status === "CLOSED" &&
      ((await tx.libraryLoan.count({ where: { schoolId, memberId: id, status: "ACTIVE" } })) ||
        (await tx.libraryReservation.count({
          where: { schoolId, memberId: id, ...activeReservationFilter(new Date()) },
        })))
    ) {
      throw new LibraryServiceError(
        "Resolve active loans and reservations before closing this membership.",
        409,
        "MEMBER_IN_USE",
      );
    }
    await writeLibraryAudit(tx, scope, {
      action: "LIBRARY_MEMBERSHIP_UPDATED",
      entityType: "library_member",
      entityId: id,
      branchId: library.branchId,
      metadata: { status: input.status },
    });
    return { id };
  });
}

export async function registerLibraryMember(rawInput: unknown) {
  const input = createMemberSchema.parse(rawInput);
  return runLibraryTransaction("library.manage_books", async (transaction, scope) => {
    const library = await memberLibrary(transaction, scope, input.libraryId);
    const active = identityFilter(scope.schoolId, library.branchId);
    if (input.studentId) {
      const student = await transaction.student.findFirst({
        where: { id: input.studentId, ...active },
        select: { id: true },
      });
      if (!student)
        throw new LibraryServiceError(
          "An active school student is required.",
          404,
          "STUDENT_NOT_FOUND",
        );
    }
    if (input.employeeId) {
      const employee = await transaction.employee.findFirst({
        where: {
          id: input.employeeId,
          ...active,
          ...(input.memberType === "TEACHER" ? { isTeacher: true } : {}),
        },
        select: { id: true, isTeacher: true },
      });
      if (!employee || (input.memberType === "TEACHER" && !employee.isTeacher)) {
        throw new LibraryServiceError(
          "An eligible active school employee is required.",
          404,
          "EMPLOYEE_NOT_FOUND",
        );
      }
    }

    await checkMembership(transaction, scope.schoolId, library.id, input.membershipNo, input);
    const member = await transaction.libraryMember.create({
      data: {
        schoolId: scope.schoolId,
        libraryId: library.id,
        studentId: input.studentId ?? null,
        employeeId: input.employeeId ?? null,
        memberType: input.memberType,
        membershipNo: input.membershipNo,
        validFrom: new Date(`${input.validFrom}T00:00:00.000Z`),
        validUntil: input.validUntil ? new Date(`${input.validUntil}T00:00:00.000Z`) : null,
      },
    });
    await writeLibraryAudit(transaction, scope, {
      action: "LIBRARY_MEMBERSHIP_CREATED",
      entityType: "library_member",
      entityId: member.id,
      branchId: library.branchId,
    });
    return member;
  });
}

export async function listLibraryMembers(input: {
  libraryId: string;
  membershipNo?: string;
  search?: string;
  cursor?: string;
  limit?: number;
}) {
  const limit = Math.min(Math.max(input.limit ?? 50, 1), 100);
  return runLibraryTransaction("library.view", async (transaction, scope) => {
    const library = await transaction.library.findFirst({
      where: { id: input.libraryId, schoolId: scope.schoolId, isActive: true },
      select: { id: true, branchId: true },
    });
    if (!library) throw new LibraryServiceError("Library not found.", 404, "LIBRARY_NOT_FOUND");
    await assertLibraryBranchAccess(transaction, scope, "library.view", library.branchId);
    const search = literalSearch(input.search?.trim() ?? "");
    const match = search ? { contains: search, mode: "insensitive" as const } : undefined;
    return transaction.libraryMember.findMany({
      where: {
        schoolId: scope.schoolId,
        libraryId: library.id,
        ...(match
          ? {
              OR: [
                { membershipNo: match },
                {
                  student: {
                    is: { OR: [{ preferredDisplayName: match }, { admissionNumber: match }] },
                  },
                },
                { employee: { is: { OR: [{ displayName: match }, { employeeCode: match }] } } },
              ],
            }
          : {}),
        ...(input.membershipNo
          ? {
              membershipNo: {
                contains: literalSearch(input.membershipNo.trim().slice(0, 64)),
                mode: "insensitive",
              },
            }
          : {}),
        ...(input.cursor ? { id: { lt: input.cursor } } : {}),
      },
      orderBy: [{ id: "desc" }],
      take: limit,
      select: {
        id: true,
        membershipNo: true,
        memberType: true,
        status: true,
        validFrom: true,
        validUntil: true,
        studentId: true,
        employeeId: true,
        student: { select: { preferredDisplayName: true, admissionNumber: true } },
        employee: { select: { displayName: true, employeeCode: true } },
      },
    });
  });
}

export async function saveLibraryPolicy(rawInput: unknown) {
  const input = upsertLibraryPolicySchema.parse(rawInput);
  return runLibraryTransaction("library.manage_books", async (transaction, scope) => {
    const library = await transaction.library.findFirst({
      where: { id: input.libraryId, schoolId: scope.schoolId },
      select: { id: true, branchId: true },
    });
    if (!library) throw new LibraryServiceError("Library not found.", 404, "LIBRARY_NOT_FOUND");
    await assertLibraryBranchAccess(transaction, scope, "library.manage_books", library.branchId);
    const school = await transaction.school.findUniqueOrThrow({
      where: { id: scope.schoolId },
      select: { defaultCurrency: true },
    });
    const policy = await transaction.libraryPolicy.upsert({
      where: {
        schoolId_libraryId_memberType: {
          schoolId: scope.schoolId,
          libraryId: library.id,
          memberType: input.memberType,
        },
      },
      create: {
        schoolId: scope.schoolId,
        libraryId: library.id,
        memberType: input.memberType,
        maxLoans: input.maxLoans,
        loanDays: input.loanDays,
        maxRenewals: input.maxRenewals,
        graceDays: input.graceDays,
        reservationHoldHours: input.reservationHoldHours,
        fineMinorPerDay: BigInt(input.fineMinorPerDay),
        fineCurrencyCode: school.defaultCurrency,
      },
      update: {
        maxLoans: input.maxLoans,
        loanDays: input.loanDays,
        maxRenewals: input.maxRenewals,
        graceDays: input.graceDays,
        reservationHoldHours: input.reservationHoldHours,
        fineMinorPerDay: BigInt(input.fineMinorPerDay),
        fineCurrencyCode: school.defaultCurrency,
      },
    });
    await writeLibraryAudit(transaction, scope, {
      action: "LIBRARY_POLICY_UPDATED",
      entityType: "library_policy",
      entityId: policy.id,
      branchId: library.branchId,
    });
    return { ...policy, fineMinorPerDay: policy.fineMinorPerDay.toString() };
  });
}

export async function issueLibraryLoan(rawInput: unknown) {
  const input = issueLibraryLoanSchema.parse(rawInput);
  const now = new Date();
  try {
    return await runLibraryTransaction("library.issue", async (transaction, scope) => {
      const copySnapshot = await transaction.libraryBookCopy.findFirst({
        where: { id: input.copyId, schoolId: scope.schoolId },
        select: {
          id: true,
          editionId: true,
          libraryId: true,
          library: { select: { branchId: true } },
        },
      });
      if (!copySnapshot)
        throw new LibraryServiceError("Book copy not found.", 404, "COPY_NOT_FOUND");
      await assertLibraryBranchAccess(
        transaction,
        scope,
        "library.issue",
        copySnapshot.library.branchId,
      );
      await lockEditionAndMember(transaction, {
        schoolId: scope.schoolId,
        editionId: copySnapshot.editionId,
        memberId: input.memberId,
      });
      await lockCopy(transaction, { schoolId: scope.schoolId, copyId: copySnapshot.id });

      const previous = await transaction.libraryLoan.findUnique({
        where: {
          schoolId_issueIdempotencyKey: {
            schoolId: scope.schoolId,
            issueIdempotencyKey: input.idempotencyKey,
          },
        },
        include: { library: { select: { branchId: true } } },
      });
      if (previous) {
        await assertLibraryBranchAccess(
          transaction,
          scope,
          "library.issue",
          previous.library.branchId,
        );
        if (previous.memberId !== input.memberId || previous.copyId !== input.copyId) {
          throw new LibraryServiceError(
            "Idempotency key was already used for a different loan.",
            409,
            "IDEMPOTENCY_CONFLICT",
          );
        }
        return { loan: previous, replayed: true };
      }

      // Both reads use the same locked transaction and its single PostgreSQL connection.
      const copy = await transaction.libraryBookCopy.findFirst({
        where: { id: copySnapshot.id, schoolId: scope.schoolId },
        select: { id: true, libraryId: true, editionId: true, status: true },
      });
      const member = await assertActiveMember(transaction, scope, input.memberId, now);
      if (!copy || !copy.libraryId || member.libraryId !== copy.libraryId) {
        throw new LibraryServiceError(
          "The member and book copy must belong to the same library.",
          409,
          "LIBRARY_MISMATCH",
        );
      }
      const library = await transaction.library.findFirst({
        where: { id: copy.libraryId, schoolId: scope.schoolId, isActive: true },
        select: { branchId: true },
      });
      if (!library)
        throw new LibraryServiceError(
          "Library is inactive or unavailable.",
          409,
          "LIBRARY_INACTIVE",
        );

      const policy = await transaction.libraryPolicy.findFirst({
        where: {
          schoolId: scope.schoolId,
          libraryId: copy.libraryId,
          memberType: member.memberType,
          isActive: true,
        },
      });
      if (!policy)
        throw new LibraryServiceError(
          "No active circulation policy is configured for this member.",
          409,
          "POLICY_NOT_CONFIGURED",
        );
      const activeLoanCount = await transaction.libraryLoan.count({
        where: { schoolId: scope.schoolId, memberId: member.id, status: "ACTIVE" },
      });
      if (activeLoanCount >= policy.maxLoans) {
        throw new LibraryServiceError(
          "Member has reached the configured borrowing limit.",
          409,
          "BORROWING_LIMIT_REACHED",
        );
      }

      let reservationId: string | null = null;
      if (copy.status === "RESERVED") {
        const reservation = await transaction.libraryReservation.findFirst({
          where: {
            schoolId: scope.schoolId,
            copyId: copy.id,
            status: "READY",
          },
          select: { id: true, memberId: true, readyUntil: true },
        });
        if (!reservation)
          throw new LibraryServiceError(
            "This copy has an invalid reservation state.",
            409,
            "COPY_RESERVED",
          );
        if (reservation.readyUntil && reservation.readyUntil <= now) {
          await transaction.libraryReservation.update({
            where: { id: reservation.id },
            data: { status: "EXPIRED", copyId: null, readyUntil: null },
          });
          await transaction.libraryBookCopy.update({
            where: { id: copy.id },
            data: { status: "AVAILABLE" },
          });
          const firstWaiting = await transaction.libraryReservation.findFirst({
            where: {
              schoolId: scope.schoolId,
              libraryId: copy.libraryId,
              editionId: copy.editionId,
              status: "WAITING",
              ...eligibleWaitingMember(libraryCalendarDate(new Date(), scope)),
            },
            orderBy: [{ createdAt: "asc" }, { id: "asc" }],
            select: { id: true, memberId: true },
          });
          if (firstWaiting && firstWaiting.memberId !== member.id) {
            throw new LibraryServiceError(
              "An earlier reservation has priority for this edition.",
              409,
              "RESERVATION_QUEUE_PRIORITY",
            );
          }
          reservationId = firstWaiting?.id ?? null;
        } else {
          if (reservation.memberId !== member.id) {
            throw new LibraryServiceError(
              "This copy is held for another reservation.",
              409,
              "COPY_RESERVED",
            );
          }
          reservationId = reservation.id;
        }
      } else if (copy.status === "AVAILABLE") {
        const firstWaiting = await transaction.libraryReservation.findFirst({
          where: {
            schoolId: scope.schoolId,
            libraryId: copy.libraryId,
            editionId: copy.editionId,
            status: "WAITING",
            ...eligibleWaitingMember(libraryCalendarDate(new Date(), scope)),
          },
          orderBy: [{ createdAt: "asc" }, { id: "asc" }],
          select: { id: true, memberId: true },
        });
        if (firstWaiting && firstWaiting.memberId !== member.id) {
          throw new LibraryServiceError(
            "An earlier reservation has priority for this edition.",
            409,
            "RESERVATION_QUEUE_PRIORITY",
          );
        }
        reservationId = firstWaiting?.id ?? null;
      } else {
        throw new LibraryServiceError(
          "Book copy is not available for issue.",
          409,
          "COPY_UNAVAILABLE",
        );
      }

      const dueAt = calculateDueAt(libraryCalendarDate(now, scope), policy.loanDays);
      const loan = await transaction.libraryLoan.create({
        data: {
          schoolId: scope.schoolId,
          libraryId: copy.libraryId,
          memberId: member.id,
          copyId: copy.id,
          issueIdempotencyKey: input.idempotencyKey,
          issuedAt: now,
          dueAt,
          createdByUserId: scope.actor.userId,
        },
      });
      await transaction.libraryBookCopy.update({
        where: { id: copy.id },
        data: { status: "ON_LOAN" },
      });
      if (reservationId) {
        await transaction.libraryReservation.update({
          where: { id: reservationId },
          data: { status: "FULFILLED", copyId: null, readyUntil: null },
        });
      }
      await writeLibraryAudit(transaction, scope, {
        action: "LIBRARY_BOOK_ISSUED",
        entityType: "library_loan",
        entityId: loan.id,
        branchId: library.branchId,
        metadata: { copyId: copy.id },
      });
      return { loan, replayed: false };
    });
  } catch (error) {
    if (!isUniqueConstraintError(error)) throw error;
    const existing = await runLibraryTransaction("library.issue", async (transaction, scope) => {
      const loan = await transaction.libraryLoan.findUnique({
        where: {
          schoolId_issueIdempotencyKey: {
            schoolId: scope.schoolId,
            issueIdempotencyKey: input.idempotencyKey,
          },
        },
        include: { library: { select: { branchId: true } } },
      });
      if (loan)
        await assertLibraryBranchAccess(transaction, scope, "library.issue", loan.library.branchId);
      return loan;
    });
    if (!existing) throw error;
    if (existing.memberId !== input.memberId || existing.copyId !== input.copyId) {
      throw new LibraryServiceError(
        "Idempotency key was already used for a different loan.",
        409,
        "IDEMPOTENCY_CONFLICT",
      );
    }
    return { loan: existing, replayed: true };
  }
}

export async function returnLibraryLoan(loanId: string, rawInput: unknown) {
  const input = returnLibraryLoanSchema.parse(rawInput);
  const now = new Date();
  return runLibraryTransaction("library.return", async (transaction, scope) => {
    const snapshot = await transaction.libraryLoan.findFirst({
      where: { id: loanId, schoolId: scope.schoolId },
      select: {
        id: true,
        copyId: true,
        memberId: true,
        libraryId: true,
        dueAt: true,
        status: true,
        library: { select: { branchId: true } },
      },
    });
    if (!snapshot) throw new LibraryServiceError("Library loan not found.", 404, "LOAN_NOT_FOUND");
    await assertLibraryBranchAccess(
      transaction,
      scope,
      "library.return",
      snapshot.library.branchId,
    );
    const copySnapshot = await transaction.libraryBookCopy.findFirst({
      where: { id: snapshot.copyId, schoolId: scope.schoolId },
      select: { editionId: true },
    });
    if (!copySnapshot)
      throw new LibraryServiceError("Loan copy no longer exists.", 409, "COPY_NOT_FOUND");

    await lockEditionAndMember(transaction, {
      schoolId: scope.schoolId,
      editionId: copySnapshot.editionId,
      memberId: snapshot.memberId,
    });
    await lockCopy(transaction, { schoolId: scope.schoolId, copyId: snapshot.copyId });
    await transaction.$queryRaw`
      SELECT "id" FROM "library_loans"
      WHERE "id" = ${snapshot.id}::uuid AND "school_id" = ${scope.schoolId}::uuid
      FOR UPDATE
    `;

    const loan = await transaction.libraryLoan.findFirst({
      where: { id: snapshot.id, schoolId: scope.schoolId },
      select: {
        id: true,
        status: true,
        dueAt: true,
        libraryId: true,
        copyId: true,
        member: { select: { memberType: true } },
      },
    });
    if (!loan || loan.status !== "ACTIVE")
      throw new LibraryServiceError("Loan is already closed.", 409, "LOAN_NOT_ACTIVE");
    const policy = await transaction.libraryPolicy.findFirst({
      where: {
        schoolId: scope.schoolId,
        libraryId: loan.libraryId,
        memberType: loan.member.memberType,
        isActive: true,
      },
      select: { graceDays: true, fineMinorPerDay: true, fineCurrencyCode: true },
    });
    if (!policy)
      throw new LibraryServiceError(
        "Circulation policy is unavailable for this loan.",
        409,
        "POLICY_NOT_CONFIGURED",
      );

    const fine = calculateOverdueFine({
      dueAt: loan.dueAt,
      returnedAt: libraryCalendarDate(now, scope),
      graceDays: policy.graceDays,
      fineMinorPerDay: policy.fineMinorPerDay,
    });
    const nextCopyStatus = getCopyStatusAfterReturn(input.condition);
    const returned = await transaction.libraryLoan.update({
      where: { id: loan.id },
      data: {
        status: "RETURNED",
        returnedAt: now,
        returnedCondition: input.condition,
        fineQuotedMinor: fine.amountMinor,
      },
    });
    await transaction.libraryBookCopy.update({
      where: { id: loan.copyId },
      data: { status: nextCopyStatus, condition: input.condition },
    });

    let reservationOffered = false;
    if (nextCopyStatus === "AVAILABLE") {
      const waiting = await transaction.libraryReservation.findFirst({
        where: {
          schoolId: scope.schoolId,
          libraryId: loan.libraryId,
          editionId: copySnapshot.editionId,
          status: "WAITING",
          ...eligibleWaitingMember(libraryCalendarDate(new Date(), scope)),
        },
        orderBy: [{ createdAt: "asc" }, { id: "asc" }],
        select: {
          id: true,
          memberId: true,
          member: { select: { memberType: true } },
          edition: { select: { title: { select: { title: true } } } },
        },
      });
      if (waiting) {
        const nextPolicy = await transaction.libraryPolicy.findFirst({
          where: {
            schoolId: scope.schoolId,
            libraryId: loan.libraryId,
            memberType: waiting.member.memberType,
            isActive: true,
          },
          select: { reservationHoldHours: true },
        });
        if (nextPolicy) {
          const readyUntil = new Date(
            now.getTime() + nextPolicy.reservationHoldHours * 60 * 60 * 1000,
          );
          await transaction.libraryReservation.update({
            where: { id: waiting.id },
            data: { status: "READY", copyId: loan.copyId, readyUntil },
          });
          await transaction.libraryBookCopy.update({
            where: { id: loan.copyId },
            data: { status: "RESERVED" },
          });
          await notifyReservationReady(transaction, scope, {
            reservationId: waiting.id,
            memberId: waiting.memberId,
            branchId: snapshot.library.branchId,
            bookTitle: waiting.edition.title.title,
          });
          reservationOffered = true;
        }
      }
    }

    const library = await transaction.library.findFirst({
      where: { id: loan.libraryId, schoolId: scope.schoolId },
      select: { branchId: true },
    });
    await writeLibraryAudit(transaction, scope, {
      action: "LIBRARY_BOOK_RETURNED",
      entityType: "library_loan",
      entityId: loan.id,
      branchId: library?.branchId,
      metadata: { overdueDays: fine.overdueDays, fineQuotedMinor: fine.amountMinor.toString() },
    });
    return {
      loan: { ...returned, fineQuotedMinor: returned.fineQuotedMinor?.toString() ?? null },
      fineQuote: { overdueDays: fine.overdueDays, amountMinor: fine.amountMinor.toString() },
      currencyCode: policy.fineCurrencyCode,
      reservationOffered,
    };
  });
}

export function eligibleWaitingMember(today: Date): Prisma.LibraryReservationWhereInput {
  return {
    member: {
      is: {
        status: "ACTIVE",
        validFrom: { lte: today },
        OR: [{ validUntil: null }, { validUntil: { gte: today } }],
      },
    },
  };
}

export function activeReservationFilter(now: Date): Prisma.LibraryReservationWhereInput {
  return {
    OR: [
      { status: "WAITING" },
      { status: "READY", OR: [{ readyUntil: null }, { readyUntil: { gt: now } }] },
    ],
  };
}

export async function renewLibraryLoan(loanId: string, expectedDueAt: string) {
  const now = new Date();
  return runLibraryTransaction("library.issue", async (transaction, scope) => {
    const snapshot = await transaction.libraryLoan.findFirst({
      where: { id: loanId, schoolId: scope.schoolId },
      select: { id: true, copyId: true, memberId: true, library: { select: { branchId: true } } },
    });
    if (!snapshot) throw new LibraryServiceError("Library loan not found.", 404, "LOAN_NOT_FOUND");
    await assertLibraryBranchAccess(transaction, scope, "library.issue", snapshot.library.branchId);
    const copySnapshot = await transaction.libraryBookCopy.findFirst({
      where: { id: snapshot.copyId, schoolId: scope.schoolId },
      select: { editionId: true },
    });
    if (!copySnapshot)
      throw new LibraryServiceError("Loan copy no longer exists.", 409, "COPY_NOT_FOUND");
    await lockEditionAndMember(transaction, {
      schoolId: scope.schoolId,
      editionId: copySnapshot.editionId,
      memberId: snapshot.memberId,
    });
    await lockCopy(transaction, { schoolId: scope.schoolId, copyId: snapshot.copyId });
    await transaction.$queryRaw`
      SELECT "id" FROM "library_loans"
      WHERE "id" = ${snapshot.id}::uuid AND "school_id" = ${scope.schoolId}::uuid
      FOR UPDATE
    `;

    const loan = await transaction.libraryLoan.findFirst({
      where: { id: snapshot.id, schoolId: scope.schoolId },
      select: {
        id: true,
        libraryId: true,
        dueAt: true,
        status: true,
        memberId: true,
        member: { select: { memberType: true } },
        renewals: { select: { renewalNumber: true }, orderBy: { renewalNumber: "desc" }, take: 1 },
      },
    });
    if (!loan) throw new LibraryServiceError("Library loan not found.", 404, "LOAN_NOT_FOUND");
    if (loan.dueAt.toISOString() !== expectedDueAt) {
      throw new LibraryServiceError("This loan changed. Look up the copy again before renewing.", 409, "LOAN_CHANGED");
    }
    if (loan.status !== "ACTIVE") throw new LibraryServiceError("Loan is already closed.", 409, "LOAN_NOT_ACTIVE");
    await assertActiveMember(transaction, scope, loan.memberId, now);
    const activeReservation = await transaction.libraryReservation.count({
      where: {
        schoolId: scope.schoolId,
        libraryId: loan.libraryId,
        editionId: copySnapshot.editionId,
        ...activeReservationFilter(now),
      },
    });
    const renewalCount = loan.renewals[0]?.renewalNumber ?? 0;
    const policy = await transaction.libraryPolicy.findFirst({
      where: {
        schoolId: scope.schoolId,
        libraryId: loan.libraryId,
        memberType: loan.member.memberType,
        isActive: true,
      },
    });
    if (!policy)
      throw new LibraryServiceError(
        "Circulation policy is unavailable for this loan.",
        409,
        "POLICY_NOT_CONFIGURED",
      );
    if (
      !canRenewLoan({
        status: loan.status,
        renewalCount,
        maxRenewals: policy.maxRenewals,
        hasActiveReservation: activeReservation > 0,
      })
    ) {
      throw new LibraryServiceError(
        "Loan cannot be renewed under the configured policy.",
        409,
        "RENEWAL_NOT_ALLOWED",
      );
    }

    const today = libraryCalendarDate(now, scope);
    const baseDate = loan.dueAt > today ? loan.dueAt : today;
    const newDueAt = calculateDueAt(baseDate, policy.loanDays);
    const updated = await transaction.libraryLoan.update({
      where: { id: loan.id },
      data: { dueAt: newDueAt },
    });
    await transaction.libraryRenewal.create({
      data: {
        schoolId: scope.schoolId,
        loanId: loan.id,
        renewalNumber: renewalCount + 1,
        previousDueAt: loan.dueAt,
        newDueAt,
        actorUserId: scope.actor.userId,
      },
    });
    await writeLibraryAudit(transaction, scope, {
      action: "LIBRARY_LOAN_RENEWED",
      entityType: "library_loan",
      entityId: loan.id,
      metadata: { renewalNumber: renewalCount + 1 },
    });
    return updated;
  });
}

export async function reserveLibraryBook(rawInput: unknown) {
  const input = reserveLibraryBookSchema.parse(rawInput);
  const now = new Date();
  try {
    return await runLibraryTransaction("library.issue", async (transaction, scope) => {
      await lockEditionAndMember(transaction, {
        schoolId: scope.schoolId,
        editionId: input.editionId,
        memberId: input.memberId,
      });
      const previous = await transaction.libraryReservation.findUnique({
        where: {
          schoolId_idempotencyKey: {
            schoolId: scope.schoolId,
            idempotencyKey: input.idempotencyKey,
          },
        },
        include: { library: { select: { branchId: true } } },
      });
      if (previous) {
        await assertLibraryBranchAccess(
          transaction,
          scope,
          "library.issue",
          previous.library.branchId,
        );
        if (
          previous.memberId !== input.memberId ||
          previous.editionId !== input.editionId ||
          previous.libraryId !== input.libraryId
        ) {
          throw new LibraryServiceError(
            "Idempotency key was already used for a different reservation.",
            409,
            "IDEMPOTENCY_CONFLICT",
          );
        }
        return previous;
      }

      const member = await assertActiveMember(transaction, scope, input.memberId, now);
      if (member.libraryId !== input.libraryId) {
        throw new LibraryServiceError(
          "Member and reservation must belong to the same library.",
          409,
          "LIBRARY_MISMATCH",
        );
      }
      const [library, edition, policy] = await Promise.all([
        transaction.library.findFirst({
          where: { id: input.libraryId, schoolId: scope.schoolId, isActive: true },
          select: { id: true, branchId: true },
        }),
        transaction.libraryBookEdition.findFirst({
          where: { id: input.editionId, schoolId: scope.schoolId },
          select: { id: true, title: { select: { title: true } } },
        }),
        transaction.libraryPolicy.findFirst({
          where: {
            schoolId: scope.schoolId,
            libraryId: input.libraryId,
            memberType: member.memberType,
            isActive: true,
          },
          select: { reservationHoldHours: true },
        }),
      ]);
      if (!library || !edition)
        throw new LibraryServiceError("Library or edition not found.", 404, "RESOURCE_NOT_FOUND");
      await assertLibraryBranchAccess(transaction, scope, "library.issue", library.branchId);
      if (!policy)
        throw new LibraryServiceError(
          "No active reservation policy is configured.",
          409,
          "POLICY_NOT_CONFIGURED",
        );
      const duplicate = await transaction.libraryReservation.findFirst({
        where: {
          schoolId: scope.schoolId,
          libraryId: library.id,
          editionId: edition.id,
          memberId: member.id,
          status: { in: ["WAITING", "READY"] },
        },
        select: { id: true },
      });
      if (duplicate)
        throw new LibraryServiceError(
          "Member already has an active reservation for this edition.",
          409,
          "DUPLICATE_RESERVATION",
        );

      const hasQueuedReservations = await transaction.libraryReservation.findFirst({
        where: {
          schoolId: scope.schoolId,
          libraryId: library.id,
          editionId: edition.id,
          status: "WAITING",
          ...eligibleWaitingMember(libraryCalendarDate(new Date(), scope)),
        },
        select: { id: true },
      });
      const availableCopy = hasQueuedReservations
        ? null
        : await transaction.libraryBookCopy.findFirst({
            where: {
              schoolId: scope.schoolId,
              libraryId: library.id,
              editionId: edition.id,
              status: "AVAILABLE",
            },
            orderBy: [{ accessionNumber: "asc" }],
            select: { id: true },
          });
      let readyUntil: Date | null = null;
      let status: "WAITING" | "READY" = "WAITING";
      if (availableCopy) {
        await lockCopy(transaction, { schoolId: scope.schoolId, copyId: availableCopy.id });
        const updatedCopy = await transaction.libraryBookCopy.updateMany({
          where: { id: availableCopy.id, schoolId: scope.schoolId, status: "AVAILABLE" },
          data: { status: "RESERVED" },
        });
        if (updatedCopy.count !== 1) {
          throw new LibraryServiceError(
            "Book copy availability changed; retry the reservation.",
            409,
            "COPY_UNAVAILABLE",
          );
        }
        status = "READY";
        readyUntil = new Date(now.getTime() + policy.reservationHoldHours * 60 * 60 * 1000);
      }
      const reservation = await transaction.libraryReservation.create({
        data: {
          schoolId: scope.schoolId,
          libraryId: library.id,
          editionId: edition.id,
          memberId: member.id,
          copyId: availableCopy?.id ?? null,
          status,
          idempotencyKey: input.idempotencyKey,
          readyUntil,
        },
      });
      if (status === "READY") {
        await notifyReservationReady(transaction, scope, {
          reservationId: reservation.id,
          memberId: member.id,
          branchId: library.branchId,
          bookTitle: edition.title.title,
        });
      }
      await writeLibraryAudit(transaction, scope, {
        action: "LIBRARY_BOOK_RESERVED",
        entityType: "library_reservation",
        entityId: reservation.id,
        branchId: library.branchId,
      });
      return reservation;
    });
  } catch (error) {
    if (!isUniqueConstraintError(error)) throw error;
    const existing = await runLibraryTransaction("library.issue", async (transaction, scope) => {
      const reservation = await transaction.libraryReservation.findUnique({
        where: {
          schoolId_idempotencyKey: {
            schoolId: scope.schoolId,
            idempotencyKey: input.idempotencyKey,
          },
        },
        include: { library: { select: { branchId: true } } },
      });
      if (reservation) {
        await assertLibraryBranchAccess(
          transaction,
          scope,
          "library.issue",
          reservation.library.branchId,
        );
      }
      return reservation;
    });
    if (!existing) throw error;
    if (
      existing.memberId !== input.memberId ||
      existing.editionId !== input.editionId ||
      existing.libraryId !== input.libraryId
    ) {
      throw new LibraryServiceError(
        "Idempotency key was already used for a different reservation.",
        409,
        "IDEMPOTENCY_CONFLICT",
      );
    }
    return existing;
  }
}

export async function listLibraryLoans(input: {
  status?: "ACTIVE" | "RETURNED" | "LOST";
  dueToday?: "true";
  overdue?: "true";
  cursor?: string;
  limit?: number;
}) {
  const limit = Math.min(Math.max(input.limit ?? 50, 1), 100);
  return runLibraryTransaction("library.view", async (transaction, scope) => {
    const visibility = await getLibraryBranchVisibility(transaction, scope, "library.view");
    const { dateStartsAt: today, dateEndsAt: tomorrow } = getSchoolDayBoundaries(new Date(), scope.timezone);
    return transaction.libraryLoan.findMany({
      where: {
        schoolId: scope.schoolId,
        ...(input.status ? { status: input.status } : {}),
        ...(input.dueToday ? { status: "ACTIVE" as const, dueAt: { gte: today, lt: tomorrow } } : {}),
        ...(input.overdue ? { status: "ACTIVE" as const, dueAt: { lt: today } } : {}),
        ...(visibility.branchIds || !visibility.includeUnassigned
          ? {
              library: {
                OR: [
                  ...(visibility.includeUnassigned ? [{ branchId: null }] : []),
                  ...(visibility.branchIds ? [{ branchId: { in: visibility.branchIds } }] : []),
                ],
              },
            }
          : {}),
        ...(input.cursor ? { id: { lt: input.cursor } } : {}),
      },
      orderBy: [{ id: "desc" }],
      take: limit,
      select: {
        id: true,
        status: true,
        issuedAt: true,
        dueAt: true,
        returnedAt: true,
        member: { select: { id: true, membershipNo: true, memberType: true } },
        copy: {
          select: {
            id: true,
            accessionNumber: true,
            barcode: true,
            edition: { select: { title: { select: { title: true } }, editionLabel: true } },
          },
        },
      },
    });
  });
}

export async function listLibraryReservations(input: {
  libraryId?: string;
  status?: "WAITING" | "READY" | "FULFILLED" | "CANCELLED" | "EXPIRED";
  cursor?: string;
  limit?: number;
}) {
  const limit = Math.min(Math.max(input.limit ?? 50, 1), 100);
  return runLibraryTransaction("library.view", async (transaction, scope) => {
    const visibility = await getLibraryBranchVisibility(transaction, scope, "library.view");
    if (input.libraryId) {
      const library = await transaction.library.findFirst({
        where: { id: input.libraryId, schoolId: scope.schoolId, isActive: true },
        select: { branchId: true },
      });
      if (!library) throw new LibraryServiceError("Library not found.", 404, "LIBRARY_NOT_FOUND");
      await assertLibraryBranchAccess(transaction, scope, "library.view", library.branchId);
    }
    return transaction.libraryReservation.findMany({
      where: {
        schoolId: scope.schoolId,
        ...(input.libraryId ? { libraryId: input.libraryId } : {}),
        ...(input.status ? { status: input.status } : {}),
        ...(visibility.branchIds || !visibility.includeUnassigned
          ? {
              library: {
                OR: [
                  ...(visibility.includeUnassigned ? [{ branchId: null }] : []),
                  ...(visibility.branchIds ? [{ branchId: { in: visibility.branchIds } }] : []),
                ],
              },
            }
          : {}),
      },
      ...(input.cursor ? { cursor: { id: input.cursor }, skip: 1 } : {}),
      orderBy: [{ createdAt: "asc" }, { id: "asc" }],
      take: limit,
      select: {
        id: true,
        status: true,
        createdAt: true,
        readyUntil: true,
        member: { select: { id: true, membershipNo: true, memberType: true } },
        edition: {
          select: {
            id: true,
            editionLabel: true,
            title: { select: { title: true } },
          },
        },
        copy: { select: { id: true, accessionNumber: true, barcode: true } },
        library: { select: { id: true, name: true } },
      },
    });
  });
}

export async function cancelLibraryReservation(reservationId: string, rawInput: unknown = {}) {
  const input = cancelLibraryReservationSchema.parse(rawInput);
  return runLibraryTransaction("library.issue", async (transaction, scope) => {
    const snapshot = await transaction.libraryReservation.findFirst({
      where: { id: reservationId, schoolId: scope.schoolId },
      include: { library: { select: { branchId: true } } },
    });
    if (!snapshot)
      throw new LibraryServiceError("Reservation not found.", 404, "RESERVATION_NOT_FOUND");
    await assertLibraryBranchAccess(transaction, scope, "library.issue", snapshot.library.branchId);
    await transaction.$queryRaw`
      SELECT "id" FROM "library_book_editions"
      WHERE "id" = ${snapshot.editionId}::uuid AND "school_id" = ${scope.schoolId}::uuid
      FOR UPDATE
    `;
    const reservation = await transaction.libraryReservation.findFirst({
      where: { id: reservationId, schoolId: scope.schoolId },
    });
    if (!reservation)
      throw new LibraryServiceError("Reservation not found.", 404, "RESERVATION_NOT_FOUND");
    if (reservation.status !== "WAITING" && reservation.status !== "READY") {
      throw new LibraryServiceError(
        "Only a waiting or ready reservation can be cancelled.",
        409,
        "RESERVATION_NOT_CANCELLABLE",
      );
    }
    if (reservation.copyId) {
      await lockCopy(transaction, { schoolId: scope.schoolId, copyId: reservation.copyId });
    }
    const cancelled = await transaction.libraryReservation.update({
      where: { id: reservation.id },
      data: {
        status:
          reservation.readyUntil && reservation.readyUntil <= new Date() ? "EXPIRED" : "CANCELLED",
        copyId: null,
        readyUntil: null,
      },
    });
    let offeredToNextMember = false;
    if (reservation.copyId) {
      const held = await transaction.libraryBookCopy.findFirst({
        where: {
          id: reservation.copyId,
          schoolId: scope.schoolId,
          libraryId: reservation.libraryId,
          status: "RESERVED",
        },
        select: { id: true },
      });
      if (!held)
        throw new LibraryServiceError(
          "The held copy has changed. Refresh reservations.",
          409,
          "COPY_UNAVAILABLE",
        );
      const waiting = await transaction.libraryReservation.findFirst({
        where: {
          schoolId: scope.schoolId,
          libraryId: reservation.libraryId,
          editionId: reservation.editionId,
          status: "WAITING",
          ...eligibleWaitingMember(libraryCalendarDate(new Date(), scope)),
        },
        orderBy: [{ createdAt: "asc" }, { id: "asc" }],
        select: {
          id: true,
          memberId: true,
          member: { select: { memberType: true } },
          edition: { select: { title: { select: { title: true } } } },
        },
      });
      const policy = waiting
        ? await transaction.libraryPolicy.findFirst({
            where: {
              schoolId: scope.schoolId,
              libraryId: reservation.libraryId,
              memberType: waiting.member.memberType,
              isActive: true,
            },
            select: { reservationHoldHours: true },
          })
        : null;
      if (waiting && policy) {
        const readyUntil = new Date(Date.now() + policy.reservationHoldHours * 60 * 60 * 1000);
        await transaction.libraryReservation.update({
          where: { id: waiting.id },
          data: { status: "READY", copyId: reservation.copyId, readyUntil },
        });
        await transaction.libraryBookCopy.update({
          where: { id: reservation.copyId },
          data: { status: "RESERVED" },
        });
        await notifyReservationReady(transaction, scope, {
          reservationId: waiting.id,
          memberId: waiting.memberId,
          branchId: snapshot.library.branchId,
          bookTitle: waiting.edition.title.title,
        });
        offeredToNextMember = true;
      } else {
        await transaction.libraryBookCopy.update({
          where: { id: reservation.copyId },
          data: { status: "AVAILABLE" },
        });
      }
    }
    await writeLibraryAudit(transaction, scope, {
      action: "LIBRARY_RESERVATION_CANCELLED",
      entityType: "library_reservation",
      entityId: reservation.id,
      branchId: snapshot.library.branchId,
      metadata: { offeredToNextMember, ...(input.reason ? { reason: input.reason } : {}) },
    });
    return { reservation: cancelled, offeredToNextMember };
  });
}

export async function returnLibraryCopyByBarcode(rawInput: unknown) {
  const input = returnLibraryCopyByBarcodeSchema.parse(rawInput);
  const loanId = await runLibraryTransaction("library.return", async (transaction, scope) => {
    const loan = await transaction.libraryLoan.findFirst({
      where: {
        schoolId: scope.schoolId,
        status: "ACTIVE",
        copy: { barcode: input.barcode },
      },
      select: { id: true, library: { select: { branchId: true } } },
    });
    if (!loan) throw new LibraryServiceError("No active loan matches this barcode.", 404, "ACTIVE_LOAN_NOT_FOUND");
    await assertLibraryBranchAccess(transaction, scope, "library.return", loan.library.branchId);
    return loan.id;
  });
  return returnLibraryLoan(loanId, { condition: input.condition });
}
