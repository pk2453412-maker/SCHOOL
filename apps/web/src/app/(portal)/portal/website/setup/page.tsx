import { SchoolWebsiteSetupView } from "@/features/portal/website-views";

export const dynamic = "force-dynamic";

export default async function PortalWebsiteSetupPage({
  searchParams,
}: {
  searchParams: Promise<{ step?: string }>;
}) {
  const { step } = await searchParams;
  const parsedStep = step ? Number(step) : undefined;
  return (
    <SchoolWebsiteSetupView
      basePath="/portal/website"
      initialStep={parsedStep && Number.isInteger(parsedStep) ? parsedStep : undefined}
    />
  );
}
