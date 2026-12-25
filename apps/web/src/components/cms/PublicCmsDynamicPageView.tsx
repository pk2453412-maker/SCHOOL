"use client";

import { useState } from "react";
import {
  compileThemeCssVariables,
  normalizeWebsiteTheme,
  resolvePublicNavigation,
  WebsiteFooter,
  WebsiteHeader,
  WebsiteRenderer,
  type ReleaseSnapshot,
  type WebsiteRenderContext,
} from "@arclivo/website-builder";
import {
  resolveAllowlistedVideoEmbed,
  resolvePageTypeFromSlug,
  resolvePublicDynamicRoute,
  RichTextSafeRenderer,
  type RichTextDocument,
} from "@arclivo/cms";
import {
  AdmissionApplicationWizard,
  ApplicationStatusTracker,
  CalendarManager,
  PublicAdmissionEnquiryForm,
  PublicAlumniRegistrationForm,
  PublicCareerApplicationForm,
  PublicContactForm,
} from "@arclivo/cms/ui";
import type { PublicSiteRichCmsContext } from "@/server/cms/public-cms.service";

function ClickToLoadVideoCard({
  video,
  schoolId,
}: {
  video: Record<string, unknown>;
  schoolId: string;
}) {
  const [activated, setActivated] = useState(false);
  const sourceType = String(video.source_type ?? "");
  const externalUrl = video.external_url ? String(video.external_url) : "";
  const checked = externalUrl ? resolveAllowlistedVideoEmbed(externalUrl) : { allowed: false };
  const thumbId = video.thumbnail_asset_id ? String(video.thumbnail_asset_id) : null;

  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white p-4 space-y-2">
      <h3 className="text-base font-semibold">{String(video.title ?? "")}</h3>
      {video.description ? <p className="text-xs text-slate-600">{String(video.description)}</p> : null}
      {!activated ? (
        <button
          type="button"
          onClick={() => setActivated(true)}
          className="flex h-44 w-full flex-col items-center justify-center rounded-lg border border-slate-200 bg-slate-900/90 text-xs font-medium text-white hover:bg-slate-800"
        >
          {thumbId ? (
            <img
              src={`/api/public/website-media/${encodeURIComponent(schoolId)}/${encodeURIComponent(thumbId)}`}
              alt={String(video.title ?? "Video thumbnail")}
              className="mb-2 h-28 w-auto rounded object-cover"
            />
          ) : null}
          <span>Click to load video ({String(video.category ?? "Media")})</span>
        </button>
      ) : sourceType === "EXTERNAL_ALLOWLISTED" && checked.allowed && checked.embedUrl ? (
        <iframe
          src={checked.embedUrl}
          title={String(video.title ?? "School video")}
          className="h-60 w-full rounded-lg border-0"
          allow="accelerometer; autoplay; encrypted-media; picture-in-picture"
          allowFullScreen
          referrerPolicy="strict-origin-when-cross-origin"
        />
      ) : sourceType === "VPS_HOSTED" && video.video_asset_id ? (
        <video
          controls
          preload="metadata"
          className="h-60 w-full rounded-lg bg-black"
          src={`/api/public/website-media/${encodeURIComponent(schoolId)}/${encodeURIComponent(String(video.video_asset_id))}`}
        />
      ) : (
        <p className="text-xs text-rose-700">Video source could not be verified safely.</p>
      )}
    </div>
  );
}

