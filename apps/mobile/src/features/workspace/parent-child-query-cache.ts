import type { QueryClient, Query } from "@tanstack/react-query";

function belongsToParentChild(query: Query, studentId: string): boolean {
  return (
    typeof query.queryKey[0] === "string" &&
    query.queryKey[0].startsWith("parent-") &&
    query.queryKey.includes(studentId)
  );
}

/** Cancel in-flight reads and remove cached private records when leaving a child workspace. */
export async function clearParentChildQueryCache(
  queryClient: QueryClient,
  studentId: string,
): Promise<void> {
  const predicate = (query: Query) => belongsToParentChild(query, studentId);
  const cancellation = queryClient.cancelQueries({ predicate });
  queryClient.removeQueries({ predicate });
  await cancellation;
}
export function refreshParentChildQueries(queryClient: QueryClient, studentId: string) {
  return queryClient.invalidateQueries({
    predicate: (query) => belongsToParentChild(query, studentId),
    refetchType: "active",
  });
}
