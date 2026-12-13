import { cn } from "../../lib/cn";
import { Card, CardContent } from "../card";
import { PageContainer, PageHeader } from "./app-shell";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "../primitives/tabs";
import type { BreadcrumbItem } from "../navigation/breadcrumbs";
import { Breadcrumbs } from "../navigation/breadcrumbs";
import type { ReactNode } from "react";

export function ListPageTemplate({
  title,
  description,
  actions,
  breadcrumbs,
  statistics,
  filters,
  table,
}: {
  title: string;
  description?: string;
  actions?: ReactNode;
  breadcrumbs?: BreadcrumbItem[];
  statistics?: ReactNode;
  filters: ReactNode;
  table: ReactNode;
}) {
  return (
    <PageContainer>
      {breadcrumbs && <div className="mb-4"><Breadcrumbs items={breadcrumbs} /></div>}
      <PageHeader title={title} description={description} actions={actions} />
      {statistics && <div className="mb-5">{statistics}</div>}
      <section aria-label={`${title} filters`} className="mb-4">{filters}</section>
      {table}
    </PageContainer>
  );
}

export function DetailPageTemplate({
  title,
  description,
  status,
  actions,
  summary,
  tabs,
}: {
  title: string;
  description?: string;
  status?: ReactNode;
  actions?: ReactNode;
  summary?: ReactNode;
  tabs: Array<{ id: string; label: string; content: ReactNode }>;
}) {
  return (
    <PageContainer>
      <PageHeader
        title={title}
        description={description}
        actions={actions}
        eyebrow={status ? undefined : "Record details"}
      />
      {status && <div className="mb-4">{status}</div>}
      {summary && <div className="mb-5">{summary}</div>}
      <Tabs defaultValue={tabs[0]?.id}>
        <TabsList aria-label={`${title} sections`}>
          {tabs.map((tab) => <TabsTrigger key={tab.id} value={tab.id}>{tab.label}</TabsTrigger>)}
        </TabsList>
        {tabs.map((tab) => <TabsContent key={tab.id} value={tab.id}>{tab.content}</TabsContent>)}
      </Tabs>
    </PageContainer>
  );
}

export function FormPageTemplate({
  title,
  description,
  actions,
  children,
}: {
  title: string;
  description?: string;
  actions?: ReactNode;
  children: ReactNode;
}) {
  return (
    <PageContainer width="content">
      <PageHeader title={title} description={description} actions={actions} />
      <Card><CardContent className="pt-5">{children}</CardContent></Card>
    </PageContainer>
  );
}

export function SettingsPageTemplate({
  title = "Settings",
  sections,
  activeId,
  children,
}: {
  title?: string;
  sections: Array<{ id: string; label: string; href: string }>;
  activeId: string;
  children: ReactNode;
}) {
  return (
    <PageContainer>
      <PageHeader title={title} description="Manage workspace preferences and configuration." />
      <div className="grid gap-8 lg:grid-cols-[13rem_minmax(0,1fr)]">
        <nav aria-label="Settings navigation" className="flex gap-1 overflow-x-auto lg:flex-col">
          {sections.map((section) => (
            <a
              key={section.id}
              href={section.href}
              aria-current={section.id === activeId ? "page" : undefined}
              className={cn(
                "shrink-0 rounded-md px-3 py-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring",
                section.id === activeId ? "bg-accent font-medium text-accent-foreground" : "text-muted-foreground hover:bg-muted hover:text-foreground",
              )}
            >
              {section.label}
            </a>
          ))}
        </nav>
        <div className="min-w-0">{children}</div>
      </div>
    </PageContainer>
  );
}

export function DashboardPageTemplate({
  title = "Overview",
  description,
  actions,
  children,
}: {
  title?: string;
  description?: string;
  actions?: ReactNode;
  children: ReactNode;
}) {
  return (
    <PageContainer>
      <PageHeader title={title} description={description} actions={actions} />
      <div className="space-y-6">{children}</div>
    </PageContainer>
  );
}

export function ReportPageTemplate({
  title,
  description,
  filters,
  summary,
  charts,
  table,
}: {
  title: string;
  description?: string;
  filters: ReactNode;
  summary?: ReactNode;
  charts?: ReactNode;
  table: ReactNode;
}) {
  return (
    <PageContainer>
      <PageHeader title={title} description={description} />
      <div className="mb-5">{filters}</div>
      {summary && <div className="mb-5">{summary}</div>}
      {charts && <div className="mb-5">{charts}</div>}
      {table}
    </PageContainer>
  );
}
