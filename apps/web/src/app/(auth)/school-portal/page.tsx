import { redirect } from "next/navigation";
import { readMobilePortalSelection, mobilePortalQuery } from "@/features/navigation/mobile-portal-entry";
import { resolveSchoolWorkspaceContext } from "@/server/workspace/workspace.service";

export default async function SchoolPortalEntry({
  searchParams,
}: {
  searchParams: Promise<{ schoolCode?: string | string[]; portalModule?: string | string[] }>;
}) {
  const params = await searchParams;
  const selection = readMobilePortalSelection(params.schoolCode, params.portalModule);
  if (!selection) redirect("/login");

  const workspace = await resolveSchoolWorkspaceContext();
  if (workspace.status !== "READY" || workspace.branding.schoolCode.toUpperCase() !== selection.schoolCode) {
    redirect(`/login?${mobilePortalQuery(selection)}`);
  }
  if (selection.portalModule === "all") redirect("/portal");

  const selected = workspace.navigationSections
    .flatMap((section) => section.items)
    .find((item) => item.key === selection.portalModule && item.accessible);
  redirect(selected?.href ?? "/portal");
}
