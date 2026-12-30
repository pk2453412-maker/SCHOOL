import {SchoolAccessSync} from "@/features/workspace/SchoolAccessSync";
import {accessRevision} from "@/features/workspace/access-revision";
import type { Metadata } from "next";
import type { ReactNode } from "react";
import { SchoolPortalLayout } from "@/features/workspace/SchoolPortalLayout";
import { WorkspaceStateScreen } from "@/features/workspace/WorkspaceErrorStates";
import { isLibrarianOnlyActor } from "@/features/librarian-portal/librarian-portal-config";
import { LibrarianPortalRouteAdapter } from "@/features/librarian-portal/LibrarianPortalRouteAdapter";
import { isTeacherOnlyActor } from "@/features/teacher-portal/teacher-portal-config";
import { TeacherPortalRouteAdapter } from "@/features/teacher-portal/TeacherPortalRouteAdapter";
import { isParentOnlyActor } from "@/features/parent-portal/parent-portal-config";
import { ParentPortalRouteAdapter } from "@/features/parent-portal/ParentPortalRouteAdapter";
import { isStudentOnlyActor } from "@/features/student-portal/student-portal-config";
import { StudentPortalRouteAdapter } from "@/features/student-portal/StudentPortalRouteAdapter";
import { resolveParentShellContext } from "@/server/workspace/parent-navigation.service";
import { resolveStudentShellContext } from "@/server/workspace/student-navigation.service";
import { resolveTeacherShellContext } from "@/server/workspace/teacher-navigation.service";
import { resolveSchoolWorkspaceContext } from "@/server/workspace/workspace.service";
import { PortalLocaleProvider } from "@/features/self-service/PortalLocaleProvider";
import { QueryProvider } from "@/providers/query-provider";
import { WorkspaceAssistant } from "@/features/marketing/product-assistant/WorkspaceAssistant";
import { ownerContextKey } from "@/server/school/owner-assistant-context";

export const metadata: Metadata = {
  manifest: "/manifest.webmanifest",
  appleWebApp: { capable: true, title: "Arclivo", statusBarStyle: "default" },
};

export const dynamic = "force-dynamic";

export default async function PortalGroupLayout({
  children,
}: {
  children: ReactNode;
}) {
  const workspace = await resolveSchoolWorkspaceContext();

  if (workspace.status !== "READY") {
    return (
      <WorkspaceStateScreen
        kind={workspace.status}
        message={workspace.message}
        schoolName={workspace.schoolName}
        availableWorkspaces={workspace.availableWorkspaces}
      />
    );
  }

  const sync=<SchoolAccessSync revision={accessRevision(workspace.context.membershipId,workspace.context)} />;
  const isStudentOnly = isStudentOnlyActor(
    workspace.context.roleKeys,
    workspace.user.membershipType,
  );

  if (isStudentOnly) {
    const studentContext = await resolveStudentShellContext();
    return (
      <QueryProvider>
        {sync}
        <PortalLocaleProvider>
          <StudentPortalRouteAdapter
            schoolName={workspace.branding.schoolName}
            schoolLogoUrl={workspace.branding.logoUrl}
            userEmail={workspace.user.email}
            userFullName={workspace.user.fullName}
            userInitials={workspace.user.initials}
            unreadNotificationCount={workspace.unreadNotificationCount}
            studentContext={studentContext}
          >
            {children}
          </StudentPortalRouteAdapter>
        </PortalLocaleProvider>
      </QueryProvider>
    );
  }

  const isParentOnly = isParentOnlyActor(
    workspace.context.roleKeys,
    workspace.user.membershipType,
  );

  if (isParentOnly) {
    const parentContext = await resolveParentShellContext();
    return (
      <QueryProvider>
        {sync}
        <PortalLocaleProvider>
          <ParentPortalRouteAdapter
            schoolId={workspace.context.schoolId}
            schoolName={workspace.branding.schoolName}
            schoolLogoUrl={workspace.branding.logoUrl}
            userEmail={workspace.user.email}
            userFullName={workspace.user.fullName}
            userInitials={workspace.user.initials}
            unreadNotificationCount={workspace.unreadNotificationCount}
            parentContext={parentContext}
          >
            {children}
          </ParentPortalRouteAdapter>
        </PortalLocaleProvider>
      </QueryProvider>
    );
  }

  const isLibrarianOnly = isLibrarianOnlyActor(workspace.context.roleKeys);

  if (isLibrarianOnly) {
    return (
      <QueryProvider>
        {sync}
        <PortalLocaleProvider>
          <LibrarianPortalRouteAdapter
            schoolName={workspace.branding.schoolName}
            schoolLogoUrl={workspace.branding.logoUrl}
            branchName={workspace.currentBranch?.name ?? null}
            sessionName={workspace.currentSession?.name ?? null}
            userEmail={workspace.user.email}
            userFullName={workspace.user.fullName}
            userInitials={workspace.user.initials}
            unreadNotificationCount={workspace.unreadNotificationCount}
          >
            {children}
          </LibrarianPortalRouteAdapter>
        </PortalLocaleProvider>
      </QueryProvider>
    );
  }

  const isTeacherOnly = isTeacherOnlyActor(workspace.context.roleKeys);

  if (isTeacherOnly) {
    const teacherContext = await resolveTeacherShellContext();
    return (
      <QueryProvider>
        {sync}
        <PortalLocaleProvider>
          <TeacherPortalRouteAdapter
            schoolName={workspace.branding.schoolName}
            schoolLogoUrl={workspace.branding.logoUrl}
            branchName={workspace.currentBranch?.name ?? null}
            sessionName={workspace.currentSession?.name ?? null}
            userEmail={workspace.user.email}
            userFullName={workspace.user.fullName}
            userInitials={workspace.user.initials}
            unreadNotificationCount={workspace.unreadNotificationCount}
            teacherContext={teacherContext}
          >
            {children}
          </TeacherPortalRouteAdapter>
        </PortalLocaleProvider>
      </QueryProvider>
    );
  }

  if (workspace.noAuthorizedBranch) {
    return (
      <WorkspaceStateScreen
        kind="NO_AUTHORIZED_BRANCH"
        message="Your account has an active school membership, but no active branch is assigned to your profile yet. Contact your school administrator."
        schoolName={workspace.branding.schoolName}
        availableWorkspaces={workspace.availableWorkspaces}
      />
    );
  }

  const ownerScope = ownerContextKey(workspace.context);
  return (
    <QueryProvider>
        {sync}
      <PortalLocaleProvider>
        <SchoolPortalLayout workspace={workspace}>
          {children}
        </SchoolPortalLayout>
        <WorkspaceAssistant
          key={ownerScope}
          ownerScope={ownerScope}
          workspace="school"
          roleKeys={workspace.context.roleKeys}
          permissions={workspace.context.permissions}
        />
      </PortalLocaleProvider>
    </QueryProvider>
  );
}
