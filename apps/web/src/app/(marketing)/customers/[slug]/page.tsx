import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { getPublishedCustomerStoryBySlug } from "@/features/marketing/customer-stories";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const story = getPublishedCustomerStoryBySlug(slug);
  if (!story) {
    return { title: "Customer Story Unavailable — Arclivo" };
  }
  return {
    title: `${story.schoolName} — Customer Story | Arclivo`,
    description: story.summary,
    alternates: { canonical: `/customers/${story.slug}` },
  };
}

export default async function CustomerStoryDetailRoute({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const story = getPublishedCustomerStoryBySlug(slug);
  if (!story) {
    notFound();
  }
  return (
    <main id="main-content" className="min-h-screen bg-[#F5F3EE] marketing-container py-16">
      <h1 className="marketing-section-h2 text-[#161B22]">{story.schoolName}</h1>
      <p className="mt-4 text-base text-[#565D69]">{story.summary}</p>
      <Link href="/customers" className="mt-6 inline-block text-sm font-semibold text-[#3156D8]">
        ← Back to Customer Stories
      </Link>
    </main>
  );
}
