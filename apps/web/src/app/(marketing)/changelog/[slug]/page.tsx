import { notFound } from "next/navigation";
import type { Metadata } from "next";
import {
  ChangelogDetailClient,
  getPublishedChangelogBySlug,
  listPublishedChangelogEntries,
} from "@/features/marketing/changelog";

export function generateStaticParams() {
  return listPublishedChangelogEntries().map((item) => ({ slug: item.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const resolved = getPublishedChangelogBySlug(slug);
  if (!resolved) {
    return { title: "Release Note Not Found — Arclivo" };
  }
  return {
    title: `${resolved.entry.version}: ${resolved.entry.title} — Arclivo Changelog`,
    description: resolved.entry.summary,
    alternates: { canonical: `/changelog/${resolved.entry.slug}` },
  };
}

export default async function ChangelogDetailRoute({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const resolved = getPublishedChangelogBySlug(slug);
  if (!resolved) {
    notFound();
  }
  return (
    <ChangelogDetailClient
      entry={resolved.entry}
      previous={resolved.previous}
      next={resolved.next}
    />
  );
}
