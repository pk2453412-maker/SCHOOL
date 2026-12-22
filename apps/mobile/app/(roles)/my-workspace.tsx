import React from "react";
import { AppHeader, AppScreen } from "@/design-system";
import { MyWorkspaceHubContent } from "@/components/workspace/RoleWorkspaceShell";
import { useAppLocale } from "@/localization/i18n";

export default function MyWorkspaceHubScreen() {
  const { language } = useAppLocale();
  return (
    <AppScreen
      header={
        <AppHeader
          title={language === "hi" ? "मेरा कार्यस्थल" : "My Workspace"}
          subtitle={language === "hi" ? "कर्मचारी स्वयं-सेवा" : "Employee Self-Service"}
          showBack
        />
      }
    >
      <MyWorkspaceHubContent />
    </AppScreen>
  );
}
