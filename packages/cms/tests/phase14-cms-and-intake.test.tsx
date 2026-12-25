// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  getAdmissionIntakeAvailability,
  allPhase14PageTypes,
  assertHoneypotEmpty,
  assertSafeAdmissionFormFields,
  buildPhase17AdmissionHandoffPayload,
  canTransitionCmsStatus,
  canUserReviewOrApproveRevision,
  checkPublicSubmissionRateLimit,
  escapeCsvCell,
  isContentEligibleForPublicSnapshot,
  isValidAdmissionStatusTransition,
  parseCsvRowsForImport,
  plainTextToRichTextDocument,
  resolveAllowlistedVideoEmbed,
  resolveLocalizedCmsValue,
  resolvePageTypeFromSlug,
  resolvePublicDynamicRoute,
  RichTextSafeRenderer,
  stripUnsafeHtmlMarkup,
  validateDynamicFormFields,
} from "../src";
import {
  buildSubmissionIdempotencyKey,
  generateApplicationTrackingToken,
  hashTrackingToken,
} from "../src/forms/tokens";
import {
  AdmissionApplicationWizard,
  CMSDashboard,
  ContentApprovalPanel,
  ContentRevisionHistory,
  ContentStatus,
} from "../src/ui";
import { executeCmsBackgroundJob, supportedCmsJobNames } from "../src/jobs";

afterEach(() => {
  cleanup();
});

describe("Phase 14 CMS Lifecycle, Policies & 26 Page Registry", () => {
  it("enforces structured draft->review->approved transitions and blocks self-approval", () => {
    expect(canTransitionCmsStatus("DRAFT", "IN_REVIEW")).toBe(true);
    expect(canTransitionCmsStatus("IN_REVIEW", "APPROVED")).toBe(true);
    expect(canTransitionCmsStatus("IN_REVIEW", "CHANGES_REQUESTED")).toBe(true);
    expect(canTransitionCmsStatus("ARCHIVED", "APPROVED")).toBe(false);

    expect(
      canUserReviewOrApproveRevision({
        authorUserId: "user-1",
        reviewerUserId: "user-1",
        hasApprovePermission: true,
      }),
    ).toEqual({
      allowed: false,
      reason: "Separation-of-duties policy blocks self-approval of your own authored revision",
    });

    expect(
      canUserReviewOrApproveRevision({
        authorUserId: "user-1",
        reviewerUserId: "user-2",
        hasApprovePermission: true,
      }),
    ).toEqual({ allowed: true });

    expect(isContentEligibleForPublicSnapshot({ status: "APPROVED", archivedAt: null })).toBe(true);
    expect(isContentEligibleForPublicSnapshot({ status: "IN_REVIEW", archivedAt: null })).toBe(
      false,
    );
    expect(
      isContentEligibleForPublicSnapshot({
        status: "APPROVED",
        archivedAt: "2026-12-01T00:00:00Z",
      }),
    ).toBe(false);
  });

  it("supports all 26 canonical public page types, nested collection routes, and localized fallback", () => {
    expect(allPhase14PageTypes.length).toBeGreaterThanOrEqual(26);
    expect(resolvePageTypeFromSlug("")?.type).toBe("home");
    expect(resolvePageTypeFromSlug("apply")?.type).toBe("online-application");
    expect(resolvePageTypeFromSlug("videos")?.type).toBe("video-gallery");
    expect(resolvePageTypeFromSlug("mandatory-disclosure")?.type).toBe("mandatory-disclosure");

    expect(resolvePublicDynamicRoute(["notices", "winter-schedule-2027"])).toEqual({
      kind: "notice-detail",
      slug: "notices",
      itemSlug: "winter-schedule-2027",
    });
    expect(resolvePublicDynamicRoute(["events", "science-fair"])).toEqual({
      kind: "event-detail",
      slug: "events",
      itemSlug: "science-fair",
    });
    expect(resolvePublicDynamicRoute(["gallery", "annual-day"])).toEqual({
      kind: "gallery-album-detail",
      slug: "gallery",
      itemSlug: "annual-day",
    });
    expect(resolvePublicDynamicRoute(["careers", "mathematics-teacher"])).toEqual({
      kind: "career-detail",
      slug: "careers",
      itemSlug: "mathematics-teacher",
    });

    expect(resolveLocalizedCmsValue({ en: "Admissions", hi: "प्रवेश" }, "hi", "Fallback")).toEqual({
      value: "प्रवेश",
      usedFallback: false,
    });
    expect(resolveLocalizedCmsValue({ en: "Admissions" }, "hi", "Fallback")).toEqual({
      value: "Admissions",
      usedFallback: true,
    });
  });

  it("strips unsafe scripts, inline handlers, and javascript hrefs from rich text documents", () => {
    const dirty =
      "## Annual Notice\n\nWelcome <script>alert('xss')</script><img onerror=\"hack()\" src=x> parents.";
    const cleaned = stripUnsafeHtmlMarkup(dirty);
    expect(cleaned).not.toContain("<script");
    expect(cleaned).not.toContain("onerror");
    expect(cleaned).not.toContain("alert");

    const doc = plainTextToRichTextDocument(dirty);
    const { container } = render(<RichTextSafeRenderer document={doc} />);
    expect(container.querySelector("h2")?.textContent).toBe("Annual Notice");
    expect(container.querySelector("script")).toBeNull();
    expect(container.textContent).not.toContain("alert('xss')");

    const linkDoc = plainTextToRichTextDocument("Visit portal");
    const maliciousDoc = {
      schemaVersion: 1 as const,
      blocks: [
        {
          type: "paragraph" as const,
          spans: [
            { text: "Bad Link", href: "javascript:alert(1)" },
            { text: "Safe External", href: "https://example.org/prospectus.pdf" },
          ],
        },
        ...linkDoc.blocks,
      ],
    };
    const rendered = render(<RichTextSafeRenderer document={maliciousDoc} />);
    const anchors = rendered.container.querySelectorAll("a");
    expect(anchors).toHaveLength(1);
    expect(anchors[0]?.getAttribute("href")).toBe("https://example.org/prospectus.pdf");
    expect(anchors[0]?.getAttribute("rel")).toContain("noopener");
  });
});

