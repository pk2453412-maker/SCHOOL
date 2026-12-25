"use client";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { HostelAttachments } from "./HostelAttachments";
import { BedDouble, ClipboardCheck, Home, Inbox, MoreHorizontal, RefreshCw, ShieldAlert } from "lucide-react";
import {
  buildHostelReportCsv,
  computeNightRollCallSummary,
  hostelModules,
  hostelLabel,
  hostelRecordPermissions,
  nextHostelRecordStatus,
  type HostelRecordKind,
  type HostelWorkspaceData,
  type HostelIntegrations,
} from "@arclivo/operations/hostel";
import { Button, Card, CardContent, Input } from "@arclivo/ui";

const base = "/api/v1/school/hostel/workspace";
const today = () => new Date().toISOString().slice(0, 10);
async function api<T>(url: string, method = "GET", payload?: unknown): Promise<T> {
  const response = await fetch(url, {
    method,
    headers: payload ? { "content-type": "application/json" } : undefined,
    body: payload ? JSON.stringify(payload) : undefined,
    cache: "no-store",
  });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error?.message ?? "Hostel request failed");
  return result.data as T;
}
const nav = [
  { key: "home", icon: Home },
  { key: "hostel", icon: BedDouble },
  { key: "attendance", icon: ClipboardCheck },
  { key: "requests", icon: Inbox },
  { key: "more", icon: MoreHorizontal },
];

