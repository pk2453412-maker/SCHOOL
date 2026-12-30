import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { PlatformLogin } from "@/features/platform/platform-login";
import { VerifiedSupport } from "@/features/verified-support/VerifiedSupport";
import { privateCopy, titles } from "@/features/verified-support/lookup";
import { getVerifiedSchoolActorWithSession } from "@/server/authorization-context";
import { resolveLookupSchool } from "@/server/marketing/public-school-guide.service";
import { isPortal, lookupContext } from "@/server/marketing/verified-portal";

export const dynamic = "force-dynamic";
export const metadata = {
  title: "Private school lookup | Arclivo",
  robots: { index: false, follow: false },
  referrer: "no-referrer" as const,
};

export default async function VerifiedSupportPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  if (!isPortal(await headers())) notFound();
  const parsed = lookupContext.safeParse(await searchParams);
  if (!parsed.success) notFound();
  const input = parsed.data;
  const school = await resolveLookupSchool(input).catch(() => null);
  if (!school)
    return <main className="mx-auto max-w-md p-8">{privateCopy.denied[input.language]}</main>;
  const identity = await getVerifiedSchoolActorWithSession();
  const name = [school.name, school.campus].filter(Boolean).join(" · ");
  if (identity?.authMode !== "COOKIE")
    return (
      <>
        <div className="bg-slate-950 p-3 text-center text-sm font-medium text-white">
          {name} · {titles[input.topic][input.language]}
        </div>
        <PlatformLogin mode="school" verifiedSupport />
      </>
    );
  return <VerifiedSupport context={input} name={name} />;
}
