import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle } from "@arclivo/ui";
import { getOperationsOverview } from "@/server/operations/operations-overview.service";

export const dynamic = "force-dynamic";

export default async function OperationsPage() {
  const cards = await getOperationsOverview();
  return <main className="space-y-6 p-4 md:p-6">
    <header><p className="text-sm text-muted-foreground">School workspace</p><h1 className="text-2xl font-semibold">School operations</h1><p className="mt-1 text-sm text-muted-foreground">A permission-filtered view of operational activity across your authorized branches.</p></header>
    <section aria-label="Operations summary" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
      {cards.map((card) => <Card key={card.key} className={card.status === "UNAVAILABLE" ? "opacity-70" : undefined}>
        <CardHeader className="pb-2"><CardTitle className="text-base">{card.label}</CardTitle></CardHeader>
        <CardContent><p className="text-3xl font-semibold">{card.status === "AVAILABLE" ? card.value : "—"}</p><p className="mt-1 text-sm text-muted-foreground">{card.status === "AVAILABLE" ? card.subtitle : "Not available to this role or branch."}</p>{card.status === "AVAILABLE" && <Link className="mt-4 inline-flex text-sm font-medium text-primary underline-offset-4 hover:underline" href={card.href}>Open module</Link>}</CardContent>
      </Card>)}
    </section>
  </main>;
}
