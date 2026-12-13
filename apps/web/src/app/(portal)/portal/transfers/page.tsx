import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";
export default function LegacyTransfersRedirect() {
  redirect("/portal/students/transfers");
}
