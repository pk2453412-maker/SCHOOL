import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { recordPublicAppEvent, resolvePublicSchoolApplication } from "@/server/mobile-app-distribution.service";

const english = ["Open the approved school web application in Safari.", "Open the Share or browser action menu.", "Select Add to Home Screen.", "Review the school application name and icon.", "Enable Open as Web App where offered.", "Confirm Add.", "Open the application from the home screen.", "Sign in with your school-issued account."];
const hindi = ["स्वीकृत स्कूल वेब ऐप को Safari में खोलें।", "Share या ब्राउज़र action मेनू खोलें।", "Add to Home Screen चुनें।", "स्कूल ऐप का नाम और आइकन जाँचें।", "यदि उपलब्ध हो तो Open as Web App चालू करें।", "Add की पुष्टि करें।", "होम स्क्रीन से ऐप खोलें।", "स्कूल द्वारा दिए गए खाते से साइन इन करें।"];

export default async function IphoneInstallationGuidePage() {
  const requestHeaders = await headers();
  const hostname = requestHeaders.get("x-arclivo-public-hostname");
  if (!hostname) notFound();
  const app = await resolvePublicSchoolApplication(hostname);
  if (!app) notFound();
  if (!app.iphoneReleaseId || !app.pwaStartUrl) return <main className="mx-auto max-w-3xl px-4 py-10">
    <h1 className="text-3xl font-bold">iPhone application unavailable</h1>
    <p className="mt-3">Contact your school for help or return to the school download page.</p>
    <a className="mt-5 inline-block underline" href="/download-app">School download page</a>
  </main>;
  if (requestHeaders.get("sec-gpc") !== "1" && requestHeaders.get("dnt") !== "1") {
    void recordPublicAppEvent({ schoolId: app.schoolId, applicationId: app.applicationId, releaseId: app.iphoneReleaseId, eventType: "IPHONE_INSTALL_PAGE_VIEW", platform: "IPHONE_PWA" }).catch(() => undefined);
  }
  return <main className="mx-auto max-w-4xl px-4 py-10"><h1 className="text-3xl font-bold">Install {app.applicationName} on iPhone</h1>
    <p className="mt-3 text-slate-600">Safari requires you to confirm installation. iOS does not allow this website to install silently.</p>
    <div className="mt-8 grid gap-6 md:grid-cols-2"><Guide title="English" steps={english} /><Guide title="हिन्दी" steps={hindi} /></div>
    <a className="mt-8 inline-block rounded-xl bg-black px-5 py-3 font-semibold text-white" href={app.pwaStartUrl}>Open school web application</a></main>;
}

function Guide({ title, steps }: { title: string; steps: string[] }) {
  return <section><h2 className="text-xl font-semibold">{title}</h2><ol className="mt-3 space-y-3">{steps.map((step, index) => <li className="rounded-xl border p-4" key={step}><strong>{index + 1}.</strong> {step}</li>)}</ol></section>;
}
