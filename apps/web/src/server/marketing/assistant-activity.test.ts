import { beforeEach, describe, expect, it, vi } from "vitest";
import { clientEvent } from "@/features/marketing/product-assistant/activity-schema";
import { observeAction, recordClient } from "./assistant-activity";

const mock = vi.hoisted(() => ({
  write: vi.fn(),
  session: vi.fn(),
  profile: vi.fn(),
  owner: vi.fn(),
}));
vi.mock("@arclivo/database/client", () => ({
  getPrismaClient: () => ({ $executeRaw: mock.write }),
}));
vi.mock("@/server/authorization-context", () => ({ getVerifiedRequestSession: mock.session }));
vi.mock("@/server/platform/platform-reporting.service", () => ({
  getPlatformProfile: mock.profile,
}));
vi.mock("@arclivo/database/tenant", () => ({
  withTenantTransaction: (_db: unknown, _tenant: unknown, run: (tx: unknown) => unknown) =>
    run({ schoolRoleAssignment: { findFirst: mock.owner } }),
}));

const headers = new Headers({ "x-support-conversation": crypto.randomUUID() });
const event = clientEvent.parse({
  id: crypto.randomUUID(),
  conversation: crypto.randomUUID(),
  turn: "1",
  audience: "visitor",
  kind: "question",
  outcome: "received",
  language: "en",
  question: "Private message",
  answer: "Unexpected answer",
});
const cookie = {
  authMode: "COOKIE",
  session: { userId: "u", sessionId: "s", userStatus: "ACTIVE", platformMembershipId: "p" },
};
const stored = () => JSON.parse(mock.write.mock.calls[0]![1]);

describe("support activity", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mock.session.mockResolvedValue(cookie);
    mock.profile.mockResolvedValue({ role: "Admin" });
  });
  it("excludes unconsented text, image captions and private lookup results on the server", async () => {
    for (const patch of [
      {},
      { transcript: true, kind: "image" as const },
      { transcript: true, topic: "verified-fees" },
      { transcript: true, kind: "answer" as const, source: "image" as const },
    ]) {
      mock.write.mockClear();
      expect(await recordClient(headers, { ...event, ...patch })).toBe(204);
      expect(stored()).toMatchObject({ evidence: "client", question: "", answer: "" });
    }
  });
  it("requires the actual role for both types of authenticated activity", async () => {
    mock.profile.mockResolvedValue({ role: "Sales Partner" });
    expect(await recordClient(headers, { ...event, audience: "admin" })).toBe(403);
    mock.session.mockResolvedValue({
      ...cookie,
      session: {
        ...cookie.session,
        platformMembershipId: null,
        schoolId: "school",
        membershipId: "member",
      },
    });
    expect(await recordClient(headers, { ...event, audience: "owner" })).toBe(403);
    expect(mock.write).not.toHaveBeenCalled();
    mock.owner.mockResolvedValue({ id: "role" });
    expect(await recordClient(headers, { ...event, audience: "owner" })).toBe(204);
    expect(stored().school).toBe("school");
  });
  it("does not report a failed write as saved or break a successful operation", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    try {
      mock.write.mockRejectedValue(new Error("unavailable"));
      expect(await recordClient(headers, event)).toBe(503);
      const result = { answer: "Reply" };
      expect(
        await observeAction(
          new Request("https://localhost/", { headers }),
          "admin",
          { action: "gemini" },
          async () => result,
        ),
      ).toBe(result);
    } finally {
      warn.mockRestore();
    }
  });
  it("preserves errors and records only the failed outcome", async () => {
    const error = new Error("Private detail");
    await expect(
      observeAction(
        new Request("https://localhost/", { headers }),
        "admin",
        { action: "gemini" },
        async () => {
          throw error;
        },
      ),
    ).rejects.toBe(error);
    expect(stored()).toMatchObject({ evidence: "server", outcome: "failed", kind: "gemini" });
    expect(JSON.stringify(stored())).not.toContain(error.message);
  });
});
