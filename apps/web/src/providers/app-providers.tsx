"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MotionConfig } from "motion/react";
import { useState, type ReactNode } from "react";
import { ThemeProvider, ToastViewport, TooltipProvider } from "@arclivo/ui";

export function AppProviders({ children }: { children: ReactNode }) {
  const [queryClient] = useState(() => new QueryClient());

  return (
    <ThemeProvider suppressScriptTagWarning={process.env.NODE_ENV === "development"}>
      <MotionConfig reducedMotion="user">
        <TooltipProvider delayDuration={500}>
          <QueryClientProvider client={queryClient}>
            {children}
            <ToastViewport />
          </QueryClientProvider>
        </TooltipProvider>
      </MotionConfig>
    </ThemeProvider>
  );
}
