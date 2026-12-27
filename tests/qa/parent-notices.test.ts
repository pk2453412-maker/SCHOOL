import { beforeEach, describe, it, expect, vi } from "vitest";
import {
  guardianNoticeFeed,
  acknowledgeAnnouncement,
} from "@/server/communication/inbox-announcements.service";
const { tx } = vi.hoisted(() => ({
  tx: {
    guardianAccountLink: { findFirst: vi.fn() },
    studentGuardianRelationship: { findFirst: vi.fn() },
    studentEnrollment: { findMany: vi.fn() },
    academicClass: { findMany: vi.fn() },
    schoolNotice: { findMany: vi.fn() },
    schoolAnnouncement: { findMany: vi.fn() },
    announcementAcknowledgement: { upsert: vi.fn() },
  },
}));
vi.mock("@/server/communication/communication-auth", () => ({
  CommunicationServiceError: class extends Error {},
  runCommunicationTransaction: (
    _: unknown,
    callback: (input: typeof tx, scope: unknown) => unknown,
  ) =>
    callback(tx, {
      schoolId: "school",
      actorId: "parent",
      actorMembershipId: "member",
      accessMode: "LINKED_GUARDIAN",
      linkedStudentIds: ["child", "sibling"],
    }),
}));
vi.mock("@/server/communication/campaigns-dispatch.service", () => ({}));
vi.mock("@/server/communication/provider-adapters.service", () => ({}));
vi.mock("@arclivo/permissions/server", () => ({}));
const id = "11223344-5566-4777-8222-334455667788";
describe("Guardian notices", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    tx.guardianAccountLink.findFirst.mockResolvedValue({ guardianId: "guardian" });
    tx.studentGuardianRelationship.findFirst.mockResolvedValue({ id: "link" });
    tx.studentEnrollment.findMany.mockResolvedValue([
      { branchId: "main", className: "5", academicSessionId: "year" },
    ]);
    tx.academicClass.findMany.mockResolvedValue([{ id: "class" }]);
    tx.schoolAnnouncement.findMany.mockResolvedValue([
      {
        id,
        createdAt: new Date("2026-02-01"),
        title: "Meeting",
        branchId: "main",
        requiresAck: true,
        acknowledgements: [{ id: "ack" }],
        audiences: [{ audienceKind: "BRANCH", targetId: "main" }],
      },
      {
        id: "b",
        title: "Sibling only",
        acknowledgements: [],
        audiences: [{ audienceKind: "STUDENT", targetId: "sibling" }],
      },
    ]);
    tx.schoolNotice.findMany.mockResolvedValue([
      {
        id: "cms",
        title: "Term",
        summary: "Welcome",
        content: { text: "Welcome back" },
        createdAt: new Date("2026-03-01"),
      },
    ]);
  });
  it("returns current branch notices with acknowledgement status and excludes sibling announcements", async () => {
    const list = await guardianNoticeFeed("child");
    expect(list.map((n) => n.title)).toEqual(["Term", "Meeting"]);
    expect(list[0].content).toBe("Welcome back");
    expect(list[1]).toMatchObject({ requiresAcknowledgement: true, acknowledgedByMe: true });
    expect(tx.schoolNotice.findMany.mock.calls[0][0].where.AND).toMatchObject([
      { OR: [{ branchId: null }, { branchId: { in: ["main"] } }] },
      { OR: [{ startsAt: null }, { startsAt: { lte: expect.any(Date) } }] },
      { OR: [{ expiresAt: null }, { expiresAt: { gt: expect.any(Date) } }] },
    ]);
  });
  it("does not acknowledge another child's announcement", async () => {
    tx.schoolAnnouncement.findMany.mockResolvedValue([
      { id, acknowledgements: [], audiences: [{ audienceKind: "STUDENT", targetId: "sibling" }] },
    ]);
    await expect(acknowledgeAnnouncement(id, "child")).rejects.toThrow("Announcement not found");
    expect(tx.announcementAcknowledgement.upsert).not.toHaveBeenCalled();
  });
  it("checks the selected relationship before reading the notice feed", async () => {
    tx.studentGuardianRelationship.findFirst.mockResolvedValue(null);
    await expect(guardianNoticeFeed("child")).rejects.toThrow("Notices unavailable");
    expect(tx.schoolAnnouncement.findMany).not.toHaveBeenCalled();
  });
});
