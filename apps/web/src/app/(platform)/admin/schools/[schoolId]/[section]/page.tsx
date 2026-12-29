import { SchoolLink as Link } from "@/features/platform/school-control-navigation";
import { schoolNavigation } from "@/server/platform/school-navigation";
import { Circle, CircleCheck } from "lucide-react";
import { notFound } from "next/navigation";
import { authorizePlatformPermission } from "@arclivo/permissions/server";
import { AccessDeniedState, Badge, Card, CardContent, CardHeader, CardTitle } from "@arclivo/ui";
import type { ReactNode } from "react";
import { storageSize } from "@arclivo/portal-core";
import { formatBillingAmount, formatBillingDate } from "@/features/platform/billing-format";
import { ControlField, SchoolChangeConfirmation, SchoolControlForm } from "@/features/platform/school-control-form";
import { SchoolEmailForm } from "@/features/platform/school-email-form";
import { getSchoolEmailHistory } from "@/server/platform/school-communication.service";
import { SchoolInvitationForm } from "@/features/platform/school-invitation";
import { getSchoolInvitations } from "@/server/platform/school-accounts.service";
import { ActivateSchoolAction } from "@/features/platform/activate-school-action";
import { ApplyPlanFeaturesAction } from "@/features/platform/apply-plan-features-action";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { getPlatformSchoolDetail, PlatformReportingError } from "@/server/platform/platform-reporting.service";
import { getSchoolControlAccounts, getSchoolControlProfile, getSchoolControlUsage, schoolControl, schoolTypes } from "@/server/platform/school-control.service";
import { getApprovedSchoolBrandAssets, getSchoolControlAcademics, getSchoolControlBranches, getSchoolControlSales, getSchoolImportHistory } from "@/server/platform/school-control-settings.service";
import { getSchoolLifecyclePanel, getSchoolSubscriptionPanel } from "@/server/platform/school-control-operations.service";
import { SchoolPlanBuilder } from "@/features/platform/school-plan-builder";
import { getSchoolPlan } from "@/server/platform/school-plan.service";
import { getSchoolControlModules } from "@/server/platform/school-module-control.service";
import { getSchoolOnboarding } from "@/server/platform/school-onboarding.service";
import { getSchoolControlDocuments, schoolDocumentCategories } from "@/server/platform/school-documents.service";
import { getCompanyActivity } from "@/server/platform/company-activity.service";

function Panel({ title, children }: { title: string; children: ReactNode }) {
  return <Card className="school-panel min-w-0"><CardHeader><CardTitle>{title}</CardTitle></CardHeader><CardContent className="grid gap-3">{children}</CardContent></Card>;
}
function Empty({ children }: { children: ReactNode }) {
  return <p className="text-sm text-muted-foreground">{children}</p>;
}
function Jump({ href, children }: { href: string; children: ReactNode }) {
  return <Link className="text-sm font-medium text-primary hover:underline" href={href}>{children}</Link>;
}
function Values({ rows }: { rows: [string, ReactNode][] }) {
  return <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{rows.map(([label, value]) => <div key={label}>
    <dt className="text-xs text-muted-foreground">{label}</dt><dd className="break-words text-sm font-medium">{value ?? "Unavailable"}</dd>
  </div>)}</dl>;
}

type Actor = NonNullable<Awaited<ReturnType<typeof getVerifiedPlatformActor>>>;
type School = NonNullable<Awaited<ReturnType<typeof getPlatformSchoolDetail>>>;
type Context = { actor: Actor; school: School; path: string; api: string };

const profileGroups = [
  { title: "School identity", fields: [
    ["name","School name",200],["legalName","Legal name",240],["shortName","Short name",80],
    ["registrationNumber","Registration number",100],["affiliationNumber","Affiliation number",100],
    ["udise","UDISE code",11],["educationBoard","Education board",160],["medium","Medium of instruction",80],
  ] },
  { title: "Official contact", fields: [["email","Official email",254],["phone","Official phone",40]] },
  { title: "Address", fields: [
    ["addressLine1","Street address",200],["addressLine2","Locality",200],["city","City",120],
    ["district","District",120],["stateProvince","State or province",120],["postalCode","Postal code",24],
  ] },
] satisfies { title: string; fields: [string,string,number][] }[];

async function can(actor: Actor, permission: string) {
  const result = await authorizePlatformPermission({ actor, permission });
  return result.allowed && result.scope === "PLATFORM";
}

