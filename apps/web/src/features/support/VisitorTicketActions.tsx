"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import type { visitorDashboard } from "@/server/marketing/visitor-operations.service";

type Dashboard = Awaited<ReturnType<typeof visitorDashboard>>;
type Props = Pick<Dashboard, "me" | "available" | "rights"> & {
  allowNotice?: boolean;
  ticket: Pick<
    NonNullable<Dashboard["ticket"]>,
    "id" | "agent" | "active" | "revision" | "status" | "optedIn" | "leadId"
  >;
};
const secondary =
  "rounded-md border px-3 py-2 text-sm font-medium hover:bg-muted disabled:opacity-50";
export function VisitorTicketActions({
  ticket: t,
  rights,
  me,
  available,
  allowNotice = true,
}: Props) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [info, setInfo] = useState("");
  const done = t.status === "RESOLVED" || t.status === "CLOSED";
  const canAct = !t.agent || t.agent === me || rights.assign;
  function run(action: Record<string, unknown>, form?: HTMLFormElement) {
    if (pending) return;
    setInfo("");
    start(async () => {
      try {
        const response = await fetch("/api/v1/platform/support/visitors/" + t.id, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ...action, revision: t.revision }),
        });
        const result = await response.json();
        if (!response.ok) {
          setInfo(result.error?.message ?? "Refresh and try again.");
          return;
        }
        form?.reset();
        setInfo(
          result.data.delivery === "SKIPPED"
            ? "Reply saved. Email is disabled or its limit was reached."
            : result.data.delivery === "ACCEPTED"
              ? "Reply saved. Email accepted by provider."
              : result.data.delivery === "FAILED"
                ? "Reply saved. Email failed."
                : result.data.delivery === "UNKNOWN"
                  ? "Reply saved. Email status unknown."
                  : "Saved.",
        );
        router.refresh();
      } catch {
        setInfo("Refresh to confirm whether the change was saved.");
      }
    });
  }
  return (
    <div className="space-y-4 border-t pt-4">
      {rights.assign && (
        <form
          className="flex flex-wrap items-end gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            run({ action: "ASSIGN", agent: new FormData(e.currentTarget).get("agent") || null });
          }}
        >
          <label className="grid min-w-0 flex-1 gap-1 text-sm font-medium">
            Assigned agent
            <select
              name="agent"
              key={t.agent ?? "none"}
              defaultValue={t.agent ?? ""}
              className="bg-background w-full rounded-md border p-2"
              disabled={pending}
            >
              <option value="">Unassigned</option>
              {available.map((agent) => (
                <option key={agent.id} value={agent.id}>
                  {agent.name}
                  {agent.id === me ? " (me)" : ""}
                </option>
              ))}
            </select>
          </label>
          <button className={secondary} disabled={pending}>
            Update assignment
          </button>
        </form>
      )}
      {!t.active && (
        <p className="text-muted-foreground text-sm">
          The 24-hour browser receipt has expired. In-app replies are disabled.
        </p>
      )}
      {rights.reply && canAct && t.active && !done && (
        <form
          className="space-y-2"
          onSubmit={(e) => {
            e.preventDefault();
            const data = new FormData(e.currentTarget);
            run(
              { action: "REPLY", body: data.get("body"), notify: data.has("notify") },
              e.currentTarget,
            );
          }}
        >
          <label className="grid gap-2 text-sm font-medium">
            Reply to visitor
            <textarea
              name="body"
              rows={4}
              minLength={2}
              maxLength={1500}
              required
              className="bg-background w-full rounded-lg border p-3 font-normal"
              placeholder="Write a public support reply…"
              disabled={pending}
            />
          </label>
          <p className="text-muted-foreground text-xs">
            Email is unverified. Leave out account, student and payment details.
          </p>
          <div className="flex flex-wrap items-center justify-between gap-2">
            {allowNotice ? (
              <label className="flex items-center gap-2 text-sm">
                <input name="notify" type="checkbox" disabled={pending} /> Email a notice without
                reply text
              </label>
            ) : (
              <span className="text-muted-foreground text-xs">Email notices paused</span>
            )}
            <button
              disabled={pending}
              className="bg-primary text-primary-foreground rounded-md px-4 py-2 text-sm font-medium disabled:opacity-50"
            >
              Send reply
            </button>
          </div>
        </form>
      )}
      <div className="flex flex-wrap gap-2">
        {rights.resolve && canAct && (
          <>
            {t.status !== "IN_PROGRESS" && (
              <button
                disabled={pending}
                className={secondary}
                onClick={() => run({ action: "STATUS", status: "IN_PROGRESS" })}
              >
                {done ? "Reopen" : "Mark in progress"}
              </button>
            )}
            {!done && (
              <button
                disabled={pending}
                className={secondary}
                onClick={() => run({ action: "STATUS", status: "RESOLVED" })}
              >
                Resolve
              </button>
            )}
            {t.status === "RESOLVED" && (
              <button
                disabled={pending}
                className={secondary}
                onClick={() => run({ action: "STATUS", status: "CLOSED" })}
              >
                Close ticket
              </button>
            )}
          </>
        )}
        {rights.crm &&
          t.optedIn &&
          (t.leadId ? (
            <Link href={"/admin/sales/leads/" + t.leadId} className={secondary}>
              View CRM lead
            </Link>
          ) : (
            <button disabled={pending} className={secondary} onClick={() => run({ action: "CRM" })}>
              Create CRM lead
            </button>
          ))}
        <button
          disabled={pending}
          className={secondary}
          onClick={() => {
            setInfo("");
            router.refresh();
          }}
        >
          Refresh
        </button>
      </div>
      <p role="status" className="text-sm">
        {pending ? "Saving…" : info}
      </p>
    </div>
  );
}
