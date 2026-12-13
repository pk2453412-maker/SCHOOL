"use client";

import { useState } from "react";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, InlineAlert, Input, Label, NativeSelect, Textarea } from "@arclivo/ui";

export interface CandidateRow {
  id: string;
  candidate_code: string;
  full_name: string;
  email: string;
  phone: string;
  stage: string;
  position_title?: string | null;
  converted_employee_id?: string | null;
}

const KANBAN_STAGES = [
  "APPLIED",
  "UNDER_REVIEW",
  "SHORTLISTED",
  "INTERVIEW_SCHEDULED",
  "SELECTED",
  "OFFER_SENT",
  "OFFER_ACCEPTED",
  "HIRED",
] as const;

export function RecruitmentBoard({
  candidates,
  overview,
  branches,
}: {
  candidates: CandidateRow[];
  overview: {
    requisitionsCount: number;
    openJobPositions: number;
    careerApplicationsTotal: number;
    totalCandidates: number;
    scheduledInterviews: number;
    offersIssuedOrAccepted: number;
  };
  branches: Array<{ id: string; name: string }>;
}) {
  const [viewMode, setViewMode] = useState<"kanban" | "table">("kanban");
  const [list, setList] = useState(candidates);
  const [notice, setNotice] = useState<string | null>(null);
  const [selectedCandidate, setSelectedCandidate] = useState<CandidateRow | null>(null);

  const syncCareers = async () => {
    setNotice(null);
    const res = await fetch("/api/v1/school/hr/recruitment/dashboard", { method: "POST" });
    const json = await res.json();
    if (!res.ok) {
      setNotice(json.error?.message ?? "Sync failed.");
      return;
    }
    setNotice(`Synced ${json.data?.importedFromCareerApplications ?? 0} career website applications into recruitment pipeline.`);
  };

  const transitionStage = async (candidateId: string, nextStage: string) => {
    setNotice(null);
    const res = await fetch(`/api/v1/school/hr/recruitment/candidates/${candidateId}/stage`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ stage: nextStage }),
    });
    const json = await res.json();
    if (!res.ok) {
      setNotice(json.error?.message ?? "Stage transition failed.");
      return;
    }
    setList((prev) => prev.map((c) => (c.id === candidateId ? { ...c, stage: nextStage } : c)));
    setNotice(`Updated candidate stage to ${nextStage}.`);
  };

  const convertToEmployee = async (cand: CandidateRow) => {
    setNotice(null);
    const branchId = branches[0]?.id;
    if (!branchId) {
      setNotice("No authorized school branch available.");
      return;
    }
    const res = await fetch(`/api/v1/school/hr/recruitment/candidates/${cand.id}/convert`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        branchId,
        categoryKey: "TEACHING",
        employmentType: "PERMANENT",
        joiningDate: new Date().toISOString().slice(0, 10),
        confirmDuplicateOverride: false,
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      setNotice(json.error?.message ?? "Candidate conversion failed.");
      return;
    }
    setList((prev) =>
      prev.map((c) =>
        c.id === cand.id ? { ...c, stage: "HIRED", converted_employee_id: json.data?.employeeId } : c,
      ),
    );
    setNotice(`Converted ${cand.full_name} into Employee ${json.data?.employeeCode} with active onboarding checklist.`);
  };

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-6 text-xs">
        <Card><CardContent className="pt-4"><p className="text-muted-foreground">Requisitions</p><p className="text-xl font-bold">{overview.requisitionsCount}</p></CardContent></Card>
        <Card><CardContent className="pt-4"><p className="text-muted-foreground">Open Jobs</p><p className="text-xl font-bold">{overview.openJobPositions}</p></CardContent></Card>
        <Card><CardContent className="pt-4"><p className="text-muted-foreground">Career Apps</p><p className="text-xl font-bold">{overview.careerApplicationsTotal}</p></CardContent></Card>
        <Card><CardContent className="pt-4"><p className="text-muted-foreground">Candidates</p><p className="text-xl font-bold">{list.length}</p></CardContent></Card>
        <Card><CardContent className="pt-4"><p className="text-muted-foreground">Interviews</p><p className="text-xl font-bold">{overview.scheduledInterviews}</p></CardContent></Card>
        <Card><CardContent className="pt-4"><p className="text-muted-foreground">Offers</p><p className="text-xl font-bold">{overview.offersIssuedOrAccepted}</p></CardContent></Card>
      </div>

      {notice ? <InlineAlert message={notice} /> : null}

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex gap-2">
          <Button variant={viewMode === "kanban" ? "default" : "outline"} size="sm" onClick={() => setViewMode("kanban")}>
            Kanban board
          </Button>
          <Button variant={viewMode === "table" ? "default" : "outline"} size="sm" onClick={() => setViewMode("table")}>
            Table view
          </Button>
        </div>
        <Button variant="outline" size="sm" onClick={syncCareers}>
          Sync website career applications
        </Button>
      </div>

      {viewMode === "kanban" ? (
        <div className="grid gap-3 md:grid-cols-4">
          {KANBAN_STAGES.map((stage) => {
            const col = list.filter((c) => c.stage === stage);
            return (
              <div key={stage} className="rounded-lg border border-border bg-muted/30 p-3 text-xs">
                <div className="mb-2 flex items-center justify-between">
                  <span className="font-semibold">{stage.replace(/_/g, " ")}</span>
                  <Badge variant="outline">{col.length}</Badge>
                </div>
                <div className="space-y-2">
                  {col.map((cand) => (
                    <div key={cand.id} className="rounded-md border border-border bg-card p-2.5 shadow-xs">
                      <button type="button" onClick={() => setSelectedCandidate(cand)} className="text-left font-medium hover:text-indigo-600">
                        {cand.full_name}
                      </button>
                      <p className="text-[11px] text-muted-foreground">{cand.candidate_code} · {cand.position_title ?? "General"}</p>
                      <div className="mt-2 flex flex-wrap gap-1">
                        {cand.stage === "APPLIED" ? (
                          <Button variant="outline" size="sm" onClick={() => transitionStage(cand.id, "SHORTLISTED")}>Shortlist</Button>
                        ) : null}
                        {(cand.stage === "SELECTED" || cand.stage === "OFFER_ACCEPTED") && !cand.converted_employee_id ? (
                          <Button size="sm" onClick={() => convertToEmployee(cand)}>Convert to employee</Button>
                        ) : null}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <Card>
          <CardContent className="overflow-x-auto pt-4 text-xs">
            <table className="w-full text-left">
              <thead>
                <tr className="border-b border-border text-muted-foreground">
                  <th className="py-2">Code</th>
                  <th className="py-2">Candidate</th>
                  <th className="py-2">Position</th>
                  <th className="py-2">Stage</th>
                  <th className="py-2">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {list.map((c) => (
                  <tr key={c.id}>
                    <td className="py-2 font-mono">{c.candidate_code}</td>
                    <td className="py-2 font-medium">{c.full_name}</td>
                    <td className="py-2">{c.position_title ?? "General"}</td>
                    <td className="py-2"><Badge variant="outline">{c.stage}</Badge></td>
                    <td className="py-2 flex gap-1.5">
                      <Button variant="outline" size="sm" onClick={() => setSelectedCandidate(c)}>Inspect</Button>
                      {(c.stage === "SELECTED" || c.stage === "OFFER_ACCEPTED") && !c.converted_employee_id ? (
                        <Button size="sm" onClick={() => convertToEmployee(c)}>Convert</Button>
                      ) : null}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </CardContent>
        </Card>
      )}

      {selectedCandidate ? <CandidateProfile candidate={selectedCandidate} /> : null}
    </div>
  );
}

export function CandidateProfile({ candidate }: { candidate: CandidateRow }) {
  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-sm font-semibold">Candidate Profile: {candidate.full_name}</CardTitle>
      </CardHeader>
      <CardContent className="grid gap-3 text-xs sm:grid-cols-3">
        <div><span className="text-muted-foreground">Code:</span> {candidate.candidate_code}</div>
        <div><span className="text-muted-foreground">Email:</span> {candidate.email}</div>
        <div><span className="text-muted-foreground">Stage:</span> <Badge variant="outline">{candidate.stage}</Badge></div>
      </CardContent>
    </Card>
  );
}

export function InterviewScheduler({ candidateId, onScheduled }: { candidateId: string; onScheduled?: () => void }) {
  const [roundName, setRoundName] = useState("Technical & Demo Round");
  const [scheduledAt, setScheduledAt] = useState("2027-01-15T10:00:00Z");
  const [interviewType, setInterviewType] = useState("DEMO_CLASS");
  const [msg, setMsg] = useState<string | null>(null);

  const schedule = async () => {
    setMsg(null);
    const res = await fetch(`/api/v1/school/hr/recruitment/candidates/${candidateId}/interviews`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        roundName,
        scheduledAt,
        interviewType,
        interviewerUserIds: [crypto.randomUUID()],
        evaluationCriteria: ["Subject mastery", "Classroom presence"],
      }),
    });
    const json = await res.json();
    setMsg(res.ok ? "Interview scheduled." : (json.error?.message ?? "Failed to schedule."));
    if (res.ok) onScheduled?.();
  };

  return (
    <Card>
      <CardHeader className="pb-2"><CardTitle className="text-sm">Interview Scheduler</CardTitle></CardHeader>
      <CardContent className="space-y-3 text-xs">
        {msg ? <InlineAlert message={msg} /> : null}
        <div className="grid gap-2 sm:grid-cols-3">
          <div><Label>Round Name</Label><Input value={roundName} onChange={(e) => setRoundName(e.target.value)} /></div>
          <div><Label>ISO Timestamp</Label><Input value={scheduledAt} onChange={(e) => setScheduledAt(e.target.value)} /></div>
          <div>
            <Label>Format</Label>
            <NativeSelect value={interviewType} onChange={(e) => setInterviewType(e.target.value)}>
              <option value="IN_PERSON">In Person</option>
              <option value="DEMO_CLASS">Demo Class</option>
              <option value="VIDEO">Video Call</option>
              <option value="PANEL">Panel</option>
            </NativeSelect>
          </div>
        </div>
        <Button size="sm" onClick={schedule}>Schedule Interview</Button>
      </CardContent>
    </Card>
  );
}

export function InterviewFeedbackForm({ candidateId, interviewId }: { candidateId: string; interviewId: string }) {
  const [rating, setRating] = useState("4");
  const [recommendation, setRecommendation] = useState("HIRE");
  const [privateNotes, setPrivateNotes] = useState("");
  const [msg, setMsg] = useState<string | null>(null);

  const submit = async () => {
    const res = await fetch(`/api/v1/school/hr/recruitment/candidates/${candidateId}/interviews?interviewId=${interviewId}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ rating: Number(rating), recommendation, privateNotes }),
    });
    const json = await res.json();
    setMsg(res.ok ? "Private evaluation recorded. Hiring decisions remain manual and human-reviewed." : (json.error?.message ?? "Failed."));
  };

  return (
    <Card>
      <CardHeader className="pb-2"><CardTitle className="text-sm">Private Interview Evaluation</CardTitle></CardHeader>
      <CardContent className="space-y-3 text-xs">
        {msg ? <InlineAlert message={msg} /> : null}
        <div className="grid gap-2 sm:grid-cols-2">
          <div>
            <Label>Rating (1-5)</Label>
            <NativeSelect value={rating} onChange={(e) => setRating(e.target.value)}>
              {[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{n} / 5</option>)}
            </NativeSelect>
          </div>
          <div>
            <Label>Recommendation</Label>
            <NativeSelect value={recommendation} onChange={(e) => setRecommendation(e.target.value)}>
              <option value="STRONG_HIRE">Strong Hire</option>
              <option value="HIRE">Hire</option>
              <option value="HOLD">Hold</option>
              <option value="DO_NOT_HIRE">Do Not Hire</option>
            </NativeSelect>
          </div>
        </div>
        <div>
          <Label>Confidential Notes</Label>
          <Textarea value={privateNotes} onChange={(e) => setPrivateNotes(e.target.value)} rows={3} />
        </div>
        <Button size="sm" disabled={privateNotes.length < 5} onClick={submit}>Submit Private Feedback</Button>
      </CardContent>
    </Card>
  );
}

export function OfferLetterPreview({
  offer,
}: {
  offer: {
    offerNumber: string;
    candidateName: string;
    positionTitle: string;
    schoolName: string;
    proposedJoiningDate: string;
    validUntilDate: string;
    annualGrossMinor: string;
    currency: string;
    status: string;
    pdfFileAssetId?: string | null;
  };
}) {
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between pb-2">
        <CardTitle className="text-sm">Offer Letter Preview · {offer.offerNumber}</CardTitle>
        <Badge variant="outline">{offer.status}</Badge>
      </CardHeader>
      <CardContent className="space-y-2 text-xs">
        <p className="font-semibold">{offer.schoolName}</p>
        <p>Candidate: {offer.candidateName} · Role: {offer.positionTitle}</p>
        <p>Joining: {offer.proposedJoiningDate} · Valid Until: {offer.validUntilDate}</p>
        <p>Annual Configured Gross: {offer.currency} {offer.annualGrossMinor} minor units</p>
        {offer.pdfFileAssetId ? (
          <a href={`/api/v1/school/hr/files/${offer.pdfFileAssetId}`} className="inline-block font-medium text-indigo-600 hover:underline">
            Download Offer PDF
          </a>
        ) : null}
      </CardContent>
    </Card>
  );
}
