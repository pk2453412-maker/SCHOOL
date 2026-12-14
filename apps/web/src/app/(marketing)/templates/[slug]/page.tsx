import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getPublicTemplateStudioPayload } from "@/server/marketing/public-templates.service";
import { TemplatePreviewStudioPage } from "@/features/marketing/template-preview/TemplatePreviewStudioPage";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const payload = getPublicTemplateStudioPayload(slug);
  if (!payload) {
    return { title: "Template Not Found — Arclivo School Cloud" };
  }
  return {
    title: `${payload.summary.name} Template Studio — Arclivo School Cloud`,
    description: payload.summary.description,
    alternates: { canonical: `/templates/${payload.summary.slug}` },
  };
}

export default async function TemplateDetailRoute({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const payload = getPublicTemplateStudioPayload(slug);
  if (!payload) {
    notFound();
  }
  return <TemplatePreviewStudioPage payload={payload} />;
}
