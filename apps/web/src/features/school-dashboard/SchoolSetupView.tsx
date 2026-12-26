"use client";

import Link from "next/link";
import { CheckCircle2, Circle, Clock } from "lucide-react";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, Progress } from "@arclivo/ui";

export function SchoolSetupView({
  completionPercent,
  requiredDone,
  requiredTotal,
  currentSteps,
  futureSteps,
}: {
  completionPercent: number;
  requiredDone: number;
  requiredTotal: number;
  currentSteps: Array<{
    key: string;
    label: string;
    description: string;
    completed: boolean;
    required: boolean;
    href: string;
  }>;
  futureSteps: Array<{ key: string; label: string; phase: string }>;
}) {
  return (
    <div className="space-y-6">
      <Card>
        <CardHeader className="pb-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle className="text-base">School workspace onboarding readiness</CardTitle>
              <p className="text-xs text-muted-foreground">
                {requiredDone} of {requiredTotal} required onboarding steps complete
                {requiredTotal > requiredDone
                  ? ` · ${requiredTotal - requiredDone} required step${requiredTotal - requiredDone === 1 ? "" : "s"} remaining`
                  : " · Core setup ready"}
              </p>
            </div>
            <Badge variant="default" className="text-xs">
              {completionPercent}% verified
            </Badge>
          </div>
        </CardHeader>
        <CardContent>
          <Progress value={completionPercent} aria-label="Onboarding setup completion" />
        </CardContent>
      </Card>

      <div className="space-y-2">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          School onboarding milestones
        </h2>
        <div className="grid gap-3 md:grid-cols-2">
          {currentSteps.map((step) => (
            <Card key={step.key}>
              <CardContent className="flex items-start justify-between gap-3 p-4">
                <div className="flex items-start gap-2.5">
                  {step.completed ? (
                    <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                  ) : (
                    <Circle className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                  )}
                  <div className="space-y-0.5">
                    <p className="text-sm font-medium text-foreground">
                      {step.label}
                      {!step.required && (
                        <span className="ml-1.5 text-[11px] font-normal text-muted-foreground">(Optional)</span>
                      )}
                    </p>
                    <p className="text-xs text-muted-foreground">{step.description}</p>
                  </div>
                </div>
                <Link href={step.href}>
                  <Button type="button" size="sm" variant={step.completed ? "ghost" : "outline"}>
                    {step.completed ? "View" : "Configure"}
                  </Button>
                </Link>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>

      <Card className="border-dashed bg-muted/20">
        <CardHeader className="pb-2">
          <CardTitle className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            <Clock className="size-3.5" aria-hidden="true" />
            Academic & operational module adoption
          </CardTitle>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-2">
          {futureSteps.map((step) => (
            <Badge key={step.key} variant="outline" className="text-xs text-muted-foreground">
              {step.label} · {step.phase}
            </Badge>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
