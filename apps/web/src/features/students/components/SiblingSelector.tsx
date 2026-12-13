"use client";

import { useState } from "react";
import Link from "next/link";
import { Link2, Search } from "lucide-react";
import { Button, Card, CardContent, CardHeader, CardTitle, InlineAlert, Input } from "@arclivo/ui";

export function SiblingSelector({
  studentId,
  siblings,
  onLinked,
}: {
  studentId: string;
  siblings: Array<{ id: string; sibling_id: string; display_name: string; admission_number: string; status: string }>;
  onLinked?: () => void;
}) {
  const [query, setQuery] = useState("");
  const [candidates, setCandidates] = useState<Array<{ id: string; admission_number: string; preferred_display_name: string; has_shared_verified_guardian: boolean }>>([]);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const searchSiblings = async () => {
    if (!query.trim()) return;
    const res = await fetch(`/api/v1/school/students/${studentId}/siblings?q=${encodeURIComponent(query)}`);
    const json = (await res.json()) as { data?: { candidates: typeof candidates } };
    setCandidates(json.data?.candidates ?? []);
  };

  const linkSibling = async (relatedStudentId: string) => {
    setStatusMsg(null);
    const res = await fetch(`/api/v1/school/students/${studentId}/siblings`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ relatedStudentId, relationshipLabel: "SIBLING" }),
    });
    if (res.ok) {
      setStatusMsg("Verified sibling link recorded.");
      setCandidates([]);
      setQuery("");
      onLinked?.();
    }
  };

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-sm font-medium">Verified Siblings</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3 text-xs">
        {statusMsg ? <InlineAlert variant="success" title="Updated" message={statusMsg} /> : null}
        {siblings.length === 0 ? (
          <p className="text-muted-foreground">No siblings explicitly linked yet (siblings are never auto-inferred by surname).</p>
        ) : (
          <ul className="space-y-1.5">
            {siblings.map((s) => (
              <li key={s.id} className="flex items-center justify-between rounded border border-border px-2.5 py-2">
                <Link href={`/portal/students/${s.sibling_id}`} className="font-medium text-foreground hover:text-primary">
                  {s.display_name} ({s.admission_number})
                </Link>
                <span className="text-muted-foreground">{s.status}</span>
              </li>
            ))}
          </ul>
        )}

        <div className="flex gap-2 pt-2">
          <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search sibling by name or admission #..." />
          <Button type="button" size="sm" variant="outline" onClick={searchSiblings}>
            <Search className="mr-1 size-3.5" aria-hidden="true" /> Find
          </Button>
        </div>

        {candidates.length > 0 ? (
          <div className="space-y-1.5 rounded border border-border bg-muted/20 p-2">
            {candidates.map((c) => (
              <div key={c.id} className="flex items-center justify-between gap-2">
                <div>
                  <p className="font-medium">{c.preferred_display_name} ({c.admission_number})</p>
                  <p className="text-[11px] text-muted-foreground">
                    {c.has_shared_verified_guardian ? "Verified shared guardian on file" : "Manual review linkage"}
                  </p>
                </div>
                <Button type="button" size="sm" variant="outline" onClick={() => linkSibling(c.id)}>
                  <Link2 className="mr-1 size-3.5" aria-hidden="true" /> Link Sibling
                </Button>
              </div>
            ))}
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}
