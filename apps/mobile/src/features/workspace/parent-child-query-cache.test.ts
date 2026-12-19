import { describe, expect, it } from "vitest";
import { QueryClient } from "@tanstack/react-query";
import { clearParentChildQueryCache } from "./parent-child-query-cache";

describe("parent child query cache isolation", () => {
  it("clears the previous child's private records and retains school-wide and next-child data", async () => {
    const client = new QueryClient();
    client.setQueryData(["parent-dashboard", "school-1", "student-a", 2], { feeBalance: 10 });
    client.setQueryData(["parent-child-att", "student-a", 2], { days: [] });
    client.setQueryData(["parent-dashboard", "school-1", "student-b", 3], { feeBalance: 20 });
    client.setQueryData(["parent-announcements", 2], [{ id: "notice-1" }]);

    await clearParentChildQueryCache(client, "student-a");

    expect(client.getQueryData(["parent-dashboard", "school-1", "student-a", 2])).toBeUndefined();
    expect(client.getQueryData(["parent-child-att", "student-a", 2])).toBeUndefined();
    expect(client.getQueryData(["parent-dashboard", "school-1", "student-b", 3])).toEqual({ feeBalance: 20 });
    expect(client.getQueryData(["parent-announcements", 2])).toEqual([{ id: "notice-1" }]);
    client.clear();
  });

  it("aborts an in-flight child scoped request before removing it", async () => {
    const client = new QueryClient();
    let requestSignal: AbortSignal | undefined;
    const request = client
      .fetchQuery({
        queryKey: ["parent-child-docs", "student-a", 2],
        queryFn: ({ signal }) => {
          requestSignal = signal;
          return new Promise<never>(() => undefined);
        },
        retry: false,
      })
      .catch(() => undefined);

    await Promise.resolve();
    expect(requestSignal?.aborted).toBe(false);
    await clearParentChildQueryCache(client, "student-a");
    await request;

    expect(requestSignal?.aborted).toBe(true);
    expect(client.getQueryData(["parent-child-docs", "student-a", 2])).toBeUndefined();
    client.clear();
  });
});
