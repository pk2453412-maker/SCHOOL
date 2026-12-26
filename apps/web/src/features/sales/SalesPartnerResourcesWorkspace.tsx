"use client";

import { useMemo, useState } from "react";
import { Button, Card, CardContent, CardHeader, CardTitle, EmptyState, Input } from "@arclivo/ui";

export interface PartnerResourceArticle {
  id: string; slug: string; title: string; summary: string; content: string; categoryKey: string; publishedAt: string | null;
}

export function SalesPartnerResourcesWorkspace({ articles, kind }: { articles: PartnerResourceArticle[]; kind: "toolkit" | "training" }) {
  const [q, setQ] = useState("");
  const [copied, setCopied] = useState("");
  const filtered = useMemo(() => articles.filter((article) => {
    const text = `${article.title} ${article.summary} ${article.content} ${article.categoryKey}`.toLowerCase();
    return text.includes(q.trim().toLowerCase());
  }), [articles, q]);
  async function copy(article: PartnerResourceArticle) {
    try { await navigator.clipboard.writeText(`${article.title}\n\n${article.content}`); setCopied(article.id); }
    catch { setCopied(""); }
  }
  return <div className="space-y-4">
    {kind === "toolkit" && <nav className="grid gap-3 sm:grid-cols-3" aria-label="Sales tools">
      {[["Approved pricing","/pricing"],["Cost calculator","/pricing-calculator"],["Share referral","/partner/referrals"]].map(([label,url])=>
        <a key={url} href={url} className="partner-panel text-sm font-semibold text-primary" target={url.startsWith("/partner") ? undefined : "_blank"} rel="noreferrer">{label} ↗</a>)}
    </nav>}
    {articles.length > 0 && <Input aria-label={`Search ${kind} articles`} placeholder="Search published resources" value={q} onChange={(event) => setQ(event.target.value)} />}
    {filtered.length === 0 ? <EmptyState title={articles.length ? "No matching resources" : kind === "training" ? "Training is not published yet" : "Sales resources are not published yet"} description={articles.length ? "Change your search to find another published item." : "Admin can publish public partner materials in the company knowledge base. Published items will appear here automatically."} /> : <div className="grid gap-3">{filtered.map((article) => <Card key={article.id}><CardHeader><div className="flex flex-wrap items-start justify-between gap-3"><div><p className="text-xs uppercase tracking-wide text-muted-foreground">{article.categoryKey.replaceAll("_", " ")}</p><CardTitle className="mt-1">{article.title}</CardTitle></div><Button type="button" size="sm" variant="outline" onClick={() => void copy(article)}>{copied === article.id ? "Copied" : "Copy content"}</Button></div></CardHeader><CardContent className="space-y-3 text-sm"><p className="text-muted-foreground">{article.summary}</p><div className="whitespace-pre-wrap leading-6">{article.content}</div></CardContent></Card>)}</div>}
  </div>;
}
