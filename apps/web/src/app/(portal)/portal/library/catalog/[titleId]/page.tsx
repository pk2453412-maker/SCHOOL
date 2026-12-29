import { CollectionDesk } from "@/features/librarian-portal/views/CollectionDesk";
import { resolveSchoolWorkspaceContext } from "@/server/workspace/workspace.service";
export const dynamic = "force-dynamic";
export default async function Page({
  searchParams,
  params,
}: {
  searchParams: Promise<{ search?: string | string[]; libraryId?: string | string[] }>;
  params: Promise<{ titleId: string }>;
}) {
  const workspace = await resolveSchoolWorkspaceContext();
  const { search, libraryId } = await searchParams;
  const ctx = workspace.status === "READY" ? workspace.context : null;
  return (
    <CollectionDesk
      section="catalog"
      scope={[ctx?.schoolId, ctx?.branchId, ctx?.membershipId].join(":")}
      permissions={ctx?.permissions ?? []}
      titleId={(await params).titleId}
      search={typeof search === "string" ? search.trim().slice(0, 100) : ""}
      libraryId={typeof libraryId === "string" ? libraryId : undefined}
    />
  );
}
