import {
  BodyText,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CodeText,
  ErrorText,
  FormLabelText,
  HelpText,
  NumericText,
  PageContainer,
  PageHeader,
  PageTitle,
  SecondaryText,
  SectionTitle,
  SmallText,
} from "@arclivo/ui";

export default function TypographyShowcasePage() {
  return (
    <PageContainer>
      <PageHeader
        title="Typography"
        description="Consistent hierarchy, readable line lengths and tabular numeric styles built from shared type tokens."
      />
      <div className="grid gap-4 xl:grid-cols-2">
        <Card>
          <CardHeader><CardTitle>Heading hierarchy</CardTitle></CardHeader>
          <CardContent className="space-y-5">
            <div><p className="mb-1 text-xs text-muted-foreground">Page title · 24–28px</p><PageTitle>School overview</PageTitle></div>
            <div><p className="mb-1 text-xs text-muted-foreground">Section heading · 18–20px</p><SectionTitle>Attendance summary</SectionTitle></div>
            <div><p className="mb-1 text-xs text-muted-foreground">Card heading · 14–16px</p><h3 className="text-sm font-semibold leading-5">Recent activity</h3></div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Text styles</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <div><p className="mb-1 text-xs text-muted-foreground">Body text</p><BodyText>Clear, concise descriptions support scanning and keep important content easy to understand.</BodyText></div>
            <div><p className="mb-1 text-xs text-muted-foreground">Secondary text</p><SecondaryText>Supporting information and contextual metadata.</SecondaryText></div>
            <div><p className="mb-1 text-xs text-muted-foreground">Small text</p><SmallText>Last updated a moment ago · sample preview</SmallText></div>
            <div className="grid gap-1"><FormLabelText>Form label</FormLabelText><HelpText>Help text explains what a field is used for.</HelpText></div>
            <ErrorText>This field needs attention.</ErrorText>
            <p className="text-sm">Use <CodeText>school.branchId</CodeText> for an inline code reference.</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Numeric and tabular data</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            <p className="text-3xl font-semibold tracking-tight"><NumericText>1,248</NumericText></p>
            <p className="text-sm text-muted-foreground"><NumericText>$128,450.00</NumericText> collected · fictional data</p>
            <p className="text-sm text-muted-foreground"><NumericText>94.2%</NumericText> attendance · fictional data</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Font and weight tokens</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            <p className="font-normal">Regular · 400</p>
            <p className="font-medium">Medium · 500</p>
            <p className="font-semibold">Semibold · 600</p>
            <p className="font-bold">Bold · 700</p>
            <p className="text-xs text-muted-foreground">Font stack: Inter when self-hosted, then native system sans-serif fallbacks.</p>
          </CardContent>
        </Card>
      </div>
    </PageContainer>
  );
}
