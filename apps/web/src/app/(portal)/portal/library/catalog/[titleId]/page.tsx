import { LibraryBookDetailView } from "@/features/librarian-portal/views/LibraryBookDetailView";

export const dynamic = "force-dynamic";

export default async function LibraryBookDetailPage({
  params,
}: {
  params: Promise<{ titleId: string }>;
}) {
  const { titleId } = await params;
  return <LibraryBookDetailView titleId={titleId} />;
}
