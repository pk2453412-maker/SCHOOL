import { redirect } from "next/navigation";
import { PlatformLogin } from "@/features/platform/platform-login";
import { partnerReturnPath } from "@/features/sales/partner-return-path";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { getPlatformProfile } from "@/server/platform/platform-reporting.service";

export default async function PartnerSignIn({ searchParams }: { searchParams: Promise<{ next?: string | string[] }> }) {
  const { next } = await searchParams;
  const destination = partnerReturnPath(typeof next === "string" ? next : undefined);
  const actor = await getVerifiedPlatformActor();
  if (actor && (await getPlatformProfile(actor)).role === "Sales Partner") redirect(destination);
  return <PlatformLogin mode="partner" destination={destination} />;
}
