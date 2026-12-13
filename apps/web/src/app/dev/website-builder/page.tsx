"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  InlineAlert,
  PageContainer,
  PageHeader,
} from "@arclivo/ui";
import {
  WebsiteRenderer,
  buildDemoSchoolSnapshot,
  demoSchoolConfigs,
  footerRegistry,
  headerRegistry,
  websiteComponentRegistry,
  websiteTemplateRegistry,
} from "@arclivo/website-builder";

export default function WebsiteBuilderPlaygroundPage() {
  const [selectedSlug, setSelectedSlug] = useState<string>(demoSchoolConfigs[0]!.slug);
  const [pageSlug, setPageSlug] = useState<string>("");

  const built = useMemo(() => buildDemoSchoolSnapshot(selectedSlug), [selectedSlug]);

  return (
    <PageContainer className="space-y-6">
      <PageHeader
        eyebrow="Development Playground Only"
        title="Arclivo Dynamic Website Rendering Engine"
        description="Demonstrates one centralized renderer producing completely independent designs across multiple fictional demo schools."
        actions={<Badge variant="outline">Development Fixture Data</Badge>}
      />

      <InlineAlert
        variant="info"
        title="Fictional demonstration schools"
        description="Sunrise Public School, Little Stars Kindergarten, National Academy, and Green Valley School are in-memory development demonstration fixtures rendered by the same shared engine without customer DB records."
      />

      <div className="grid gap-3 md:grid-cols-4">
        <Card>
          <CardHeader><CardTitle>Section Components</CardTitle></CardHeader>
          <CardContent><p className="text-2xl font-semibold">{websiteComponentRegistry.length}</p></CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>Header Variants</CardTitle></CardHeader>
          <CardContent><p className="text-2xl font-semibold">{headerRegistry.length}</p></CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>Footer Variants</CardTitle></CardHeader>
          <CardContent><p className="text-2xl font-semibold">{footerRegistry.length}</p></CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>Templates</CardTitle></CardHeader>
          <CardContent><p className="text-2xl font-semibold">{websiteTemplateRegistry.length}</p></CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Interactive Multi-School &amp; Identical-Path Comparison</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            {demoSchoolConfigs.map((school) => (
              <Button
                key={school.slug}
                type="button"
                variant={school.slug === selectedSlug ? "primary" : "outline"}
                size="sm"
                onClick={() => setSelectedSlug(school.slug)}
              >
                {school.name} ({school.templateKey})
              </Button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2 border-t border-border pt-3">
            <span className="text-xs font-medium text-muted-foreground">Shared Route Path:</span>
            {["", "about", "academics", "admissions", "facilities", "gallery", "contact"].map((slug) => (
              <Button
                key={slug || "__home__"}
                type="button"
                size="sm"
                variant={pageSlug === slug ? "secondary" : "outline"}
                onClick={() => setPageSlug(slug)}
              >
                /{slug}
              </Button>
            ))}
          </div>

          <div className="flex flex-wrap gap-3 text-xs text-muted-foreground">
            <span>Hostname: <strong>{built.config.reservedTestHostname}</strong></span>
            <span>· Template: <strong>{built.snapshot.website.templateKey}</strong></span>
            <span>· Header: <strong>{built.snapshot.header.variant}</strong></span>
            <span>· Footer: <strong>{built.snapshot.footer.variant}</strong></span>
          </div>

          <div className="overflow-hidden rounded-xl border border-border">
            <WebsiteRenderer
              snapshot={built.snapshot}
              schoolName={built.config.name}
              pageSlug={pageSlug}
              mode="preview"
            />
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-3 md:grid-cols-2">
        <Link href="/dev/website-builder/components" className="block rounded-xl border border-border p-4 hover:bg-muted/50">
          <p className="font-semibold">Browse All {websiteComponentRegistry.length} Components + Headers &amp; Footers</p>
          <p className="mt-1 text-sm text-muted-foreground">Live preview plus Phase 12 editor field metadata schemas.</p>
        </Link>
        <Link href="/dev/website-builder/preview" className="block rounded-xl border border-border p-4 hover:bg-muted/50">
          <p className="font-semibold">Open Multi-School Responsive Preview</p>
          <p className="mt-1 text-sm text-muted-foreground">Test 1440px, 1280px, 768px, 390px, and 360px viewports across all 4 demo schools.</p>
        </Link>
      </div>
    </PageContainer>
  );
}
