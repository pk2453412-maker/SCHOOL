import { beforeEach, expect, it, vi } from "vitest";
import { buildDemoSchoolSnapshot } from "@arclivo/website-builder/templates";
import { GET } from "@/app/api/v1/public/school-guide/route";
import {
  currentSiteSchool,
  publicSchoolInfo,
  searchPublicSchools,
} from "./public-school-guide.service";

const db = vi.hoisted(() => ({
  $queryRaw: vi.fn(),
  $executeRaw: vi.fn(),
  domain: { findMany: vi.fn() },
  websiteRelease: { findFirst: vi.fn() },
  branch: { findFirst: vi.fn() },
}));
const cms = vi.hoisted(() => vi.fn());
vi.mock("@arclivo/database/client", () => ({
  getPrismaClient: () => ({ $transaction: (fn: (tx: typeof db) => unknown) => fn(db) }),
}));
vi.mock("@/server/cms/public-cms.service", () => ({ loadPublicCmsContextForSchool: cms }));

const site = "lotus.example.org";
const schoolId = "private-id";
function release() {
  const { snapshot } = buildDemoSchoolSnapshot("");
  snapshot.school = {
    schoolName: "Lotus Academy",
    phone: "hidden",
    address: "Delhi",
    email: "hidden",
    officeHours: "10–12",
  };
  snapshot.footer = { variant: "classic", config: { showContactDetails: false } };
  snapshot.pages = snapshot.pages.filter((p) => p.kind === "HOME");
  const page = snapshot.pages[0]!;
  page.content.sections = [
    {
      id: page.id,
      component: "contact.branch-directory",
      config: {
        heading: "Campuses",
        branches: [{ name: "East", campusCode: "internal-code", email: "east@example.org" }],
      },
    },
  ];
  return snapshot;
}
let snapshot: ReturnType<typeof release>;
const domain = (host = site, id = schoolId, rev = "release-1") => ({
  schoolId: id,
  normalizedHostname: host,
  school: { website: { id: snapshot.website.id, publishedReleaseId: rev } },
});
beforeEach(() => {
  vi.clearAllMocks();
  snapshot = release();
  db.$queryRaw.mockResolvedValue([]);
  db.domain.findMany.mockResolvedValue([domain()]);
  db.websiteRelease.findFirst.mockResolvedValue({ snapshot });
  db.branch.findFirst.mockResolvedValue({ id: "east" });
});
const listing = async () => (await searchPublicSchools("Lotus"))[0]!;
it("removes hidden contact details and rejects references from before the owner change", async () => {
  const previous = await listing();
  db.$queryRaw.mockResolvedValue([{ hidden: ["contact", "fees"] }]);
  const current = await listing();
  expect(current.address).toBeUndefined();
  expect(current.branches.every((b) => !b.address)).toBe(true);
  expect(await publicSchoolInfo({ site, ref: previous.ref, topic: "contact" })).toBeNull();
  expect(
    (
      await publicSchoolInfo({
        site,
        ref: current.ref,
        topic: "contact",
        branch: current.branches[0]!.key,
      })
    )?.contact,
  ).toBeUndefined();
  expect((await publicSchoolInfo({ site, ref: current.ref, topic: "fees" }))?.fees).toBeUndefined();
  expect(cms).not.toHaveBeenCalled();
});
it("requires active verified routing, a published site and its exact published release", async () => {
  const entry = await listing();
  expect(db.domain.findMany.mock.calls[0]![0].where).toMatchObject({
    isActive: true,
    archivedAt: null,
    isPrimary: true,
    verificationStatus: "VERIFIED",
    lifecycleStatus: "ACTIVE",
    routingStatus: "ACTIVE",
    school: {
      status: { in: ["ACTIVE", "TRIAL"] },
      website: { publicationStatus: "PUBLISHED", publishedReleaseId: { not: null } },
    },
  });
  expect(db.websiteRelease.findFirst.mock.calls[0]![0].where).toEqual({
    schoolId,
    websiteId: snapshot.website.id,
    id: "release-1",
    status: "PUBLISHED",
  });
  expect(JSON.stringify(entry)).not.toMatch(/hidden|private-id|internal-code|east@example/);
  expect(await currentSiteSchool(site, schoolId, "release-1")).toEqual(entry);
  expect(await currentSiteSchool(site, schoolId, "obsolete")).toBeUndefined();
  db.websiteRelease.findFirst
    .mockResolvedValueOnce(null)
    .mockResolvedValueOnce({ snapshot: {} })
    .mockResolvedValueOnce({
      snapshot: { ...snapshot, website: { ...snapshot.website, id: snapshot.pages[0]!.id } },
    });
  for (let i = 0; i < 3; i++) expect(await searchPublicSchools("Lotus")).toEqual([]);
});
it("filters same names by public city and invalidates selection on suspension, republishing or reassignment", async () => {
  const a = await listing();
  const second = release();
  second.school!.address = "Noida";
  db.domain.findMany.mockResolvedValueOnce([domain(), domain("other.example.org", "second")]);
  db.websiteRelease.findFirst
    .mockResolvedValueOnce({ snapshot })
    .mockResolvedValueOnce({ snapshot: second });
  expect((await searchPublicSchools("Lotus Noida")).map((s) => s.hostname)).toEqual([
    "other.example.org",
  ]);
  for (const rows of [[], [domain(site, "second")], [domain(site, schoolId, "new")]]) {
    db.domain.findMany.mockResolvedValueOnce(rows);
    expect(await publicSchoolInfo({ site, ref: a.ref, topic: "fees" })).toBeNull();
  }
  expect(cms).not.toHaveBeenCalled();
});
it("honors hidden fields, campus source, disabled directories and missing mappings", async () => {
  const { ref, branches } = await listing();
  const branch = branches[0]!.key;
  expect(await publicSchoolInfo({ site, ref, topic: "contact" })).toMatchObject({
    contact: { address: "Delhi", phone: undefined, email: undefined },
  });
  expect(await publicSchoolInfo({ site, ref, topic: "hours" })).toMatchObject({
    contact: { hours: "10–12" },
  });
  expect(await publicSchoolInfo({ site, ref, branch, topic: "contact" })).toMatchObject({
    contact: { email: "east@example.org", address: undefined },
  });
  db.branch.findFirst.mockResolvedValueOnce(null);
  expect((await publicSchoolInfo({ site, ref, branch, topic: "fees" }))?.fees).toBeUndefined();
  snapshot.pages[0]!.content.sections[0]!.enabled = false;
  expect(await publicSchoolInfo({ site, ref, branch, topic: "fees" })).toBeNull();
  expect(cms).not.toHaveBeenCalled();
});
const row = { school_id: schoolId, branch_id: null, status: "APPROVED", archived_at: null };
it("projects only public branch fees and active notices", async () => {
  const { ref, branches } = await listing();
  const branch = branches[0]!.key;
  const fee = {
    ...row,
    branch_id: "east",
    effective_date: null,
    amount_minor: "123450",
    currency_code: "INR",
    class_name: "Class 1",
    payment_instructions: "sensitive",
  };
  const notice = {
    ...row,
    is_visible: true,
    slug: "meeting",
    starts_at: null,
    expires_at: null,
    title: "Meeting",
    summary: "Friday",
  };
  const future = new Date(Date.now() + 100000);
  cms.mockResolvedValue({
    feeItems: [
      fee,
      ...[
        { status: "DRAFT" },
        { school_id: "other" },
        { branch_id: null },
        { archived_at: new Date() },
        { effective_date: future },
      ].map((change) => ({ ...fee, ...change })),
    ],
    notices: [
      notice,
      ...[
        { status: "DRAFT" },
        { school_id: "other" },
        { is_visible: false },
        { branch_id: "east" },
        { starts_at: future },
        { expires_at: new Date(0) },
        { slug: "../secret" },
      ].map((change) => ({ ...notice, ...change })),
    ],
  });
  const fees = await publicSchoolInfo({ site, ref, topic: "fees", branch });
  expect(fees?.fees).toHaveLength(1);
  expect(fees?.fees?.[0]?.amount).toBe("INR 1234.50");
  expect(JSON.stringify(fees)).not.toContain("sensitive");
  expect((await publicSchoolInfo({ site, ref, topic: "notices" }))?.notices).toEqual([
    { path: "/notices/meeting", title: "Meeting", summary: "Friday" },
  ]);
});
it("uses the public admission window and suppresses cross-branch dates", async () => {
  const { ref } = await listing();
  const config = {
    ...row,
    is_open: true,
    within_window: false,
    academic_session: "2027-28",
    closes_on: new Date("2027-02-02"),
  };
  cms
    .mockResolvedValueOnce({ admissionConfig: config })
    .mockResolvedValueOnce({ admissionConfig: { ...config, branch_id: "other" } });
  expect((await publicSchoolInfo({ site, ref, topic: "admissions" }))?.admission).toMatchObject({
    open: false,
    deadline: "2027-02-02",
  });
  expect((await publicSchoolInfo({ site, ref, topic: "admissions" }))?.admission).toBeUndefined();
});
const request = (params: string, category = "PLATFORM_MARKETING") =>
  GET(
    new Request("https://example.org/api/v1/public/school-guide?" + params, {
      headers: {
        "x-arclivo-host-category": category,
        "x-arclivo-public-hostname": site,
        "x-arclivo-public-school-id": schoolId,
      },
    }),
  );