async function sectionView(section: string, { actor, school, path, api }: Context, page: number) {
  switch (section) {
    case "profile": {
      const [data, editable] = await Promise.all([getSchoolControlProfile(actor, school.id), can(actor, "platform.schools.manage")]);
      if (!data) notFound();
      const branding = editable ? await getApprovedSchoolBrandAssets(actor, school.id) : null;
      const options: Array<readonly [string, string]> = [["remove", "Remove current assignment"], ...(branding?.assets.map((asset) => [asset.id, asset.originalFilename] as const) ?? [])];
      const fields: Record<string, string | null | undefined> = { ...data.profile, name: data.name, district: data.metadata?.district,
        udise: data.metadata?.udise, medium: data.metadata?.medium, shortName: data.metadata?.short_name };
      return <Panel title="School profile">
        {editable && data.status !== "ARCHIVED" ? <SchoolControlForm key={data.updatedAt.toISOString()} endpoint={api + "/profile"} method="PATCH" label="Save profile"
          payload={{ version: data.updatedAt.toISOString() }} nullFields={["schoolType"]} fields={<>
            <Empty>The school code, tenant slug and domain links stay the same when the display name changes.</Empty>
            {profileGroups.map((group,index) => <fieldset key={group.title} className="grid min-w-0 gap-3 border-t pt-3 sm:grid-cols-2 xl:grid-cols-3">
              <legend className="pr-3 text-sm font-semibold">{group.title}</legend>
              {group.fields.map(([name,label,limit]) => <ControlField key={name} name={name} label={label}
                value={fields[name]} maxLength={limit} required={name === "name"} minLength={name === "name" ? 2 : undefined}
                pattern={name === "udise" ? "[0-9]{11}" : undefined}
                type={name === "email" ? "email" : name === "phone" ? "tel" : undefined} />)}
              {index === 0 && <ControlField name="schoolType" label="School type" options={schoolTypes} value={data.profile?.schoolType} />}
            </fieldset>)}
          </>} /> : <Values rows={profileGroups.flatMap(({fields: group}) => group.map(([key,label]): [string, ReactNode] => [label, fields[key]]))} />}
        <div className="flex flex-wrap gap-3 border-t pt-3">{data.profile?.email && <Jump href={"mailto:" + data.profile.email}>Email official contact</Jump>}
          {data.profile?.phone && <Jump href={"tel:" + data.profile.phone.replace(/[^+0-9]/g, "")}>Call official contact</Jump>}
          {await can(actor, "platform.schools.documents.manage") && <Jump href={path + "/documents"}>Registration and branding documents</Jump>}</div>
        {branding && data.status !== "ARCHIVED" && <details className="rounded-lg border p-3">
          <summary className="cursor-pointer font-medium">School logo and favicon</summary>
          <div className="mt-3 space-y-2">
            <Empty>{branding.profile?.logoAssetId ? "School logo assigned." : "No school logo assigned."} {branding.profile?.faviconAssetId ? "Favicon assigned." : "No favicon assigned."}</Empty>
            {branding.assets.length === 0 && <Empty>Upload and approve branding images in the school media workspace to make them available here.</Empty>}
            <SchoolControlForm endpoint={api + "/control/branding"} label="Apply branding" booleanFields={["confirm"]}
              fields={<><ControlField name="logo" label="Public school logo" options={options} /><ControlField name="favicon" label="Public favicon" options={options} />
                <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="confirm" required />Confirm public use of the selected branding.</label></>} />
          </div>
        </details>}
      </Panel>;
    }
    case "accounts": {
      const [{ rows, inviteRoles }, intake, invitations, manage] = await Promise.all([
        getSchoolControlAccounts(actor, school.id), getSchoolOnboarding(actor, school.id),
        getSchoolInvitations(actor, school.id), can(actor, "platform.schools.accounts.manage"),
      ]);
      const branches = manage && await can(actor, "platform.branches.view") ? await getSchoolControlBranches(actor, school.id) : [];
      const notes = intake?.intake && typeof intake.intake === "object" ? intake.intake as Record<string, unknown> : {};
      const intakeField = (key: string) => typeof notes[key] === "string" ? notes[key] as string : undefined;
      const now = new Date();
      const owners = rows.filter((row) => row.role.key === "SCHOOL_OWNER" && row.status === "ACTIVE"
        && row.membership.status === "ACTIVE" && row.membership.user.status === "ACTIVE" && row.startsAt <= now && !row.expiresAt);
      return <Panel title="Owners and administrators">
        {manage && ["DRAFT", "PENDING", "TRIAL", "ACTIVE"].includes(school.status) && <details className="rounded-lg border p-3">
          <summary className="cursor-pointer font-medium">Invite a school owner or administrator</summary>
          <div className="mt-3"><SchoolInvitationForm key={inviteRoles.join()} inviteRoles={inviteRoles} endpoint={api + "/control/invite-account"} branches={branches.filter((branch) => branch.isActive).map(({ id, name }) => ({ id, name }))}
            ownerName={intakeField("ownerName")} ownerEmail={intakeField("ownerEmail")} adminName={intakeField("adminName")} adminEmail={intakeField("adminEmail")} /></div>
        </details>}
        {rows.length ? <ul className="divide-y border-border">{rows.map((assignment) => {
          const isOwner = assignment.role.key === "SCHOOL_OWNER";
          const successors = owners.filter((row) => row.id !== assignment.id);
          return <li className="grid gap-2 py-3" key={assignment.id}>
            <div className="flex flex-wrap items-center gap-2"><strong>{assignment.membership.user.displayName ?? "School account"}</strong><Badge variant="outline">{assignment.role.displayName}</Badge></div>
            <Values rows={[["Email", assignment.membership.user.email],["Mobile", assignment.membership.user.phone],
              ["Account", assignment.membership.status],["Assignment", assignment.status],["Branch scope", assignment.branch?.name ?? "School"],
              ["Email verification", assignment.membership.user.emailVerifiedAt ? "Verified" : "Unverified"],
              ["Last login", formatBillingDate(assignment.membership.user.lastLoginAt)]]} />
            {manage && school.status !== "ARCHIVED" && assignment.status === "ACTIVE" && (!isOwner || successors.length > 0) &&
              <details className="rounded-lg border p-3">
                <summary className="cursor-pointer text-sm font-medium">{isOwner ? "Transfer ownership" : "Remove administrator access"}</summary>
                <div className="mt-3"><SchoolControlForm endpoint={api + "/control/remove-account-role"}
                  label={isOwner ? "Transfer ownership" : "Remove role"} payload={{ assignmentId: assignment.id }} booleanFields={["confirm"]}
                  fields={<>{isOwner && <ControlField name="successorId" label="Incoming owner" required
                    options={successors.map((row) => [row.id, row.membership.user.displayName] as const)} />}
                    <SchoolChangeConfirmation text={isOwner ? "Remove the outgoing owner role. The incoming owner retains school access." : "Remove this administrator role from the selected school."} />
                  </>} /></div>
              </details>}
            {manage && school.status !== "ARCHIVED" && assignment.status === "ACTIVE" &&
              (assignment.membership.status === "SUSPENDED" || assignment.membership.status === "ACTIVE" && (!isOwner || successors.length > 0)) &&
              <details className="rounded-lg border p-3">
                <summary className="cursor-pointer text-sm font-medium">{assignment.membership.status === "SUSPENDED" ? "Restore school access" : "Suspend school access"}</summary>
                <div className="mt-3"><SchoolControlForm endpoint={api + "/control/account-access"}
                  label={assignment.membership.status === "SUSPENDED" ? "Restore school access" : "Suspend school access"}
                  payload={{ assignmentId: assignment.id, access: assignment.membership.status === "SUSPENDED" ? "restore" : "suspend" }}
                  booleanFields={["confirm"]} fields={<SchoolChangeConfirmation text="Apply this membership change for the selected school." />} /></div>
              </details>}
          </li>;
        })}</ul> : <Empty>No owner or administrator assignments are visible for this school.</Empty>}
        {!!invitations.length && <div className="border-t pt-3"><h3 className="font-semibold">Recent invitations</h3>
          <ul className="divide-y border-border">{invitations.map((row) => <li key={row.id} className="grid gap-2 py-3">
            <p className="text-sm">{row.display_name} · {row.email} · {row.role_key.replaceAll("_", " ")}{row.branch_name ? " · " + row.branch_name : ""}</p>
            <p className="text-sm text-muted-foreground">{row.accepted_at ? "Accepted" : row.revoked_at ? "Cancelled" : row.expires_at <= now ? "Expired" : "Expires " + formatBillingDate(row.expires_at)}</p>
            {manage && !row.accepted_at && !row.revoked_at && row.expires_at > now && <details><summary className="cursor-pointer text-sm">Cancel invitation</summary>
              <SchoolControlForm endpoint={api + "/control/revoke-invitation"} label="Cancel invitation" payload={{ invitationId: row.id }}
                booleanFields={["confirm"]} fields={<SchoolChangeConfirmation text="Cancel this link before it is accepted." />} />
            </details>}
          </li>)}</ul>
        </div>}
      </Panel>;
    }
    case "branches": {
      const [branches, editable] = await Promise.all([getSchoolControlBranches(actor, school.id), can(actor, "platform.branches.manage")]);
      return <Panel title="Branches">
        {editable && !["ARCHIVED","SUSPENDED","INACTIVE"].includes(school.status) && <Jump href={"/admin/create/branch?origin=school&schoolId=" + school.id}>Add branch</Jump>}
        {branches.length ? branches.map((branch) => <details id={"branch-" + branch.id} className="scroll-mt-20 rounded-lg border p-3 target:border-primary" key={branch.id}>
          <summary className="cursor-pointer font-medium">{branch.name} · {branch.code} · {branch.isActive ? "Active" : "Inactive"}{branch.isPrimary ? " · Primary" : ""}</summary>
          <div className="mt-3">{editable && school.status !== "ARCHIVED" ? <SchoolControlForm endpoint={api + "/control/branch"} label="Save branch"
            payload={branch.isPrimary ? { branchId: branch.id, active: true } : { branchId: branch.id }} booleanFields={branch.isPrimary ? [] : ["active"]} fields={<>
              <div className="grid gap-3 md:grid-cols-2">
                <ControlField name="name" label="Name" value={branch.name} required /><ControlField name="phone" label="Phone" value={branch.phone} />
                <ControlField name="email" label="Email" value={branch.email} type="email" /><ControlField name="address" label="Address" value={branch.addressLine1} />
                <ControlField name="city" label="City" value={branch.city} /><ControlField name="state" label="State" value={branch.stateProvince} />
              </div>
              {!branch.isPrimary && <label className="flex items-center gap-2 text-sm"><input name="active" type="checkbox" defaultChecked={branch.isActive} />Active branch</label>}
              <ControlField name="reason" label="Reason (at least 5 characters)" minLength={5} required />
            </>} /> : <Values rows={[["Email", branch.email],["Phone", branch.phone],["City", branch.city]]} />}</div>
        </details>) : <Empty>No branches have been configured.</Empty>}
        <Jump href={"/admin/branches?schoolId=" + school.id}>Open branch directory</Jump>
      </Panel>;
    }
    case "subscription": {
      const [{ subscription: sub, events }, manage, trialPermission] = await Promise.all([
        getSchoolSubscriptionPanel(actor, school.id), can(actor, "platform.subscriptions.manage"), can(actor, "platform.subscriptions.trials.manage"),
      ]);
      const trial = sub?.status === "TRIALING" && !!sub.trialEndsAt && sub.trialEndsAt > new Date();
      return <Panel title="Subscription and trial">
        {sub ? <Values rows={[["Plan", sub.planVersion.plan.code],["Status", sub.status === "TRIALING" && !trial ? "EXPIRED" : sub.status],["Billing cycle", sub.billingCycle],
          ["Subscription price", formatBillingAmount(sub.currency, sub.agreedPriceMinor)],["Current period start", formatBillingDate(sub.currentPeriodStart)],
          ["Current period end", formatBillingDate(sub.currentPeriodEnd)],["Renews on", formatBillingDate(sub.renewalAt)],
          ["Trial ends", formatBillingDate(sub.trialEndsAt)],["Grace period ends", formatBillingDate(sub.graceEndsAt)]]} /> :
          <Empty>No subscription has been assigned.</Empty>}
        {trial && sub?.trialEndsAt && <p className="text-sm">Trial time remaining {Math.ceil((sub.trialEndsAt.getTime() - Date.now()) / 86_400_000)} days</p>}
        <div className="flex flex-wrap gap-3"><Jump href={"/admin/subscriptions?schoolId=" + school.id}>Open subscriptions</Jump>
          {manage && <Jump href={"/admin/billing/workflows/subscription?schoolId=" + school.id + "&trial=1"}>Start trial or assign subscription</Jump>}
          <Jump href={path + "/modules"}>Included modules</Jump><Jump href={path + "/usage"}>Plan limits</Jump></div>
        {trial && trialPermission && <details className="rounded-lg border p-3"><summary className="cursor-pointer font-medium">Change trial duration</summary>
          <div className="mt-3 grid gap-4 md:grid-cols-2">
            {(["extend","shorten","end"] as const).map((operation) => <SchoolControlForm key={operation} endpoint={api + "/control/trial"}
              label={operation === "end" ? "End trial" : operation === "extend" ? "Extend trial" : "Shorten trial"} payload={{ operation }}
              booleanFields={operation === "end" ? ["confirm"] : []}
              fields={operation === "end" ? <SchoolChangeConfirmation text="End the trial and remove time-limited entitlements." /> :
                <><ControlField name="days" label="Days" type="number" required /><ControlField name="reason" label="Reason" required /></>} />)}
          </div>
        </details>}
        {sub && manage && (["TRIALING", "PENDING_PAYMENT"].includes(sub.status) || sub.status === "EXPIRED" && sub.trialEndsAt) &&
          <details className="rounded-lg border p-3"><summary className="cursor-pointer font-medium">{sub.trialEndsAt ? "Convert trial to paid" : "Activate paid subscription"}</summary>
            <div className="mt-3 space-y-2">
              <Jump href={"/admin/billing/workflows/invoice?subscriptionId=" + sub.id}>Create subscription invoice</Jump>
              <SchoolControlForm endpoint={api + "/control/confirm-payment"} label="Confirm paid subscription" booleanFields={["confirm"]}
                fields={<><ControlField name="invoiceNumber" label="Paid invoice number" required />
                  <SchoolChangeConfirmation text="Confirm that the existing invoice covers this subscription period." /></>} />
            </div>
          </details>}
        {!!events.length && <ul className="divide-y border-t">{events.map((event) => <li key={event.id} className="flex flex-wrap justify-between gap-2 py-2 text-sm">
          <span>{event.eventType.replaceAll("_", " ")}</span><span className="text-muted-foreground">{formatBillingDate(event.createdAt)}</span>
        </li>)}</ul>}
      </Panel>;
    }
    case "custom-plan": {
      const data = await getSchoolPlan(actor, school.id);
      return <SchoolPlanBuilder key={school.id} data={data} />;
    }
    case "modules": {
      const [modules, manage, onboarding] = await Promise.all([getSchoolControlModules(actor, school.id),
        can(actor, "platform.schools.features.manage"), getSchoolOnboarding(actor, school.id)]);
      const editable = manage && !modules.some(m => m.customPlan);
      const requested = onboarding?.intake && typeof onboarding.intake === "object" && "requestedModules" in onboarding.intake
        && Array.isArray(onboarding.intake.requestedModules) ? onboarding.intake.requestedModules : [];
      return <Panel title="School module control">
        {manage && <Jump href={path + "/custom-plan"}>Open Custom plan builder</Jump>}
        <Empty>Module configuration follows plan entitlements. Staff and students also need their school role permissions.</Empty>
        {!!requested.length && <Empty>Requested during onboarding · {modules.filter((module) => requested.includes(module.key)).map((module) => module.name).join(", ")}</Empty>}
        {editable && <ApplyPlanFeaturesAction schoolId={school.id} />}
        <div className="grid gap-3 md:grid-cols-2">{modules.map((feature) => <article key={feature.id} className="rounded-lg border p-3">
          <div className="flex flex-wrap justify-between gap-2"><h3 className="font-semibold">{feature.name}</h3><Badge variant={feature.enabled ? "success" : "outline"}>{feature.enabled ? "Effective" : "Off"}</Badge></div>
          <p className="mt-2 text-xs text-muted-foreground">{feature.inPlan ? "Included in plan" : feature.defaultEnabled ? "Default capability" : "Outside current plan"} · {feature.customPlan ? "Custom plan" : feature.override === null ? "Plan/default" : feature.override ? "Override on" : "Override off"}</p>
          {feature.description && <p className="mt-2 text-sm">{feature.description}</p>}
          {!!feature.prerequisites.length && <Empty>Requires {feature.prerequisites.map((key) => modules.find((candidate) => candidate.key === key)?.name ?? key).join(", ")}</Empty>}
          {feature.updatedAt && <Empty>Modified {formatBillingDate(feature.updatedAt)}</Empty>}
          {editable && <details className="mt-2"><summary className="cursor-pointer text-sm font-medium text-primary">Review configuration</summary>
            <div className="mt-2"><SchoolControlForm endpoint={api + "/control/module"} label="Apply module change" payload={{ key: feature.key }}
              booleanFields={["confirm"]} fields={<>
                <ControlField name="mode" label="Configuration" required options={[["enable","Enable"],["disable","Disable"],["reset","Restore plan default"]]} />
                <SchoolChangeConfirmation text="I reviewed the impact on access and dependent modules." />
              </>} /></div></details>}
        </article>)}</div>
      </Panel>;
    }

    case "usage": {
      const usage = await getSchoolControlUsage(actor, school.id);
      const rows = [["Active students",usage.active,"activeStudents"],["Teachers",usage.teachers,"teachers"],["Employees",usage.employees,"staff"],
        ["Active branches",usage.branches,"branches"],["Website pages",usage.pages,"websitePages"],["Storage including reservations",usage.storedBytes + usage.reservedBytes,"storageBytes"]] as const;
      return <Panel title="School usage and limits">
        <Empty>Plan {usage.plan ?? "unassigned"}</Empty>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{rows.map(([label, count, key]) => {
          const raw = usage.limits[key];
          const format = (n: bigint) => key === "storageBytes" ? storageSize(String(n)) : n.toLocaleString("en-IN");
          const maximum = typeof raw === "string" && /^\d+$/.test(raw) ? BigInt(raw) : null;
          const current = BigInt(count);
          const percent = maximum && maximum > 0n ? Number(current * 100n / maximum) : null;
          return <article className="rounded-lg border p-3" key={key}><h3 className="text-sm font-semibold">{label}</h3>
            <p className="my-2 text-sm tabular-nums">{format(current)} / {maximum !== null ? format(maximum) : key === "storageBytes" && raw === undefined ? "Not configured" : "No plan limit"}</p>
            {percent !== null && <progress className="w-full accent-primary" aria-label={label + " usage"} value={Math.min(100, percent)} max={100} />}
            {maximum !== null && <Empty>{current >= maximum ? "At or above limit" : format(maximum - current) + " remaining"}{percent !== null ? " · " + percent + "% used" : ""}</Empty>}
          </article>;
        })}</div>
        <Values rows={[["Registered students", usage.students],["Active parent accounts", usage.parents],["Stored files", usage.files]]} />
      </Panel>;
    }
    case "billing": {
      const canConfigureTax = await can(actor, "platform.billing.plans.publish");
      const totals = await schoolControl(actor, school.id, "platform.billing.invoices.view", (tx, id) =>
        tx.$queryRaw<Array<{ currency: string; invoices: number; invoiced: string; due: string }>>`
          SELECT currency, count(*)::int AS invoices, sum(total_minor::numeric)::text AS invoiced,
            coalesce(sum(greatest(total_minor::numeric - paid_minor::numeric, 0)) FILTER (WHERE status IN ('ISSUED','PARTIALLY_PAID','OVERDUE')),0)::text AS due
          FROM billing_invoices WHERE school_id = ${id}::uuid AND status NOT IN ('VOID','DRAFT') GROUP BY currency ORDER BY currency
        `);
      const payments = await schoolControl(actor, school.id, "platform.billing.payments.view", (tx, id) =>
        tx.$queryRaw<Array<{ currency: string; captured: string; last: Date }>>`
          SELECT currency, sum(amount_minor::numeric)::text AS captured,max(captured_at) AS last FROM billing_payments
          WHERE school_id = ${id}::uuid AND status = 'CAPTURED' AND captured_at IS NOT NULL GROUP BY currency
        `).catch(() => null);
      return <Panel title="School subscription billing">
        {totals.length ? totals.map((row) => <Values key={row.currency} rows={[
          ["Currency",row.currency],["Invoices",row.invoices],["Invoiced",formatBillingAmount(row.currency,row.invoiced)],["Outstanding",formatBillingAmount(row.currency,row.due)],
        ]} />) : <Empty>No issued invoices for this school.</Empty>}
        {payments?.map((row) => <Values key={row.currency} rows={[["Currently captured",formatBillingAmount(row.currency,row.captured)],["Last captured payment",formatBillingDate(row.last)]]} />)}
        <div className="flex flex-wrap gap-3"><Jump href={"/admin/billing/invoices?schoolId=" + school.id}>Invoices</Jump>
          <Jump href={"/admin/billing/payments?schoolId=" + school.id}>Payments</Jump><Jump href={"/admin/billing/refunds?schoolId=" + school.id}>Refunds</Jump>
          <Jump href={"/admin/billing/credit-notes?schoolId=" + school.id}>Credit notes</Jump>
          {canConfigureTax && <Jump href={"/admin/billing/settings?schoolId=" + school.id}>Invoice tax settings</Jump>}</div>
      </Panel>;
    }
    case "website": {
      const site = await schoolControl(actor, school.id, "platform.websites.view", (tx, id) => tx.website.findUnique({
        where: { schoolId: id }, select: { id: true, name: true, publicationStatus: true, updatedAt: true },
      }));
      return <Panel title="School website">
        {site ? <><Values rows={[["Name",site.name],["Publication status",site.publicationStatus],["Updated",formatBillingDate(site.updatedAt)],
          ["Published pages",school.website.publishedPageCount],["Draft pages",school.website.draftPageCount],["Primary domain",school.primaryDomain?.hostname]]} />
          <div className="flex flex-wrap gap-3">{[["Website builder","builder"],["Preview","preview"],["Publication","publishing"],["Version history","versions"]].map(([label, route]) =>
            <Jump key={route} href={"/admin/websites/" + site.id + "/" + route}>{label}</Jump>)}</div>
        </> : <Empty>No website record has been configured.</Empty>}
      </Panel>;
    }
    case "applications": {
      const canCreate = await can(actor, "platform.mobile_apps.create");
      const apps = await schoolControl(actor, school.id, "platform.mobile_apps.view", (tx, id) => tx.schoolApplication.findMany({
        where: { schoolId: id }, orderBy: { updatedAt: "desc" }, take: 20, select: {
          id: true, applicationName: true, status: true, configuration: { select: { applicationVersion: true } },
          pwaManifest: { select: { id: true } }, androidBuilds: { orderBy: { createdAt: "desc" }, select: { status: true }, take: 1 },
        },
      }));
      return <Panel title="School-specific applications">
        {apps.length ? apps.map((app) => <div className="grid gap-2 rounded border p-3" key={app.id}>
          <Values rows={[["Application",app.applicationName],["Configuration",app.status],["Version",app.configuration?.applicationVersion],
            ["Latest Android build",app.androidBuilds[0]?.status],["iPhone manifest",app.pwaManifest ? "Configured" : "Unconfigured"]]} />
          <div className="flex flex-wrap gap-3">{[["Management",""],["Android builds","/builds"],["iPhone setup","/iphone"],["Distribution","/distribution"],["Release history","/release-history"]].map(([label, route]) =>
            <Jump key={route} href={"/admin/mobile-apps/" + app.id + route}>{label}</Jump>)}</div>
        </div>) : <Empty>No school application has been configured.</Empty>}
        <div className="flex flex-wrap gap-3">
          {canCreate && ["ACTIVE", "TRIAL"].includes(school.status) && !apps.length && <Jump href={"/admin/mobile-apps/new?schoolId=" + school.id}>Configure school application</Jump>}
          <Jump href={"/admin/mobile-apps?schoolId=" + school.id}>Application console</Jump>
        </div>
      </Panel>;
    }
    case "domains": {
      const domains = await schoolControl(actor, school.id, "platform.domains.view", (tx, id) =>
        tx.domain.findMany({ where: { schoolId: id }, orderBy: [{ isPrimary: "desc" }, { createdAt: "desc" }], take: 50,
          select: { id: true, hostname: true, type: true, verificationStatus: true, certificateStatus: true, isPrimary: true, isActive: true } }));
      return <Panel title="School domains">{domains.length ? domains.map((domain) => <div className="rounded border p-3" key={domain.id}>
        <Jump href={"/admin/domains/" + domain.id}>{domain.hostname}</Jump>
        <Values rows={[["Domain type",domain.type],["Verification",domain.verificationStatus],["Stored HTTPS status",domain.certificateStatus],
          ["Routing",domain.isActive ? "Active record" : "Inactive record"],["Primary",domain.isPrimary ? "Yes" : "No"]]} />
      </div>) : <Empty>No domains assigned.</Empty>}<Jump href="/admin/domains">Domain management</Jump></Panel>;
    }
    case "support": {
      const tickets = await schoolControl(actor, school.id, "platform.support.view", (tx, id) =>
        tx.supportTicket.findMany({ where: { schoolId: id }, orderBy: { lastActivityAt: "desc" }, take: 30,
          select: { id: true, subject: true, ticketNumber: true, priority: true, status: true, lastActivityAt: true } }));
      return <Panel title="School support history">
        {tickets.length ? <ul className="divide-y">{tickets.map((ticket) => <li className="flex flex-wrap items-center justify-between gap-2 py-3" key={ticket.id}>
          <div><Jump href={"/admin/support/tickets/" + ticket.id}>{ticket.ticketNumber} · {ticket.subject}</Jump><p className="text-xs text-muted-foreground">{formatBillingDate(ticket.lastActivityAt)}</p></div>
          <Badge variant={ticket.priority === "URGENT" ? "destructive" : "outline"}>{ticket.priority} · {ticket.status}</Badge>
        </li>)}</ul> : <Empty>No support tickets for this school.</Empty>}
        <Jump href={"/admin/create/ticket?schoolId=" + school.id}>Create support ticket</Jump>
      </Panel>;
    }
    case "communications": {
      const messages = await getSchoolEmailHistory(actor, school.id);
      return <Panel title="School communications">
        <div className="flex flex-wrap gap-3">
          {school.profile.email && <Jump href={"mailto:" + school.profile.email}>Open email client</Jump>}
          {school.profile.phone && <Jump href={"tel:" + school.profile.phone.replace(/[^+0-9]/g, "")}>Call official contact</Jump>}
        </div>
        {["PENDING", "TRIAL", "ACTIVE"].includes(school.status) && <SchoolEmailForm endpoint={api + "/control"} />}
        <h3 className="border-t pt-3 font-semibold">Email history</h3>
        {messages.length ? <ul className="divide-y">{messages.map((message) => <li className="py-3" key={message.id}>
          <p className="font-medium">{message.subject}</p><Empty>{message.recipient} · {formatBillingDate(message.created_at)} · {message.status.toLowerCase().replaceAll("_", " ")}</Empty>
        </li>)}</ul> : <Empty>No email requests have been recorded for this school.</Empty>}
      </Panel>;
    }
    case "sales": {
      const { linked, partner, intake } = await getSchoolControlSales(actor, school.id);
      return <Panel title="Sales attribution">
        <Values rows={[["Reported acquisition",intake?.acquisition],["Reported reference",intake?.salesReference],
          ["Assigned Sales Partner",partner?.displayName],["Lead reference",linked?.lead.referenceCode],["Prospect reference",linked?.prospect?.referenceCode],
          ["Linked onboarding",linked?.referenceCode],["Onboarding stage",linked?.stage]]} />
        {linked ? <Jump href={"/admin/sales/onboarding/" + linked.id}>Open linked onboarding</Jump> :
          <SchoolControlForm endpoint={api + "/control/sales-link"} label="Link reviewed onboarding" fields={<>
            <Empty>Link an existing Sales CRM onboarding record to preserve its original lead and partner history.</Empty>
            <ControlField name="reference" label="CRM onboarding reference" required /><ControlField name="reason" label="Review reason" required />
          </>} />}
      </Panel>;
    }
    case "documents": {
      const docs = await getSchoolControlDocuments(actor, school.id);
      return <Panel title="Private school documents">
        {school.status !== "ARCHIVED" && <details className="rounded border p-3"><summary className="cursor-pointer font-medium">Upload document</summary>
          <div className="mt-3"><SchoolControlForm endpoint={api + "/documents"} label="Upload" multipart reset fields={<>
            <div className="grid gap-3 sm:grid-cols-2"><ControlField name="category" label="Category" required options={schoolDocumentCategories} />
            <ControlField name="reference" label="Reference" /><ControlField name="issued" label="Issue date" type="date" /><ControlField name="expires" label="Expiry date" type="date" />
            <ControlField name="replace" label="Replace an existing version" options={docs.filter((doc) => !doc.superseded_at).map((doc) => [doc.id, doc.filename + " · " + doc.category] as const)} /></div>
            <label className="grid gap-1 text-sm font-medium">PDF or image, up to 10 MB<input name="file" type="file" required accept="application/pdf,image/png,image/jpeg" /></label>
          </>} /></div>
        </details>}
        {docs.length ? <ul className="divide-y">{docs.map((doc) => <li key={doc.id} className="flex flex-wrap justify-between gap-3 py-3">
          <div><p className="font-medium">{doc.filename} · v{doc.version}</p><Empty>{doc.category} · {doc.superseded_at ? "Superseded" : doc.verified_at ? "Verified" : "Pending review"}{doc.reference ? " · " + doc.reference : ""}</Empty>
            <Empty>Issued {formatBillingDate(doc.issued)} · Expires {formatBillingDate(doc.expires)}</Empty></div>
          <div className="flex flex-wrap items-center gap-3">
            <a className="text-sm text-primary hover:underline" href={api + "/documents/" + doc.id + "?view=1"}>Preview</a>
            <a className="text-sm text-primary hover:underline" href={api + "/documents/" + doc.id}>Download</a>
            {!doc.verified_at && !doc.superseded_at && <SchoolControlForm endpoint={api + "/documents/" + doc.id} label="Mark verified" />}</div>
        </li>)}</ul> : <Empty>No private school documents.</Empty>}
      </Panel>;
    }

    case "activity": {
      const result = await getCompanyActivity(actor, { school: school.id, page });
      return <Panel title="School activity history">
        <a className="text-sm text-primary hover:underline" href={"/api/v1/platform/company/activity?format=csv&school=" + school.id}>Export activity CSV</a>
        {result.items.length ? <ul className="divide-y">{result.items.map((event) => <li key={event.id} className="flex flex-wrap justify-between gap-3 py-3 text-sm">
          <div className="min-w-0"><p className="font-medium">{event.action}</p><Empty>{event.actor ?? "Unavailable"} · {event.entityType} · {event.status}</Empty></div>
          <span className="shrink-0 text-xs text-muted-foreground">{formatBillingDate(event.date)}</span>
        </li>)}</ul> : <Empty>No school-linked activity is available.</Empty>}
        <nav className="flex flex-wrap gap-3" aria-label="School activity pages">
          {page > 0 && <Jump href={"?page=" + (page - 1)}>Previous</Jump>}
          {(page + 1) * result.size < result.total && <Jump href={"?page=" + (page + 1)}>Next</Jump>}
          <Jump href={"/admin/activity?school=" + school.id}>Activity filters</Jump>
        </nav>
      </Panel>;
    }
    case "settings": {
      const [sessions, profile, editable] = await Promise.all([
        getSchoolControlAcademics(actor, school.id), getSchoolControlProfile(actor, school.id), can(actor, "platform.schools.manage"),
      ]);
      return <Panel title="School settings and academic sessions">
        {profile && <Values rows={[["Timezone",profile.defaultTimezone],["Language",profile.defaultLanguage],["Currency",profile.defaultCurrency]]} />}
        <ul className="divide-y">{sessions.map((session) => <li key={session.id} className="flex flex-wrap justify-between gap-2 py-2 text-sm">
          <span>{session.name} · {session.code} · {session.status}{session.isCurrent ? " · Current" : ""}</span>
          <span className="text-muted-foreground">{formatBillingDate(session.startDate)} – {formatBillingDate(session.endDate)}</span>
        </li>)}</ul>
        {editable && <details className="rounded border p-3"><summary className="cursor-pointer font-medium">Plan academic session</summary>
          <div className="mt-3"><SchoolControlForm endpoint={api + "/control/academic"} label="Save planned session" reset fields={<div className="grid gap-3 sm:grid-cols-2">
            <ControlField name="name" label="Session name" required /><ControlField name="code" label="Session code" required />
            <ControlField name="startDate" label="Start date" type="date" required /><ControlField name="endDate" label="End date" type="date" required />
          </div>} /></div>
        </details>}
      </Panel>;
    }
    case "lifecycle": {
      const [details, canActivate, canPause, canArchive, onboarding] = await Promise.all([
        getSchoolLifecyclePanel(actor, school.id), can(actor, "platform.schools.create"),
        can(actor, "platform.schools.suspend"), can(actor, "platform.schools.archive"),
        ["PENDING","TRIAL"].includes(school.status) ? getSchoolOnboarding(actor, school.id) : null,
      ]);
      const actions = [
        ...(canPause && ["ACTIVE","TRIAL"].includes(school.status) ? [["suspend","Suspend school"]] : []),
        ...(canPause && ["SUSPENDED","INACTIVE"].includes(school.status) ? [["restore","Review and restore access"]] : []),
        ...(canArchive && ["DRAFT","PENDING","SUSPENDED","INACTIVE"].includes(school.status) ? [["archive","Archive school"]] : []),
        ...(canArchive && school.status === "ARCHIVED" ? [["restore-archive","Restore record to inactive"]] : []),
      ];
      return <Panel title="School lifecycle">
        <Values rows={[["School status",school.status],["Subscription",details.subscription?.status],["Active branches",details.branches],
          ["Published releases",details.applications],["Active domains",details.domains],["Active accounts",details.users],
          ["Outstanding invoices",details.unpaid],["Unresolved support tickets",details.tickets],["Most recent change",details.state?.operation],["Reason",details.state?.reason],
          ["Review date",details.state?.reviewDate || null]]} />
        <Empty>Suspension restricts school access. Billing and historical records remain available for review. Resolve active transport and student handovers before pausing access.</Empty>
        {canActivate && onboarding?.eligible && (onboarding.ready ?
          <ActivateSchoolAction schoolId={school.id} name={school.name} trial={onboarding.trial} /> :
          <Jump href={path + "/onboarding"}>Complete requirements before activation →</Jump>)}
        {actions.map(([operation,label]) => <details key={operation} className="rounded border p-3"><summary className="cursor-pointer font-medium">{label}</summary>
          <div className="mt-3"><SchoolControlForm endpoint={api + "/control/lifecycle"} payload={{ operation }} booleanFields={["confirm"]} label={label} fields={<>
            {operation === "suspend" && <><ControlField name="category" label="Suspension category" required options={[
              ["subscription","Subscription issue"],["outstanding-payment","Outstanding payment"],["administrative","Administrative request"],
              ["closure","School closure"],["temporary-pause","Temporary service pause"],["other","Other"],
            ]} /><ControlField name="reviewDate" label="Expected review date" type="date" /></>}
            <SchoolChangeConfirmation text="I reviewed the impact and want to apply this lifecycle change." />
          </>} /></div>
        </details>)}
      </Panel>;
    }
    case "imports": {
      const imports = await getSchoolImportHistory(actor, school.id);
      const query = "?school=" + school.id;
      return <Panel title="School data imports">
        <Empty>Student and employee imports use the school workspace. Sign in to {school.name} with the applicable school import permissions to upload or retry a batch.</Empty>
        <div className="flex flex-wrap gap-3"><Jump href={"/portal/students/import" + query}>Student and guardian import</Jump>
          <Jump href={"/portal/hr/import" + query}>Employee import</Jump></div>
        {imports.length ? <ul className="divide-y">{imports.map((item) => <li className="grid gap-2 py-3" key={item.id}>
          <p className="font-medium">{item.category} · {item.status}</p>
          <Values rows={[["Uploaded", formatBillingDate(item.created_at)], ["Total rows", item.total_rows], ["Valid", item.valid_rows],
            ["Invalid", item.invalid_rows], ["Imported", item.imported_rows], ["Failed", item.failed_rows]]} />
        </li>)}</ul> : <Empty>No student or employee imports are available for this school.</Empty>}
      </Panel>;
    }
    case "onboarding": {
      const [data, { keys, visible }] = await Promise.all([getSchoolOnboarding(actor, school.id), schoolNavigation(actor)]);
      if (!data) notFound();
      const editable = keys.has("platform.schools.onboarding.manage") && school.status !== "ARCHIVED";
      const notes = data.saved;
      const required = data.stages.filter((stage) => stage.required);
      const optional = data.stages.filter((stage) => !stage.required);
      const remaining = required.filter((stage) => !stage.done);
      const milestones = (steps: typeof required) => <ul className="milestones">
        {steps.map((step) => <li key={step.text}>
          {step.done ? <CircleCheck className="shrink-0 text-teal-600 dark:text-teal-300" size={17} aria-hidden /> :
            <Circle className="shrink-0 text-muted-foreground" size={17} aria-hidden />}
          {visible.has(step.section) ? <Jump href={path + "/" + step.section}>{step.text}</Jump> : <span>{step.text}</span>}
          <span className="text-xs text-muted-foreground">{step.done ? "Complete" : step.required ? "Pending" : "Optional"}</span>
        </li>)}
      </ul>;
      return <div className="grid items-start gap-4 xl:grid-cols-2">
        <Panel title="Activation checklist">
          <div className="flex items-center justify-between gap-3 text-sm">
            <span>{required.length - remaining.length} of {required.length} required steps complete</span>
            <strong>{data.requiredProgress}%</strong>
          </div>
          <progress max={100} value={data.requiredProgress} aria-label="Required milestones completed" />
          {data.eligible && data.ready ? <div className="grid gap-3 rounded-lg bg-muted p-4 text-sm">
            <strong>{data.trial ? "Ready to start trial" : "Ready to activate"}</strong>
            {keys.has("platform.schools.create") ? <ActivateSchoolAction schoolId={school.id} name={school.name} trial={data.trial} /> :
              <Empty>Ask an authorized administrator to activate the school.</Empty>}
          </div> : <Empty>{!remaining.length ? "All required steps are complete." :
            data.eligible ? "Next step · " + remaining[0].text :
            "Current school status · " + school.status.toLowerCase() + ". Review lifecycle before changing access."}</Empty>}
          {milestones(required)}
          {data.storageStatus && <Empty>Storage · {data.storageStatus}</Empty>}
          <details><summary className="text-sm font-semibold">Additional setup · {optional.filter((item) => item.done).length} of {optional.length} complete</summary>
            {milestones(optional)}
          </details>
        </Panel>
        <Panel title="Onboarding review">
          {editable ? <SchoolControlForm endpoint={api + "/control/onboarding"} label="Save review"
            booleanFields={["contactVerified","trainingComplete","dataImportComplete"]} fields={<>
              <ControlField name="responsible" label="Responsible person" value={notes.responsible} maxLength={120} />
              <ControlField name="targetDate" label="Target completion" value={notes.targetDate} type="date" />
              <ControlField name="followUp" label="Follow-up date" value={notes.followUp} type="date" />
              <label className="grid gap-1.5 text-sm font-medium">Internal remarks
                <textarea name="remarks" rows={4} maxLength={1000} className="w-full border p-3" defaultValue={notes.remarks} />
              </label>
              {([["contactVerified","Official contact verified"],["trainingComplete","School training completed"],["dataImportComplete","Data import reviewed"]] as const).map(([name,label]) =>
                <label className="flex items-center gap-2 text-sm" key={name}><input type="checkbox" name={name} defaultChecked={notes[name]} />{label}</label>)}
            </>} /> : <Values rows={[["Responsible",notes.responsible],["Target",notes.targetDate],["Follow-up",notes.followUp],["Remarks",notes.remarks]]} />}
          {visible.has("documents") && <Jump href={path + "/documents"}>Review onboarding documents</Jump>}
        </Panel>
      </div>;
    }
    default: notFound();
  }
}

export default async function SchoolControlSection({ params, searchParams }: {
  params: Promise<{ schoolId: string; section: string }>; searchParams: Promise<{ page?: string }>;
}) {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return <AccessDeniedState />;
  const { schoolId, section } = await params;
  const school = await getPlatformSchoolDetail(actor, schoolId);
  if (!school) notFound();
  const candidate = Number((await searchParams).page);
  const page = Number.isInteger(candidate) && candidate >= 0 && candidate <= 10000 ? candidate : 0;
  try { return await sectionView(section, { actor, school, path: "/admin/schools/" + school.id, api: "/api/platform/schools/" + school.id }, page); }
  catch (error) {
    if (error instanceof PlatformReportingError && error.status === 403) return <AccessDeniedState />;
    throw error;
  }
}
