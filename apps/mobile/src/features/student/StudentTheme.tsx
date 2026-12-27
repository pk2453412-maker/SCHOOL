import React from "react";
import { AppThemeProvider, useAppTheme } from "@/design-system";

export function StudentTheme({ children }: React.PropsWithChildren) {
  const { scheme } = useAppTheme();
  return (
    <AppThemeProvider preference={scheme} schoolAccentHex="#06543F" schoolDarkAccentHex="#88DFBB">
      {children}
    </AppThemeProvider>
  );
}
