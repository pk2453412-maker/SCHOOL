import { Button, Card, CardContent, PageContainer } from "@arclivo/ui";
import type { Metadata, Viewport } from "next";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { contrastTextColor } from "@arclivo/app-generator";
import { SchoolPwaUpdate } from "@/features/mobile-app-management/SchoolPwaUpdate";
import { loadSchoolPwaRelease } from "@/server/school-pwa-release";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ schoolSlug: string }> };

export async function generateViewport({ params }: Props): Promise<Viewport> {
  const { schoolSlug } = await params;
  const release = await loadSchoolPwaRelease(schoolSlug);
  return {
    themeColor: release?.primaryColor ?? "#4F46E5",
    colorScheme: "light dark",
    viewportFit: "cover",
  };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { schoolSlug } = await params;
  const release = await loadSchoolPwaRelease(schoolSlug);
  if (!release) return { robots: { index: false, follow: false } };
  const scope = release.manifest.scope;
  return {
    title: release.manifest.name,
    applicationName: release.manifest.short_name,
    manifest: `${scope}manifest.webmanifest`,
    appleWebApp: {
      capable: true,
      title: release.manifest.short_name,
      statusBarStyle: "default",
    },
    icons: {
      apple: `${scope}icons/apple-touch-icon.png`,
      icon: [
        { url: `${scope}icons/icon-192.png`, sizes: "192x192", type: "image/png" },
        { url: `${scope}icons/icon-512.png`, sizes: "512x512", type: "image/png" },
      ],
    },
  };
}

export default async function SchoolPwaPage({ params }: Props) {
  const { schoolSlug } = await params;
  const release = await loadSchoolPwaRelease(schoolSlug);
  if (!release) notFound();

  const headerStore = await headers();
  const host = headerStore.get("x-arclivo-public-hostname") ?? headerStore.get("host");
  const localRequest = (process.env.NODE_ENV === "development" || process.env.QA_ENVIRONMENT === "isolated-test") &&
    Boolean(host && /^(?:localhost|127\.0\.0\.1)(?::\d+)?$/.test(host));
  const portalHost = localRequest ? host : process.env.PORTAL_DOMAIN ?? host ?? "portal.school.arclivolabs.com";
  const login = new URL("/login", `${localRequest ? "http" : "https"}://${portalHost}`);
  login.searchParams.set("schoolCode", release.schoolCode);

  const buttonText = contrastTextColor(release.primaryColor);
  const scope = release.manifest.scope;

  return (
    <main style={{ backgroundColor: release.backgroundColor || undefined }}>
      <PageContainer className="flex min-h-dvh items-center justify-center py-8">
      <Card className="w-full max-w-md overflow-hidden border shadow-sm">
        <div
          className="flex flex-col items-center gap-3 px-6 pt-8 pb-6 text-center"
          style={{ backgroundColor: release.primaryColor, color: buttonText }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={`${scope}icons/apple-touch-icon.png`}
            alt={`${release.manifest.name} icon`}
            width={76}
            height={76}
            className="rounded-[20px] border border-white/25 bg-white/10 shadow-sm"
          />
          <div className="space-y-1">
            <h1 className="text-xl font-bold tracking-tight">{release.manifest.name}</h1>
            <p className="text-xs opacity-85">
              {release.schoolName} · Code {release.schoolCode}
            </p>
          </div>
          <div className="flex flex-wrap justify-center gap-2 pt-1">
            <span className="rounded-full bg-white/20 px-2.5 py-0.5 text-[11px] font-medium">
              v{release.version}
            </span>
            <span className="rounded-full bg-white/20 px-2.5 py-0.5 text-[11px] font-medium">
              School-locked iPhone PWA
            </span>
          </div>
        </div>
        <CardContent className="space-y-4 pt-6 text-sm">
          <p className="text-muted-foreground">
            Sign in with your authorized {release.schoolName} student, parent, teacher, employee, or administrator account.
          </p>
          <Button
            asChild
            className="w-full"
            style={{ backgroundColor: release.primaryColor, color: buttonText }}
          >
            <a href={login.toString()}>Sign in to {release.manifest.short_name}</a>
          </Button>
          <div className="rounded-lg border bg-muted/40 p-3 text-xs text-muted-foreground">
            <p className="font-medium text-foreground">Install on iPhone (Safari)</p>
            <p className="mt-1">
              Tap the Safari Share button, choose Add to Home Screen, keep Open as Web App enabled, and launch directly from your home screen.
            </p>
          </div>
          {release.supportEmail || release.supportPhone ? (
            <p className="text-xs text-muted-foreground">
              Support: {[release.supportEmail, release.supportPhone].filter(Boolean).join(" · ")}
            </p>
          ) : null}
          <SchoolPwaUpdate scope={scope} />
        </CardContent>
      </Card>
      </PageContainer>
    </main>
  );
}