describe("Phase 14 Public Form Security, CSV Defense & Application Handoff", () => {
  it("blocks restricted sensitive identity keys, honeypots, and excessive rate bursts", () => {
    const sensitive = assertSafeAdmissionFormFields([
      "guardianOccupation",
      "aadhaarNumber",
      "bankAccountNumber",
    ]);
    expect(sensitive.safe).toBe(false);
    expect(sensitive.blockedKeys).toEqual(["aadhaarNumber", "bankAccountNumber"]);

    const validated = validateDynamicFormFields(
      [
        { key: "email", label: "Guardian Email", type: "email", required: true },
        { key: "notes", label: "Additional Notes", type: "textarea", required: false },
      ],
      { email: "parent@example.org", notes: "<script>steal()</script>" },
    );
    expect(validated.valid).toBe(false);
    expect(validated.errors.notes).toContain("disallowed markup");

    expect(assertHoneypotEmpty("")).toBe(true);
    expect(assertHoneypotEmpty("https://spam-bot.invalid")).toBe(false);

    const k1 = buildSubmissionIdempotencyKey("school-1", "enquiry", { b: 2, a: 1 });
    const k2 = buildSubmissionIdempotencyKey("school-1", "enquiry", { a: 1, b: 2 });
    expect(k1).toBe(k2);

    const bucket = `test-rate-${Date.now()}`;
    expect(checkPublicSubmissionRateLimit(bucket, 2, 10_000).allowed).toBe(true);
    expect(checkPublicSubmissionRateLimit(bucket, 2, 10_000).allowed).toBe(true);
    expect(checkPublicSubmissionRateLimit(bucket, 2, 10_000).allowed).toBe(false);

    const tok = generateApplicationTrackingToken();
    expect(hashTrackingToken(tok.rawToken)).toBe(tok.tokenHash);
  });

  it("validates only allowlisted YouTube/Vimeo video URLs and escapes CSV formula prefixes", () => {
    expect(resolveAllowlistedVideoEmbed("https://www.youtube.com/watch?v=dQw4w9WgXcQ")).toEqual({
      allowed: true,
      provider: "youtube",
      embedUrl: "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ",
    });
    expect(resolveAllowlistedVideoEmbed("https://vimeo.com/12345678")).toEqual({
      allowed: true,
      provider: "vimeo",
      embedUrl: "https://player.vimeo.com/video/12345678",
    });
    expect(resolveAllowlistedVideoEmbed("https://evil.example/iframe.html").allowed).toBe(false);
    expect(resolveAllowlistedVideoEmbed("http://youtube.com/watch?v=123456").allowed).toBe(false);

    expect(escapeCsvCell("=CMD('calc')")).toBe("\"'=CMD('calc')\"");
    expect(escapeCsvCell("+SUM(A1:A2)")).toBe('"\'+SUM(A1:A2)"');

    const imported = parseCsvRowsForImport(
      "displayName,designation,department\nAsha Verma,Senior PGT,Mathematics\n<script>,Teacher,Science",
      ["displayName", "designation", "department"],
    );
    expect(imported.rows).toHaveLength(1);
    expect(imported.rejectedRows).toHaveLength(1);
  });

  it("maintains strict non-enrollment separation in application status transitions and Phase 17 handoff", () => {
    expect(isValidAdmissionStatusTransition("SUBMITTED", "UNDER_REVIEW")).toBe(true);
    expect(isValidAdmissionStatusTransition("ARCHIVED", "SUBMITTED")).toBe(false);

    const handoff = buildPhase17AdmissionHandoffPayload({
      id: "11111111-1111-4111-8111-111111111111",
      schoolId: "22222222-2222-4222-8222-222222222222",
      referenceNumber: "APP-2027-000001",
      academicSession: "2027-2028",
      applyingClass: "Grade 1",
      studentName: "Rohan Sharma",
      guardianName: "Neha Sharma",
      guardianPhone: "9876543210",
      status: "ACCEPTED_FOR_NEXT_STEP",
      formVersion: 1,
    });
    expect(handoff.enrollmentConverted).toBe(false);
    expect(handoff.handoffReady).toBe(true);
  });
});

