import { notFound } from "next/navigation";
import type { Metadata } from "next";
import {
  ACADEMY_TUTORIALS,
  AcademyLessonClient,
  getAcademyTutorialBySlug,
} from "@/features/marketing/academy";

export function generateStaticParams() {
  return ACADEMY_TUTORIALS.map((lesson) => ({ slug: lesson.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const resolved = getAcademyTutorialBySlug(slug);
  if (!resolved) {
    return { title: "Tutorial Not Found — Arclivo Learning Center" };
  }
  return {
    title: `${resolved.lesson.title.en} — Arclivo Tutorials`,
    description: resolved.lesson.summary.en,
    alternates: { canonical: `/tutorials/${resolved.lesson.slug}` },
  };
}

export default async function TutorialLessonRoute({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const resolved = getAcademyTutorialBySlug(slug);
  if (!resolved) {
    notFound();
  }
  return (
    <AcademyLessonClient
      lesson={resolved.lesson}
      previous={resolved.previous}
      next={resolved.next}
    />
  );
}
