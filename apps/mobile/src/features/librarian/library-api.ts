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
}

export interface CopyLookup {
  copy: {
    id: string;
    libraryId: string;
    libraryName: string;
    title: string;
    barcode: string;
    accessionNumber: string;
    status: string;
    condition: string;
    rack: string | null;
    shelf: string | null;
  };
  activeLoan: {
    id: string;
    dueAt: string;
    memberName: string;
    membershipNo: string;
    renewalCount: number;
  } | null;
}

export interface MemberRow {
  id: string;
  membershipNo: string;
  status: string;
  memberType: string;
  student?: { preferredDisplayName: string } | null;
  employee?: { displayName: string } | null;
}

export interface MemberDetail {
  member: {
    id: string;
    displayName: string;
    membershipNo: string;
    status: string;
    validFrom: string;
    validUntil: string | null;
    libraryName: string;
  };
  eligibility: { activeLoanCount: number; overdueCount: number; remainingCapacity: number | null };
  policy: { maxLoans: number; loanDays: number; maxRenewals: number } | null;
  loans: { id: string; title: string; status: string; dueAt: string }[];
  reservations: { id: string; title: string; status: string }[];
}

export const copyConditions = ["NEW", "GOOD", "FAIR", "DAMAGED"] as const;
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
    queryFn: ({ signal }) => mobileApi.get<{ libraries: Library[] }>(libraryPath + "/libraries", { signal }),
    enabled: view,
  });
}

export function lookupCopy(code: string) {
  return mobileApi.get<CopyLookup>(buildQueryPath(libraryPath + "/copies/lookup", { code }));
}

export function memberName(member: MemberRow) {
  return member.student?.preferredDisplayName || member.employee?.displayName || member.membershipNo;
}

export function memberDetail(memberId: string, signal?: AbortSignal) {
  return mobileApi.get<MemberDetail>(libraryPath + "/members/" + encodeURIComponent(memberId), { signal });
}

export function invalidateLibrary(queryClient: QueryClient) {
  void queryClient.invalidateQueries({
    predicate: ({ queryKey: [key] }) => typeof key === "string" &&
      (key === "library-mobile" || key.startsWith("librarian-") || key.startsWith("ops-library-")),
  });
}

export function libraryDate(value: string, language: string) {
  return new Intl.DateTimeFormat(language === "hi" ? "hi-IN" : "en-IN", {
    day: "numeric", month: "short", year: "numeric", timeZone: "UTC",
  }).format(new Date(value));
}
