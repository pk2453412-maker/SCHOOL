"use client";

import { useState } from "react";
import { Button, Card, CardContent, CardHeader, CardTitle, InlineAlert, Input, Label, NativeSelect, Textarea } from "@arclivo/ui";

const WIZARD_STEPS = [
  "1. Employment Info",
  "2. Personal Info",
  "3. Address & Emergency",
  "4. Qualifications",
  "5. Previous Employment",
  "6. Employment Documents",
  "7. Compensation",
  "8. ERP Account",
  "9. Review & Confirm",
] as const;

export function EmployeeRegistrationWizard({
  branches,
  departments,
  designations,
  categories,
  canManageCompensation,
  canManageAccounts,
  onCreated,
}: {
  branches: Array<{ id: string; name: string }>;
  departments: Array<{ id: string; name: string }>;
  designations: Array<{ id: string; name: string }>;
  categories: Array<{ key: string; name: string }>;
  canManageCompensation: boolean;
  canManageAccounts: boolean;
  onCreated?: (res: { id: string; employeeCode: string; displayName: string }) => void;
}) {
  const [step, setStep] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [duplicateMatches, setDuplicateMatches] = useState<Array<{ employeeCode: string; displayName: string; matchedSignals: string[] }>>([]);
  const [confirmDuplicateOverride, setConfirmDuplicateOverride] = useState(false);

  const [form, setForm] = useState({
    categoryKey: "TEACHING",
    employmentType: "PERMANENT",
    joiningDate: new Date().toISOString().slice(0, 10),
    branchId: branches[0]?.id ?? "",
    departmentId: departments[0]?.id ?? "",
    designationId: designations[0]?.id ?? "",
    firstName: "",
    middleName: "",
    lastName: "",
    dateOfBirth: "",
    gender: "UNSPECIFIED",
    officialEmail: "",
    personalPhone: "",
    line1: "",
    city: "",
    stateProvince: "",
    postalCode: "",
    emergencyName: "",
    emergencyRelationship: "Spouse",
    emergencyPhone: "",
    qualification: "",
    institution: "",
    completionYear: "2020",
    prevOrg: "",
    prevDesig: "",
    prevStartDate: "",
    highestQualification: "",
    subjectList: "",
    basicMinor: "",
    hraMinor: "",
    currency: "INR",
    inviteErp: false,
    inviteRoleKey: "TEACHER",
    initialStatus: "ACTIVE",
  });

  const setField = (k: keyof typeof form, v: string | boolean) =>
    setForm((prev) => ({ ...prev, [k]: v }));

  const handleSubmit = async () => {
    setErrorMsg(null);
    setSubmitting(true);
    try {
      const payload: Record<string, unknown> = {
        categoryKey: form.categoryKey,
        employmentType: form.employmentType,
        joiningDate: form.joiningDate,
        branchId: form.branchId,
        departmentId: form.departmentId || null,
        designationId: form.designationId || null,
        firstName: form.firstName,
        middleName: form.middleName || null,
        lastName: form.lastName,
        dateOfBirth: form.dateOfBirth || null,
        gender: form.gender,
        officialEmail: form.officialEmail || null,
        personalPhone: form.personalPhone || null,
        addresses: form.line1
          ? [{
              addressType: "RESIDENTIAL",
              line1: form.line1,
              city: form.city || "City",
              stateProvince: form.stateProvince || "State",
              postalCode: form.postalCode || "000000",
              countryCode: "IN",
            }]
          : [],
        emergencyContacts: form.emergencyName && form.emergencyPhone
          ? [{ contactName: form.emergencyName, relationship: form.emergencyRelationship, phone: form.emergencyPhone, priority: 1 }]
          : [],
        qualifications: form.qualification && form.institution
          ? [{ qualification: form.qualification, institution: form.institution, completionYear: Number(form.completionYear) || 2020 }]
          : [],
        experiences: form.prevOrg && form.prevDesig && form.prevStartDate
          ? [{ organizationName: form.prevOrg, designation: form.prevDesig, startDate: form.prevStartDate }]
          : [],
        initialStatus: form.initialStatus,
        confirmDuplicateOverride,
      };

      if (form.categoryKey === "TEACHING") {
        payload.teacherProfile = {
          subjectExpertise: form.subjectList.split(",").map((s) => s.trim()).filter(Boolean),
          highestQualification: form.highestQualification || form.qualification || null,
        };
      }

      if (canManageCompensation && form.basicMinor && /^\d+$/.test(form.basicMinor)) {
        const components = [
          { key: "BASIC", label: "Basic Salary", kind: "EARNING", amountMinor: form.basicMinor },
        ];
        if (form.hraMinor && /^\d+$/.test(form.hraMinor)) {
          components.push({ key: "HRA", label: "House Rent Allowance", kind: "EARNING", amountMinor: form.hraMinor });
        }
        payload.initialCompensation = {
          effectiveFrom: form.joiningDate,
          paymentFrequency: "MONTHLY",
          currency: form.currency,
          components,
          revisionReason: "Initial offer salary structure",
        };
      }

      if (canManageAccounts && form.inviteErp) {
        payload.erpAccountInvite = {
          invite: true,
          roleKey: form.inviteRoleKey,
          branchIds: form.branchId ? [form.branchId] : [],
        };
      }

      const res = await fetch("/api/v1/school/employees", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) {
        if (json.error?.code === "DUPLICATE_EMPLOYEE_WARNING" && Array.isArray(json.error?.details?.duplicates)) {
          setDuplicateMatches(json.error.details.duplicates);
        }
        setErrorMsg(json.error?.message ?? "Could not register employee.");
        return;
      }
      onCreated?.(json.data);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Card>
      <CardHeader className="border-b border-border pb-4">
        <CardTitle className="text-base font-semibold">Employee &amp; Teacher Registration Wizard</CardTitle>
        <div className="mt-2 flex flex-wrap gap-1.5" role="tablist" aria-label="Registration steps">
          {WIZARD_STEPS.map((label, idx) => (
            <button
              key={label}
              type="button"
              role="tab"
              aria-selected={step === idx}
              onClick={() => setStep(idx)}
              className={`rounded-md px-2.5 py-1 text-xs font-medium ${
                step === idx ? "bg-indigo-600 text-white" : "bg-muted text-muted-foreground hover:text-foreground"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </CardHeader>
      <CardContent className="space-y-4 pt-4 text-xs">
        {errorMsg ? <InlineAlert variant="destructive" message={errorMsg} /> : null}

        {step === 0 ? (
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <Label htmlFor="wiz-cat">Employee Category</Label>
              <NativeSelect id="wiz-cat" value={form.categoryKey} onChange={(e) => setField("categoryKey", e.target.value)}>
                {categories.map((c) => <option key={c.key} value={c.key}>{c.name}</option>)}
              </NativeSelect>
            </div>
            <div>
              <Label htmlFor="wiz-type">Employment Type</Label>
              <NativeSelect id="wiz-type" value={form.employmentType} onChange={(e) => setField("employmentType", e.target.value)}>
                <option value="PERMANENT">Permanent</option>
                <option value="PROBATION">Probation</option>
                <option value="CONTRACTUAL">Contractual</option>
                <option value="PART_TIME">Part-time</option>
                <option value="VISITING">Visiting Faculty</option>
              </NativeSelect>
            </div>
            <div>
              <Label htmlFor="wiz-branch">Assigned Branch</Label>
              <NativeSelect id="wiz-branch" value={form.branchId} onChange={(e) => setField("branchId", e.target.value)}>
                {branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
              </NativeSelect>
            </div>
            <div>
              <Label htmlFor="wiz-join">Joining Date</Label>
              <Input id="wiz-join" type="date" value={form.joiningDate} onChange={(e) => setField("joiningDate", e.target.value)} />
            </div>
            <div>
              <Label htmlFor="wiz-dept">Department</Label>
              <NativeSelect id="wiz-dept" value={form.departmentId} onChange={(e) => setField("departmentId", e.target.value)}>
                <option value="">Unassigned</option>
                {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
              </NativeSelect>
            </div>
            <div>
              <Label htmlFor="wiz-desig">Designation</Label>
              <NativeSelect id="wiz-desig" value={form.designationId} onChange={(e) => setField("designationId", e.target.value)}>
                <option value="">Unassigned</option>
                {designations.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
              </NativeSelect>
            </div>
          </div>
        ) : null}

        {step === 1 ? (
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <Label htmlFor="wiz-first">First Name *</Label>
              <Input id="wiz-first" value={form.firstName} onChange={(e) => setField("firstName", e.target.value)} />
            </div>
            <div>
              <Label htmlFor="wiz-last">Last Name *</Label>
              <Input id="wiz-last" value={form.lastName} onChange={(e) => setField("lastName", e.target.value)} />
            </div>
            <div>
              <Label htmlFor="wiz-email">Official Email</Label>
              <Input id="wiz-email" type="email" value={form.officialEmail} onChange={(e) => setField("officialEmail", e.target.value)} />
            </div>
            <div>
              <Label htmlFor="wiz-phone">Contact Phone</Label>
              <Input id="wiz-phone" value={form.personalPhone} onChange={(e) => setField("personalPhone", e.target.value)} />
            </div>
            <div>
              <Label htmlFor="wiz-dob">Date of Birth</Label>
              <Input id="wiz-dob" type="date" value={form.dateOfBirth} onChange={(e) => setField("dateOfBirth", e.target.value)} />
            </div>
            <div>
              <Label htmlFor="wiz-subjects">Teaching Subjects (comma-separated)</Label>
              <Input id="wiz-subjects" value={form.subjectList} onChange={(e) => setField("subjectList", e.target.value)} placeholder="Mathematics, Physics" />
            </div>
          </div>
        ) : null}

        {step === 2 ? (
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <Label htmlFor="wiz-line1">Residential Address</Label>
              <Input id="wiz-line1" value={form.line1} onChange={(e) => setField("line1", e.target.value)} />
            </div>
            <div>
              <Label htmlFor="wiz-city">City</Label>
              <Input id="wiz-city" value={form.city} onChange={(e) => setField("city", e.target.value)} />
            </div>
            <div>
              <Label htmlFor="wiz-postal">Postal Code</Label>
              <Input id="wiz-postal" value={form.postalCode} onChange={(e) => setField("postalCode", e.target.value)} />
            </div>
            <div>
              <Label htmlFor="wiz-ec-name">Emergency Contact Name</Label>
              <Input id="wiz-ec-name" value={form.emergencyName} onChange={(e) => setField("emergencyName", e.target.value)} />
            </div>
            <div>
              <Label htmlFor="wiz-ec-phone">Emergency Phone</Label>
              <Input id="wiz-ec-phone" value={form.emergencyPhone} onChange={(e) => setField("emergencyPhone", e.target.value)} />
            </div>
          </div>
        ) : null}

        {step === 3 ? (
          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <Label htmlFor="wiz-qual">Highest Qualification</Label>
              <Input id="wiz-qual" value={form.qualification} onChange={(e) => setField("qualification", e.target.value)} />
            </div>
            <div>
              <Label htmlFor="wiz-inst">Institution</Label>
              <Input id="wiz-inst" value={form.institution} onChange={(e) => setField("institution", e.target.value)} />
            </div>
            <div>
              <Label htmlFor="wiz-year">Completion Year</Label>
              <Input id="wiz-year" type="number" value={form.completionYear} onChange={(e) => setField("completionYear", e.target.value)} />
            </div>
          </div>
        ) : null}

        {step === 4 ? (
          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <Label htmlFor="wiz-prev-org">Previous Organization</Label>
              <Input id="wiz-prev-org" value={form.prevOrg} onChange={(e) => setField("prevOrg", e.target.value)} />
            </div>
            <div>
              <Label htmlFor="wiz-prev-desig">Previous Designation</Label>
              <Input id="wiz-prev-desig" value={form.prevDesig} onChange={(e) => setField("prevDesig", e.target.value)} />
            </div>
            <div>
              <Label htmlFor="wiz-prev-start">Start Date</Label>
              <Input id="wiz-prev-start" type="date" value={form.prevStartDate} onChange={(e) => setField("prevStartDate", e.target.value)} />
            </div>
          </div>
        ) : null}

        {step === 5 ? (
          <p className="rounded-md border border-border bg-muted/40 p-3 text-muted-foreground">
            Private employee portraits, qualification proofs, and signed contracts can be securely uploaded immediately after creation in the employee profile&apos;s Documents tab (signature-checked, private VPS storage).
          </p>
        ) : null}

        {step === 6 ? (
          canManageCompensation ? (
            <div className="grid gap-3 sm:grid-cols-3">
              <div>
                <Label htmlFor="wiz-basic">Monthly Basic (Minor Units)</Label>
                <Input id="wiz-basic" value={form.basicMinor} onChange={(e) => setField("basicMinor", e.target.value)} placeholder="5000000" />
              </div>
              <div>
                <Label htmlFor="wiz-hra">Monthly HRA (Minor Units)</Label>
                <Input id="wiz-hra" value={form.hraMinor} onChange={(e) => setField("hraMinor", e.target.value)} placeholder="2000000" />
              </div>
              <div>
                <Label htmlFor="wiz-curr">Currency</Label>
                <Input id="wiz-curr" value={form.currency} onChange={(e) => setField("currency", e.target.value)} />
              </div>
            </div>
          ) : (
            <InlineAlert message="Compensation configuration requires hr.compensation.manage permission." />
          )
        ) : null}

        {step === 7 ? (
          canManageAccounts ? (
            <div className="space-y-3">
              <label className="flex items-center gap-2">
                <input type="checkbox" checked={form.inviteErp} onChange={(e) => setField("inviteErp", e.target.checked)} />
                <span>Send secure ERP account invitation (designation alone never grants RBAC access)</span>
              </label>
              {form.inviteErp ? (
                <div>
                  <Label htmlFor="wiz-role">Authorized RBAC Role</Label>
                  <NativeSelect id="wiz-role" value={form.inviteRoleKey} onChange={(e) => setField("inviteRoleKey", e.target.value)}>
                    <option value="TEACHER">Teacher</option>
                    <option value="CLASS_TEACHER">Class Teacher</option>
                    <option value="PRINCIPAL">Principal</option>
                    <option value="BRANCH_ADMIN">Branch Admin</option>
                    <option value="HR_MANAGER">HR Manager</option>
                    <option value="ACCOUNTANT">Accountant</option>
                    <option value="RECEPTIONIST">Receptionist</option>
                  </NativeSelect>
                </div>
              ) : null}
            </div>
          ) : (
            <InlineAlert message="ERP account provisioning requires employees.manage_accounts permission." />
          )
        ) : null}

        {step === 8 ? (
          <div className="space-y-3">
            <div className="rounded-md border border-border p-3">
              <p className="font-semibold">{form.firstName} {form.lastName}</p>
              <p className="text-muted-foreground">Category: {form.categoryKey} · Type: {form.employmentType} · Joined: {form.joiningDate}</p>
            </div>
            {duplicateMatches.length > 0 ? (
              <div className="space-y-2 rounded-md border border-amber-300 bg-amber-50 p-3 dark:border-amber-900 dark:bg-amber-950/40">
                <p className="font-medium text-amber-800 dark:text-amber-300">Duplicate employee warning</p>
                {duplicateMatches.map((d) => (
                  <p key={d.employeeCode} className="text-[11px]">{d.employeeCode} — {d.displayName} ({d.matchedSignals.join(", ")})</p>
                ))}
                <label className="flex items-center gap-2">
                  <input type="checkbox" checked={confirmDuplicateOverride} onChange={(e) => setConfirmDuplicateOverride(e.target.checked)} />
                  <span>Confirm distinct employee record anyway</span>
                </label>
              </div>
            ) : null}
            <div>
              <Label htmlFor="wiz-init-status">Initial Lifecycle State</Label>
              <NativeSelect id="wiz-init-status" value={form.initialStatus} onChange={(e) => setField("initialStatus", e.target.value)}>
                <option value="ACTIVE">Active</option>
                <option value="ONBOARDING">Onboarding (creates checklist)</option>
                <option value="DRAFT">Draft</option>
              </NativeSelect>
            </div>
            <Textarea className="hidden" aria-hidden="true" readOnly value="" />
          </div>
        ) : null}

        <div className="flex items-center justify-between border-t border-border pt-3">
          <Button variant="outline" size="sm" disabled={step === 0} onClick={() => setStep((s) => Math.max(0, s - 1))}>
            Back
          </Button>
          {step < WIZARD_STEPS.length - 1 ? (
            <Button size="sm" onClick={() => setStep((s) => Math.min(WIZARD_STEPS.length - 1, s + 1))}>
              Next step
            </Button>
          ) : (
            <Button size="sm" disabled={submitting || !form.firstName || !form.lastName} onClick={handleSubmit}>
              {submitting ? "Saving..." : "Confirm Registration"}
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
