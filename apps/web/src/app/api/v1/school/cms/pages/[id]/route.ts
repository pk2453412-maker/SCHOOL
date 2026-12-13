import { PATCH as basePatch } from "@/app/api/v1/school/website/pages/[pageId]/route";

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  return basePatch(request, { params: Promise.resolve({ pageId: id }) });
}
