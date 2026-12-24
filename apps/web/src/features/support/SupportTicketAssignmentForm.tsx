"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Button, Input, Label, NativeSelect } from "@arclivo/ui";

interface AssigneeOption { id: string; label: string }
interface TeamOption { id: string; name: string }

export function SupportTicketAssignmentForm({
  endpoint,
  members,
  teams,
  assignedMembershipId,
  assignedTeamId,
}: {
  endpoint: string;
  members: AssigneeOption[];
  teams: TeamOption[];
  assignedMembershipId: string | null;
  assignedTeamId: string | null;
}) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState("");
  const [failed, setFailed] = useState(false);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    setPending(true);
    setMessage("");
    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          platformMembershipId: data.get("platformMembershipId"),
          teamId: data.get("teamId") || undefined,
          reason: data.get("reason"),
        }),
      });
      const result = await response.json().catch(() => null);
      setFailed(!response.ok);
      setMessage(response.ok ? "Ticket assignment saved." : result?.error?.message ?? "Unable to assign this ticket.");
      if (response.ok) router.refresh();
    } catch {
      setFailed(true);
      setMessage("The support service is unavailable. Please try again.");
    } finally {
      setPending(false);
    }
  }

  return <form className="grid gap-3 rounded-lg border p-3 sm:grid-cols-2" onSubmit={save}>
    <Label>Admin assignee
      <NativeSelect name="platformMembershipId" required defaultValue={assignedMembershipId ?? ""}>
        <option value="" disabled>Select a support account</option>
        {members.map((member) => <option key={member.id} value={member.id}>{member.label}</option>)}
      </NativeSelect>
    </Label>
    <Label>Support team (optional)
      <NativeSelect name="teamId" defaultValue={assignedTeamId ?? ""}>
        <option value="">No team</option>{teams.map((team) => <option key={team.id} value={team.id}>{team.name}</option>)}
      </NativeSelect>
    </Label>
    <Label className="sm:col-span-2">Assignment reason<Input name="reason" required minLength={3} maxLength={500} /></Label>
    {message ? <p role={failed ? "alert" : "status"} className={`text-sm sm:col-span-2 ${failed ? "text-destructive" : "text-emerald-700 dark:text-emerald-300"}`}>{message}</p> : null}
    <div className="sm:col-span-2"><Button type="submit" loading={pending} disabled={members.length === 0}>Assign ticket</Button></div>
  </form>;
}
