import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { WebsiteRenderer } from "@arclivo/website-builder";
import { loadAuthorizedWebsitePreview } from "@/server/website-preview.service";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Draft Website Preview",
  robots: { index: false, follow: false, noarchive: true },
};

export default async function WebsitePreviewPage({
  params,
  searchParams,
}: {
  params: Promise<{ token: string }>;
  searchParams: Promise<{ page?: string }>;
}) {
  const { token } = await params;
  const query = await searchParams;
  const preview = await loadAuthorizedWebsitePreview(token, query.page);
  if (!preview) notFound();

  return (
    <div>
      <div
        style={{
          background: "#0f172a",
          color: "#f8fafc",
          padding: "0.5rem 1rem",
          fontSize: "0.8125rem",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          gap: "1rem",
        }}
      >
        <span>
          <strong>Preview Mode</strong> · {preview.snapshot.website.name} ({preview.snapshot.website.templateKey})
        </span>
        <span style={{ opacity: 0.85 }}>
          Unpublished draft preview · Not indexed
        </span>
      </div>
      <WebsiteRenderer
        snapshot={preview.snapshot}
        schoolName={preview.snapshot.website.name}
        pageSlug={preview.pageSlug}
        mode="preview"
        context={{
          schoolId: preview.schoolId,
          websiteId: preview.websiteId,
          hostname: preview.canonicalHostname ?? "preview.local",
          canonicalHostname: preview.canonicalHostname ?? "preview.local",
          releaseId: "draft-preview",
          locale: preview.snapshot.website.defaultLocale ?? "en",
          mode: "preview",
        }}
      />
    </div>
  );
}
