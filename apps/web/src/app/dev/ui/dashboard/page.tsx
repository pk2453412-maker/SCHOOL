"use client";

import {
  Banknote,
  CalendarDays,
  GraduationCap,
  Users,
} from "lucide-react";
import {
  ActivityFeed,
  AreaChartWidget,
  Badge,
  BarChartWidget,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  DashboardPageTemplate,
  DashboardSection,
  MetricCard,
  QuickActionCard,
  StaggerContainer,
  StaggerItem,
  TrendIndicator,
} from "@arclivo/ui";

const revenueByMonth = [
  { month: "Jan", revenue: 82500, target: 90000 },
  { month: "Feb", revenue: 94000, target: 90000 },
  { month: "Mar", revenue: 88000, target: 93000 },
  { month: "Apr", revenue: 108000, target: 98000 },
  { month: "May", revenue: 116500, target: 102000 },
  { month: "Jun", revenue: 128450, target: 110000 },
];

const attendanceByMonth = [
  { month: "Jan", present: 92.4, absent: 7.6 },
  { month: "Feb", present: 93.1, absent: 6.9 },
  { month: "Mar", present: 91.8, absent: 8.2 },
  { month: "Apr", present: 94.2, absent: 5.8 },
  { month: "May", present: 95.1, absent: 4.9 },
  { month: "Jun", present: 94.2, absent: 5.8 },
];

const activities = [
  { id: "activity-1", title: "Term attendance report prepared", detail: "Sample activity · Academic office", time: "09:42" },
  { id: "activity-2", title: "Fee summary reviewed", detail: "Sample activity · Finance office", time: "Yesterday" },
  { id: "activity-3", title: "New timetable draft saved", detail: "Sample activity · Scheduling", time: "Mon" },
];

const upcomingEvents = [
  { date: "12", month: "DEC", title: "Winter assessment window", detail: "Academic calendar · sample" },
  { date: "16", month: "DEC", title: "Family engagement evening", detail: "Community · sample" },
  { date: "20", month: "DEC", title: "Term planning meeting", detail: "Staff calendar · sample" },
];

export default function DashboardPreviewPage() {
  return (
    <DashboardPageTemplate
      title="School overview"
      description="Fictional dashboard metrics for design review only. No production data is connected."
      actions={<Badge variant="warning">Sample data</Badge>}
    >
      <DashboardSection
        title="At a glance"
        description="Illustrative metrics to demonstrate the dashboard component system."
      >
        <StaggerContainer className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StaggerItem><MetricCard title="Total students" value="1,248" trend={3.2} description="vs. last term" icon={GraduationCap} sparkline={[18, 19, 20, 19, 22, 24]} /></StaggerItem>
          <StaggerItem><MetricCard title="Total teachers" value="86" trend={1.8} description="vs. last term" icon={Users} sparkline={[13, 14, 15, 15, 16, 17]} /></StaggerItem>
          <StaggerItem><MetricCard title="Attendance" value="94.2%" trend={0.7} description="vs. previous month" icon={CalendarDays} sparkline={[18, 19, 18, 21, 22, 22]} /></StaggerItem>
          <StaggerItem><MetricCard title="Fee collection" value="$128,450" trend={-1.4} description="vs. previous month" icon={Banknote} sparkline={[22, 20, 21, 19, 20, 18]} /></StaggerItem>
        </StaggerContainer>
      </DashboardSection>

      <div className="grid gap-4 xl:grid-cols-2">
        <DashboardSection title="Monthly revenue" description="Sample US dollar values · illustrative only">
          <Card>
            <CardContent className="pt-5">
              <BarChartWidget
                data={revenueByMonth}
                xKey="month"
                label="Sample monthly revenue and target chart"
                valueFormat="currency"
                currencyCode="USD"
                showLegend
                series={[
                  { key: "revenue", label: "Collected" },
                  { key: "target", label: "Target" },
                ]}
              />
            </CardContent>
          </Card>
        </DashboardSection>
        <DashboardSection title="Attendance trend" description="Sample attendance rates by month">
          <Card>
            <CardContent className="pt-5">
              <AreaChartWidget
                data={attendanceByMonth}
                xKey="month"
                label="Sample monthly attendance chart"
                valueFormat="percent"
                showLegend
                series={[
                  { key: "present", label: "Present" },
                  { key: "absent", label: "Absent" },
                ]}
              />
            </CardContent>
          </Card>
        </DashboardSection>
      </div>

      <div className="grid gap-4 xl:grid-cols-[1.2fr_0.8fr]">
        <ActivityFeed items={activities} title="Recent activity · sample" />
        <Card>
          <CardHeader>
            <CardTitle>Upcoming events · sample</CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="space-y-4">
              {upcomingEvents.map((event) => (
                <li key={event.title} className="flex items-center gap-3">
                  <span className="grid size-10 shrink-0 place-content-center rounded-md bg-muted text-center">
                    <span className="text-[0.625rem] font-semibold text-muted-foreground">{event.month}</span>
                    <span className="text-sm font-semibold tabular-nums">{event.date}</span>
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-medium">{event.title}</span>
                    <span className="mt-0.5 block truncate text-xs text-muted-foreground">{event.detail}</span>
                  </span>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      </div>

      <DashboardSection title="Quick access" description="Links open other implemented UI previews.">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <QuickActionCard title="Review table patterns" description="Sorting, filtering, and selection." href="/dev/ui/tables" icon={Users} />
          <QuickActionCard title="Explore reports" description="Responsive chart primitives." href="/dev/ui/charts" icon={CalendarDays} />
          <QuickActionCard title="Check UI states" description="Loading, empty, and error patterns." href="/dev/ui/feedback" icon={Banknote} />
        </div>
      </DashboardSection>

      <Card className="bg-muted/50">
        <CardContent className="flex flex-wrap items-center justify-between gap-3 p-4">
          <p className="text-sm text-muted-foreground">
            Trend figures in this preview are sample values and do not describe an actual school.
          </p>
          <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
            Example direction <TrendIndicator value={2.4} />
          </span>
        </CardContent>
      </Card>
    </DashboardPageTemplate>
  );
}
