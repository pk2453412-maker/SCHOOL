"use client";

import { useState } from "react";
import Link from "next/link";
import { AlertTriangle, CheckCircle2, ChevronLeft, ChevronRight, ShieldAlert } from "lucide-react";
import {
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Checkbox,
  InlineAlert,
  Input,
  Label,
  NativeSelect,
  Textarea,
} from "@arclivo/ui";
import type { DuplicateStudentCandidate, StudentCapacitySnapshot } from "@arclivo/students";
import { StudentCapacityIndicator } from "./StudentCapacityIndicator";

const WIZARD_STEPS = [
  "Admission Info",
  "Student Info",
  "Guardian Info",
  "Address Info",
  "Previous Education",
  "Documents",
  "Enrollment",
  "Review & Confirm",
] as const;

export function StudentAdmissionWizard({
  branches,
  sessions,
  capacity,
  onSuccess,
}: {
  branches: Array<{ id: string; code: string; name: string; is_primary?: boolean }>;
  sessions: Array<{ id: string; code: string; name: string; is_current?: boolean; is_locked?: boolean }>;
  capacity: StudentCapacitySnapshot;
  onSuccess?: (result: { studentId: string; admissionNumber: string }) => void;
}) {
  const defaultBranch = branches.find((b) => b.is_primary)?.id ?? branches[0]?.id ?? "";
  const unlockedSessions = sessions.filter((s) => !s.is_locked);
  const defaultSession = unlockedSessions.find((s) => s.is_current)?.id ?? unlockedSessions[0]?.id ?? "";

  const [step, setStep] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [createdResult, setCreatedResult] = useState<{ studentId: string; admissionNumber: string } | null>(null);
  const [duplicates, setDuplicates] = useState<DuplicateStudentCandidate[]>([]);
  const [confirmDuplicateOverride, setConfirmDuplicateOverride] = useState(false);

  // Step 1: Admission Info
  const [admissionDate, setAdmissionDate] = useState(new Date().toISOString().slice(0, 10));
  const [branchId, setBranchId] = useState(defaultBranch);
  const [academicSessionId, setAcademicSessionId] = useState(defaultSession);
  const [intendedClass, setIntendedClass] = useState("Grade 1");
  const [intendedSection, setIntendedSection] = useState("A");
  const [admissionCategory, setAdmissionCategory] = useState("GENERAL");
  const [manualAdmissionNumber, setManualAdmissionNumber] = useState("");
  const [notes, setNotes] = useState("");

  // Step 2: Student Info
  const [firstName, setFirstName] = useState("");
  const [middleName, setMiddleName] = useState("");
  const [lastName, setLastName] = useState("");
  const [preferredName, setPreferredName] = useState("");
  const [dateOfBirth, setDateOfBirth] = useState("");
  const [gender, setGender] = useState("UNSPECIFIED");

  // Step 3: Guardian Info
  const [guardianName, setGuardianName] = useState("");
  const [guardianRel, setGuardianRel] = useState("PARENT");
  const [guardianPhone, setGuardianPhone] = useState("");
  const [guardianEmail, setGuardianEmail] = useState("");
  const [isPrimaryContact, setIsPrimaryContact] = useState(true);
  const [isAuthorizedPickup, setIsAuthorizedPickup] = useState(true);
  const [canViewFees, setCanViewFees] = useState(true);

  // Step 4: Address Info
  const [addressLine1, setAddressLine1] = useState("");
  const [city, setCity] = useState("");
  const [stateProvince, setStateProvince] = useState("");
  const [postalCode, setPostalCode] = useState("");

  // Step 5: Previous Education
  const [prevSchoolName, setPrevSchoolName] = useState("");
  const [prevClass, setPrevClass] = useState("");
  const [prevSession, setPrevSession] = useState("");

  // Step 6: Documents Checklist Notice
  const [requiredDocTitle, setRequiredDocTitle] = useState("Birth Certificate (to upload on profile)");

  // Step 7: Enrollment
  const [assignPlacementNow, setAssignPlacementNow] = useState(true);
  const [rollNumber, setRollNumber] = useState("");

  const runDuplicateProbe = async () => {
    if (!firstName.trim() || !lastName.trim()) return;
    try {
      const res = await fetch("/api/v1/school/students/metadata", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "CHECK_DUPLICATES",
          probe: {
            admissionNumber: manualAdmissionNumber || undefined,
            firstName: firstName.trim(),
            lastName: lastName.trim(),
            dateOfBirth: dateOfBirth || undefined,
            guardianPhones: guardianPhone ? [guardianPhone] : [],
          },
        }),
      });
      const json = (await res.json()) as { data?: { candidates?: DuplicateStudentCandidate[] } };
      if (json.data?.candidates) setDuplicates(json.data.candidates);
    } catch {
      // Non-fatal check before confirm; server re-enforces strictly on POST
    }
  };

  const handleSubmit = async () => {
    setErrorMsg(null);
    setSubmitting(true);
    try {
      const payload = {
        admission: {
          admissionDate,
          branchId,
          academicSessionId,
          intendedClass: intendedClass.trim(),
          intendedSection: intendedSection.trim() || null,
          admissionCategory,
          admissionSource: "WALK_IN",
          manualAdmissionNumber: manualAdmissionNumber.trim() || null,
          notes: notes.trim() || null,
        },
        student: {
          firstName: firstName.trim(),
          middleName: middleName.trim() || null,
          lastName: lastName.trim(),
          preferredName: preferredName.trim() || null,
          dateOfBirth: dateOfBirth || null,
          gender,
          languagesSpoken: [],
        },
        guardians: [
          {
            fullName: guardianName.trim(),
            relationshipType: guardianRel,
            phoneE164: guardianPhone.trim() || null,
            email: guardianEmail.trim() || null,
            preferredChannel: guardianEmail ? "EMAIL" : "PHONE",
            isPrimaryContact,
            isEmergencyContact: true,
            isAuthorizedPickup,
            canViewAcademic: true,
            canViewAttendance: true,
            canViewFees,
            canReceiveNotifications: true,
          },
        ],
        addresses: addressLine1.trim()
          ? [
              {
                addressType: "RESIDENTIAL",
                line1: addressLine1.trim(),
                city: city.trim() || "City",
                stateProvince: stateProvince.trim() || "State",
                postalCode: postalCode.trim() || "000000",
                countryCode: "US",
              },
            ]
          : [],
        previousEducation: prevSchoolName.trim()
          ? [
              {
                schoolName: prevSchoolName.trim(),
                previousClass: prevClass.trim() || intendedClass,
                academicSessionLabel: prevSession.trim() || "2025-2026",
              },
            ]
          : [],
        documents: [],
        enrollment: {
          assignPlacementNow,
          className: intendedClass.trim(),
          sectionName: intendedSection.trim() || null,
          rollNumber: rollNumber.trim() || null,
          autoAssignRollNumber: false,
        },
        confirmDuplicateOverride,
      };

      const res = await fetch("/api/v1/school/students", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = (await res.json()) as {
        data?: { studentId: string; admissionNumber: string };
        error?: { code: string; message: string };
      };
      if (!res.ok || !json.data) {
        setErrorMsg(json.error?.message ?? "Failed to create student admission.");
        return;
      }
      setCreatedResult(json.data);
      onSuccess?.(json.data);
    } catch {
      setErrorMsg("Network error submitting admission wizard.");
    } finally {
      setSubmitting(false);
    }
  };

  if (createdResult) {
    return (
      <Card className="border-emerald-200 dark:border-emerald-900">
        <CardContent className="space-y-3 p-6">
          <div className="flex items-center gap-2 text-emerald-700 dark:text-emerald-300">
            <CheckCircle2 className="size-5" aria-hidden="true" />
            <h3 className="text-base font-semibold">Student Admission Confirmed</h3>
          </div>
          <p className="text-sm text-foreground">
            Permanent Admission Number: <span className="font-mono font-semibold">{createdResult.admissionNumber}</span>
          </p>
          <p className="text-xs text-muted-foreground">
            Master identity, admission history, guardian linkage, and initial academic placement have been saved safely inside PostgreSQL.
          </p>
          <div className="flex gap-2 pt-2">
            <Button asChild size="sm">
              <Link href={`/portal/students/${createdResult.studentId}`}>Open Student Profile</Link>
            </Button>
            <Button asChild size="sm" variant="outline">
              <Link href="/portal/students">Back to Directory</Link>
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      <StudentCapacityIndicator capacity={capacity} />

      <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4 lg:grid-cols-8">
        {WIZARD_STEPS.map((label, idx) => (
          <button
            key={label}
            type="button"
            onClick={() => {
              setStep(idx);
              if (idx === 7) void runDuplicateProbe();
            }}
            className={`rounded-md border px-2 py-2 text-left text-[11px] transition-colors ${
              idx === step
                ? "border-primary bg-primary/10 font-semibold text-primary"
                : idx < step
                  ? "border-border bg-muted/40 text-foreground"
                  : "border-border bg-card text-muted-foreground"
            }`}
          >
            <span className="block tabular-nums text-[10px] opacity-75">Step {idx + 1}</span>
            <span className="truncate block">{label}</span>
          </button>
        ))}
      </div>

      {errorMsg ? <InlineAlert variant="error" title="Validation Error" message={errorMsg} /> : null}

      <Card>
        <CardHeader>
          <CardTitle className="text-base">
            Step {step + 1} of {WIZARD_STEPS.length}: {WIZARD_STEPS[step]}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {step === 0 ? (
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <Label htmlFor="wiz-adm-date">Admission date</Label>
                <Input id="wiz-adm-date" type="date" value={admissionDate} onChange={(e) => setAdmissionDate(e.target.value)} />
              </div>
              <div>
                <Label htmlFor="wiz-branch">School branch</Label>
                <NativeSelect id="wiz-branch" value={branchId} onChange={(e) => setBranchId(e.target.value)}>
                  {branches.map((b) => (
                    <option key={b.id} value={b.id}>{b.name} ({b.code})</option>
                  ))}
                </NativeSelect>
              </div>
              <div>
                <Label htmlFor="wiz-session">Academic session</Label>
                <NativeSelect id="wiz-session" value={academicSessionId} onChange={(e) => setAcademicSessionId(e.target.value)}>
                  {unlockedSessions.map((s) => (
                    <option key={s.id} value={s.id}>{s.name} ({s.code})</option>
                  ))}
                </NativeSelect>
              </div>
              <div>
                <Label htmlFor="wiz-class">Intended class</Label>
                <Input id="wiz-class" value={intendedClass} onChange={(e) => setIntendedClass(e.target.value)} placeholder="Grade 1" />
              </div>
              <div>
                <Label htmlFor="wiz-section">Intended section (optional)</Label>
                <Input id="wiz-section" value={intendedSection} onChange={(e) => setIntendedSection(e.target.value)} placeholder="A" />
              </div>
              <div>
                <Label htmlFor="wiz-category">Admission category</Label>
                <Input id="wiz-category" value={admissionCategory} onChange={(e) => setAdmissionCategory(e.target.value)} />
              </div>
              <div>
                <Label htmlFor="wiz-manual-no">Override / legacy admission # (optional)</Label>
                <Input id="wiz-manual-no" value={manualAdmissionNumber} onChange={(e) => setManualAdmissionNumber(e.target.value)} placeholder="Auto-generated if blank" />
              </div>
              <div>
                <Label htmlFor="wiz-notes">Admission office notes</Label>
                <Textarea id="wiz-notes" value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} />
              </div>
            </div>
          ) : null}

          {step === 1 ? (
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <Label htmlFor="wiz-fn">First name *</Label>
                <Input id="wiz-fn" value={firstName} onChange={(e) => setFirstName(e.target.value)} required />
              </div>
              <div>
                <Label htmlFor="wiz-mn">Middle name</Label>
                <Input id="wiz-mn" value={middleName} onChange={(e) => setMiddleName(e.target.value)} />
              </div>
              <div>
                <Label htmlFor="wiz-ln">Last name *</Label>
                <Input id="wiz-ln" value={lastName} onChange={(e) => setLastName(e.target.value)} required />
              </div>
              <div>
                <Label htmlFor="wiz-pn">Preferred display name</Label>
                <Input id="wiz-pn" value={preferredName} onChange={(e) => setPreferredName(e.target.value)} placeholder="Optional" />
              </div>
              <div>
                <Label htmlFor="wiz-dob">Date of birth</Label>
                <Input id="wiz-dob" type="date" value={dateOfBirth} onChange={(e) => setDateOfBirth(e.target.value)} />
              </div>
              <div>
                <Label htmlFor="wiz-gender">Gender (optional)</Label>
                <NativeSelect id="wiz-gender" value={gender} onChange={(e) => setGender(e.target.value)}>
                  <option value="UNSPECIFIED">Prefer not to specify</option>
                  <option value="FEMALE">Female</option>
                  <option value="MALE">Male</option>
                  <option value="NON_BINARY">Non-binary</option>
                </NativeSelect>
              </div>
            </div>
          ) : null}

          {step === 2 ? (
            <div className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <Label htmlFor="wiz-gname">Parent / Guardian full name *</Label>
                  <Input id="wiz-gname" value={guardianName} onChange={(e) => setGuardianName(e.target.value)} required />
                </div>
                <div>
                  <Label htmlFor="wiz-grel">Relationship</Label>
                  <NativeSelect id="wiz-grel" value={guardianRel} onChange={(e) => setGuardianRel(e.target.value)}>
                    <option value="PARENT">Parent</option>
                    <option value="FATHER">Father</option>
                    <option value="MOTHER">Mother</option>
                    <option value="LEGAL_GUARDIAN">Legal Guardian</option>
                    <option value="OTHER">Authorized Guardian</option>
                  </NativeSelect>
                </div>
                <div>
                  <Label htmlFor="wiz-gphone">Phone number</Label>
                  <Input id="wiz-gphone" value={guardianPhone} onChange={(e) => setGuardianPhone(e.target.value)} placeholder="+15550104001" />
                </div>
                <div>
                  <Label htmlFor="wiz-gemail">Email address</Label>
                  <Input id="wiz-gemail" type="email" value={guardianEmail} onChange={(e) => setGuardianEmail(e.target.value)} />
                </div>
              </div>
              <div className="flex flex-wrap gap-6 pt-1 text-xs">
                <label className="flex items-center gap-2">
                  <Checkbox checked={isPrimaryContact} onCheckedChange={(v) => setIsPrimaryContact(Boolean(v))} />
                  Primary contact
                </label>
                <label className="flex items-center gap-2">
                  <Checkbox checked={isAuthorizedPickup} onCheckedChange={(v) => setIsAuthorizedPickup(Boolean(v))} />
                  Authorized school pickup
                </label>
                <label className="flex items-center gap-2">
                  <Checkbox checked={canViewFees} onCheckedChange={(v) => setCanViewFees(Boolean(v))} />
                  Authorized for fee records
                </label>
              </div>
            </div>
          ) : null}

          {step === 3 ? (
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <Label htmlFor="wiz-addr">Residential address</Label>
                <Input id="wiz-addr" value={addressLine1} onChange={(e) => setAddressLine1(e.target.value)} placeholder="Street / Locality" />
              </div>
              <div>
                <Label htmlFor="wiz-city">City</Label>
                <Input id="wiz-city" value={city} onChange={(e) => setCity(e.target.value)} />
              </div>
              <div>
                <Label htmlFor="wiz-state">State / Province</Label>
                <Input id="wiz-state" value={stateProvince} onChange={(e) => setStateProvince(e.target.value)} />
              </div>
              <div>
                <Label htmlFor="wiz-zip">Postal code</Label>
                <Input id="wiz-zip" value={postalCode} onChange={(e) => setPostalCode(e.target.value)} />
              </div>
            </div>
          ) : null}

          {step === 4 ? (
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <Label htmlFor="wiz-pschool">Previous school (optional)</Label>
                <Input id="wiz-pschool" value={prevSchoolName} onChange={(e) => setPrevSchoolName(e.target.value)} />
              </div>
              <div>
                <Label htmlFor="wiz-pclass">Previous class</Label>
                <Input id="wiz-pclass" value={prevClass} onChange={(e) => setPrevClass(e.target.value)} />
              </div>
              <div>
                <Label htmlFor="wiz-psess">Previous academic year</Label>
                <Input id="wiz-psess" value={prevSession} onChange={(e) => setPrevSession(e.target.value)} placeholder="2025-2026" />
              </div>
            </div>
          ) : null}

          {step === 5 ? (
            <div className="space-y-3 text-xs">
              <p className="text-muted-foreground">
                Student documents are stored privately on VPS disk storage after the permanent student ID is created. Confirm any checklist note below; files can be uploaded directly inside the Student Profile Documents tab immediately after confirmation.
              </p>
              <div>
                <Label htmlFor="wiz-doc-note">Document intake checklist note</Label>
                <Input id="wiz-doc-note" value={requiredDocTitle} onChange={(e) => setRequiredDocTitle(e.target.value)} />
              </div>
            </div>
          ) : null}

          {step === 6 ? (
            <div className="space-y-4">
              <label className="flex items-center gap-2 text-xs font-medium">
                <Checkbox checked={assignPlacementNow} onCheckedChange={(v) => setAssignPlacementNow(Boolean(v))} />
                Assign class & section immediately (uncheck to place in PENDING_PLACEMENT queue)
              </label>
              <div className="grid gap-4 sm:grid-cols-3">
                <div>
                  <Label>Class placement</Label>
                  <Input value={intendedClass} onChange={(e) => setIntendedClass(e.target.value)} />
                </div>
                <div>
                  <Label>Section</Label>
                  <Input value={intendedSection} onChange={(e) => setIntendedSection(e.target.value)} />
                </div>
                <div>
                  <Label htmlFor="wiz-roll">Roll number (optional)</Label>
                  <Input id="wiz-roll" value={rollNumber} onChange={(e) => setRollNumber(e.target.value)} />
                </div>
              </div>
            </div>
          ) : null}

          {step === 7 ? (
            <div className="space-y-4 text-xs">
              {duplicates.length > 0 ? (
                <div className="space-y-2 rounded-lg border border-amber-300 bg-amber-50 p-3 text-amber-900 dark:border-amber-900 dark:bg-amber-950/60 dark:text-amber-200">
                  <div className="flex items-center gap-2 font-semibold">
                    <ShieldAlert className="size-4" aria-hidden="true" />
                    Potential Duplicate Student Warning
                  </div>
                  <p>
                    The system will never merge students automatically. Inspect matches below before confirming:
                  </p>
                  <ul className="list-disc pl-5">
                    {duplicates.map((d) => (
                      <li key={d.studentId}>
                        {d.displayName} ({d.admissionNumber}) — match confidence {Math.round(d.confidenceScore * 100)}% [{d.matchedSignals.join(", ")}]
                      </li>
                    ))}
                  </ul>
                  <label className="flex items-center gap-2 pt-1 font-medium">
                    <Checkbox checked={confirmDuplicateOverride} onCheckedChange={(v) => setConfirmDuplicateOverride(Boolean(v))} />
                    I have verified this is a distinct student and authorize creating a new master record
                  </label>
                </div>
              ) : (
                <div className="flex items-center gap-2 rounded border border-emerald-200 bg-emerald-50/70 px-3 py-2 text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300">
                  <AlertTriangle className="size-4 shrink-0 hidden" />
                  <CheckCircle2 className="size-4 shrink-0" aria-hidden="true" />
                  No high-confidence duplicate students found. Ready for confirmation.
                </div>
              )}

              <div className="grid gap-2 rounded-md border border-border bg-muted/20 p-3 sm:grid-cols-2">
                <p><span className="text-muted-foreground">Student:</span> <strong>{firstName || "—"} {lastName}</strong></p>
                <p><span className="text-muted-foreground">Admission date:</span> {admissionDate}</p>
                <p><span className="text-muted-foreground">Class / Section:</span> {intendedClass} {intendedSection ? `(${intendedSection})` : ""}</p>
                <p><span className="text-muted-foreground">Primary Guardian:</span> {guardianName || "—"} ({guardianRel})</p>
                <p><span className="text-muted-foreground">Enrollment Mode:</span> {assignPlacementNow ? "ACTIVE placement" : "PENDING_PLACEMENT"}</p>
                <p><span className="text-muted-foreground">Child PII Minimization:</span> Sensitive national IDs / religion / caste omitted by default</p>
              </div>
            </div>
          ) : null}

          <div className="flex items-center justify-between border-t border-border pt-4">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={step === 0 || submitting}
              onClick={() => setStep((s) => Math.max(0, s - 1))}
            >
              <ChevronLeft className="mr-1 size-4" aria-hidden="true" /> Previous
            </Button>

            {step < WIZARD_STEPS.length - 1 ? (
              <Button
                type="button"
                size="sm"
                onClick={() => {
                  const next = Math.min(WIZARD_STEPS.length - 1, step + 1);
                  setStep(next);
                  if (next === WIZARD_STEPS.length - 1) void runDuplicateProbe();
                }}
              >
                Next <ChevronRight className="ml-1 size-4" aria-hidden="true" />
              </Button>
            ) : (
              <Button
                type="button"
                size="sm"
                disabled={submitting || !firstName.trim() || !lastName.trim() || !guardianName.trim()}
                onClick={handleSubmit}
              >
                {submitting ? "Confirming Admission..." : "Confirm & Enroll Student"}
              </Button>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
