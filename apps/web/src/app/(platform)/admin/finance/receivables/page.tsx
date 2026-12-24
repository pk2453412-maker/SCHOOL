import { redirect } from "next/navigation";

export default function CompanyReceivablesPage() {
  redirect("/admin/billing/invoices");
}
