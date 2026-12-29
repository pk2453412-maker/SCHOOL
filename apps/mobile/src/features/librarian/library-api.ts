import { deskConditions, type BorrowerProfile, type DeskCopyLookup } from "@arclivo/portal-core";
import { buildQueryPath } from "@arclivo/api-client";
import { useQuery, type QueryClient } from "@tanstack/react-query";
import { mobileApi } from "@/api/session-client";
import { useAuthStore } from "@/stores/auth.store";

export const libraryPath = "/api/v1/school/library";
export const libraryPageSize = 25;

export interface Library {
  id: string;
  name: string;
  code: string;
  currencyCode?: string;
  schoolDate?: string;
  timezone?: string;
}

export type CopyLookup = DeskCopyLookup;

export interface MemberRow {
  id: string;
  membershipNo: string;
  status: string;
  memberType: string;
  student?: { preferredDisplayName: string } | null;
  employee?: { displayName: string } | null;
}

export type MemberDetail = BorrowerProfile;

export const copyConditions = deskConditions;
export type CopyCondition = (typeof copyConditions)[number];

export function useLibraryAccess() {
  const bootstrap = useAuthStore((state) => state.bootstrap);
  const epoch = useAuthStore((state) => state.workspaceEpoch);
  const permissions = bootstrap?.capabilities.permissions ?? [];
  return {
    bootstrap,
    scope: [bootstrap?.school.id, bootstrap?.branch.currentBranch?.id, epoch] as const,
    view: permissions.includes("library.view"),
    issue: permissions.includes("library.issue"),
    returns: permissions.includes("library.return"),
    manage: permissions.includes("library.manage_books"),
  };
}

export function useLibraries() {
  const { view, scope } = useLibraryAccess();
  return useQuery({
    queryKey: ["library-mobile", ...scope, "libraries"],
    queryFn: ({ signal }) =>
      mobileApi.get<{ libraries: Library[] }>(libraryPath + "/libraries", { signal }),
    enabled: view,
  });
}

export function lookupCopy(code: string) {
  return mobileApi.get<CopyLookup>(buildQueryPath(libraryPath + "/copies/lookup", { code }));
}

export function memberName(member: MemberRow) {
  return (
    member.student?.preferredDisplayName || member.employee?.displayName || member.membershipNo
  );
}

export function memberDetail(memberId: string, signal?: AbortSignal) {
  return mobileApi.get<MemberDetail>(libraryPath + "/members/" + encodeURIComponent(memberId), {
    signal,
  });
}

export function invalidateLibrary(queryClient: QueryClient) {
  void queryClient.invalidateQueries({
    predicate: ({ queryKey: [key] }) =>
      typeof key === "string" &&
      (key === "library-mobile" || key.startsWith("librarian-") || key.startsWith("ops-library-")),
  });
}

export function libraryToday(timeZone = "UTC", now = new Date()) {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  return ["year", "month", "day"].map((key) => parts.find((p) => p.type === key)?.value).join("-");
}

export function libraryDate(value: string, language: string, timeZone = "UTC") {
  return new Intl.DateTimeFormat(language === "hi" ? "hi-IN" : "en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone,
  }).format(new Date(value));
}
