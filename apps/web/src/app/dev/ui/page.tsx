import Link from "next/link";
import {
  ArrowRight,
  Blocks,
  ChartColumnIncreasing,
  Command,
  FormInput,
  PanelsTopLeft,
  Sun,
  Table2,
  Type,
} from "lucide-react";
import {
  Badge,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  PageContainer,
  PageHeader,
} from "@arclivo/ui";

const sections = [
  {
    href: "/dev/ui/components",
    title: "Primitives",
    description: "Accessible controls, overlays, navigation and feedback foundations.",
    icon: Blocks,
  },
  {
    href: "/dev/ui/forms",
    title: "Forms",
    description: "React Hook Form and Zod validation patterns with local-only previews.",
    icon: FormInput,
  },
  {
    href: "/dev/ui/tables",
    title: "Data tables",
    description: "Sorting, filtering, selection, visibility, pagination and safe CSV export.",
    icon: Table2,
  },
  {
    href: "/dev/ui/charts",
    title: "Charts",
    description: "Theme-aware responsive charts with fictional preview data.",
    icon: ChartColumnIncreasing,
  },
  {
    href: "/dev/ui/dashboard",
    title: "Dashboard",
    description: "A composed sample dashboard, clearly separated from live school data.",
    icon: PanelsTopLeft,
  },
  {
    href: "/dev/ui/layouts",
    title: "Page patterns",
    description: "Reusable list, detail, form, settings, dashboard and report templates.",
    icon: PanelsTopLeft,
  },
  {
    href: "/dev/ui/themes",
    title: "Themes & tokens",
    description: "Semantic color, type, spacing, motion and layer tokens.",
    icon: Sun,
  },
  {
    href: "/dev/ui/typography",
    title: "Typography",
    description: "Shared headings, body text, labels, helper text and numeric styles.",
    icon: Type,
  },
  {
    href: "/dev/ui/feedback",
    title: "Feedback",
    description: "Inline states, loading, errors, empty states and interactive toasts.",
    icon: Command,
  },
];

export default function UiShowcasePage() {
  return (
    <PageContainer>
      <PageHeader
        eyebrow="Internal development route"
        title="Arclivo design system"
        description="A shared, accessible interface foundation for the Arclivo School Cloud platform."
        actions={<Badge variant="outline">UI preview · fictional content</Badge>}
      />

      <Card className="mb-6 bg-accent/50">
        <CardContent className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="max-w-3xl">
            <p className="text-sm font-semibold">One consistent ERP experience</p>
            <p className="mt-1 text-sm leading-6 text-muted-foreground">
              School-specific public websites remain a separate future styling boundary. This preview
              contains no authenticated school data, permissions, or live business analytics.
            </p>
          </div>
          <Link
            href="/dev/ui/dashboard"
            className="inline-flex shrink-0 items-center gap-2 text-sm font-medium text-primary hover:underline"
          >
            View dashboard preview <ArrowRight aria-hidden="true" size={15} />
          </Link>
        </CardContent>
      </Card>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {sections.map(({ href, title, description, icon: Icon }) => (
          <Link key={href} href={href} className="group rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-ring">
            <Card className="h-full transition-colors group-hover:bg-muted/60">
              <CardHeader>
                <span className="grid size-9 place-items-center rounded-md bg-accent text-accent-foreground">
                  <Icon aria-hidden="true" size={17} />
                </span>
                <CardTitle>{title}</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm leading-6 text-muted-foreground">{description}</p>
              </CardContent>
            </Card>
          </Link>
        ))}
      </div>
    </PageContainer>
  );
}
