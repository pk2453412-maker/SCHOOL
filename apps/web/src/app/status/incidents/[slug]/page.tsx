import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { getPublicIncidentBySlug } from "@/server/marketing/platform-status.service";
import { IncidentDetailClient } from "@/features/marketing/platform-status";
import { PublicStatusMarketingShell } from "@/features/marketing/platform-status/PublicStatusMarketingShell";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const inc = await getPublicIncidentBySlug(slug);
  if (!inc) return { title: "Incident Not Found — Arclivo Status" };
  return {
    title: `${inc.title} — Incident Advisory | Arclivo Status`,
    description: inc.publicSummary,
    alternates: { canonical: `/status/incidents/${inc.slug}` },
  };
}

export default async function StatusIncidentDetailRoute({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const incident = await getPublicIncidentBySlug(slug);
  if (!incident) {
    notFound();
  }
  return (
    <PublicStatusMarketingShell>
      <IncidentDetailClient incident={incident} />
    </PublicStatusMarketingShell>
  );
}
