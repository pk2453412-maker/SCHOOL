import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";
export default function LegacyCertificatesRedirect() {
  redirect("/portal/students/certificates");
}
