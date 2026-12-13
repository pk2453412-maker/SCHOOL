"use client";

import Link from "next/link";
import { toast } from "sonner";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  DashboardGrid,
  DashboardPageTemplate,
  DetailPageTemplate,
  FormPageTemplate,
  ListPageTemplate,
  MetricCard,
  ProgressCard,
  ReportPageTemplate,
  SettingsPageTemplate,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@arclivo/ui";
import { CalendarDays, GraduationCap, Users } from "lucide-react";

function SampleTable() {
  return (
    <Card>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[32rem] text-left text-sm">
          <thead>
            <tr className="border-b border-border text-xs text-muted-foreground">
              <th scope="col" className="px-4 py-3 font-medium">Record</th>
              <th scope="col" className="px-4 py-3 font-medium">Group</th>
              <th scope="col" className="px-4 py-3 font-medium">Status</th>
            </tr>
          </thead>
          <tbody>
            {[
              ["Avery Morgan", "Year 8", "Active"],
              ["Riley Chen", "Year 9", "Active"],
              ["Taylor Jordan", "Year 7", "Review"],
            ].map(([name, group, status]) => (
              <tr key={name} className="border-b border-border last:border-0">
                <th scope="row" className="px-4 py-3 font-medium">{name}</th>
                <td className="px-4 py-3 text-muted-foreground">{group}</td>
                <td className="px-4 py-3"><Badge variant={status === "Active" ? "success" : "warning"}>{status}</Badge></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
}

export function LayoutPreview() {
  return (
    <Tabs defaultValue="list">
      <TabsList aria-label="Page template previews" className="mb-5 h-auto flex-wrap">
          <TabsTrigger value="list">List</TabsTrigger>
          <TabsTrigger value="detail">Detail</TabsTrigger>
          <TabsTrigger value="form">Form</TabsTrigger>
          <TabsTrigger value="settings">Settings</TabsTrigger>
          <TabsTrigger value="dashboard">Dashboard</TabsTrigger>
          <TabsTrigger value="report">Report</TabsTrigger>
        </TabsList>

        <TabsContent value="list">
          <Card className="overflow-hidden">
            <CardContent className="p-0">
              <ListPageTemplate
                title="Student directory"
                description="Fictional list layout showing where search, filters and record actions belong."
                breadcrumbs={[{ label: "School", href: "/dev/ui" }, { label: "Students" }]}
                actions={<Button onClick={() => toast.info("Sample action only; no record was created.")}>Add sample</Button>}
                statistics={
                  <div className="flex flex-wrap gap-2">
                    <Badge variant="secondary">1,248 students · sample</Badge>
                    <Badge variant="success">1,192 active · sample</Badge>
                  </div>
                }
                filters={<div className="rounded-md border border-dashed border-border p-3 text-sm text-muted-foreground">Shared search and filter controls are composed here.</div>}
                table={<SampleTable />}
              />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="detail">
          <Card className="overflow-hidden">
            <CardContent className="p-0">
              <DetailPageTemplate
                title="Avery Morgan"
                description="Fictional student record summary."
                status={<Badge variant="success">Active · sample</Badge>}
                actions={<Button variant="outline" onClick={() => toast.info("Sample action only; no record changed.")}>More actions</Button>}
                summary={
                  <div className="grid gap-3 sm:grid-cols-3">
                    <Card><CardContent className="pt-4"><p className="text-xs text-muted-foreground">Year group</p><p className="mt-1 text-sm font-medium">Year 8</p></CardContent></Card>
                    <Card><CardContent className="pt-4"><p className="text-xs text-muted-foreground">Branch</p><p className="mt-1 text-sm font-medium">Central campus</p></CardContent></Card>
                    <Card><CardContent className="pt-4"><p className="text-xs text-muted-foreground">Record ID</p><p className="mt-1 text-sm font-medium">DEMO-0084</p></CardContent></Card>
                  </div>
                }
                tabs={[
                  { id: "overview", label: "Overview", content: <p className="rounded-md border border-border p-4 text-sm text-muted-foreground">Overview details for this fictional record.</p> },
                  { id: "attendance", label: "Attendance", content: <p className="rounded-md border border-border p-4 text-sm text-muted-foreground">Attendance details are illustrative only.</p> },
                  { id: "notes", label: "Notes", content: <p className="rounded-md border border-border p-4 text-sm text-muted-foreground">No private student data is shown.</p> },
                ]}
              />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="form">
          <FormPageTemplate
            title="Create a sample record"
            description="Grouped, validated form fields and submit states use the shared form patterns."
            actions={<Badge variant="outline">No server submission</Badge>}
          >
            <p className="text-sm leading-6 text-muted-foreground">
              The complete interactive form and validation preview is available on the{" "}
              <Link className="font-medium text-primary underline-offset-4 hover:underline" href="/dev/ui/forms">Forms showcase</Link>.
              The template keeps the form at a readable content width.
            </p>
          </FormPageTemplate>
        </TabsContent>

        <TabsContent value="settings">
          <Card className="overflow-hidden">
            <CardContent className="p-0">
              <SettingsPageTemplate
                title="Workspace settings"
                activeId="general"
                sections={[
                  { id: "general", label: "General", href: "#general" },
                  { id: "appearance", label: "Appearance", href: "/dev/ui/themes" },
                  { id: "notifications", label: "Notifications", href: "#notifications" },
                ]}
              >
                <section id="general" className="rounded-lg border border-border p-5">
                  <h2 className="text-base font-semibold">General preferences</h2>
                  <p className="mt-1 text-sm text-muted-foreground">Settings are tenant-scoped in a future phase; this is a layout-only example.</p>
                  <Button className="mt-4" onClick={() => toast.info("Sample settings are not persisted.")}>Save preview</Button>
                </section>
              </SettingsPageTemplate>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="dashboard">
          <Card className="overflow-hidden">
            <CardContent className="p-0">
              <DashboardPageTemplate
                title="Academic overview"
                description="Illustrative metrics composed into a responsive dashboard template."
                actions={<Badge variant="warning">Sample data</Badge>}
              >
                <DashboardGrid>
                  <MetricCard title="Students" value="1,248" icon={GraduationCap} />
                  <MetricCard title="Teachers" value="86" icon={Users} />
                  <MetricCard title="Attendance" value="94.2%" icon={CalendarDays} />
                </DashboardGrid>
                <ProgressCard title="Term readiness" value={72} description="Illustrative progress only." />
              </DashboardPageTemplate>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="report">
          <Card className="overflow-hidden">
            <CardContent className="p-0">
              <ReportPageTemplate
                title="Attendance report"
                description="Filters, summary figures, charts and data tables can be composed using shared components."
                filters={<div className="rounded-md border border-dashed border-border p-3 text-sm text-muted-foreground">Report date and status filters</div>}
                summary={<div className="grid gap-3 sm:grid-cols-3"><MetricCard title="Present" value="94.2%" /><MetricCard title="Absent" value="5.8%" /><MetricCard title="Reporting period" value="This term" /></div>}
                charts={<Card><CardHeader><CardTitle>Report chart area</CardTitle></CardHeader><CardContent><p className="text-sm text-muted-foreground">Theme-aware chart widgets are demonstrated on the Charts page.</p></CardContent></Card>}
                table={<SampleTable />}
              />
            </CardContent>
          </Card>
        </TabsContent>
    </Tabs>
  );
}
