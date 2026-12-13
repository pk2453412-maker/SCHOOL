import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { resolvePublicSchoolApplication } from "@/server/mobile-app-distribution.service";

export default async function AndroidInstallationGuidePage() {
  const hostname = (await headers()).get("x-arclivo-public-hostname");
  const app = hostname ? await resolvePublicSchoolApplication(hostname) : null;
  if (!app) notFound();
  const steps = [
    "Tap Download for Android.", "Wait for the APK download to complete.", "Open the downloaded APK.",
    "Review Android's installation confirmation.", "If prompted, authorize installation for this trusted browser only.",
    "Confirm installation, then revoke that browser permission afterward if it is no longer needed.",
    "Open the school application.", "Sign in with your school-issued account.",
  ];
  const hindi = ["Android के लिए डाउनलोड करें चुनें।", "APK डाउनलोड पूरा होने की प्रतीक्षा करें।", "डाउनलोड की गई APK फ़ाइल खोलें।", "Android की स्थापना पुष्टि पढ़ें।", "माँगे जाने पर केवल इस विश्वसनीय ब्राउज़र को अनुमति दें।", "स्थापना की पुष्टि करें। बाद में आवश्यकता न हो तो ब्राउज़र की अनुमति हटा दें।", "स्कूल ऐप खोलें।", "स्कूल द्वारा दिए गए खाते से साइन इन करें।"];
  return <main className="mx-auto max-w-3xl px-4 py-10"><h1 className="text-3xl font-bold">Android installation instructions</h1>
    <p className="mt-3 text-slate-600">Exact menus differ by Android version, device manufacturer, organization policy, and regional verification requirements. Do not disable Play Protect or bypass security warnings.</p>
    <ol className="mt-6 list-decimal space-y-2 pl-6" lang="en">{steps.map(step => <li key={step}>{step}</li>)}</ol>
    <details className="mt-6 rounded-lg border p-4" lang="hi">
      <summary className="cursor-pointer font-semibold">हिन्दी में निर्देश</summary>
      <p className="mt-3">मेनू आपके फ़ोन और Android संस्करण पर निर्भर हो सकते हैं। Play Protect बंद न करें।</p>
      <ol className="mt-3 list-decimal space-y-2 pl-6">{hindi.map(step => <li key={step}>{step}</li>)}</ol>
    </details>
    {app.androidReleaseId ? <a className="mt-8 inline-block rounded-xl bg-green-600 px-5 py-3 font-semibold text-white" href="/api/v1/public/school-app/android/download">Download for Android</a> : <p className="mt-8">Android application unavailable. Contact your school.</p>}</main>;
}
