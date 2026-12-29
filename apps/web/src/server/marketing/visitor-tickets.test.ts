// @vitest-environment node
import { POST as operate } from "@/app/api/v1/platform/support/visitors/[ticketId]/route";
import { visitorClient, visitorControls, visitorFingerprint } from "./visitor-controls";
import { reserve, VisitorLimit } from "./visitor-usage.service";
import { randomUUID } from "node:crypto";
import { NextRequest } from "next/server";
import { describe, expect, it, vi } from "vitest";
import { GET, POST, PATCH } from "@/app/api/v1/public/visitor-tickets/route";
import { getPrismaClient } from "@arclivo/database/client";
import { visitorInput } from "./visitor-support.service";
import { listVisitorTickets } from "./visitor-inbox.service";
import type { VerifiedPlatformActor } from "@arclivo/permissions/server";

import { visitorDashboard, updateVisitorTicket, visitorAction } from "./visitor-operations.service";
const session = vi.hoisted(() => vi.fn());
vi.mock("@/server/authorization-context", () => ({ getVerifiedPlatformActor: session }));
vi.mock("@arclivo/config/server-env", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@arclivo/config/server-env")>()),
  getServerEnv: () => ({
    DATABASE_URL: process.env.DATABASE_URL,
    RESEND_API_KEY: "fake",
    RESEND_FROM_EMAIL: "support@example.org",
  }),
}));
const site = "https://marketing.test";
const fields = {
  email: " QA@Example.org ",
  message: "Need support with a website.",
  language: "en",
  department: "WEBSITE",
  consent: true,
};
const actor = {
  twoFactorVerifiedAt: new Date(),
  userId: "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee",
  platformMembershipId: "dddddddd-dddd-4ddd-8ddd-dddddddddddd",
} as VerifiedPlatformActor;
function request(
  body?: unknown,
  key: string = randomUUID(),
  extra: Record<string, string> = {},
  method?: string,
) {
  return new NextRequest(site + "/api/v1/public/visitor-tickets", {
    method: method ?? (body === undefined ? "GET" : "POST"),
    headers: {
      host: "marketing.test",
      origin: site,
      "x-arclivo-host-category": "PLATFORM_MARKETING",
      "content-type": "application/json",
      "idempotency-key": key,
      "x-real-ip": "2001:db8::" + randomUUID().slice(0, 4) + ":" + randomUUID().slice(0, 4),
      ...extra,
    },
    body: JSON.stringify(body),
  });
}
function actionRequest(ticketId: string, body: unknown, origin = "https://admin.test") {
  return operate(
    new NextRequest("https://admin.test/api/v1/platform/support/visitors/" + ticketId, {
      method: "POST",
      headers: { host: "admin.test", origin, "content-type": "application/json" },
      body: JSON.stringify(body),
    }),
    { params: Promise.resolve({ ticketId }) },
  );
}
describe("Visitor intake", () => {
  it("checks platform session, origin and request shape before ticket mutations", async () => {
    session.mockResolvedValueOnce(null);
    expect((await actionRequest(randomUUID(), {})).status).toBe(403);
    expect((await actionRequest(randomUUID(), {}, "https://external.test")).status).toBe(403);
    session.mockResolvedValueOnce(actor);
    expect(
      (await actionRequest(randomUUID(), { action: "CRM", revision: 0, override: true })).status,
    ).toBe(400);
  });
  it("requires consent and normalized contact details, with no tenant, actor or status fields", async () => {
    expect(visitorInput.parse(fields).email).toBe("qa@example.org");
    for (const extra of [
      { consent: false },
      { companyUrl: "https://spam.invalid" },
      { consent: undefined },
      { email: "bad" },
      { department: "ADMIN" },
      { message: "<script>bad injection</script>" },
      { schoolId: randomUUID() },
      { status: "CLOSED" },
      { createdByUserId: randomUUID() },
      { transcript: ["private"] },
      { message: "a".repeat(1501) },
    ]) {
      expect((await POST(request({ ...fields, ...extra }))).status).toBe(400);
    }
  });
  it("rejects non-marketing hosts, cross-origin posts and oversized bodies", async () => {
    expect(
      (await POST(request(fields, randomUUID(), { origin: "https://other.test" }))).status,
    ).toBe(403);
    expect(
      (
        await POST(
          request(fields, randomUUID(), { "x-arclivo-host-category": "SCHOOL_PUBLIC_WEBSITE" }),
        )
      ).status,
    ).toBe(403);
    expect((await POST(request(fields, "no-key"))).status).toBe(400);
    expect((await POST(request({ ...fields, message: "a".repeat(14000) }))).status).toBe(400);
    expect((await GET(request())).status).toBe(404);
    expect(
      (await GET(request(undefined, randomUUID(), { cookie: "arclivo_visitor_receipt=ARC-V-123" })))
        .status,
    ).toBe(404);
  });
  it("limits repeated submissions", async () => {
    const client = { "x-real-ip": "192.0.2.9" };
    for (let i = 0; i < 6; i++)
      expect((await POST(request({}, randomUUID(), client))).status).toBe(400);
    expect((await POST(request({}, randomUUID(), client))).status).toBe(429);
  });
  it("requires support permission before reading contact details", async () => {
    expect(() => listVisitorTickets({ ...actor, platformMembershipId: null }, "")).toThrow(
      "verified platform context",
    );
  });

  it("rejects invalid actions and cross-origin or missing-cookie follow-ups", async () => {
    for (const input of [
      { action: "REPLY", body: "x", revision: 0, notify: false },
      { action: "REPLY", body: "<script>alert(1)</script>", revision: 0, notify: false },
      { action: "STATUS", status: "NEW", revision: 0 },
      { action: "CRM", revision: 1, email: "override@example.org" },
    ]) {
      expect(visitorAction.safeParse(input).success).toBe(false);
    }
    expect((await PATCH(request({}, randomUUID(), {}, "PATCH"))).status).toBe(404);
    expect(
      (await PATCH(request({}, randomUUID(), { origin: "https://elsewhere.test" }, "PATCH")))
        .status,
    ).toBe(403);
  });
  it("rolls back to FAQ and rejects forged or missing proxy identity", async () => {
    try {
      vi.stubEnv("NODE_ENV", "production");
      expect(visitorClient(new Headers({ "x-forwarded-for": "192.0.2.15" }))).toBeNull();
      expect(
        visitorClient(
          new Headers({ "x-forwarded-for": "192.0.2.15", "x-real-ip": "203.0.113.12" }),
        ),
      ).toBe("203.0.113.12");
      vi.stubEnv("VISITOR_SUPPORT_MODE", "paused");
      expect((await POST(request(fields))).status).toBe(503);
      expect((await GET(request())).status).toBe(404);
      vi.stubEnv("VISITOR_SUPPORT_MODE", "faq");
      expect((await GET(request())).status).toBe(503);
      expect((await PATCH(request({}, randomUUID(), {}, "PATCH"))).status).toBe(503);
      vi.stubEnv("VISITOR_SUPPORT_MODE", "typo");
      vi.stubEnv("VISITOR_EMAIL_DAILY_LIMIT", "-1");
      expect(visitorControls()).toMatchObject({ mode: "faq", notices: 0 });
    } finally {
      vi.unstubAllEnvs();
    }
  });
  it.skipIf(!process.env.VISITOR_TICKET_QA_URL)(
    "checks receipts, permissions, concurrent updates, notifications and CRM in PostgreSQL",
    async () => {
      const url = new URL(process.env.VISITOR_TICKET_QA_URL!);
      expect(url.hostname).toBe("127.0.0.1");
      expect(url.pathname).toBe("/visitor_support_phase3_qa");
      vi.stubEnv("DATABASE_URL", url.toString());
      vi.stubEnv("AUTH_SECRET", randomUUID());
      vi.stubEnv("VISITOR_EMAIL_DAILY_LIMIT", "1000");
      vi.stubEnv("VISITOR_SUPPORT_MODE", "active");
      vi.stubEnv("VISITOR_TICKET_DAILY_LIMIT", "1000");
      const db = getPrismaClient();
      try {
        const [target] = await db.$queryRaw<{ db: string }[]>`SELECT current_database() AS db`;
        expect(target?.db).toBe("visitor_support_phase3_qa");
        const bucketKey = randomUUID();
        const reservations = await Promise.allSettled(
          Array.from({ length: 6 }, () => reserve(db, "sender", 2, bucketKey)),
        );
        expect(reservations.filter((row) => row.status === "fulfilled")).toHaveLength(2);
        expect(
          reservations.filter(
            (row) => row.status === "rejected" && row.reason instanceof VisitorLimit,
          ),
        ).toHaveLength(4);
        expect(visitorFingerprint("sender", fields.email)).not.toContain("@");
        expect(await db.$queryRaw`SELECT * FROM visitor_support_usage`).toHaveLength(0);
        const start = (await visitorDashboard(actor, {})).report;
        const count = (key: string) => start.budgets.find((b) => b.key === key)!.used;
        vi.stubEnv("VISITOR_TICKET_DAILY_LIMIT", String(count("tickets") + 1));
        const key = randomUUID();
        const responses = await Promise.all([
          POST(request(fields, key)),
          POST(request(fields, key)),
        ]);
        expect(responses.map((r) => r.status).sort()).toEqual([200, 201]);
        const denied = await POST(request(fields));
        expect(denied.status).toBe(429);
        expect((await denied.json()).error.code).toBe("DAILY_LIMIT");
        expect(Number(denied.headers.get("retry-after"))).toBeGreaterThan(0);
        expect((await POST(request(fields, key))).status).toBe(200);
        const dashboardAfter = (await visitorDashboard(actor, {})).report;
        expect(dashboardAfter.summary?.received).toBe(start.summary!.received + 1);
        expect(dashboardAfter.budgets.find((b) => b.key === "tickets")?.used).toBe(
          count("tickets") + 1,
        );
        vi.stubEnv("VISITOR_TICKET_DAILY_LIMIT", "1000");
        const result = (await responses[0]!.json()).data;
        expect(result).toEqual({
          ticketNumber: expect.stringMatching(/^ARC-V-[A-F0-9]{16}$/),
          department: "WEBSITE",
          status: "NEW",
        });
        expect((await responses[1]!.json()).data).toEqual(result);
        const proof = responses[0]!.headers.get("set-cookie")!;
        expect(proof).toMatch(/HttpOnly/i);
        const latest = await GET(
          request(undefined, randomUUID(), { cookie: proof.split(";")[0]! }),
        );
        expect((await latest.json()).data).toEqual(result);
        const other = await POST(request({ ...fields, email: "other@example.org" }, key));
        expect((await other.json()).data.ticketNumber).not.toBe(result.ticketNumber);
        expect(
          (
            await GET(
              request(undefined, randomUUID(), {
                cookie: "arclivo_visitor_receipt=" + "a".repeat(64),
              }),
            )
          ).status,
        ).toBe(404);
        expect(await db.$queryRaw`SELECT id FROM visitor_support_tickets`).toHaveLength(0);
        await db.$transaction(async (tx) => {
          await tx.$executeRaw`SELECT set_config('app.current_school_id',${randomUUID()},true),set_config('app.visitor_support_request',${proof.split(";")[0]!.split("=")[1]},true)`;
          expect(await tx.$queryRaw`SELECT id FROM visitor_support_tickets`).toHaveLength(0);
        });
        await expect(
          listVisitorTickets({ ...actor, twoFactorVerifiedAt: null }, ""),
        ).rejects.toThrow("Support inbox access");
        const rows = await listVisitorTickets(actor, result.ticketNumber, "WEBSITE");
        expect(rows).toHaveLength(1);
        expect(rows[0]?.email).toBe("qa@example.org");
        expect(await listVisitorTickets(actor, result.ticketNumber, "SALES")).toHaveLength(0);
        const id = rows[0]!.id;
        const agent = actor.platformMembershipId!;
        const assign = { action: "ASSIGN" as const, revision: 0, agent };
        await expect(
          updateVisitorTicket({ ...actor, twoFactorVerifiedAt: null }, id, assign),
        ).rejects.toThrow("permission");
        await expect(
          updateVisitorTicket(actor, id, { ...assign, agent: randomUUID() }),
        ).rejects.toThrow("active support agent");
        session.mockResolvedValueOnce(actor).mockResolvedValueOnce(actor);
        expect((await actionRequest(id, assign)).status).toBe(200);
        expect((await actionRequest(id, assign)).status).toBe(409);
        await expect(
          updateVisitorTicket(actor, id, { action: "CRM", revision: 1 }),
        ).rejects.toThrow("consent");
        const dashboard = await visitorDashboard(actor, { queue: "mine", q: result.ticketNumber });
        expect(dashboard.ticket?.agent).toBe(agent);
        expect(dashboard.available.some((a) => a.id === agent)).toBe(true);
        const mail = vi
          .fn()
          .mockResolvedValueOnce(new Response(null, { status: 202 }))
          .mockResolvedValueOnce(new Response(null, { status: 400 }));
        vi.stubGlobal("fetch", mail);
        vi.stubEnv("COMMUNICATION_LIVE_DELIVERY_ENABLED", "true");
        vi.stubEnv("QA_EXTERNAL_SERVICES", "mock");
        const reply = visitorAction.parse({
          action: "REPLY",
          body: "Which browser are you using?",
          revision: 1,
          notify: true,
        });
        const results = await Promise.allSettled([
          updateVisitorTicket(actor, id, reply),
          updateVisitorTicket(actor, id, reply),
        ]);
        expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
        expect(mail).toHaveBeenCalledTimes(1);
        expect(mail.mock.calls[0]![1].body).not.toContain("Which browser");
        const cookie = proof.split(";")[0]!;
        const thread = (await (await GET(request(undefined, randomUUID(), { cookie }))).json())
          .data;
        expect(thread.messages[0]).toEqual({
          body: "Which browser are you using?",
          support: true,
          createdAt: expect.any(String),
        });
        expect(thread.status).toBe("WAITING_FOR_VISITOR");
        const followup = { ticketNumber: result.ticketNumber, revision: 2, body: "Using Firefox" };
        const send = (headers: Record<string, string>) =>
          PATCH(request(followup, randomUUID(), headers, "PATCH"));
        expect((await send({ cookie, origin: "https://invalid.test" })).status).toBe(403);
        expect((await send({})).status).toBe(404);
        expect(
          (await send({ cookie: other.headers.get("set-cookie")!.split(";")[0]! })).status,
        ).toBe(409);
        const response = await send({ cookie });
        expect(response.status).toBe(200);
        expect((await response.json()).data.status).toBe("IN_PROGRESS");
        expect((await send({ cookie })).status).toBe(409);
        expect((await updateVisitorTicket(actor, id, { ...reply, revision: 3 })).delivery).toBe(
          "FAILED",
        );
        const detail = await visitorDashboard(actor, { ticket: id });
        expect(detail.messages.map((m) => m.delivery)).toEqual(["ACCEPTED", "IN_APP", "FAILED"]);
        expect(detail.messages[1]?.body).toBe("Using Firefox");
        await updateVisitorTicket(actor, id, { action: "STATUS", revision: 4, status: "RESOLVED" });
        await expect(updateVisitorTicket(actor, id, { ...reply, revision: 5 })).rejects.toThrow(
          "closed",
        );
        await updateVisitorTicket(actor, id, { action: "STATUS", revision: 5, status: "CLOSED" });
        await updateVisitorTicket(actor, id, {
          action: "STATUS",
          revision: 6,
          status: "IN_PROGRESS",
        });
        vi.stubEnv("VISITOR_EMAIL_DAILY_LIMIT", "0");
        expect((await updateVisitorTicket(actor, id, { ...reply, revision: 7 })).delivery).toBe(
          "SKIPPED",
        );
        expect(mail).toHaveBeenCalledTimes(2);
        vi.stubEnv("VISITOR_SUPPORT_MODE", "faq");
        await expect(updateVisitorTicket(actor, id, { ...reply, revision: 8 })).rejects.toThrow(
          "permission",
        );
        vi.stubEnv("VISITOR_SUPPORT_MODE", "active");
        const limited = { ...fields, email: randomUUID() + "@example.org" };
        for (let i = 0; i < 3; i++) expect((await POST(request(limited))).status).toBe(201);
        expect((await POST(request(limited))).status).toBe(429);
        const salesContact = {
          consent: true,
          name: "QA Staff",
          phone: "99" + String(Date.now()).slice(-8),
          role: "Director",
          school: "Test " + randomUUID(),
          city: "Jaipur",
          state: "Rajasthan",
        };
        expect(visitorInput.safeParse({ ...fields, salesContact }).success).toBe(false);
        const sales = {
          ...fields,
          salesContact,
          email: randomUUID() + "@example.org",
          department: "SALES",
        };
        for (const duplicate of [false, true]) {
          const num = (await (await POST(request(sales))).json()).data.ticketNumber;
          const ticket = (await visitorDashboard(actor, { q: num })).ticket!;
          const handoff = updateVisitorTicket(actor, ticket.id, { action: "CRM", revision: 0 });
          if (duplicate) await expect(handoff).rejects.toThrow("matching active lead");
          else {
            await handoff;
            expect(
              (await visitorDashboard(actor, { ticket: ticket.id })).ticket?.leadId,
            ).toBeTruthy();
          }
        }
      } finally {
        vi.unstubAllGlobals();
        await db.$disconnect();
        vi.unstubAllEnvs();
      }
    },
    60000,
  );
});
