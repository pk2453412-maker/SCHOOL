"use client";

import { useSyncExternalStore } from "react";
import { useTheme } from "next-themes";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  InlineAlert,
  ThemeToggle,
} from "@arclivo/ui";

const colorTokens = [
  ["Background", "--background"],
  ["Foreground", "--foreground"],
  ["Card", "--card"],
  ["Primary", "--primary"],
  ["Secondary", "--secondary"],
  ["Muted", "--muted"],
  ["Border", "--border"],
  ["Success", "--success"],
  ["Warning", "--warning"],
  ["Destructive", "--destructive"],
  ["Information", "--info"],
  ["Chart 1", "--chart-1"],
  ["Chart 2", "--chart-2"],
  ["Chart 3", "--chart-3"],
];

const layoutTokens = [
  ["Base spacing unit", "--space-unit"],
  ["Page spacing", "--space-page"],
  ["Section spacing", "--space-section"],
  ["Card spacing", "--space-card"],
  ["Sidebar width", "--sidebar-width"],
  ["Collapsed sidebar", "--sidebar-collapsed-width"],
  ["Header height", "--header-height"],
  ["Content max width", "--content-max-width"],
];

const subscribeToMount = () => () => {};
const getMountedSnapshot = () => true;
const getServerMountedSnapshot = () => false;

export function ThemePreview() {
  const { theme, resolvedTheme, setTheme } = useTheme();
  const mounted = useSyncExternalStore(
    subscribeToMount,
    getMountedSnapshot,
    getServerMountedSnapshot,
  );

  return (
    <div className="space-y-5">
      <Card>
        <CardHeader>
          <CardTitle>Theme controls</CardTitle>
          <p className="text-xs leading-5 text-muted-foreground">The selected preference persists in the browser. ERP tokens are scoped separately from public school website themes.</p>
        </CardHeader>
        <CardContent className="flex flex-wrap items-center gap-2">
          {(["light", "dark", "system"] as const).map((value) => (
            <Button
              key={value}
              variant={mounted && theme === value ? "primary" : "outline"}
              aria-pressed={mounted && theme === value}
              onClick={() => setTheme(value)}
            >
              {value[0].toUpperCase() + value.slice(1)}
            </Button>
          ))}
          <ThemeToggle />
          <span className="text-sm text-muted-foreground" aria-live="polite">
            {mounted ? `Selected: ${theme ?? "system"} · active: ${resolvedTheme ?? "system"}` : "Loading saved appearance…"}
          </span>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Semantic color tokens</CardTitle>
          <p className="text-xs leading-5 text-muted-foreground">Swatches update with the active appearance; components should use semantic names, not raw colors.</p>
        </CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {colorTokens.map(([label, variable]) => (
            <div key={variable} className="flex min-w-0 items-center gap-3 rounded-md border border-border p-3">
              <span
                className="size-9 shrink-0 rounded-md border border-border"
                style={{ backgroundColor: `var(${variable})` }}
                aria-hidden="true"
              />
              <span className="min-w-0">
                <span className="block text-sm font-medium">{label}</span>
                <code className="block truncate text-xs text-muted-foreground">{variable}</code>
              </span>
            </div>
          ))}
        </CardContent>
      </Card>

      <div className="grid gap-4 xl:grid-cols-2">
        <Card>
          <CardHeader><CardTitle>Typography and shape</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <p className="text-sm">Font family <code className="text-xs text-muted-foreground">--font-family-sans</code></p>
            <p className="text-sm font-semibold">Weight <code className="text-xs font-normal text-muted-foreground">--weight-semibold</code></p>
            <p className="text-xs text-muted-foreground">Other weights: --weight-regular · --weight-medium · --weight-bold</p>
            <div className="flex flex-wrap gap-3">
              {[
                ["Small", "--radius-token-sm"],
                ["Medium", "--radius-token-md"],
                ["Large", "--radius-token-lg"],
                ["XL", "--radius-token-xl"],
                ["Pill", "--radius-token-pill"],
              ].map(([label, variable]) => (
                <span
                  key={variable}
                  className="border border-border bg-muted px-3 py-2 text-xs"
                  style={{ borderRadius: `var(${variable})` }}
                >
                  {label}
                </span>
              ))}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>Spacing, motion and layout</CardTitle></CardHeader>
          <CardContent className="grid gap-3 sm:grid-cols-2">
            {layoutTokens.map(([label, variable]) => (
              <div key={variable} className="min-w-0">
                <p className="text-xs font-medium">{label}</p>
                <code className="block truncate text-xs text-muted-foreground">{variable}</code>
                <span className="mt-1 block max-w-full truncate rounded bg-muted px-2 py-1 text-xs text-foreground" style={{ maxWidth: `var(${variable})` }}>
                  Token preview
                </span>
              </div>
            ))}
            {[
              ["Fast motion", "--motion-fast"],
              ["Normal motion", "--motion-normal"],
              ["Moderate motion", "--motion-moderate"],
              ["Motion easing", "--motion-easing"],
              ["Sticky layer", "--z-sticky"],
              ["Sidebar layer", "--z-sidebar"],
              ["Overlay layer", "--z-overlay"],
              ["Popover layer", "--z-popover"],
              ["Toast layer", "--z-toast"],
            ].map(([label, variable]) => (
              <div key={variable} className="min-w-0">
                <p className="text-xs font-medium">{label}</p>
                <code className="block truncate text-xs text-muted-foreground">{variable}</code>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader><CardTitle>Chart palette</CardTitle></CardHeader>
        <CardContent className="flex flex-wrap gap-3">
          {["--chart-1", "--chart-2", "--chart-3", "--chart-4", "--chart-5"].map((variable, index) => (
            <Badge key={variable} variant="outline" className="gap-2">
              <span className="size-3 rounded-full" style={{ backgroundColor: `var(${variable})` }} aria-hidden="true" />
              Series {index + 1}
            </Badge>
          ))}
        </CardContent>
      </Card>

      <InlineAlert variant="info" title="ERP and public-site styling are separate">
        The central ERP uses controlled shared tokens. Future public school website themes will be configuration-driven and isolated from these application styles.
      </InlineAlert>
    </div>
  );
}
