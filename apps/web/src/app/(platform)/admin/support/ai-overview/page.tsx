import Link from "next/link";
import { AccessDeniedState, Card, CardContent, PageContainer, PageHeader } from "@arclivo/ui";
import {
  aiOverview,
  InvalidSchoolFilter,
  OverviewDenied,
  type ActivityRow,
} from "@/server/platform/ai-overview.service";
export const dynamic = "force-dynamic";
const labels = { visitor: "Public Visitor", owner: "School Owner", admin: "Super Admin" };
const time = (value: Date) =>
  new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short" }).format(value);
function Event({ event: e }: { event: ActivityRow }) {
  return (
    <article className="bg-card space-y-2 rounded-xl border p-4">
      <div className="flex flex-wrap justify-between gap-2 text-sm">
        <strong>
          {e.kind === "confirm"
            ? "Action confirmation"
            : e.kind === "review"
              ? "Action review"
              : e.kind === "gemini"
                ? "Gemini request"
                : e.kind.charAt(0).toUpperCase() + e.kind.slice(1)}
        </strong>
        <span className={e.outcome === "failed" ? "text-red-600" : "text-muted-foreground"}>
          {e.outcome.replaceAll("_", " ")}
        </span>
      </div>
      <p className="text-muted-foreground text-xs">
        {time(e.created_at)} · {e.evidence === "server" ? "Server verified" : "Browser reported"} ·{" "}
        {e.source === "none" ? "Chat" : e.source}
        {e.topic ? " · " + e.topic : ""}
        {e.duration ? " · " + (e.duration / 1000).toFixed(2) + "s" : ""}
        {e.role_guide ? " · Role guide " + e.role_guide : ""}
      </p>
      {e.question && (
        <div>
          <p className="text-sm break-words whitespace-pre-wrap">{e.question}</p>
        </div>
      )}
      {e.answer && (
        <div>
          <p className="text-sm break-words whitespace-pre-wrap">{e.answer}</p>
        </div>
      )}
      {e.kind === "answer" && !e.answer && (
        <p className="text-muted-foreground text-xs">
          Text was not retained. The answer source and outcome are recorded.
        </p>
      )}
    </article>
  );
}
export default async function AIOverview({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  let data;
  try {
    data = await aiOverview(await searchParams);
  } catch (error) {
    if (error instanceof OverviewDenied) return <AccessDeniedState />;
    if (error instanceof InvalidSchoolFilter)
      return (
        <PageContainer>
          <PageHeader
            title="AI Overview"
            description="Enter a valid school UUID or leave School ID empty."
          />
          <Link className="text-primary" href="/admin/support/ai-overview">
            Clear filters
          </Link>
        </PageContainer>
      );
    return (
      <PageContainer>
        <PageHeader
          title="AI Overview"
          description="Activity is temporarily unavailable. Refresh to try again."
        />
      </PageContainer>
    );
  }
  const { stats: s, filter: f } = data;
  const base = "/admin/support/ai-overview";
  const link = (patch: Record<string, string>) =>
    base +
    "?" +
    new URLSearchParams({
      days: f.days,
      audience: f.audience,
      evidence: f.evidence,
      school: f.school,
      ...patch,
    });
  const tiles = [
    ["Conversations", s.conversations, "Distinct sessions"],
    ["Questions", s.questions, "Includes image submissions"],
    ["Replies", s.answers, "Browser reported"],
    ["Gemini replies", s.gemini, "Server verified"],
    ["FAQ fallbacks", s.fallback, "After Gemini request"],
    ["Actions completed", s.actions, "Confirmed on the server"],
    ["Failed requests", s.failed, "Server operations"],
    ["Helpful votes", s.helpful, "Not a resolution count"],
    ["Unresolved votes", s.unresolved, "Includes unmatched questions"],
    [
      "Average AI response",
      s.response === null ? "—" : (s.response / 1000).toFixed(2) + "s",
      "Server generation time",
    ],
  ];
  return (
    <PageContainer className="space-y-6">
      <PageHeader
        title="AI Overview"
        description="See what your support assistant answered and which actions completed."
      />
      <nav className="text-primary flex flex-wrap gap-4 text-sm font-medium">
        <Link href="/admin/support">Support overview</Link>
        <Link href="/admin/support/character-studio">Character Studio</Link>
        <Link href={link({})}>Refresh activity</Link>
      </nav>
      <form
        action={base}
        className="bg-card grid grid-cols-2 gap-3 rounded-2xl border p-4 lg:grid-cols-5"
      >
        <label className="text-sm">
          Period
          <select
            name="days"
            defaultValue={f.days}
            className="bg-background mt-1 w-full rounded-lg border p-2"
          >
            <option value="1">Last 24 hours</option>
            <option value="7">Last 7 days</option>
            <option value="30">Last 30 days</option>
          </select>
        </label>
        <label className="text-sm">
          Audience
          <select
            name="audience"
            defaultValue={f.audience}
            className="bg-background mt-1 w-full rounded-lg border p-2"
          >
            <option value="all">All audiences</option>
            {Object.entries(labels).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </label>
        <label className="text-sm">
          Evidence
          <select
            name="evidence"
            defaultValue={f.evidence}
            className="bg-background mt-1 w-full rounded-lg border p-2"
          >
            <option value="all">All events</option>
            <option value="server">Server verified</option>
            <option value="client">Browser reported</option>
          </select>
        </label>
        <label className="text-sm">
          School ID
          <input
            name="school"
            defaultValue={f.school}
            placeholder="Optional school UUID"
            pattern="[a-fA-F0-9]{8}-[a-fA-F0-9]{4}-[a-fA-F0-9]{4}-[a-fA-F0-9]{4}-[a-fA-F0-9]{12}"
            title="Enter a school UUID or leave this field empty"
            className="bg-background mt-1 w-full rounded-lg border p-2"
          />
        </label>
        <button className="bg-primary text-primary-foreground self-end rounded-lg px-4 py-2 font-semibold">
          Apply filters
        </button>
      </form>
      <section aria-label="AI metrics" className="grid grid-cols-2 gap-3 xl:grid-cols-5">
        {tiles.map(([label, value, hint]) => (
          <Card key={label}>
            <CardContent className="p-4">
              <p className="text-muted-foreground text-xs">{label}</p>
              <p className="mt-2 text-2xl font-bold">{value}</p>
              <p className="text-muted-foreground mt-1 text-xs">{hint}</p>
            </CardContent>
          </Card>
        ))}
      </section>
      <p className="text-muted-foreground text-xs">
        Tracking starts when this feature is enabled. Records cover the last 30 days. Review text
        requires the user's permission and excludes images. A helpful vote does not close a ticket.
        Outcomes without feedback remain unknown.
      </p>
      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
        <section className="bg-card min-w-0 space-y-3 rounded-2xl border p-4">
          <h2 className="text-lg font-semibold">Conversations</h2>
          {!data.conversations.length && (
            <p className="text-muted-foreground py-8 text-sm">
              No conversations recorded for these filters. New chatbot activity will appear here.
            </p>
          )}
          {data.conversations.map((c) => (
            <Link
              key={c.conversation}
              href={link({ conversation: c.conversation, page: String(f.page) })}
              className={
                "hover:bg-muted/40 block rounded-xl border p-3 " +
                (c.conversation === f.conversation ? "border-primary bg-muted/30" : "")
              }
            >
              <div className="flex flex-wrap justify-between gap-2 text-sm">
                <strong>{labels[c.audience as keyof typeof labels]}</strong>
                <span>{c.questions} questions</span>
              </div>
              <p className="mt-1 text-sm break-words">{c.topic || "Support conversation"}</p>
              <p className="text-muted-foreground mt-1 text-xs">
                {time(c.updated)} · Session {c.conversation.slice(0, 8)} · {c.events} events
              </p>
              {c.school && (
                <p className="text-muted-foreground mt-1 text-xs break-all">School {c.school}</p>
              )}
            </Link>
          ))}
          <div className="text-primary flex justify-between text-sm">
            {f.page > 0 ? (
              <Link href={link({ page: String(f.page - 1) })}>Previous</Link>
            ) : (
              <span />
            )}
            {data.more && <Link href={link({ page: String(f.page + 1) })}>Next</Link>}
          </div>
        </section>
        <section className="min-w-0 space-y-3">
          <h2 className="text-lg font-semibold">
            {f.conversation ? "Conversation timeline" : "Recent AI actions"}
          </h2>
          {(f.conversation ? data.events : data.recent).map((e) => (
            <Event key={e.id} event={e} />
          ))}
          {!(f.conversation ? data.events : data.recent).length && (
            <div className="text-muted-foreground rounded-xl border p-8 text-sm">
              {f.conversation
                ? "No events found for this conversation and filters."
                : "No server actions recorded yet. Select a conversation to see its reported activity."}
            </div>
          )}
          {data.events.length === 200 && (
            <p className="text-muted-foreground text-xs">
              Showing the latest 200 events in this conversation.
            </p>
          )}
        </section>
      </div>
    </PageContainer>
  );
}
