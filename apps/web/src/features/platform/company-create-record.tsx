"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent, type ReactNode } from "react";
import { Button, Input, NativeSelect } from "@arclivo/ui";

type SchoolOption = { id: string; name: string; code: string };
type TicketCategory = { id: string; name: string };

export function CompanyCreateRecord({ kind, schools, branchBack, categories = [], initialSchoolId = "" }: {
  kind: "branch" | "ticket" | "article"; schools: SchoolOption[]; branchBack?: string; categories?: TicketCategory[]; initialSchoolId?: string;
}) {
  const router = useRouter();
  const idempotencyKey = useRef("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const fields = Object.fromEntries([...new FormData(event.currentTarget)].filter((entry) => entry[1] !== ""));
    const endpoint = {
      branch: "/api/v1/platform/company/branches", ticket: "/api/v1/platform/support/tickets", article: "/api/v1/platform/support/knowledge-base",
    }[kind];
    if (kind === "ticket" && !idempotencyKey.current) idempotencyKey.current = window.crypto.randomUUID();
    setError("");
    setPending(true);
    try {
      const response = await fetch(endpoint, { method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify(kind === "ticket" ? { ...fields, idempotencyKey: idempotencyKey.current } : fields),
      });
      const result = await response.json().catch(() => null);
      if (!response.ok) {
        setError(result?.error?.message ?? "Unable to save the record.");
        return;
      }
      const destination = {
        branch: branchBack && (!initialSchoolId || initialSchoolId === fields.schoolId) ? branchBack :
          "/admin/branches?schoolId=" + encodeURIComponent(String(fields.schoolId)),
        ticket: "/admin/support/tickets/" + encodeURIComponent(String(result?.data?.id)),
        article: "/admin/support/knowledge-base",
      }[kind];
      router.push(destination);
      router.refresh();
    } catch {
      setError("The service is unavailable. Please try again.");
    } finally {
      setPending(false);
    }
  }

  const label = (title: string, field: ReactNode) => <label className="grid gap-2 text-sm font-medium">{title}{field}</label>;
  const content = (name: string, min: number, max: number) => <textarea name={name} minLength={min} maxLength={max} required
    className="min-h-28 rounded-md border border-border bg-background px-3 py-2 text-sm" />;
  return <form className="grid gap-4" onSubmit={submit}>
    {kind !== "article" && label("School", <NativeSelect required name="schoolId" defaultValue={initialSchoolId}>
      <option value="">Select a school</option>{schools.map((school) => <option key={school.id} value={school.id}>{school.name} · {school.code}</option>)}
    </NativeSelect>)}
    {kind === "branch" && <>
      {label("Branch name", <Input name="name" minLength={2} maxLength={200} required />)}
      {label("Branch code", <Input name="code" pattern="[A-Za-z0-9][A-Za-z0-9_\-]{1,31}" maxLength={32} required />)}
      {label("Branch email", <Input name="email" type="email" maxLength={254} />)}
      {label("Phone", <Input name="phone" type="tel" maxLength={40} />)}
      {label("Street address", <Input name="addressLine1" maxLength={200} />)}
      {label("City", <Input name="city" maxLength={120} />)}
      {label("State or province", <Input name="stateProvince" maxLength={120} />)}
    </>}
    {kind === "ticket" && <>
      {label("Category", <NativeSelect required name="categoryId" defaultValue=""><option value="">Select a category</option>
        {categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
      </NativeSelect>)}
      {label("Priority", <NativeSelect name="priority" defaultValue="MEDIUM">{["LOW", "MEDIUM", "HIGH", "URGENT", "CRITICAL"].map((value) => <option key={value}>{value}</option>)}</NativeSelect>)}
      {label("Subject", <Input name="subject" minLength={3} maxLength={200} required />)}
      {label("Description", content("description", 10, 20000))}
    </>}
    {kind === "article" && <>
      {label("Title", <Input name="title" minLength={3} maxLength={200} required />)}
      {label("URL slug", <Input name="slug" pattern="[a-z0-9]+(-[a-z0-9]+)*" minLength={3} maxLength={200} required />)}
      {label("Category key", <Input name="categoryKey" maxLength={80} required />)}
      {label("Audience", <NativeSelect name="audience"><option value="PUBLIC">Public</option><option value="SCHOOL">School</option><option value="EMPLOYEE">Employee</option></NativeSelect>)}
      {label("Status", <NativeSelect name="status"><option value="DRAFT">Draft</option><option value="IN_REVIEW">In review</option><option value="PUBLISHED">Published</option></NativeSelect>)}
      {label("Summary", content("summary", 3, 500))}
      {label("Article content", content("content", 10, 100000))}
    </>}
    {error && <p className="text-sm text-destructive" role="alert">{error}</p>}
    <Button type="submit" loading={pending} disabled={kind === "ticket" && !categories.length}>Save</Button>
  </form>;
}
