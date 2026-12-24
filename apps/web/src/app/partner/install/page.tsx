import { Card, CardContent, PageContainer, PageHeader } from "@arclivo/ui";
import { PartnerInstall } from "@/features/sales/partner-install";

export default function PartnerInstallPage() {
  return <PageContainer width="content" className="space-y-4 py-8">
    <PageHeader title="Install Arclivo Partner" description="Use the partner workspace from your home screen with the same secure sign-in as the website." />
    <Card><CardContent className="space-y-5 p-5">
      <div className="flex flex-wrap items-center gap-3"><PartnerInstall /></div>
      <div className="grid gap-4 text-sm sm:grid-cols-2">
        <div className="rounded-lg border p-4"><h2 className="font-semibold">iPhone or iPad</h2><p className="mt-1 text-muted-foreground">Open this page in Safari, tap Share, then choose Add to Home Screen.</p></div>
        <div className="rounded-lg border p-4"><h2 className="font-semibold">Android</h2><p className="mt-1 text-muted-foreground">Open the browser menu and choose Install app or Add to Home screen.</p></div>
      </div>
    </CardContent></Card>
  </PageContainer>;
}