it("prevents host switching on a school domain and rejects surplus query fields", async () => {
  const { ref } = await listing();
  const facts = "site=" + site + "&ref=" + ref + "&topic=contact";
  for (const params of [
    "q=*",
    "q=Lotus&q=other",
    facts + "&chat=hello",
    facts + "&branch=private",
    "q=Lotus&schoolId=1",
  ])
    expect((await request(params)).status).toBe(400);
  expect((await request("q=Lotus", "SCHOOL_PORTAL")).status).toBe(403);
  expect((await request("q=Lotus", "SCHOOL_PUBLIC_WEBSITE")).status).toBe(403);
  expect(
    (await request(facts.replace(site, "other.example.org"), "SCHOOL_PUBLIC_WEBSITE")).status,
  ).toBe(403);
  const res = await request(facts, "SCHOOL_PUBLIC_WEBSITE");
  expect(res.status).toBe(200);
  expect(res.headers.get("cache-control")).toContain("no-store");
  expect(db.domain.findMany.mock.calls.at(-1)?.[0].where).toMatchObject({
    normalizedHostname: site,
    schoolId,
  });
  db.domain.findMany.mockRejectedValueOnce(new Error("private details"));
  const error = await request(facts);
  expect(error.status).toBe(503);
  expect(await error.text()).not.toContain("private");
});
