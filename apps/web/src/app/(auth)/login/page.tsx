import type { Metadata } from "next";
import { readMobilePortalSelection } from "@/features/navigation/mobile-portal-entry";
import { PlatformLogin } from "@/features/platform/platform-login";

export const metadata: Metadata = {
  title: "Sign in | Arclivo School Cloud",
  robots: { index: false, follow: false },
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ schoolCode?: string | string[]; portalModule?: string | string[] }>;
}) {
  const { schoolCode, portalModule } = await searchParams;
  const initialSchoolCode =
    typeof schoolCode === "string" && /^[a-z0-9][a-z0-9_-]{0,31}$/i.test(schoolCode)
      ? schoolCode
      : "";
  return (
    <PlatformLogin
      key={initialSchoolCode}
      mode="school"
      initialSchoolCode={initialSchoolCode}
      selection={readMobilePortalSelection(schoolCode, portalModule)}
    />
  );
}
