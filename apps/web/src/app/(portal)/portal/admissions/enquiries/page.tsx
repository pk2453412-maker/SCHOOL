import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

export default function AdmissionEnquiriesRedirectPage() {
  redirect("/portal/website/cms/admissions/enquiries");
}
