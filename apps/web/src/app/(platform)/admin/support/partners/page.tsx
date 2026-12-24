import { redirect } from "next/navigation";

export default async function SupportPartnersRoute({
  searchParams,
}: {
  searchParams: Promise<{ ticket?: string | string[] }>;
}) {
  const params = await searchParams;
  const ticket = Array.isArray(params.ticket) ? params.ticket[0] : params.ticket;
  const query = ticket ? `?ticket=${encodeURIComponent(ticket)}` : "";
  redirect(`/admin/sales/partners/support${query}`);
}
