import {
  AreaChartWidget,
  BarChartWidget,
  ChartCard,
  DashboardPageTemplate,
  DonutChartWidget,
  LineChartWidget,
  PieChartWidget,
  Sparkline,
  StackedBarChartWidget,
} from "@arclivo/ui";

const monthly = [
  { month: "Jan", actual: 25, target: 22, transport: 8, meals: 6 },
  { month: "Feb", actual: 28, target: 24, transport: 9, meals: 7 },
  { month: "Mar", actual: 23, target: 26, transport: 7, meals: 8 },
  { month: "Apr", actual: 32, target: 28, transport: 10, meals: 8 },
  { month: "May", actual: 36, target: 31, transport: 11, meals: 9 },
  { month: "Jun", actual: 34, target: 33, transport: 10, meals: 10 },
];

const distribution = [
  { name: "Primary", value: 42 },
  { name: "Middle", value: 31 },
  { name: "Senior", value: 27 },
];

export default function ChartsPreviewPage() {
  return (
    <DashboardPageTemplate
      title="Charts"
      description="Responsive Recharts examples. All values below are illustrative and are not connected to school records."
    >
      <div className="grid gap-4 xl:grid-cols-2">
        <ChartCard title="Monthly trend" description="Line chart">
          <LineChartWidget
            data={monthly}
            xKey="month"
            label="Illustrative monthly trend"
            showLegend
            series={[{ key: "actual", label: "Actual" }, { key: "target", label: "Target" }]}
          />
        </ChartCard>
        <ChartCard title="Accumulated view" description="Area chart">
          <AreaChartWidget
            data={monthly}
            xKey="month"
            label="Illustrative area chart"
            series={[{ key: "actual", label: "Actual" }]}
          />
        </ChartCard>
        <ChartCard title="Category comparison" description="Bar chart">
          <BarChartWidget
            data={monthly}
            xKey="month"
            label="Illustrative bar chart"
            series={[{ key: "actual", label: "Actual" }, { key: "target", label: "Target" }]}
          />
        </ChartCard>
        <ChartCard title="Stacked totals" description="Stacked bar chart">
          <StackedBarChartWidget
            data={monthly}
            xKey="month"
            label="Illustrative stacked chart"
            showLegend
            series={[{ key: "transport", label: "Transport" }, { key: "meals", label: "Meals" }]}
          />
        </ChartCard>
        <ChartCard title="Composition" description="Donut chart">
          <DonutChartWidget data={distribution} label="Illustrative level distribution" />
        </ChartCard>
        <ChartCard title="Distribution" description="Pie chart">
          <PieChartWidget data={distribution} label="Illustrative category distribution" />
        </ChartCard>
        <ChartCard title="Compact trend" description="Sparkline">
          <div className="max-w-sm py-8">
            <Sparkline values={[12, 14, 13, 16, 18, 17, 21]} label="Illustrative compact trend" />
          </div>
        </ChartCard>
      </div>
    </DashboardPageTemplate>
  );
}
