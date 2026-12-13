import { Button, Card, CardContent, CardHeader, CardTitle, PageContainer } from "@arclivo/ui";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SchoolPwaUpdate } from "@/features/mobile-app-management/SchoolPwaUpdate";
import { loadSchoolPwaRelease } from "@/server/school-pwa-release";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ schoolSlug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { schoolSlug } = await params;
  const release = await loadSchoolPwaRelease(schoolSlug);
  if (!release) return { robots: { index: false, follow: false } };
  return {
    title: release.manifest.name,
    manifest: release.manifest.scope + "manifest.webmanifest",
    appleWebApp: { capable: true, title: release.manifest.short_name },
    icons: { apple: release.manifest.scope + "icons/icon-192.png" },
  };
}

export default async function SchoolPwaPage({ params }: Props) {
  const { schoolSlug } = await params;
  const release = await loadSchoolPwaRelease(schoolSlug);
  if (!release) notFound();
  const portal = process.env.PORTAL_DOMAIN ?? "portal.school.arclivolabs.com";
  const login = new URL("/login", `https://${portal}`);
  return <PageContainer className="flex min-h-dvh items-center justify-center">
    <Card className="w-full max-w-md">
      <CardHeader><CardTitle>{release.manifest.name}</CardTitle></CardHeader>
      <CardContent className="space-y-4">
        <p>Sign in with your {release.schoolName} account. School code: <strong>{release.schoolCode}</strong></p>
        <Button asChild><a href={login.toString()}>Sign in to the school portal</a></Button>
        <SchoolPwaUpdate scope={release.manifest.scope} />
      </CardContent>
    </Card>
  </PageContainer>;
}