export function HostelWardenWorkspace() {
  const [language, setLanguage] = useState("en");
  const [tab, setTab] = useState("home");
  const [hostel, setHostel] = useState("");
  const [kind, setKind] = useState<HostelRecordKind | "">("");
  const [date, setDate] = useState(today());
  const [session, setSession] = useState("NIGHT");
  const [data, setData] = useState<HostelWorkspaceData | null>(null);
  const [cursor, setCursor] = useState("");
  const [search, setSearch] = useState("");
  const [roomFilter, setRoomFilter] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [form, setForm] = useState<{ action: string; id?: string; kind?: HostelRecordKind } | null>(
    null,
  );
  const [selected, setSelected] = useState<HostelWorkspaceData["records"][number] | null>(null);
  const [studentProfileId, setStudentProfileId] = useState<string>("");
  const [integration, setIntegration] = useState<"fees" | "inventory" | "">("");
  const [ledger, setLedger] = useState<HostelIntegrations | null>(null);
  const [pending, setPending] = useState<{
    path: string;
    payload: unknown;
    method?: string;
  } | null>(null);
  const tr = (en: string, hi: string) => (language === "hi" ? hi : en);
  const label = (key: string) => hostelLabel(key, language);
  useEffect(() => {
    const saved = localStorage.getItem("arclivo.hostel.language");
    if (saved === "hi") setLanguage(saved);
  }, []);
  const load = useCallback(async () => {
    setBusy(true);
    setError("");
    try {
      const q = new URLSearchParams({ date, session });
      if (hostel) q.set("hostelId", hostel);
      if (kind) q.set("kind", kind);
      if (cursor) q.set("cursor", cursor);
      setData(await api<HostelWorkspaceData>(`${base}?${q}`));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }, [date, session, hostel, kind, cursor]);
  useEffect(() => {
    void load();
  }, [load]);
  const activeHostel = hostel || data?.hostels[0]?.id || "";
  const can = (permission: string) => data?.permissions.includes(permission) ?? false;
  const loadIntegration = useCallback(async () => {
    if (!activeHostel || !integration) return;
    try {
      setLedger(
        await api<HostelIntegrations>(
          base +
            "/integrations?" +
            new URLSearchParams({ hostelId: activeHostel, section: integration }),
        ),
      );
    } catch (cause) {
      setError((cause as Error).message);
    }
  }, [activeHostel, integration]);
  useEffect(() => {
    setLedger(null);
    if (integration) void loadIntegration();
  }, [integration, loadIntegration]);
  const rooms = data?.rooms.filter((r) => r.hostelId === activeHostel) ?? [];
  const residents = data?.allocations.filter((a) => a.hostelId === activeHostel) ?? [];
  const name = (id: string) => {
    const s = residents.find((a) => a.studentId === id)?.student;
    return s ? `${s.firstName} ${s.lastName} · ${s.admissionNumber}` : tr("Resident", "निवासी");
  };
  async function commit() {
    if (!pending || busy) return;
    setBusy(true);
    setError("");
    try {
      await api(pending.path, pending.method ?? "POST", pending.payload);
      setPending(null);
      setSelected(null);
      setForm(null);
      setNotice(tr("Saved successfully", "सफलतापूर्वक सहेजा गया"));
      await Promise.all([load(), loadIntegration()]);
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  }
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!form) return;
    const f = new FormData(event.currentTarget);
    const v = (key: string) => String(f.get(key) ?? "");
    const yes = (key: string) => f.get(key) === "on";
    const idempotencyKey = crypto.randomUUID();
    try {
      let path = `${base}/${form.action}`;
      let payload: unknown;
      if (form.action === "consent-request") {
        payload = {
          allocationId: v("allocationId"),
          guardianRelationshipId: v("guardianRelationshipId"),
          reason: v("remarks"),
          destination: v("destination"),
          departureAt: new Date(v("departureAt")).toISOString(),
          returnBy: new Date(v("returnBy")).toISOString(),
          idempotencyKey,
        };
      } else if (form.action === "stock-request") {
        path = base + "/integrations";
        payload = {
          hostelId: activeHostel,
          roomId: v("roomId") || undefined,
          itemId: v("itemId"),
          warehouseId: v("warehouseId"),
          quantity: Number(v("quantity")),
          reason: v("remarks"),
          idempotencyKey,
        };
      } else if (form.action === "record") {
        const a = residents.find((a) => a.id === v("allocationId"));
        path = base;
        payload = {
          hostelId: activeHostel,
          kind: form.kind,
          title: v("title"),
          description: v("description"),
          priority: v("priority"),
          category: v("category") || "GENERAL",
          roomId: v("roomId") || a?.roomId || null,
          studentId: a?.studentId ?? null,
          allocationId: a?.id ?? null,
          assignedUserId: v("assignedUserId") || null,
          dueAt: v("dueAt") ? new Date(v("dueAt")).toISOString() : null,
          concernsAssignedWarden: yes("independent"),
          confidential: yes("confidential"),
          checklist: v("checklist")
            .split("\n")
            .filter(Boolean)
            .map((label) => ({ label, checked: false })),
          data: {
            ...(["MENU", "MEAL"].includes(form.kind ?? "")
              ? {
                  date: v("date"),
                  meal: v("meal"),
                  ...(v("count") ? { count: Number(v("count")) } : {}),
                  ...(v("wastage") ? { wastageKg: Number(v("wastage")) } : {}),
                  servingTime: v("servingTime"),
                  allergens: v("allergens"),
                }
              : {}),
            ...(form.kind === "VISITOR" ? { contact: v("contact") } : {}),
            ...(form.kind === "DUTY" ? { date: v("date"), shift: v("shift") } : {}),
          },
          idempotencyKey,
        };
      } else if (form.action === "check-in")
        payload = {
          allocationId: form.id,
          documentsVerified: yes("documents"),
          roomConditionOk: yes("arrival"),
          guardianAccompanying: v("guardian"),
          issuedItems: [],
          remarks: v("remarks"),
          idempotencyKey,
        };
      else if (form.action === "checkout")
        payload = {
          allocationId: form.id,
          category: "HOSTEL_WITHDRAWAL",
          roomInspected: yes("roomInspected"),
          bedConditionOk: yes("bedConditionOk"),
          keysReturned: yes("keysReturned"),
          itemsReturned: yes("itemsReturned"),
          messCleared: yes("messCleared"),
          accountsCleared: false,
          remarks: v("remarks"),
          idempotencyKey,
        };
      else if (form.action === "transfer")
        payload = {
          allocationId: form.id,
          targetBedId: v("bedId"),
          category: yes("temporary") ? "TEMPORARY_ACCOMMODATION" : "ROOM_CHANGE",
          isTemporary: yes("temporary"),
          effectiveDate: today(),
          expectedReturnDate: v("returnDate") || null,
          reason: v("remarks"),
          idempotencyKey,
        };
      else if (form.action === "building")
        payload = { hostelId: activeHostel, code: v("code"), name: v("name") };
      else if (form.action === "floor")
        payload = {
          hostelId: activeHostel,
          buildingId: v("buildingId"),
          name: v("name"),
          sortOrder: Number(v("number")),
        };
      else if (form.action === "assignments")
        payload = {
          hostelId: activeHostel,
          userId: v("userId"),
          buildingId: v("buildingId") || null,
          floorId: v("floorId") || null,
          active: true,
        };
      else if (form.action === "bed-status")
        payload = { bedId: form.id, status: v("status"), reason: v("remarks") };
      else if (form.action === "release") {
        path = `/api/v1/school/hostel/gate-passes/${form.id}/release`;
        payload = {
          verifiedPickupPersonName: v("guardian"),
          pickupIdentityConfirmed: yes("identity"),
        };
      } else return;
      setPending({ path, payload });
    } catch {
      setError(tr("Check required fields and dates", "आवश्यक जानकारी और दिनांक जाँचें"));
    }
  }
  const input = (key: string, en: string, hi: string, type = "text", required = false) => (
    <label className="grid gap-1 text-sm" key={key}>
      {tr(en, hi)}
      <Input
        name={key}
        type={type}
        required={required}
        defaultValue={type === "date" ? today() : undefined}
      />
    </label>
  );
  const checkbox = (key: string, en: string, hi: string) => (
    <label key={key} className="flex min-h-11 items-center gap-3 rounded-xl border p-3">
      <input name={key} type="checkbox" />
      {tr(en, hi)}
    </label>
  );
  const select = (
    key: string,
    en: string,
    hi: string,
    options: { value: string; label: string }[],
    required = false,
  ) => (
    <label key={key} className="grid gap-1 text-sm">
      {tr(en, hi)}
      <select
        name={key}
        required={required}
        className="bg-background min-h-11 rounded-xl border px-3"
      >
        <option value="">{tr("Select", "चुनें")}</option>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  );
  const renderForm = () => (
    <form className="grid gap-4" onSubmit={submit}>
      {form?.action === "record" && (
        <>
          {input("title", "Title / visitor name", "शीर्षक / आगंतुक का नाम", "text", true)}
          <label className="grid gap-1">
            {tr("Description / purpose / food items", "विवरण / उद्देश्य / भोजन सामग्री")}
            <textarea
              name="description"
              required
              minLength={3}
              maxLength={2000}
              rows={3}
              className="bg-background rounded-xl border p-3"
            />
          </label>
          {input("category", "Category", "श्रेणी")}
          {select(
            "priority",
            "Priority",
            "प्राथमिकता",
            ["LOW", "NORMAL", "HIGH", "URGENT"].map((s) => ({ value: s, label: label(s) })),
            true,
          )}
          {hostelModules.find((m) => m.kind === form.kind)?.student &&
            select(
              "allocationId",
              "Resident",
              "निवासी",
              residents.map((a) => ({ value: a.id, label: name(a.studentId) })),
            )}
          {hostelModules.find((m) => m.kind === form.kind)?.room &&
            select(
              "roomId",
              "Room",
              "कमरा",
              rooms.map((r) => ({ value: r.id, label: `${r.buildingName} · ${r.roomNumber}` })),
            )}
          {input(
            "dueAt",
            "Follow-up / expected checkout",
            "अनुवर्ती / अपेक्षित निकास",
            "datetime-local",
          )}
          {["DUTY", "HANDOVER", "ACTIVITY"].includes(form.kind ?? "") &&
            select(
              "assignedUserId",
              "Assigned / receiving employee",
              "नियुक्त / प्राप्त करने वाला कर्मचारी",
              ((data?.staffDirectory?.length ?? 0) > 0
                ? data!.staffDirectory!
                    .filter((st) => st.hostelId === activeHostel)
                    .map((st) => ({ value: st.userId, label: st.displayName }))
                : (data?.assignments ?? [])
                    .filter((a) => a.hostelId === activeHostel)
                    .map((a) => ({ value: a.userId, label: a.userId }))),
            )}
          {["MENU", "MEAL"].includes(form.kind ?? "") && (
            <>
              {input("date", "Date", "दिनांक", "date", true)}
              {select(
                "meal",
                "Meal",
                "भोजन",
                ["BREAKFAST", "LUNCH", "EVENING_SNACK", "DINNER", "SPECIAL"].map((s) => ({
                  value: s,
                  label: label(s),
                })),
                true,
              )}
              {form.kind === "MEAL" ? (
                <>
                  {input("count", "Actual meals served", "वास्तव में परोसा भोजन", "number", true)}
                  {input("wastage", "Recorded wastage (kg)", "दर्ज अपशिष्ट (किलो)", "number")}
                </>
              ) : (
                <>
                  {input("servingTime", "Serving time", "भोजन का समय", "time")}
                  {input("allergens", "Approved allergen information", "स्वीकृत एलर्जी जानकारी")}
                </>
              )}
            </>
          )}
          {form.kind === "VISITOR" && input("contact", "Visitor contact", "आगंतुक संपर्क", "tel")}
          {form.kind === "DUTY" && (
            <>
              {input("date", "Duty date", "ड्यूटी दिनांक", "date")}
              {select(
                "shift",
                "Shift",
                "पाली",
                ["MORNING", "EVENING", "NIGHT", "WEEKEND"].map((s) => ({
                  value: s,
                  label: label(s),
                })),
              )}
            </>
          )}
          {["INSPECTION", "HOUSEKEEPING"].includes(form.kind ?? "") && (
            <label>
              {tr("Checklist, one item per line", "जाँच सूची, प्रति पंक्ति एक कार्य")}
              <textarea name="checklist" className="bg-background w-full rounded-xl border p-3" />
            </label>
          )}
          {form.kind === "COMPLAINT" && (
            <>
              {checkbox("confidential", "Confidential", "गोपनीय")}
              {checkbox(
                "independent",
                "Complaint concerns assigned staff: independent review required",
                "शिकायत नियुक्त कर्मचारी से संबंधित है: स्वतंत्र समीक्षा चाहिए",
              )}
            </>
          )}
          {form.kind === "EMERGENCY" && (
            <p className="rounded-xl border border-amber-500 p-3">
              {tr(
                "Submission records an alert. Delivery and assistance dispatch are not confirmed. Follow school emergency procedures.",
                "जमा करने से सूचना दर्ज होती है। वितरण और सहायता भेजने की पुष्टि नहीं है। स्कूल की आपातकाल प्रक्रिया का पालन करें।",
              )}
            </p>
          )}
        </>
      )}
      {form?.action === "consent-request" && (
        <>
          {select(
            "allocationId",
            "Resident",
            "निवासी",
            residents.map((a) => ({ value: a.id, label: name(a.studentId) })),
            true,
          )}
          {select(
            "guardianRelationshipId",
            "Verified guardian",
            "सत्यापित अभिभावक",
            (data?.guardians ?? [])
              .filter((guardian) => residents.some((a) => a.studentId === guardian.studentId))
              .map((guardian) => ({
                value: guardian.id,
                label: guardian.name + " · " + name(guardian.studentId),
              })),
            true,
          )}
          {input("destination", "Destination", "गंतव्य", "text", true)}
          {input("remarks", "Reason", "कारण", "text", true)}
          {input("departureAt", "Departure", "प्रस्थान", "datetime-local", true)}
          {input("returnBy", "Expected return", "अपेक्षित वापसी", "datetime-local", true)}
        </>
      )}
      {form?.action === "stock-request" && (
        <>
          {select(
            "roomId",
            "Room (optional)",
            "कमरा (वैकल्पिक)",
            rooms.map((room) => ({ value: room.id, label: room.roomNumber })),
          )}
          {select(
            "itemId",
            "Item",
            "सामान",
            (ledger?.items ?? []).map((item) => ({
              value: item.id,
              label: item.name + " · " + item.unitCode,
            })),
            true,
          )}
          {select(
            "warehouseId",
            "Warehouse",
            "भंडार",
            (ledger?.warehouses ?? []).map((warehouse) => ({
              value: warehouse.id,
              label: warehouse.name,
            })),
            true,
          )}
          {input("quantity", "Quantity", "मात्रा", "number", true)}
          {input("remarks", "Reason", "कारण", "text", true)}
        </>
      )}
      {form?.action === "building" && (
        <>
          {input("name", "Building name", "भवन का नाम", "text", true)}
          {input("code", "Code", "कोड", "text", true)}
        </>
      )}
      {form?.action === "floor" && (
        <>
          {select(
            "buildingId",
            "Building",
            "भवन",
            (data?.buildings ?? [])
              .filter((b) => b.hostelId === activeHostel)
              .map((b) => ({ value: b.id, label: b.name })),
            true,
          )}
          {input("name", "Floor name", "मंजिल का नाम", "text", true)}
          {input("number", "Floor number", "मंजिल संख्या", "number")}
        </>
      )}
      {form?.action === "assignments" && (
        <>
          {input("userId", "Employee user ID", "कर्मचारी उपयोगकर्ता ID", "text", true)}
          {select(
            "buildingId",
            "Building (optional)",
            "भवन (वैकल्पिक)",
            (data?.buildings ?? []).map((b) => ({ value: b.id, label: b.name })),
          )}
          {select(
            "floorId",
            "Floor (optional)",
            "मंजिल (वैकल्पिक)",
            (data?.floors ?? []).map((f) => ({ value: f.id, label: f.name })),
          )}
        </>
      )}
      {form?.action === "check-in" && (
        <>
          {input("guardian", "Accompanying guardian", "साथ आए अभिभावक")}
          {checkbox(
            "documents",
            "Identity and required documents verified",
            "पहचान और आवश्यक दस्तावेज सत्यापित",
          )}
          {checkbox(
            "arrival",
            "Physical arrival and room condition confirmed",
            "वास्तविक आगमन और कमरे की स्थिति की पुष्टि",
          )}
          {input("remarks", "Acknowledgement remarks", "स्वीकृति टिप्पणी")}
        </>
      )}
      {form?.action === "checkout" && (
        <>
          {checkbox(
            "roomInspected",
            "Room inspected; physical departure authorized",
            "कमरे का निरीक्षण; वास्तविक प्रस्थान स्वीकृत",
          )}
          {checkbox("bedConditionOk", "Bed condition cleared", "बिस्तर की स्थिति स्वीकृत")}
          {checkbox("keysReturned", "Keys returned", "चाबियाँ वापस मिलीं")}
          {checkbox("itemsReturned", "Issued items returned", "जारी सामान वापस मिला")}
          {checkbox("messCleared", "Mess clearance", "भोजनालय निकासी")}
          {input(
            "remarks",
            "Guardian acknowledgement / clearance remarks",
            "अभिभावक स्वीकृति / निकासी टिप्पणी",
          )}
        </>
      )}
      {form?.action === "transfer" && (
        <>
          {select(
            "bedId",
            "Target bed",
            "लक्षित बिस्तर",
            (data?.beds ?? [])
              .filter((b) => b.status === "AVAILABLE" && rooms.some((r) => r.id === b.roomId))
              .map((b) => ({
                value: b.id,
                label: `${rooms.find((r) => r.id === b.roomId)?.roomNumber} · ${b.code}`,
              })),
            true,
          )}
          {checkbox("temporary", "Temporary transfer", "अस्थायी स्थानांतरण")}
          {input("returnDate", "Expected return", "अपेक्षित वापसी", "date")}
          {input("remarks", "Transfer reason", "स्थानांतरण कारण", "text", true)}
        </>
      )}
      {form?.action === "bed-status" && (
        <>
          {select(
            "status",
            "Bed status",
            "बिस्तर स्थिति",
            ["AVAILABLE", "RESERVED", "MAINTENANCE", "INACTIVE"].map((s) => ({
              value: s,
              label: label(s),
            })),
            true,
          )}
          {input("remarks", "Reason", "कारण", "text", true)}
        </>
      )}
      {form?.action === "release" && (
        <>
          {input("guardian", "Verified collecting person", "सत्यापित लेने वाला व्यक्ति", "text", true)}
          {checkbox(
            "identity",
            "Approved identity evidence verified and physical handover confirmed",
            "स्वीकृत पहचान प्रमाण सत्यापित और वास्तविक सुपुर्दगी की पुष्टि",
          )}
        </>
      )}
      <Button disabled={busy} type="submit">
        {tr("Review and save", "समीक्षा करें और सहेजें")}
      </Button>
    </form>
  );

  return (
    <main className="mx-auto max-w-5xl space-y-5 px-4 pt-6 pb-28" lang={language}>
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-muted-foreground text-sm">
            Arclivo · {tr("Residential operations", "आवासीय संचालन")}
          </p>
          <h1 className="text-2xl font-semibold tracking-tight">
            {tr("Hostel Warden", "छात्रावास वार्डन")}
          </h1>
          <p className="text-muted-foreground text-sm">
            {new Date().toLocaleDateString(language === "hi" ? "hi-IN" : "en-IN", {
              dateStyle: "full",
            })}
          </p>
        </div>
        <div className="flex gap-2">
          <Button
            variant="outline"
            onClick={() => {
              const value = language === "hi" ? "en" : "hi";
              setLanguage(value);
              localStorage.setItem("arclivo.hostel.language", value);
            }}
          >
            {language === "hi" ? "English" : "हिन्दी"}
          </Button>
          <Button
            variant="outline"
            aria-label={tr("Refresh", "रिफ्रेश")}
            onClick={() => void load()}
            disabled={busy}
          >
            <RefreshCw size={18} />
          </Button>
        </div>
      </header>
      {error && (
        <div role="alert" className="border-destructive text-destructive rounded-xl border p-4">
          {error}
        </div>
      )}
      {notice && (
        <div role="status" className="rounded-xl border p-3">
          {notice}
        </div>
      )}
      {busy && !data && (
        <div aria-busy="true" className="bg-muted h-64 animate-pulse rounded-2xl" />
      )}
      {data && (
        <>
          <label className="grid gap-1 text-sm">
            {tr("Assigned hostel", "नियुक्त छात्रावास")}
            <select
              className="bg-background min-h-11 rounded-xl border px-3"
              value={activeHostel}
              onChange={(e) => {
                setHostel(e.target.value);
                setCursor("");
              }}
            >
              <option value="">{tr("Select hostel", "छात्रावास चुनें")}</option>
              {data.hostels.map((h) => (
                <option key={h.id} value={h.id}>
                  {h.name}
                </option>
              ))}
            </select>
          </label>
          {!data.hostels.length && (
            <Card>
              <CardContent className="p-6">
                {tr(
                  "No assigned hostel. Ask your school administrator to configure your hostel/building/floor assignment.",
                  "कोई छात्रावास नियुक्त नहीं है। स्कूल व्यवस्थापक से छात्रावास/भवन/मंजिल नियुक्ति करवाएँ।",
                )}
              </CardContent>
            </Card>
          )}
          {tab === "home" && (
            <>
              <section className="bg-primary text-primary-foreground rounded-3xl p-6 shadow-sm">
                <p>{tr("Hostel occupancy", "छात्रावास आवंटन")}</p>
                <p className="mt-2 text-5xl font-semibold">{data.occupancy.percentage}%</p>
                <p className="mt-2 text-sm">
                  {data.occupancy.occupied} / {data.occupancy.total}{" "}
                  {tr("registered beds", "पंजीकृत बिस्तर")}
                </p>
                <div className="mt-5 h-2 overflow-hidden rounded-full bg-white/20">
                  <div
                    className="h-full rounded-full bg-white"
                    style={{ width: `${data.occupancy.percentage}%` }}
                  />
                </div>
              </section>
              <section className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                {[
                  ["AVAILABLE", data.occupancy.available],
                  ["OCCUPIED", data.occupancy.occupied],
                  ["RESERVED", data.occupancy.reserved],
                  ["MAINTENANCE", data.occupancy.unavailable],
                  ["INACTIVE", data.occupancy.inactive],
                ].map(([key, value]) => (
                  <button
                    className="bg-card rounded-2xl border p-5 text-left shadow-sm"
                    key={key}
                    onClick={() => setTab("hostel")}
                  >
                    <strong className="block text-2xl">{value}</strong>
                    <span className="text-muted-foreground text-sm">{label(String(key))}</span>
                  </button>
                ))}
              </section>
              <Card>
                <CardContent className="grid gap-3 p-5">
                  <h2 className="font-semibold">
                    {tr("Pending responsibilities", "लंबित जिम्मेदारियाँ")}
                  </h2>
                  <button className="min-h-11 text-left" onClick={() => setTab("attendance")}>
                    {tr("Attendance pending", "उपस्थिति बाकी")}:{" "}
                    {data.todaySummary?.pendingAttendance ??
                      residents.filter(
                        (a) => !data.observations.some((o) => o.allocationId === a.id),
                      ).length}
                  </button>
                  <button className="min-h-11 text-left" onClick={() => setTab("requests")}>
                    {tr("Leave review", "छुट्टी समीक्षा")}:{" "}
                    {data.leaves.filter((l) => l.status === "PENDING").length}
                  </button>
                  <button className="min-h-11 text-left" onClick={() => setTab("requests")}>
                    {tr("Overdue returns", "वापसी में देरी")}:{" "}
                    {
                      data.passes.filter(
                        (p) => p.status === "RELEASED" && new Date(p.validUntil) < new Date(),
                      ).length
                    }
                  </button>
                  <button
                    className="min-h-11 text-left"
                    onClick={() => {
                      setTab("more");
                      setKind("EMERGENCY");
                    }}
                  >
                    {tr("Emergency center", "आपातकाल केंद्र")}
                  </button>
                </CardContent>
              </Card>

              {data.todaySummary ? (
                <Card>
                  <CardContent className="grid gap-3 p-5">
                    <h2 className="font-semibold">
                      {tr("Today's student overview", "आज की विद्यार्थी स्थिति")}
                    </h2>
                    <div className="grid grid-cols-2 gap-2 text-sm sm:grid-cols-3">
                      <div className="rounded-xl border p-3">
                        <strong className="block text-xl">{data.todaySummary.confirmedPresent}</strong>
                        <span className="text-muted-foreground">{tr("Confirmed present", "उपस्थित पुष्ट")}</span>
                      </div>
                      <div className="rounded-xl border p-3">
                        <strong className="block text-xl">{data.todaySummary.onApprovedLeave}</strong>
                        <span className="text-muted-foreground">{tr("Approved leave", "स्वीकृत छुट्टी")}</span>
                      </div>
                      <div className="rounded-xl border p-3">
                        <strong className="block text-xl">{data.todaySummary.activeOutpass}</strong>
                        <span className="text-muted-foreground">{tr("Active outpass", "सक्रिय आउटपास")}</span>
                      </div>
                      <div className="rounded-xl border p-3">
                        <strong className="block text-xl">{data.todaySummary.returnedToday}</strong>
                        <span className="text-muted-foreground">{tr("Returned today", "आज लौटे")}</span>
                      </div>
                      <div className="rounded-xl border p-3">
                        <strong className="block text-xl">{data.todaySummary.pendingAttendance}</strong>
                        <span className="text-muted-foreground">{tr("Pending attendance", "उपस्थिति बाकी")}</span>
                      </div>
                      <div className="rounded-xl border p-3">
                        <strong className="block text-xl">{data.todaySummary.unresolvedAbsences}</strong>
                        <span className="text-muted-foreground">{tr("Unresolved exceptions", "अनसुलझे अपवाद")}</span>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ) : null}

              {data.messSummary ? (
                <Card>
                  <CardContent className="flex flex-wrap items-center justify-between gap-3 p-5">
                    <div>
                      <h2 className="font-semibold">{tr("Mess meal forecast", "भोजनालय अनुमान")}</h2>
                      <p className="text-muted-foreground text-sm">
                        {tr("Expected meals today", "आज अपेक्षित भोजन")}: {data.messSummary.expectedMealCount} ·{" "}
                        {tr("Leave exclusions", "छुट्टी कटौती")}: {data.messSummary.approvedLeaveCount}
                      </p>
                    </div>
                    <Button
                      variant="outline"
                      onClick={() => {
                        setTab("more");
                        setKind("MENU");
                      }}
                    >
                      {tr("Open Mess", "मेस खोलें")}
                    </Button>
                  </CardContent>
                </Card>
              ) : null}

              {(data.importantAlerts ?? []).length > 0 ? (
                <Card>
                  <CardContent className="grid gap-2 p-5">
                    <h2 className="flex items-center gap-2 font-semibold">
                      <ShieldAlert size={17} />
                      {tr("Important operational alerts", "महत्वपूर्ण चेतावनियाँ")}
                    </h2>
                    {data.importantAlerts!.map((al) => (
                      <button
                        key={al.id}
                        className="flex min-h-11 items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left text-sm"
                        onClick={() => {
                          setTab(al.targetTab);
                          const codeMap: Record<string, HostelRecordKind> = {
                            EMERGENCY_ACTIVE: "EMERGENCY",
                            OVERDUE_RETURN: "EXCEPTION",
                            ATTENDANCE_EXCEPTION: "EXCEPTION",
                            UNVERIFIED_VISITOR: "VISITOR",
                            URGENT_MAINTENANCE: "MAINTENANCE",
                            PENDING_WELFARE: "WELFARE",
                            CRITICAL_COMPLAINT: "COMPLAINT",
                          };
                          const mapped = codeMap[al.code];
                          if (mapped) setKind(mapped);
                        }}
                      >
                        <span>{language === "hi" ? al.titleHi : al.titleEn}</span>
                        <span className="font-semibold">{al.severity} ({al.count})</span>
                      </button>
                    ))}
                  </CardContent>
                </Card>
              ) : null}
            </>
          )}
          {tab === "hostel" && (
            <>
              <div className="flex flex-wrap gap-2">
                {can("hostel.manage_rooms") && (
                  <>
                    <Button onClick={() => setForm({ action: "building" })}>
                      {tr("Add building", "भवन जोड़ें")}
                    </Button>
                    <Button variant="outline" onClick={() => setForm({ action: "floor" })}>
                      {tr("Add floor", "मंजिल जोड़ें")}
                    </Button>
                    <Link className="rounded-xl border px-4 py-2" href="/portal/hostel/hostels">
                      {tr("Hostel register", "छात्रावास रजिस्टर")}
                    </Link>
                    <Link className="rounded-xl border px-4 py-2" href="/portal/hostel/rooms">
                      {tr("Create room & beds", "कमरा और बिस्तर बनाएँ")}
                    </Link>
                  </>
                )}
                {can("hostel.assign_beds") && (
                  <Link className="rounded-xl border px-4 py-2" href="/portal/hostel/residents">
                    {tr("Allocate student", "विद्यार्थी आवंटित करें")}
                  </Link>
                )}
                {can("hostel.manage_assignments") && (
                  <Button onClick={() => setForm({ action: "assignments" })}>
                    {tr("Assign warden", "वार्डन नियुक्त करें")}
                  </Button>
                )}
              </div>
              {rooms.map((r) => (
                <Card key={r.id}>
                  <CardContent className="p-5">
                    <h2 className="font-semibold">
                      {r.buildingName} · {r.floorName} · {tr("Room", "कमरा")} {r.roomNumber}
                    </h2>
                    <p className="text-muted-foreground mb-4 text-sm">
                      {r.approvedOccupancy} {tr("approved beds", "स्वीकृत बिस्तर")}
                    </p>
                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                      {data.beds
                        .filter((b) => b.roomId === r.id)
                        .map((b) => (
                          <button
                            key={b.id}
                            onClick={() =>
                              can("hostel.manage_rooms") &&
                              setForm({ action: "bed-status", id: b.id })
                            }
                            className={`rounded-xl border-2 p-3 text-left ${b.status === "AVAILABLE" ? "border-green-600" : b.status === "OCCUPIED" ? "border-blue-500" : b.status === "RESERVED" ? "border-orange-500" : b.status === "INACTIVE" || b.status === "OUT_OF_SERVICE" ? "border-slate-400" : "border-red-500"}`}
                          >
                            <BedDouble size={22} />
                            <strong className="mt-2 block">{b.code}</strong>
                            <span className="text-sm">{label(b.status)}</span>
                          </button>
                        ))}
                    </div>
                  </CardContent>
                </Card>
              ))}
              <h2 className="text-lg font-semibold">
                {tr("Resident directory", "निवासी निर्देशिका")}
              </h2>
              <Input
                aria-label={tr("Search resident", "निवासी खोजें")}
                placeholder={tr("Name or admission number", "नाम या प्रवेश संख्या")}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
              {residents
                .filter((a) => name(a.studentId).toLowerCase().includes(search.toLowerCase()))
                .map((a) => (
                  <Card key={a.id}>
                    <CardContent className="space-y-3 p-5">
                      <h3 className="font-semibold">{name(a.studentId)}</h3>
                      <p className="text-muted-foreground text-sm">
                        {rooms.find((r) => r.id === a.roomId)?.roomNumber} ·{" "}
                        {data.beds.find((b) => b.id === a.bedId)?.code} ·{" "}
                        {a.checkedIn
                          ? tr("Checked in", "प्रवेश दर्ज")
                          : tr("Awaiting physical arrival", "वास्तविक आगमन बाकी")}
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {!a.checkedIn && can("hostel.manage_residents") && (
                          <Button onClick={() => setForm({ action: "check-in", id: a.id })}>
                            {tr("Check in", "प्रवेश दर्ज करें")}
                          </Button>
                        )}
                        {can("hostel.assign_beds") && (
                          <Button
                            variant="outline"
                            onClick={() => setForm({ action: "transfer", id: a.id })}
                          >
                            {tr("Transfer", "स्थानांतरण")}
                          </Button>
                        )}
                        {can("hostel.manage_residents") && (
                          <Button
                            variant="outline"
                            onClick={() => setForm({ action: "checkout", id: a.id })}
                          >
                            {tr("Final clearance", "अंतिम निकासी")}
                          </Button>
                        )}
                        <Button
                          variant="outline"
                          onClick={() => setStudentProfileId(a.studentId)}
                        >
                          {tr("View profile", "प्रोफ़ाइल देखें")}
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                ))}
            </>
          )}
          {tab === "attendance" && (
            <>
              <div className="grid gap-3 sm:grid-cols-3">
                <label>
                  {tr("Date", "दिनांक")}
                  <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
                </label>
                <label>
                  {tr("Session", "उपस्थिति सत्र")}
                  <select
                    className="bg-background min-h-11 w-full rounded-xl border px-3"
                    value={session}
                    onChange={(e) => setSession(e.target.value)}
                  >
                    {["MORNING", "AFTERNOON", "EVENING", "NIGHT", "STUDY", "SPECIAL"].map((s) => (
                      <option key={s} value={s}>
                        {label(s)}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  {tr("Room", "कमरा")}
                  <select
                    className="bg-background min-h-11 w-full rounded-xl border px-3"
                    value={roomFilter}
                    onChange={(e) => setRoomFilter(e.target.value)}
                  >
                    <option value="">{tr("All rooms", "सभी कमरे")}</option>
                    {rooms.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.roomNumber}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              {session === "NIGHT" && data.rooms.length > 0 ? (() => {
                const mapObs: Record<string, string> = {};
                for (const ob of data.observations) mapObs[ob.allocationId] = ob.status;
                const activeLeaveAlloc = new Set(
                  data.leaves.filter((l) => l.status === "APPROVED").map((l) => l.allocationId),
                );
                const relLeave = new Set(
                  data.passes.filter((p) => p.status === "RELEASED").map((p) => p.leaveRequestId),
                );
                const activePassAlloc = new Set(
                  data.leaves.filter((l) => relLeave.has(l.id)).map((l) => l.allocationId),
                );
                const rc = computeNightRollCallSummary({
                  rooms: rooms.map((rm) => ({
                    id: rm.id,
                    residentAllocationIds: residents
                      .filter((al) => al.roomId === rm.id)
                      .map((al) => al.id),
                  })),
                  attendanceByAllocationId: mapObs,
                  activeLeaveAllocationIds: activeLeaveAlloc,
                  activeOutpassAllocationIds: activePassAlloc,
                });
                return (
                  <p className="text-muted-foreground rounded-xl border p-3 text-sm">
                    {tr("Night Roll Call progress", "रात्रि हाजिरी प्रगति")}: {rc.roomsCompleted}/
                    {rc.roomsCompleted + rc.roomsRemaining} {tr("rooms completed", "कमरे पूर्ण")} ·{" "}
                    {tr("Expected", "अपेक्षित")}: {rc.totalExpected} ·{" "}
                    {tr("Pending", "बाकी")}: {rc.pendingVerification}
                  </p>
                );
              })() : null}
              <p>
                {tr("Confirmed present", "उपस्थित की पुष्टि")}:{" "}
                {data.observations.filter((o) => o.status === "PRESENT").length} ·{" "}
                {tr("Unresolved absence", "अनसुलझी अनुपस्थिति")}:{" "}
                {data.observations.filter((o) => o.status === "ABSENT").length}
              </p>
              {residents
                .filter((a) => !roomFilter || a.roomId === roomFilter)
                .map((a) => {
                  const o = data.observations.find((o) => o.allocationId === a.id);
                  return (
                    <Card key={a.id}>
                      <CardContent className="flex flex-wrap items-center justify-between gap-3 p-4">
                        <div>
                          <h3 className="font-medium">{name(a.studentId)}</h3>
                          <p className="text-muted-foreground text-sm">
                            {label(o?.status ?? "UNKNOWN")}
                          </p>
                        </div>
                        {can("hostel.mark_attendance") && (
                          <select
                            disabled={o?.locked || busy}
                            aria-label={tr("Record observation", "उपस्थिति दर्ज करें")}
                            value={o?.status ?? ""}
                            className="bg-background min-h-11 rounded-xl border px-3"
                            onChange={(e) =>
                              setPending({
                                path: `${base}/attendance`,
                                payload: {
                                  hostelId: activeHostel,
                                  date,
                                  session,
                                  observations: [
                                    {
                                      allocationId: a.id,
                                      status: e.target.value,
                                      expectedVersion: o?.version ?? 0,
                                      remarks: "",
                                    },
                                  ],
                                  idempotencyKey: crypto.randomUUID(),
                                },
                              })
                            }
                          >
                            <option value="">{tr("Choose status", "स्थिति चुनें")}</option>
                            {["PRESENT", "ABSENT", "ON_LEAVE", "OUTPASS_ACTIVE", "UNKNOWN"].map(
                              (s) => (
                                <option key={s} value={s}>
                                  {label(s)}
                                </option>
                              ),
                            )}
                          </select>
                        )}
                      </CardContent>
                    </Card>
                  );
                })}
            </>
          )}
          {tab === "requests" && !kind && (
            <>
              {can("hostel.manage_residents") && (
                <Button onClick={() => setForm({ action: "consent-request" })}>
                  {tr("Request guardian consent", "अभिभावक की सहमति माँगें")}
                </Button>
              )}
              <div className="flex flex-wrap gap-3">
                <Link className="rounded-xl border px-4 py-3" href="/portal/hostel/leave">
                  {tr("Review leave and parent consent", "छुट्टी और अभिभावक सहमति की समीक्षा")}
                </Link>
                <Link className="rounded-xl border px-4 py-3" href="/portal/hostel/gate-passes">
                  {tr("Issue authorized outpass", "स्वीकृत बाहर जाने की अनुमति जारी करें")}
                </Link>
              </div>
              {data.passes.map((p) => (
                <Card key={p.id}>
                  <CardContent className="space-y-3 p-5">
                    <h3 className="font-semibold">
                      {p.passNumber} · {p.pickupPersonName}
                    </h3>
                    <p className="text-muted-foreground text-xs">
                      QR: GATEPASS:{p.passNumber} · {p.status} ·{" "}
                      {new Date(p.validUntil).toLocaleString(language === "hi" ? "hi-IN" : "en-IN")}
                    </p>
                    <div className="flex flex-wrap gap-2">
                      <Button variant="outline" onClick={() => window.print?.()}>
                        {tr("Print pass", "पास प्रिंट")}
                      </Button>
                    {p.status === "APPROVED" && can("hostel.manage_residents") && (
                      <Button onClick={() => setForm({ action: "release", id: p.id })}>
                        {tr("Verify handover & departure", "सुपुर्दगी और प्रस्थान सत्यापित करें")}
                      </Button>
                    )}
                    {p.status === "RELEASED" && can("hostel.manage_residents") && (
                      <Button
                        onClick={() =>
                          setPending({
                            path: `/api/v1/school/hostel/gate-passes/${p.id}/return`,
                            payload: {},
                          })
                        }
                      >
                        {tr("Confirm physical return", "वास्तविक वापसी की पुष्टि")}
                      </Button>
                    )}
                    </div>
                  </CardContent>
                </Card>
              ))}
            </>
          )}
          {(tab === "requests" || tab === "more") && (
            <>
              {!kind ? (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {hostelModules
                    .filter((m) => m.group === tab && can(hostelRecordPermissions[m.kind]))
                    .map((m) => (
                      <button
                        key={m.kind}
                        className="bg-card min-h-16 rounded-2xl border p-5 text-left font-medium"
                        onClick={() => {
                          setKind(m.kind);
                          setCursor("");
                        }}
                      >
                        {language === "hi" ? m.hi : m.en}{" "}
                        <span className="float-right" aria-hidden>
                          →
                        </span>
                      </button>
                    ))}
                </div>
              ) : (
                <>
                  <div className="flex flex-wrap justify-between gap-3">
                    <Button
                      variant="outline"
                      onClick={() => {
                        setKind("");
                        setCursor("");
                      }}
                    >
                      {tr("Back to modules", "विभागों पर वापस")}
                    </Button>
                    <Button onClick={() => setForm({ action: "record", kind })}>
                      {tr("Create record", "नया रिकॉर्ड")}
                    </Button>
                  </div>
                  <h2 className="text-xl font-semibold">
                    {hostelModules.find((m) => m.kind === kind)?.[language === "hi" ? "hi" : "en"]}
                  </h2>
                  {data.records.length ? (
                    data.records.map((r) => (
                      <button
                        key={r.id}
                        onClick={() => setSelected(r)}
                        className="bg-card block w-full rounded-2xl border p-5 text-left"
                      >
                        <strong>{r.title}</strong>
                        <span className="text-muted-foreground mt-1 block text-sm">
                          {label(r.status)} · {label(r.priority)}
                          {r.dueAt ? " · " + new Date(r.dueAt).toLocaleString() : ""}
                        </span>
                      </button>
                    ))
                  ) : (
                    <p className="text-muted-foreground rounded-2xl border p-8 text-center">
                      {tr("No records in this view", "इस दृश्य में कोई रिकॉर्ड नहीं")}
                    </p>
                  )}
                  <p className="text-muted-foreground text-sm">
                    {tr("Matching records", "मिलते रिकॉर्ड")}: {data.totalRecords}
                  </p>
                  {data.nextCursor && (
                    <Button onClick={() => setCursor(data.nextCursor!)}>
                      {tr("Next page", "अगला पृष्ठ")}
                    </Button>
                  )}
                  {cursor && (
                    <Button variant="outline" onClick={() => setCursor("")}>
                      {tr("First page", "पहला पृष्ठ")}
                    </Button>
                  )}
                </>
              )}
              {tab === "more" && !kind && (
                <div className="grid gap-3 rounded-2xl border p-5">
                  {can("hostel.manage_inventory") && (
                    <Button variant="outline" onClick={() => setIntegration("inventory")}>
                      {tr("Central inventory", "केंद्रीय भंडार")}
                    </Button>
                  )}
                  {can("hostel.view_fees") && (
                    <Button variant="outline" onClick={() => setIntegration("fees")}>
                      {tr("Hostel fees", "छात्रावास शुल्क")}
                    </Button>
                  )}
                  <Link href="/portal/employee">{tr("My Workspace", "मेरा कार्यस्थल")}</Link>
                  <Link href="/portal/notifications">{tr("Notifications", "सूचनाएँ")}</Link>
                  <Button
                    variant="outline"
                    onClick={() => {
                      const csv = [
                        "Building,Room,Total beds,Occupied,Available,Reserved",
                        ...rooms.map((r) =>
                          [
                            r.buildingName,
                            r.roomNumber,
                            ...["ALL", "OCCUPIED", "AVAILABLE", "RESERVED"].map(
                              (s) =>
                                data.beds.filter(
                                  (b) => b.roomId === r.id && (s === "ALL" || b.status === s),
                                ).length,
                            ),
                          ]
                            .map(
                              (v) =>
                                '"' +
                                String(v)
                                  .replace(/^[=+@-]/, "'")
                                  .replaceAll('"', '""') +
                                '"',
                            )
                            .join(","),
                        ),
                      ].join("\r\n");
                      const url = URL.createObjectURL(
                        new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8" }),
                      );
                      const a = document.createElement("a");
                      a.href = url;
                      a.download = "hostel-occupancy.csv";
                      a.click();
                      URL.revokeObjectURL(url);
                    }}
                  >
                    {tr("Export occupancy CSV", "आवंटन CSV निर्यात")}
                  </Button>
                  <Button
                    variant="outline"
                    onClick={() => {
                      const csv = buildHostelReportCsv({
                        headers: ["Date", "Session", "Total", "Present", "Absent", "On Leave", "Outpass"],
                        rows: (data.attendanceHistory ?? []).map((h) => [
                          h.date,
                          h.session,
                          h.total,
                          h.present,
                          h.absent,
                          h.onLeave,
                          h.outpass,
                        ]),
                      });
                      const url = URL.createObjectURL(
                        new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8" }),
                      );
                      const a = document.createElement("a");
                      a.href = url;
                      a.download = "hostel-attendance-report.csv";
                      a.click();
                      URL.revokeObjectURL(url);
                    }}
                  >
                    {tr("Export attendance CSV", "उपस्थिति CSV निर्यात")}
                  </Button>
                </div>
              )}
            </>
          )}
        </>
      )}
      {tab === "more" && !kind && integration && ledger && (
        <Card>
          <CardContent className="grid gap-3 p-5">
            {integration === "fees" ? (
              <>
                <h2 className="font-semibold">
                  {tr("Hostel and mess fees", "छात्रावास और भोजनालय शुल्क")}
                </h2>
                {ledger.fees.map((fee) => (
                  <p key={fee.id}>
                    {name(fee.studentId)} · {fee.category} · {fee.currency}{" "}
                    {(Number(fee.amountMinor) / 100).toFixed(2)} · {fee.invoiceStatus}
                  </p>
                ))}
                {ledger.fees.length === 0 && (
                  <p>
                    {tr("No hostel or mess fee lines found", "छात्रावास या भोजनालय शुल्क नहीं मिला")}
                  </p>
                )}
              </>
            ) : (
              <>
                <h2 className="font-semibold">
                  {tr("Central stock requests", "केंद्रीय भंडार अनुरोध")}
                </h2>
                <Button onClick={() => setForm({ action: "stock-request" })}>
                  {tr("Request central stock", "केंद्रीय भंडार से सामान माँगें")}
                </Button>
                {ledger.requests.map((request) => (
                  <p key={request.id}>
                    {request.reason} · {label(request.status)}
                  </p>
                ))}
              </>
            )}
          </CardContent>
        </Card>
      )}
      <nav
        aria-label={tr("Hostel navigation", "छात्रावास नेविगेशन")}
        className="bg-background/95 sticky bottom-0 z-30 mx-auto flex w-full max-w-5xl border-t pb-[env(safe-area-inset-bottom)] backdrop-blur"
      >
        {nav.map((n) => (
          <button
            key={n.key}
            aria-current={tab === n.key ? "page" : undefined}
            onClick={() => {
              setTab(n.key);
              setKind("");
              setCursor("");
            }}
            className={`flex min-h-16 min-w-0 flex-1 flex-col items-center justify-center gap-1 px-1 text-xs ${tab === n.key ? "text-primary font-semibold" : "text-muted-foreground"}`}
          >
            <n.icon size={21} />
            <span>{label(n.key)}</span>
          </button>
        ))}
      </nav>
      {studentProfileId && data ? (() => {
        const detail = (data.studentDetails ?? []).find((d) => d.studentId === studentProfileId);
        const alloc = data.allocations.find((a) => a.studentId === studentProfileId);
        const stuLeaves = data.leaves.filter((l) => l.studentId === studentProfileId);
        return (
          <div
            className="fixed inset-0 z-40 flex items-end justify-center bg-black/40 p-2 sm:items-center"
            role="dialog"
            aria-modal="true"
            aria-label={tr("Student hostel profile", "विद्यार्थी छात्रावास प्रोफ़ाइल")}
          >
            <section className="bg-background max-h-[90dvh] w-full max-w-xl space-y-4 overflow-y-auto rounded-2xl border p-5 shadow-xl">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h2 className="text-lg font-semibold">{detail?.displayName ?? name(studentProfileId)}</h2>
                  <p className="text-muted-foreground text-sm">
                    {detail?.admissionNumber ?? ""}
                    {detail?.className ? ` · ${detail.className} ${detail.sectionName ?? ""}` : ""}
                  </p>
                </div>
                <Button variant="outline" onClick={() => setStudentProfileId("")}>
                  {tr("Close", "बंद करें")}
                </Button>
              </div>
              {alloc ? (
                <p className="rounded-xl border p-3 text-sm">
                  Room {rooms.find((r) => r.id === alloc.roomId)?.roomNumber ?? "-"} · Bed{" "}
                  {data.beds.find((b) => b.id === alloc.bedId)?.code ?? "-"}
                </p>
              ) : null}
              {detail?.guardians.length ? (
                <div className="space-y-1">
                  <h3 className="text-sm font-semibold">{tr("Authorized guardians", "अधिकृत अभिभावक")}</h3>
                  {detail.guardians.map((g) => (
                    <p key={g.relationshipId} className="text-sm">
                      {g.fullName} ({g.relationshipType}) {g.phone ? `· ${g.phone}` : ""}
                    </p>
                  ))}
                </div>
              ) : null}
              <div className="space-y-1">
                <h3 className="text-sm font-semibold">
                  {tr("Recent leave history", "छुट्टी इतिहास")} ({stuLeaves.length})
                </h3>
                {stuLeaves.slice(0, 5).map((l) => (
                  <p key={l.id} className="text-muted-foreground text-sm">
                    {l.destination} · {l.departureAt.slice(0, 10)} → {l.returnBy.slice(0, 10)} · {l.status}
                  </p>
                ))}
              </div>
            </section>
          </div>
        );
      })() : null}
      {(form || selected) && (
        <div
          className="fixed inset-0 z-40 flex items-end justify-center bg-black/40 p-2 sm:items-center"
          role="dialog"
          aria-modal="true"
          aria-label={tr("Hostel record", "छात्रावास रिकॉर्ड")}
        >
          <section className="bg-background max-h-[90dvh] w-full max-w-xl overflow-y-auto rounded-2xl border p-5 shadow-xl">
            <div className="mb-4 flex justify-between gap-3">
              <h2 className="text-lg font-semibold">
                {selected?.title ?? tr("Hostel workflow", "छात्रावास कार्य")}
              </h2>
              <Button
                variant="outline"
                onClick={() => {
                  setForm(null);
                  setSelected(null);
                }}
              >
                {tr("Close", "बंद करें")}
              </Button>
            </div>
            {form
              ? renderForm()
              : selected && (
                  <div className="space-y-4">
                    <p className="whitespace-pre-wrap">{selected.payload.request?.description}</p>
                    <HostelAttachments
                      key={selected.id}
                      recordId={selected.id}
                      language={language}
                    />
                    <p>{label(selected.status)}</p>
                    {data?.events
                      .filter((e) => e.recordId === selected.id)
                      .map((e) => (
                        <p key={e.id} className="border-l-2 pl-3 text-sm">
                          {label(e.action)} · {e.payload.remarks} · {e.createdAt}
                        </p>
                      ))}
                    <form
                      className="grid gap-4"
                      onSubmit={(e) => {
                        e.preventDefault();
                        const f = new FormData(e.currentTarget);
                        setPending({
                          path: base,
                          method: "PATCH",
                          payload: {
                            id: selected.id,
                            expectedVersion: selected.version,
                            action: f.get("action"),
                            remarks: f.get("remarks"),
                            assignedUserId: f.get("assignedUserId") || undefined,
                            identityVerified: f.get("identity") === "on",
                            idempotencyKey: crypto.randomUUID(),
                          },
                        });
                      }}
                    >
                      {select(
                        "action",
                        "Action",
                        "कार्रवाई",
                        [
                          "ACKNOWLEDGE",
                          "ASSIGN",
                          "START",
                          "COMPLETE",
                          "RESOLVE",
                          "CLOSE",
                          "REOPEN",
                          "APPROVE",
                          "REJECT",
                          "PUBLISH",
                          "CHECK_IN",
                          "CHECK_OUT",
                          "ESCALATE",
                          "FOLLOW_UP",
                          "CLEAR_ROOM",
                        ]
                          .filter((a) => {
                            try {
                              nextHostelRecordStatus(
                                selected.kind,
                                selected.status,
                                a as Parameters<typeof nextHostelRecordStatus>[2],
                              );
                              return true;
                            } catch {
                              return false;
                            }
                          })
                          .map((a) => ({ value: a, label: label(a) })),
                        true,
                      )}
                      {input(
                        "remarks",
                        "Action / resolution remarks",
                        "कार्रवाई / समाधान टिप्पणी",
                        "text",
                        true,
                      )}
                      {select(
                        "assignedUserId",
                        "Assign employee (for assignment)",
                        "कर्मचारी चुनें (नियुक्ति के लिए)",
                        ((data?.staffDirectory?.length ?? 0) > 0
                          ? data!.staffDirectory!.map((st) => ({
                              value: st.userId,
                              label: st.displayName,
                            }))
                          : (data?.assignments ?? []).map((a) => ({
                              value: a.userId,
                              label: a.userId,
                            }))),
                      )}
                      {selected.kind === "VISITOR" &&
                        checkbox("identity", "Visitor identity verified", "आगंतुक पहचान सत्यापित")}
                      <Button type="submit">{tr("Review action", "कार्रवाई की समीक्षा")}</Button>
                    </form>
                  </div>
                )}
          </section>
        </div>
      )}
      {pending && (
        <div
          className="fixed inset-0 z-50 grid place-items-center bg-black/50 p-4"
          role="alertdialog"
          aria-modal="true"
          aria-label={tr("Confirm hostel action", "छात्रावास कार्रवाई की पुष्टि")}
        >
          <div className="bg-background w-full max-w-md space-y-4 rounded-2xl p-6">
            <h2 className="text-lg font-semibold">
              {tr("Confirm hostel action", "छात्रावास कार्रवाई की पुष्टि")}
            </h2>
            <p>
              {tr(
                "Verify the details and physical observations. Your employee identity and server timestamp will be recorded.",
                "जानकारी और वास्तविक स्थिति की पुष्टि करें। आपकी कर्मचारी पहचान और सर्वर समय दर्ज होगा।",
              )}
            </p>
            {error && (
              <p role="alert" className="text-destructive">
                {error}
              </p>
            )}
            <div className="flex gap-3">
              <Button disabled={busy} onClick={() => void commit()}>
                {tr("Confirm", "पुष्टि करें")}
              </Button>
              <Button variant="outline" disabled={busy} onClick={() => setPending(null)}>
                {tr("Cancel", "रद्द करें")}
              </Button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
