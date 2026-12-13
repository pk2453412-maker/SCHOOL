"use client";

import { Clock, Info } from "lucide-react";
import { Badge, Card, CardContent, CardHeader, CardTitle } from "@arclivo/ui";

export function MetricUnavailableState({
  title,
  reason,
  isPlanned,
  isError = false,
  definition,
}: {
  title: string;
  reason: string;
  isPlanned: boolean;
  isError?: boolean;
  definition?: string;
}) {
  return (
    <Card className={`h-full ${isPlanned ? "border-dashed bg-muted/20" : ""}`}>
      <CardHeader className="flex flex-row items-start justify-between gap-2 pb-2">
        <CardTitle className="text-sm font-medium text-foreground">{title}</CardTitle>
        <Badge variant={isError ? "destructive" : "outline"} className="shrink-0 text-[10px]">
          {isPlanned ? "Planned module" : isError ? "Error" : "Unavailable"}
        </Badge>
      </CardHeader>
      <CardContent className="space-y-2 pt-1">
        <div className="flex items-start gap-2 text-xs text-muted-foreground">
          {isPlanned ? (
            <Clock className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
          ) : (
            <Info className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
          )}
          <p>{reason}</p>
        </div>
        {definition && (
          <p className="text-[11px] text-muted-foreground/80">{definition}</p>
        )}
      </CardContent>
    </Card>
  );
}