export function PublicCmsDynamicPageView({
  snapshot,
  schoolName,
  pathSegments,
  context,
  cms,
  albumDetail,
}: {
  snapshot: ReleaseSnapshot;
  schoolName: string;
  pathSegments?: string[];
  context: WebsiteRenderContext;
  cms: PublicSiteRichCmsContext;
  albumDetail?: { album: Record<string, unknown>; items: Array<Record<string, unknown>> } | null;
}) {
  const route = resolvePublicDynamicRoute(pathSegments);
  const pageDef = resolvePageTypeFromSlug(route.slug);
  const normalizedTheme = normalizeWebsiteTheme(snapshot.theme);
  const themeVars = compileThemeCssVariables(normalizedTheme);
  const publishedSlugs = new Set(snapshot.pages.map((p) => p.slug.replace(/^\/+|\/+$/g, "").toLowerCase()));

  const resolvedSchool = {
    schoolName: snapshot.school?.schoolName || snapshot.website.name || schoolName,
    tagline: snapshot.school?.tagline,
    logoAssetId: snapshot.header.config.logoAssetId ?? snapshot.school?.logoAssetId ?? null,
    faviconAssetId: snapshot.school?.faviconAssetId ?? null,
    email: snapshot.school?.email ?? snapshot.footer.config.email ?? null,
    phone: snapshot.school?.phone ?? snapshot.footer.config.phone ?? null,
    address: snapshot.school?.address ?? snapshot.footer.config.address ?? null,
    officeHours: snapshot.school?.officeHours ?? snapshot.footer.config.officeHours ?? null,
    portalLoginHref: snapshot.school?.portalLoginHref ?? "/login",
  };

  const mainNav = resolvePublicNavigation(snapshot.navigation, { currentPageSlug: route.slug, publishedPageSlugs: publishedSlugs });
  const footerNav = resolvePublicNavigation(
    snapshot.footerNavigation?.length ? snapshot.footerNavigation : snapshot.navigation,
    { currentPageSlug: route.slug, publishedPageSlugs: publishedSlugs },
  );

  const hasConfiguredSnapshotPage =
    route.kind === "standard-page" &&
    snapshot.pages.some((p) => {
      const s = p.slug.replace(/^\/+|\/+$/g, "").toLowerCase();
      return route.slug === "" ? p.kind === "HOME" || s === "" : s === route.slug;
    });

  const renderInteractiveSupplement = () => {
    const type = pageDef?.type;
    if (type === "admissions") {
      const classes = Array.isArray(cms.admissionConfig?.available_classes)
        ? (cms.admissionConfig!.available_classes as string[])
        : undefined;
      return (
        <section className="mx-auto max-w-4xl px-4 py-8 space-y-6">
          {cms.admissionConfig ? (
            <div className="rounded-xl border border-slate-200 bg-white p-5 text-sm space-y-2">
              <h2 className="text-lg font-bold">
                Admissions ({String(cms.admissionConfig.academic_session ?? "")}) —{" "}
                {cms.admissionConfig.is_open === true && cms.admissionConfig.within_window === true
                  ? "Open"
                  : "Currently Closed"}
              </h2>
              {cms.admissionConfig.eligibility_summary ? (
                <p className="text-slate-600">{String(cms.admissionConfig.eligibility_summary)}</p>
              ) : null}
              {cms.admissionConfig.closes_on ? (
                <p className="text-xs font-medium text-indigo-700">
                  Configured Deadline: {new Date(String(cms.admissionConfig.closes_on)).toLocaleDateString()}
                </p>
              ) : null}
            </div>
          ) : null}
          <div className="grid gap-6 md:grid-cols-2">
            <PublicAdmissionEnquiryForm availableClasses={classes} />
            <ApplicationStatusTracker />
          </div>
        </section>
      );
    }
    if (type === "contact") {
      return (
        <section className="mx-auto max-w-3xl px-4 py-8">
          <PublicContactForm />
        </section>
      );
    }
    if (type === "online-application") {
      const classes = Array.isArray(cms.admissionConfig?.available_classes) && cms.admissionConfig!.available_classes.length > 0
        ? (cms.admissionConfig!.available_classes as string[])
        : [];
      const admissionOpen = cms.admissionConfig?.is_open === true && cms.admissionConfig?.within_window === true;
      const academicSession = cms.admissionConfig?.academic_session
        ? String(cms.admissionConfig.academic_session)
        : null;
      const branchId = cms.admissionConfig?.branch_id ? String(cms.admissionConfig.branch_id) : null;
      return (
        <section className="mx-auto max-w-4xl px-4 py-10 space-y-8">
          {admissionOpen && academicSession && classes.length > 0 ? (
            <AdmissionApplicationWizard
              schoolName={resolvedSchool.schoolName}
              academicSession={academicSession}
              availableClasses={classes}
              preferredBranchId={branchId}
            />
          ) : (
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-950">
              <h2 className="font-semibold">Online applications are currently closed</h2>
              <p className="mt-1">Please contact the school for the next admission session or application dates.</p>
            </div>
          )}
          <ApplicationStatusTracker />
        </section>
      );
    }
    if (type === "careers") {
      return (
        <section className="mx-auto max-w-4xl px-4 py-8 space-y-6">
          <div className="space-y-3">
            <h2 className="text-xl font-bold">Published Career Opportunities ({cms.jobOpenings.length})</h2>
            {cms.jobOpenings.length === 0 ? (
              <p className="text-sm text-slate-600">No open positions are currently published.</p>
            ) : (
              cms.jobOpenings.map((job) => (
                <div key={String(job.id)} className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-base font-bold">{String(job.title)}</h3>
                    <span className="rounded bg-slate-100 px-2 py-0.5 text-xs">{String(job.department)} · {String(job.employment_type)}</span>
                  </div>
                  <p className="text-xs text-slate-600">{String(job.description)}</p>
                  <PublicCareerApplicationForm jobOpeningId={String(job.id)} jobTitle={String(job.title)} />
                </div>
              ))
            )}
          </div>
        </section>
      );
    }
    if (type === "alumni") {
      return (
        <section className="mx-auto max-w-4xl px-4 py-8 space-y-6">
          {cms.alumniProfiles.length > 0 ? (
            <div className="grid gap-4 md:grid-cols-2">
              {cms.alumniProfiles.map((al) => (
                <div key={String(al.id)} className="rounded-xl border border-slate-200 bg-white p-4 text-xs space-y-1">
                  <p className="text-sm font-bold">{String(al.display_name)} (Class of {String(al.graduation_year)})</p>
                  {al.achievement_headline ? <p className="font-medium text-indigo-700">{String(al.achievement_headline)}</p> : null}
                  <p className="text-slate-600">{String(al.story)}</p>
                </div>
              ))}
            </div>
          ) : null}
          <PublicAlumniRegistrationForm />
        </section>
      );
    }
    return null;
  };

  if (hasConfiguredSnapshotPage) {
    return (
      <div>
        <WebsiteRenderer
          snapshot={snapshot}
          schoolName={schoolName}
          pageSlug={route.slug}
          mode="published"
          context={context}
          cmsCollections={cms.collections}
        />
        <div className="school-public-site" style={themeVars}>
          {renderInteractiveSupplement()}
        </div>
      </div>
    );
  }

  // Render CMS-backed canonical page (26 supported types) or nested detail route using shared Header, Footer & Theme
  const renderDynamicCmsBody = () => {
    if (route.kind === "notice-detail") {
      const notice = cms.notices.find((n) => String(n.slug) === route.itemSlug);
      if (!notice) return null;
      return (
        <div className="mx-auto max-w-3xl px-4 py-10 space-y-4">
          <p className="text-xs uppercase text-indigo-700 font-semibold">{String(notice.category)}</p>
          <h1 className="text-2xl font-bold">{String(notice.title)}</h1>
          <p className="text-sm text-slate-600">{String(notice.summary)}</p>
          {notice.content && typeof notice.content === "object" ? (
            <RichTextSafeRenderer document={notice.content as RichTextDocument} schoolId={context.schoolId} />
          ) : null}
        </div>
      );
    }

    if (route.kind === "event-detail") {
      const ev = cms.events.find((e) => String(e.slug) === route.itemSlug);
      if (!ev) return null;
      return (
        <div className="mx-auto max-w-3xl px-4 py-10 space-y-4">
          <p className="text-xs uppercase text-indigo-700 font-semibold">{String(ev.category)} · {new Date(String(ev.start_at)).toLocaleString()}</p>
          <h1 className="text-2xl font-bold">{String(ev.title)}</h1>
          {ev.venue ? <p className="text-xs font-medium">Venue: {String(ev.venue)} ({String(ev.timezone ?? "UTC")})</p> : null}
          {ev.description && typeof ev.description === "object" ? (
            <RichTextSafeRenderer document={ev.description as RichTextDocument} schoolId={context.schoolId} />
          ) : null}
        </div>
      );
    }

    if (route.kind === "gallery-album-detail") {
      if (!albumDetail) return null;
      return (
        <div className="mx-auto max-w-5xl px-4 py-10 space-y-6">
          <h1 className="text-2xl font-bold">{String(albumDetail.album.title)}</h1>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {albumDetail.items.map((item) => (
              <figure key={String(item.id)} className="overflow-hidden rounded-lg border border-slate-200 bg-white">
                <img
                  src={`/api/public/website-media/${encodeURIComponent(context.schoolId)}/${encodeURIComponent(String(item.asset_id))}`}
                  alt={String(item.alt_text ?? "Campus photograph")}
                  className="h-52 w-full object-cover"
                  loading="lazy"
                />
                {item.caption ? <figcaption className="p-2 text-xs text-slate-600">{String(item.caption)}</figcaption> : null}
              </figure>
            ))}
          </div>
        </div>
      );
    }

    if (route.kind === "career-detail") {
      const job = cms.jobOpenings.find((j) => String(j.slug) === route.itemSlug);
      if (!job) return null;
      return (
        <div className="mx-auto max-w-3xl px-4 py-10 space-y-6">
          <div>
            <p className="text-xs font-semibold uppercase text-indigo-700">{String(job.department)} · {String(job.employment_type)}</p>
            <h1 className="mt-1 text-2xl font-bold">{String(job.title)}</h1>
            <p className="mt-2 text-sm text-slate-700">{String(job.description)}</p>
            <p className="mt-2 text-xs text-slate-600"><strong>Qualifications:</strong> {String(job.required_qualifications)}</p>
          </div>
          <PublicCareerApplicationForm jobOpeningId={String(job.id)} jobTitle={String(job.title)} />
        </div>
      );
    }

    if (!pageDef) return null;

    const supplement = renderInteractiveSupplement();
    if (supplement && (pageDef.type === "online-application" || pageDef.type === "careers" || pageDef.type === "alumni")) {
      return supplement;
    }

    if (pageDef.type === "calendar") {
      return (
        <div className="mx-auto max-w-5xl px-4 py-10">
          <CalendarManager
            entries={cms.calendarEntries.map((c) => ({
              id: String(c.id),
              title: String(c.title),
              category: String(c.category),
              entryDate: String(c.entry_date).slice(0, 10),
              description: c.description ? String(c.description) : null,
            }))}
          />
        </div>
      );
    }

    if (pageDef.type === "video-gallery") {
      return (
        <div className="mx-auto max-w-5xl px-4 py-10 space-y-4">
          <h1 className="text-2xl font-bold">Video Gallery</h1>
          <div className="grid gap-4 md:grid-cols-2">
            {cms.videos.map((v) => <ClickToLoadVideoCard key={String(v.id)} video={v} schoolId={context.schoolId} />)}
          </div>
        </div>
      );
    }

    if (pageDef.type === "notices") {
      return (
        <div className="mx-auto max-w-4xl px-4 py-10 space-y-4">
          <h1 className="text-2xl font-bold">Public Notices &amp; Circulars</h1>
          {cms.notices.map((n) => (
            <div key={String(n.id)} className="rounded-xl border border-slate-200 bg-white p-4 text-sm space-y-1">
              <div className="flex items-center justify-between">
                <a href={`/notices/${String(n.slug)}`} className="font-bold text-indigo-700 hover:underline">{String(n.title)}</a>
                <span className="rounded bg-slate-100 px-2 py-0.5 text-xs">{String(n.category)}</span>
              </div>
              <p className="text-xs text-slate-600">{String(n.summary)}</p>
            </div>
          ))}
        </div>
      );
    }

    if (pageDef.type === "events") {
      return (
        <div className="mx-auto max-w-5xl px-4 py-10 space-y-4">
          <h1 className="text-2xl font-bold">School Events</h1>
          <div className="grid gap-4 md:grid-cols-2">
            {cms.events.map((ev) => (
              <div key={String(ev.id)} className="rounded-xl border border-slate-200 bg-white p-4 text-sm space-y-1">
                <a href={`/events/${String(ev.slug)}`} className="font-bold text-indigo-700 hover:underline">{String(ev.title)}</a>
                <p className="text-xs text-slate-500">{new Date(String(ev.start_at)).toLocaleString()} {ev.venue ? `· ${String(ev.venue)}` : ""}</p>
                <p className="text-xs text-slate-600">{String(ev.summary)}</p>
              </div>
            ))}
          </div>
        </div>
      );
    }

    if (pageDef.type === "principal-message" || pageDef.type === "director-message" || pageDef.type === "management" || pageDef.type === "teachers") {
      const targetGroup =
        pageDef.type === "principal-message"
          ? "PRINCIPAL"
          : pageDef.type === "director-message"
            ? "DIRECTOR"
            : pageDef.type === "management"
              ? "MANAGEMENT"
              : "TEACHER";
      const rows = cms.staffProfiles.filter((s) => String(s.profile_group) === targetGroup);
      return (
        <div className="mx-auto max-w-5xl px-4 py-10 space-y-4">
          <h1 className="text-2xl font-bold">{pageDef.defaultTitle}</h1>
          <div className="grid gap-4 md:grid-cols-2">
            {rows.map((p) => (
              <div key={String(p.id)} className="rounded-xl border border-slate-200 bg-white p-5 space-y-2 text-xs">
                <h2 className="text-base font-bold">{String(p.display_name)}</h2>
                <p className="font-medium text-indigo-700">{String(p.designation)}{p.department ? ` · ${String(p.department)}` : ""}</p>
                {p.qualifications ? <p className="text-slate-600">Qualifications: {String(p.qualifications)}</p> : null}
                {p.public_message ? <blockquote className="border-l-2 border-indigo-400 pl-3 italic">{String(p.public_message)}</blockquote> : null}
                {p.biography ? <p className="text-slate-600">{String(p.biography)}</p> : null}
              </div>
            ))}
          </div>
        </div>
      );
    }

    if (pageDef.type === "fee-structure") {
      return (
        <div className="mx-auto max-w-4xl px-4 py-10 space-y-4">
          <h1 className="text-2xl font-bold">Published Fee Information</h1>
          <p className="text-xs text-slate-600">Informational public fee schedule published by the school administration.</p>
          <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50">
                  <th className="p-3">Session</th>
                  <th className="p-3">Class</th>
                  <th className="p-3">Category</th>
                  <th className="p-3">Published Amount</th>
                  <th className="p-3">Frequency</th>
                </tr>
              </thead>
              <tbody>
                {cms.feeItems.map((f) => (
                  <tr key={String(f.id)} className="border-b border-slate-100">
                    <td className="p-3">{String(f.academic_session)}</td>
                    <td className="p-3 font-medium">{String(f.class_name)}</td>
                    <td className="p-3">{String(f.fee_category)}</td>
                    <td className="p-3 font-mono">{String(f.currency_code)} {(Number(f.amount_minor) / 100).toFixed(2)}</td>
                    <td className="p-3">{String(f.billing_frequency)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      );
    }

    if (pageDef.type === "downloads" || pageDef.type === "mandatory-disclosure") {
      const items = pageDef.type === "downloads" ? cms.downloads : cms.disclosures;
      return (
        <div className="mx-auto max-w-4xl px-4 py-10 space-y-4">
          <h1 className="text-2xl font-bold">{pageDef.defaultTitle}</h1>
          {items.map((doc) => {
            const assetId = String(doc.file_asset_id ?? doc.document_asset_id ?? "");
            return (
              <div key={String(doc.id)} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white p-4 text-xs">
                <div>
                  <p className="font-bold text-sm">{String(doc.title)}</p>
                  <p className="text-slate-600">{String(doc.category_title ?? doc.category ?? "")}</p>
                </div>
                {assetId ? (
                  <a
                    href={`/api/public/website-media/${encodeURIComponent(context.schoolId)}/${encodeURIComponent(assetId)}`}
                    className="rounded border border-indigo-600 px-3 py-1.5 font-medium text-indigo-700 hover:bg-indigo-50"
                  >
                    Open Published Document
                  </a>
                ) : null}
              </div>
            );
          })}
        </div>
      );
    }

    if (pageDef.type === "privacy-policy") {
      return (
        <div className="mx-auto max-w-3xl px-4 py-10 space-y-4 text-sm text-slate-700">
          <h1 className="text-2xl font-bold text-slate-900">Website Privacy Information</h1>
          <p>
            <strong>{resolvedSchool.schoolName}</strong> collects only necessary public enquiry and online admission application details explicitly submitted through authorized forms.
          </p>
          <p>Private student, guardian, and resume documents are stored securely in tenant-isolated VPS private storage and never indexed publicly.</p>
          {resolvedSchool.email ? <p>Contact Administration: {resolvedSchool.email}</p> : null}
        </div>
      );
    }

    // Standard fallback structured presentation for achievements, curriculum, infrastructure, or custom pages
    return (
      <div className="mx-auto max-w-4xl px-4 py-10 space-y-4">
        <h1 className="text-2xl font-bold">{pageDef.defaultTitle}</h1>
        <p className="text-sm text-slate-600">{pageDef.description}</p>
        {cms.achievements.length > 0 && pageDef.type === "achievements" ? (
          <div className="grid gap-3 md:grid-cols-2">
            {cms.achievements.map((a) => (
              <div key={String(a.id)} className="rounded-lg border border-slate-200 bg-white p-4 text-xs">
                <p className="font-bold text-sm">{String(a.title)}</p>
                <p className="mt-1 text-slate-600">{String(a.description)}</p>
              </div>
            ))}
          </div>
        ) : null}
        {supplement}
      </div>
    );
  };

  const body = renderDynamicCmsBody();
  if (!body) return null;

  return (
    <div className="school-public-site" style={themeVars} lang={context.locale} data-render-mode={context.mode}>
      <WebsiteHeader variant={snapshot.header.variant} config={snapshot.header.config} school={resolvedSchool} navigation={mainNav} media={snapshot.media} />
      <main id="website-main">{body}</main>
      <WebsiteFooter variant={snapshot.footer.variant} config={snapshot.footer.config} school={resolvedSchool} navigation={footerNav} media={snapshot.media} />
    </div>
  );
}
