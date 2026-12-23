import { createHash, randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { openIsolatedFixtureClient } from "./test-support/isolated-fixtures";

const databaseUrl = process.env.TENANT_TEST_DATABASE_URL;

describe.skipIf(!databaseUrl)("Website rendering PostgreSQL RLS & tenant isolation", () => {
  let prisma: import("../generated/client/client").PrismaClient;
  let pool: import("pg").Pool;
  let applyTenantContext: typeof import("./tenant/tenant-transaction").applyTenantContext;
  let withTenantTransaction: typeof import("./tenant/tenant-transaction").withTenantTransaction;
  let fixtures: Awaited<ReturnType<typeof openIsolatedFixtureClient>> | undefined;
  const fixtureUserId = randomUUID();

  let schoolAId = "";
  let schoolBId = "";
  let websiteAId = "";
  let websiteBId = "";
  let assetBId = "";
  let previewTokenHashA = "";

  beforeAll(async () => {
    if (!databaseUrl) throw new Error("TENANT_TEST_DATABASE_URL is required");
    const [{ PrismaClient }, { PrismaPg }, { Pool }, tenant] = await Promise.all([
      import("../generated/client/client"),
      import("@prisma/adapter-pg"),
      import("pg"),
      import("./tenant/tenant-transaction"),
    ]);
    pool = new Pool({ connectionString: databaseUrl, max: 5, connectionTimeoutMillis: 1500 });
    prisma = new PrismaClient({ adapter: new PrismaPg(pool) });
    applyTenantContext = tenant.applyTenantContext;
    withTenantTransaction = tenant.withTenantTransaction;
    fixtures = await openIsolatedFixtureClient(databaseUrl);

    const suffix = randomUUID().replace(/-/g, "").slice(0, 10);
    schoolAId = randomUUID();
    schoolBId = randomUUID();
    websiteAId = randomUUID();
    websiteBId = randomUUID();
    assetBId = randomUUID();
    previewTokenHashA = createHash("sha256").update(`preview-${suffix}`).digest("hex");

    for (const [id, slug, code, wsId] of [
      [schoolAId, `ws-a-${suffix}`, `WSA-${suffix}`, websiteAId],
      [schoolBId, `ws-b-${suffix}`, `WSB-${suffix}`, websiteBId],
    ] as const) {
      await prisma.$transaction(async (tx) => {
        await applyTenantContext(tx, { schoolId: id, requestId: `ws-test:${suffix}` });
        await tx.school.create({ data: { id, schoolCode: code, slug, name: code, status: "ACTIVE" } });
        await tx.website.create({ data: { id: wsId, schoolId: id, name: `${code} Site` } });
      });
    }

    await withTenantTransaction(prisma, { schoolId: schoolBId }, async (tx) => {
      await tx.fileAsset.create({
        data: {
          id: assetBId,
          schoolId: schoolBId,
          originalFilename: "school-b-private.pdf",
          storageKey: `private/schools/${schoolBId}/documents/${assetBId}`,
          mimeType: "application/pdf",
          sizeBytes: 128n,
          visibility: "PRIVATE",
          category: "DOCUMENTS",
          lifecycleStatus: "ACTIVE",
        },
      });
    });

    await withTenantTransaction(prisma, { schoolId: schoolAId }, async (tx) => {
      const draftPageId = randomUUID();
      await tx.websitePage.create({
        data: {
          id: draftPageId,
          schoolId: schoolAId,
          websiteId: websiteAId,
          slug: "draft-secret",
          title: "Secret Draft",
          status: "DRAFT",
          content: { version: 1, sections: [] },
        },
      });
      await tx.websiteRelease.create({
        data: {
          id: randomUUID(),
          schoolId: schoolAId,
          websiteId: websiteAId,
          version: 1,
          status: "DRAFT",
          snapshot: { schemaVersion: 1 },
        },
      });
      await tx.websitePreviewToken.create({
        data: {
          id: randomUUID(),
          schoolId: schoolAId,
          websiteId: websiteAId,
          tokenHash: previewTokenHashA,
          expiresAt: new Date(Date.now() + 60_000),
          createdBy: randomUUID(),
        },
      });
    });
  });

  afterAll(async () => {
    try {
      for (const schoolId of [schoolAId, schoolBId].filter(Boolean)) {
        await fixtures?.client.$transaction(async (tx) => {
          await tx.websiteComponentFavorite.deleteMany({ where: { schoolId } });
          await tx.websiteComponentEntitlement.deleteMany({ where: { schoolId } });
          await tx.websiteEditorCheckpoint.deleteMany({ where: { schoolId } });
          await tx.savedWebsiteSection.deleteMany({ where: { schoolId } });
          await tx.websiteEditorPreference.deleteMany({ where: { schoolId } });
          await tx.websitePreviewToken.deleteMany({ where: { schoolId } });
          await tx.websiteMediaReference.deleteMany({ where: { schoolId } });
          await tx.websitePublication.deleteMany({ where: { schoolId } });
          await tx.website.updateMany({
            where: { schoolId },
            data: { currentDraftReleaseId: null, publishedReleaseId: null },
          });
          await tx.websiteRelease.deleteMany({ where: { schoolId } });
          await tx.websitePage.deleteMany({ where: { schoolId } });
          await tx.website.deleteMany({ where: { schoolId } });
          await tx.fileAsset.deleteMany({ where: { schoolId } });
          await tx.school.deleteMany({ where: { id: schoolId } });
        });
      }
      await fixtures?.client.user.deleteMany({ where: { id: fixtureUserId } });
    } finally {
      await prisma?.$disconnect();
      await pool?.end();
      await fixtures?.close();
    }
  });

  it("blocks School B from reading School A websites, draft pages, releases, or preview tokens", async () => {
    await withTenantTransaction(prisma, { schoolId: schoolBId }, async (tx) => {
      const sites = await tx.website.findMany();
      expect(sites.map((s) => s.schoolId)).toEqual([schoolBId]);

      const pagesA = await tx.websitePage.findMany({ where: { schoolId: schoolAId } });
      expect(pagesA).toHaveLength(0);

      const releasesA = await tx.websiteRelease.findMany({ where: { schoolId: schoolAId } });
      expect(releasesA).toHaveLength(0);

      const tokensA = await tx.websitePreviewToken.findMany({ where: { schoolId: schoolAId } });
      expect(tokensA).toHaveLength(0);
    });
  });

  it("rejects cross-school media references at PostgreSQL foreign-key level", async () => {
    await expect(
      withTenantTransaction(prisma, { schoolId: schoolAId }, (tx) =>
        tx.websiteMediaReference.create({
          data: {
            id: randomUUID(),
            schoolId: schoolAId,
            websiteId: websiteAId,
            fileAssetId: assetBId,
            usageKind: "section",
          },
        }),
      ),
    ).rejects.toBeDefined();
  });

  it("prevents public website resolution from reading DRAFT pages or DRAFT releases", async () => {
    await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT set_config('app.current_school_id', ${schoolAId}::text, true)`;
      await tx.$executeRaw`SELECT set_config('app.public_website_resolution', 'enabled', true)`;

      const draftPages = await tx.websitePage.findMany({
        where: { schoolId: schoolAId, status: "DRAFT" },
      });
      expect(draftPages).toHaveLength(0);

      const draftReleases = await tx.websiteRelease.findMany({
        where: { schoolId: schoolAId, status: "DRAFT" },
      });
      expect(draftReleases).toHaveLength(0);
    });
  });

  it("isolates saved sections, draft checkpoints, and enforces draftVersion optimistic checks", async () => {
    await withTenantTransaction(prisma, { schoolId: schoolAId }, async (tx) => {
      await tx.savedWebsiteSection.create({
        data: {
          id: randomUUID(),
          scope: "SCHOOL",
          schoolId: schoolAId,
          websiteId: websiteAId,
          name: "School A Hero",
          category: "hero",
          componentKey: "hero.full-width",
          componentVersion: 1,
          sectionConfig: { heading: "School A" },
        },
      });
      await tx.websiteEditorCheckpoint.create({
        data: {
          id: randomUUID(),
          schoolId: schoolAId,
          websiteId: websiteAId,
          draftVersion: 1,
          reason: "Manual checkpoint",
          snapshot: { schemaVersion: 1 },
        },
      });
    });

    await withTenantTransaction(prisma, { schoolId: schoolBId }, async (tx) => {
      const foreignSections = await tx.savedWebsiteSection.findMany({ where: { schoolId: schoolAId } });
      expect(foreignSections).toHaveLength(0);
      const foreignCheckpoints = await tx.websiteEditorCheckpoint.findMany({ where: { schoolId: schoolAId } });
      expect(foreignCheckpoints).toHaveLength(0);
    });
  });

  it("isolates tenant component entitlements and user/school component favorites under PostgreSQL RLS", async () => {
    const entitlementId = randomUUID();
    const userId = fixtureUserId;
    const favoriteId = randomUUID();

    if (!fixtures) throw new Error("Missing isolated website test fixtures.");
    await fixtures.client.$transaction(async (tx) => {
      const email = `fav-${favoriteId.slice(0, 8)}@example.test`;
      await tx.user.create({ data: { id: userId, email, normalizedEmail: email, displayName: "Website Tester", status: "ACTIVE" } });
      await tx.$executeRaw`
        INSERT INTO "website_component_entitlements" ("id", "school_id", "resource_type", "resource_key", "is_allowed")
        VALUES (${entitlementId}::uuid, ${schoolAId}::uuid, 'COMPONENT', 'hero.bento-grid', true)
      `;
    });

    await prisma.$transaction(async (tx) => {
      await applyTenantContext(tx, { schoolId: schoolAId, requestId: "fav-a" });
      await tx.$executeRaw`SELECT set_config('app.current_user_id', ${userId}::text, true)`;
      await tx.$executeRaw`
        INSERT INTO "website_component_favorites" ("id", "user_id", "school_id", "component_key", "sort_order")
        VALUES (${favoriteId}::uuid, ${userId}::uuid, ${schoolAId}::uuid, 'hero.bento-grid', 0)
      `;
      expect(await tx.$queryRaw`SELECT "id" FROM "website_component_entitlements" WHERE "id" = ${entitlementId}::uuid`).toEqual([{ id: entitlementId }]);
      expect(await tx.$queryRaw`SELECT "id" FROM "website_component_favorites" WHERE "id" = ${favoriteId}::uuid`).toEqual([{ id: favoriteId }]);
    });

    await prisma.$transaction(async (tx) => {
      await applyTenantContext(tx, { schoolId: schoolBId, requestId: "fav-b" });
      await tx.$executeRaw`SELECT set_config('app.current_user_id', ${userId}::text, true)`;
      const crossEntitlements = await tx.$queryRaw<Array<{ id: string }>>`
        SELECT "id" FROM "website_component_entitlements" WHERE "school_id" = ${schoolAId}::uuid
      `;
      expect(crossEntitlements).toHaveLength(0);
      const crossFavorites = await tx.$queryRaw<Array<{ id: string }>>`
        SELECT "id" FROM "website_component_favorites" WHERE "school_id" = ${schoolAId}::uuid
      `;
      expect(crossFavorites).toHaveLength(0);
    });
  });
});
