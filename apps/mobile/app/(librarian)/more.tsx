import React from "react";
import { useRouter, type Href } from "expo-router";
import { AppHeader, AppScreen, ListRow, SectionHeader, SurfaceGroup } from "@/design-system";
import { useLibraryAccess } from "@/features/librarian/library-api";
import { useLibraryLocale } from "@/features/librarian/library-locale";
import { useMobileCapabilities } from "@/permissions/role-capabilities";

export default function LibrarianMoreScreen() {
  const router = useRouter();
  const { t } = useLibraryLocale();
  const { view } = useLibraryAccess();
  const caps = useMobileCapabilities();
  const employee = [
    ["Attendance", "/(employee)/attendance"], ["Leave requests", "/(employee)/leave"],
    ["Tasks", "/(employee)/tasks"], ...(caps.canViewTeacherPayroll ? [["Payslips", "/(employee)/payslips"]] : []),
    ["HR documents", "/(employee)/documents"], ["My assets", "/(employee)/assets"],
  ];

  return (
    <AppScreen header={<AppHeader title={t("More")} />}>
      {view ? <>
        <SectionHeader title={t("Library Desk")} />
        <SurfaceGroup>
          <ListRow title={t("Library members")} showChevron onPress={() => router.push("/(librarian)/members" as Href)} />
          {(["reservations","overdue"] as const).map(filter=><ListRow key={filter} title={t(filter==="reservations"?"Reservations":"Overdue")} showChevron onPress={()=>router.push({pathname:"/(librarian)/loans",params:{filter}} as unknown as Href)}/>)}
          <ListRow title={t("Fines and quotes")} showChevron onPress={() => router.push("/(librarian)/fines" as Href)} />
          <ListRow title={t("Stock verification")} showChevron onPress={() => router.push("/(librarian)/stock-verification" as Href)} />
          <ListRow title={t("Library notifications")} showChevron onPress={() =>
            router.push({ pathname: "/(shared)/notifications", params: { category: "library" } })} />
          {([["Acquisition","acquisition"],["Lost and damaged", "exceptions"], ["Shelves and locations", "locations"], ["Library reports", "reports"]] as const).map(([label, section], index) =>
            <ListRow key={section} title={t(label)} showChevron showDivider={index < 3}
              onPress={() => router.push({ pathname: "/(librarian)/tools", params: { section } } as unknown as Href)} />
          )}
        </SurfaceGroup>
      </> : null}
      <SectionHeader title={t("Employee Self-Service")} />
      <SurfaceGroup>
        {employee.map(([label, href], index) => <ListRow key={href} title={t(label)} showChevron
          showDivider={index < employee.length - 1} onPress={() => router.push(href as Href)} />)}
      </SurfaceGroup>
      <SectionHeader title={t("Profile")} />
      <SurfaceGroup>
        <ListRow title={t("Profile")} showChevron onPress={() => router.push("/(employee)/profile")} />
        <ListRow title={t("Notifications")} showChevron onPress={() => router.push("/(shared)/notifications")} />
        <ListRow title={t("Settings")} showChevron showDivider={false} onPress={() => router.push("/(shared)/settings")} />
      </SurfaceGroup>
    </AppScreen>
  );
}
