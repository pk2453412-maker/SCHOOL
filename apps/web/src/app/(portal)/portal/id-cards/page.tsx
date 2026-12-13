import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";
export default function LegacyIdCardsRedirect() {
  redirect("/portal/students/id-cards");
}
