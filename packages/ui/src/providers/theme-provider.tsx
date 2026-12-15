"use client";

import { ThemeProvider as NextThemeProvider, type ThemeProviderProps } from "next-themes";
import type { ReactNode } from "react";

export function ThemeProvider({
  children,
  suppressScriptTagWarning = false,
  ...props
}: { children: ReactNode; suppressScriptTagWarning?: boolean } & ThemeProviderProps) {
  return (
    <NextThemeProvider
      attribute="class"
      defaultTheme="system"
      enableSystem
      disableTransitionOnChange
      // React 19/Next 16 reports next-themes' inline bootstrap script during
      // client rendering. Keep it inert in development to clear the dev overlay.
      scriptProps={suppressScriptTagWarning ? { type: "application/json" } : undefined}
      {...props}
    >
      {children}
    </NextThemeProvider>
  );
}
