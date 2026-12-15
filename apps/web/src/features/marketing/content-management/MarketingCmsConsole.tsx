"use client";

import { useEffect, useState } from "react";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, InlineAlert, Input } from "@arclivo/ui";

interface MarketingArticleRow {
  id: string;
  slug: string;
  articleKind: string;
  categorySlug: string;
  title: string;
  status: string;
  updatedAt: string;
}

export function MarketingCmsConsole() {
  const [articles, setArticles] = useState<MarketingArticleRow[]>([]);
  const [slug, setSlug] = useState("");
  const [articleKind, setArticleKind] = useState<
    "RESOURCE" | "HELP" | "ANNOUNCEMENT" | "DOC" | "CHANGELOG" | "ACADEMY"
  >("RESOURCE");
  const [title, setTitle] = useState("");
  const [categorySlug, setCategorySlug] = useState("school-management");
  const [summary, setSummary] = useState("");
  const [bodyMarkdown, setBodyMarkdown] = useState("");
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function refresh() {
    setError(null);
    const res = await fetch("/api/v1/platform/marketing/articles");
    if (!res.ok) {
      const b = await res.json().catch(() => ({}));
      setError(b.error?.message ?? "Unable to load CMS articles.");
      return;
    }
    const body = await res.json();
    setArticles(body.data?.items ?? []);
  }

  useEffect(() => {
    let active = true;
    fetch("/api/v1/platform/marketing/articles")
      .then(async (res) => {
        if (!active) return;
        if (!res.ok) {
          const b = await res.json().catch(() => ({}));
          setError(b.error?.message ?? "Unable to load CMS articles.");
          return;
        }
        const body = await res.json();
        if (active) setArticles(body.data?.items ?? []);
      })
      .catch(() => {
        if (active) setError("Unable to load CMS articles.");
      });
    return () => {
      active = false;
    };
  }, []);

  async function createDraft() {
    setError(null);
    setStatusMessage(null);
    const res = await fetch("/api/v1/platform/marketing/articles", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        slug: slug.trim(),
        articleKind,
        categorySlug,
        title: title.trim(),
        summary: summary.trim(),
        bodyMarkdown: bodyMarkdown.trim(),
      }),
    });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) {
      setError(body.error?.message ?? "Unable to create article draft.");
      return;
    }
    setSlug("");
    setTitle("");
    setSummary("");
    setBodyMarkdown("");
    setStatusMessage("Draft saved in private CMS.");
    await refresh();
  }

  async function transitionStatus(id: string, status: "IN_REVIEW" | "APPROVED" | "PUBLISHED" | "ARCHIVED") {
    setError(null);
    setStatusMessage(null);
    const res = await fetch(`/api/v1/platform/marketing/articles/${id}/transition`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) {
      setError(body.error?.message ?? `Transition to ${status} denied or failed.`);
      return;
    }
    setStatusMessage(`Article transitioned to ${status}.`);
    await refresh();
  }

  return (
    <div className="space-y-6">
      {error && <InlineAlert variant="warning">{error}</InlineAlert>}
      {statusMessage && <InlineAlert variant="success">{statusMessage}</InlineAlert>}

      <Card>
        <CardHeader><CardTitle className="text-base">Author Public Content Draft</CardTitle></CardHeader>
        <CardContent className="grid gap-3 md:grid-cols-2">
          <Input placeholder="Slug (e.g. parent-orientation-checklist)" value={slug} onChange={(e) => setSlug(e.target.value)} />
          <div className="grid gap-3 sm:grid-cols-2">
            <select
              aria-label="Content type"
              value={articleKind}
              onChange={(e) => setArticleKind(e.target.value as typeof articleKind)}
              className="h-9 rounded-md border border-border bg-background px-3 text-sm"
            >
              <option value="RESOURCE">Resource Journal</option>
              <option value="HELP">Help Center Guide</option>
              <option value="DOC">Documentation Reference</option>
              <option value="CHANGELOG">Changelog Release</option>
              <option value="ACADEMY">Academy Tutorial</option>
              <option value="ANNOUNCEMENT">Announcement</option>
            </select>
            <Input placeholder="Category slug" value={categorySlug} onChange={(e) => setCategorySlug(e.target.value)} />
          </div>
          <Input placeholder="Title" value={title} onChange={(e) => setTitle(e.target.value)} className="md:col-span-2" />
          <Input placeholder="Summary" value={summary} onChange={(e) => setSummary(e.target.value)} className="md:col-span-2" />
          <textarea
            rows={4}
            placeholder="Sanitized article body..."
            value={bodyMarkdown}
            onChange={(e) => setBodyMarkdown(e.target.value)}
            className="md:col-span-2 rounded-md border border-border bg-background p-3 text-sm"
          />
          <div className="md:col-span-2">
            <Button onClick={() => void createDraft()} size="sm">Save DRAFT Article</Button>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle className="text-base">Editorial Review &amp; Publication Queue</CardTitle></CardHeader>
        <CardContent>
          {articles.length === 0 ? (
            <p className="text-sm text-muted-foreground">No database CMS articles authored yet.</p>
          ) : (
            <div className="divide-y divide-border">
              {articles.map((art) => (
                <div key={art.id} className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-sm">{art.title}</span>
                      <Badge variant="secondary">{art.status}</Badge>
                    </div>
                    <p className="text-xs text-muted-foreground">/{art.slug} · {art.categorySlug}</p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Button size="sm" variant="outline" onClick={() => void transitionStatus(art.id, "IN_REVIEW")}>Submit Review</Button>
                    <Button size="sm" variant="outline" onClick={() => void transitionStatus(art.id, "APPROVED")}>Approve</Button>
                    <Button size="sm" onClick={() => void transitionStatus(art.id, "PUBLISHED")}>Publish</Button>
                    <Button size="sm" variant="outline" onClick={() => void transitionStatus(art.id, "ARCHIVED")}>Unpublish</Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
