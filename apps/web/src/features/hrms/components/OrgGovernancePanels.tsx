"use client";

import { useState } from "react";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, InlineAlert, Input, Label } from "@arclivo/ui";

export function DepartmentManager({
  departments,
  onCreated,
}: {
  departments: Array<{ id: string; code: string; name: string; employee_count?: number; is_active: boolean }>;
  onCreated?: () => void;
}) {
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [msg, setMsg] = useState<string | null>(null);

  const handleCreate = async () => {
    setMsg(null);
    const res = await fetch("/api/v1/school/departments", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code, name, isActive: true }),
    });
    const json = await res.json();
    if (!res.ok) {
      setMsg(json.error?.message ?? "Failed to create department.");
      return;
    }
    setCode("");
    setName("");
    setMsg("Department saved.");
    onCreated?.();
  };

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-base font-semibold">Department Manager</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4 text-xs">
        {msg ? <InlineAlert message={msg} /> : null}
        <div className="grid gap-2 sm:grid-cols-3">
          <div>
            <Label htmlFor="dept-code">Code</Label>
            <Input id="dept-code" value={code} onChange={(e) => setCode(e.target.value)} placeholder="PHYS" />
          </div>
          <div>
            <Label htmlFor="dept-name">Department Name</Label>
            <Input id="dept-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Physics" />
          </div>
          <div className="flex items-end">
            <Button size="sm" disabled={!code || !name} onClick={handleCreate}>Add department</Button>
          </div>
        </div>
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {departments.map((d) => (
            <div key={d.id} className="flex items-center justify-between rounded-md border border-border p-2.5">
              <div>
                <p className="font-medium">{d.name}</p>
                <p className="text-[11px] text-muted-foreground">{d.code}</p>
              </div>
              <Badge variant="outline">{d.employee_count ?? 0} staff</Badge>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

export function DesignationManager({
  designations,
  onCreated,
}: {
  designations: Array<{ id: string; code: string; name: string; hierarchy_level: number; is_teaching_role: boolean }>;
  onCreated?: () => void;
}) {
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [msg, setMsg] = useState<string | null>(null);

  const handleCreate = async () => {
    setMsg(null);
    const res = await fetch("/api/v1/school/designations", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code, name, hierarchyLevel: 5, isTeachingRole: false, isActive: true }),
    });
    const json = await res.json();
    if (!res.ok) {
      setMsg(json.error?.message ?? "Failed to create designation.");
      return;
    }
    setCode("");
    setName("");
    setMsg("Designation added. Note: Designations do not grant system RBAC permissions automatically.");
    onCreated?.();
  };

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-base font-semibold">Designation Manager</CardTitle>
        <p className="text-xs text-muted-foreground">
          Job titles are organizational labels only; system privileges must still be granted explicitly in RBAC roles.
        </p>
      </CardHeader>
      <CardContent className="space-y-4 text-xs">
        {msg ? <InlineAlert message={msg} /> : null}
        <div className="grid gap-2 sm:grid-cols-3">
          <div>
            <Label htmlFor="desig-code">Code</Label>
            <Input id="desig-code" value={code} onChange={(e) => setCode(e.target.value)} placeholder="LAB_SUP" />
          </div>
          <div>
            <Label htmlFor="desig-name">Title</Label>
            <Input id="desig-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Lab Supervisor" />
          </div>
          <div className="flex items-end">
            <Button size="sm" disabled={!code || !name} onClick={handleCreate}>Add designation</Button>
          </div>
        </div>
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {designations.map((g) => (
            <div key={g.id} className="flex items-center justify-between rounded-md border border-border p-2.5">
              <div>
                <p className="font-medium">{g.name}</p>
                <p className="text-[11px] text-muted-foreground">{g.code} · L{g.hierarchy_level}</p>
              </div>
              {g.is_teaching_role ? <Badge variant="secondary">Teaching</Badge> : null}
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

export function OrganizationChart({
  nodes,
  reportingEdges,
}: {
  nodes: Array<{ id: string; employee_code: string; display_name: string; designation_name: string | null; department_name: string | null }>;
  reportingEdges: Array<{ employee_id: string; manager_employee_id: string; reporting_role: string }>;
}) {
  const managerByEmp = new Map(reportingEdges.map((e) => [e.employee_id, e.manager_employee_id]));
  const nodeById = new Map(nodes.map((n) => [n.id, n]));

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-base font-semibold">Organization Reporting Chart</CardTitle>
        <p className="text-xs text-muted-foreground">Excludes compensation, bank accounts, and confidential personnel notes.</p>
      </CardHeader>
      <CardContent className="grid gap-2.5 text-xs sm:grid-cols-2 lg:grid-cols-3">
        {nodes.map((node) => {
          const mgrId = managerByEmp.get(node.id);
          const mgr = mgrId ? nodeById.get(mgrId) : null;
          return (
            <div key={node.id} className="rounded-md border border-border p-3">
              <p className="font-semibold text-foreground">{node.display_name}</p>
              <p className="text-muted-foreground">{node.designation_name ?? "Staff"} · {node.department_name ?? "School"}</p>
              <p className="mt-1 text-[11px] text-indigo-600">
                Reports to: {mgr ? `${mgr.display_name} (${mgr.employee_code})` : "Top-level / School Head"}
              </p>
            </div>
          );
        })}
      </CardContent>
    </Card>
  );
}
