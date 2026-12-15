import { notFound } from "next/navigation";
import type { Metadata } from "next";
import {
  DocsPortalClient,
  getPublishedDocBySlug,
  listPublishedDocs,
} from "@/features/marketing/documentation";

export function generateStaticParams() {
  return listPublishedDocs().map((doc) => ({ slug: doc.slug.split("/") }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string[] }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const joined = slug.join("/");
  const found = getPublishedDocBySlug(joined);
  if (!found) {
    return { title: "Documentation Topic Not Found — Arclivo" };
  }
  return {
    title: `${found.doc.title} — Arclivo Documentation`,
    description: found.doc.summary,
    alternates: { canonical: `/docs/${found.doc.slug}` },
  };
}

export default async function DocsDetailRoute({
  params,
}: {
  params: Promise<{ slug: string[] }>;
}) {
  const { slug } = await params;
  const joined = slug.join("/");
  const found = getPublishedDocBySlug(joined);
  if (!found) {
    notFound();
  }
  const articles = listPublishedDocs();
  return (
    <DocsPortalClient
      articles={articles}
      activeDoc={found.doc}
      previous={found.previous}
      next={found.next}
    />
  );
}
