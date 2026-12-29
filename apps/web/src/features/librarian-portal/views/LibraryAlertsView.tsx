"use client";
import { useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { buildQueryPath } from "@arclivo/api-client";
import { libraryFetch } from "../LibraryClientApi";
import { useLibraryT } from "../LibrarianPrimitives";
import { Results, Row, useAction } from "./OperationControls";
type Inbox = {
  total: number;
  unreadCount: number;
  items: {
    id: string;
    title: string;
    body: string;
    createdAt: string;
    isRead: boolean;
    actionHref?: string | null;
  }[];
};
export function LibraryAlertsView({ scope }: { scope: string }) {
  const { t, locale } = useLibraryT(),
    [page, set] = useState(0),
    action = useAction();
  const query = useQuery({
    queryKey: ["library-operations", scope, "alerts", page],
    refetchInterval: 60_000,
    queryFn: ({ signal }) =>
      libraryFetch<Inbox>(
        buildQueryPath("/api/v1/school/notifications", { category: "library", page, pageSize: 20 }),
        { signal },
      ),
  });
  return (
    <div className="bk op">
      <header className="bk-line">
        <h1>{t("Library notifications")}</h1>
        <Link href="/portal/account/notifications">{t("All notifications")} →</Link>
      </header>
      <section className="bk-card">
        <div className="bk-line">
          <span className="op-tag">
            {t("Unread")} · {query.data?.unreadCount ?? 0}
          </span>
          <button onClick={() => void query.refetch()}>{t("Refresh")}</button>
        </div>
        {action.feedback}
        <Results query={query} empty={!query.data?.items.length}>
          {query.data?.items.map((item) => (
            <Row
              key={item.id}
              title={item.title}
              details={
                <>
                  {item.body}
                  <p>{new Date(item.createdAt).toLocaleString(locale)}</p>
                </>
              }
            >
              {item.actionHref?.startsWith("/portal/") && (
                <Link href={item.actionHref}>{t("Open")} →</Link>
              )}
              {!item.isRead && (
                <button
                  className="bk-primary"
                  disabled={action.busy}
                  onClick={() =>
                    void action.run(async () => {
                      await libraryFetch("/api/v1/school/notifications/" + item.id + "/read", {
                        method: "POST",
                        body: {},
                      });
                    })
                  }
                >
                  {t("Mark as read")}
                </button>
              )}
            </Row>
          ))}
        </Results>
        <div className="op-actions">
          {page > 0 && <button onClick={() => set(page - 1)}>{t("Previous")}</button>}
          {(page + 1) * 20 < (query.data?.total ?? 0) && (
            <button onClick={() => set(page + 1)}>{t("Next")}</button>
          )}
        </div>
      </section>
    </div>
  );
}