describe("Phase 14 Worker Queue & Interactive UI Components", () => {
  it("executes BullMQ job handlers honestly without simulating unconfigured SMTP delivery", async () => {
    expect(supportedCmsJobNames).toHaveLength(8);
    const schoolId = "33333333-3333-4333-8333-333333333333";

    const origHost = process.env.SMTP_HOST;
    delete process.env.SMTP_HOST;
    const deferred = await executeCmsBackgroundJob("cms.send-application-confirmation", {
      schoolId,
      entityId: "44444444-4444-4444-8444-444444444444",
    });
    expect(deferred.status).toBe("DEFERRED_NO_SMTP");
    if (origHost !== undefined) process.env.SMTP_HOST = origHost;

    const cleanupRes = await executeCmsBackgroundJob("cms.cleanup-temp-uploads", {
      schoolId,
      maxAgeHours: 24,
    });
    expect(cleanupRes.status).toBe("COMPLETED");
  });

  it("renders CMS dashboard, approval panels, revision restore, and 6-step admission wizard", () => {
    const onRestore = vi.fn();
    render(
      <div>
        <CMSDashboard
          metrics={{
            configuredPages: 12,
            approvedContentCount: 9,
            draftContentCount: 3,
            inReviewCount: 2,
            publishedNoticesCount: 4,
            upcomingEventsCount: 3,
            galleryAlbumsCount: 2,
            trackedMediaBytes: 2 * 1024 * 1024,
            newAdmissionApplicationsCount: 5,
            pendingContactEnquiriesCount: 1,
            newCareerApplicationsCount: 2,
          }}
        />
        <ContentStatus status="IN_REVIEW" />
        <ContentApprovalPanel
          entryId="entry-1"
          status="IN_REVIEW"
          authorUserId="author-1"
          currentUserId="author-1"
          onDecide={vi.fn()}
        />
        <ContentRevisionHistory
          revisions={[
            {
              id: "rev-1",
              entryId: "entry-1",
              version: 1,
              status: "DRAFT",
              changeSummary: "Initial draft",
              snapshot: {},
              authorUserId: "author-1",
              createdAt: "2026-12-10T10:00:00Z",
            },
          ]}
          onRestoreToDraft={onRestore}
        />
      </div>,
    );

    expect(screen.getByText("12")).toBeTruthy();
    expect(screen.getByText(/Separation-of-duties notice/i)).toBeTruthy();
    fireEvent.click(screen.getByText("Restore into New Draft"));
    expect(onRestore).toHaveBeenCalledWith("rev-1");
  });

  it("navigates AdmissionApplicationWizard through student, guardian, address, previous education, documents & review steps", () => {
    render(
      <AdmissionApplicationWizard
        schoolName="Sunrise Public School"
        academicSession="2026-2027"
        availableClasses={["Grade 1", "Grade 2"]}
      />,
    );
    expect(screen.getByText(/Step 1 of 6/i)).toBeTruthy();
    expect(screen.getByText(/Student Full Name \*/i)).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/Student Full Name/i), {
      target: { value: "Aanya Sharma" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Next Step/i }));
    expect(screen.getByText(/Step 2 of 6/i)).toBeTruthy();
    expect(screen.getByText(/Parent \/ Guardian Name \*/i)).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/Parent \/ Guardian Name/i), {
      target: { value: "Ravi Sharma" },
    });
    fireEvent.change(screen.getByLabelText(/Relationship to Student/i), {
      target: { value: "Father" },
    });
    fireEvent.change(screen.getByLabelText(/Contact Number/i), { target: { value: "9876543210" } });
    fireEvent.click(screen.getByRole("button", { name: /Next Step/i }));
    expect(screen.getByText(/Step 3 of 6/i)).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/Residential Street Address/i), {
      target: { value: "12 School Road" },
    });
    fireEvent.change(screen.getByLabelText(/^City/i), { target: { value: "Delhi" } });
    fireEvent.change(screen.getByLabelText(/State \/ Province/i), { target: { value: "Delhi" } });
    fireEvent.change(screen.getByLabelText(/Postal Code/i), { target: { value: "110001" } });
    fireEvent.click(screen.getByRole("button", { name: /Next Step/i }));
    expect(screen.getByText(/Step 4 of 6/i)).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: /Next Step/i }));
    expect(screen.getByText(/Step 5 of 6/i)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Next Step/i }));
    expect(screen.getByText(/Step 6 of 6/i)).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: /Previous/i }));
    expect(screen.getByText(/Step 5 of 6/i)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Previous/i }));
    expect(screen.getByText(/Step 4 of 6/i)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Previous/i }));
    expect(screen.getByText(/Step 3 of 6/i)).toBeTruthy();
  });

  it("blocks invalid admission steps and respects the configured school-timezone window and class list", () => {
    render(
      <AdmissionApplicationWizard
        schoolName="Sunrise Public School"
        academicSession="2026-2027"
        availableClasses={["Grade 1"]}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: /Next Step/i }));
    expect(screen.getByText(/Enter the student's full name/i)).toBeTruthy();
    expect(screen.getByText(/Step 1 of 6/i)).toBeTruthy();

    const config = {
      isOpen: true,
      opensOn: "2026-04-01",
      closesOn: "2026-04-30",
      availableClasses: ["Grade 1"],
    };
    expect(getAdmissionIntakeAvailability(config, "2026-03-31")).toBe("NOT_YET_OPEN");
    expect(getAdmissionIntakeAvailability(config, "2026-04-30", "Grade 1")).toBe("AVAILABLE");
    expect(getAdmissionIntakeAvailability(config, "2026-05-01", "Grade 1")).toBe("DEADLINE_PASSED");
    expect(getAdmissionIntakeAvailability(config, "2026-04-15", "Grade 2")).toBe(
      "CLASS_UNAVAILABLE",
    );
    expect(getAdmissionIntakeAvailability({ ...config, isOpen: false }, "2026-04-15")).toBe(
      "CLOSED",
    );
  });
});
