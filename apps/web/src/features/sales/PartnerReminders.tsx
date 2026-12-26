"use client";
import { useEffect, useState } from "react";
import { Button } from "@arclivo/ui";
import { salesApiFetch } from "./sales-ui-helpers";

async function save(subscription:PushSubscription, owner: string, disable = false) {
  await salesApiFetch("/api/v1/partner/reminders", { method:"POST", headers:{"x-partner-owner":owner,"x-reminder-action":disable?"disable":"enable"}, body:JSON.stringify(subscription) });
}
export async function stopPartnerReminders() {
  const registration = await navigator.serviceWorker?.getRegistration("/partner/");
  if (!registration?.scope.endsWith("/partner/")) return;
  const sub = await registration.pushManager?.getSubscription();
  if (!sub) return;
  await save(sub,"",true).catch(()=>undefined);
  await sub.unsubscribe();
}

export function PartnerReminders({ publicKey, owner }: { publicKey?: string; owner: string }) {
  const storageKey = "arclivo:partner:" + owner + ":push";
  const [enabled,setEnabled] = useState(false);
  const [busy,setBusy] = useState(false);
  const [message,setMessage] = useState("");
  useEffect(()=>{
    if (!publicKey || !("serviceWorker" in navigator) || !("PushManager" in window)) return;
    void navigator.serviceWorker.getRegistration("/partner/").then(async registration=>{
      if (!registration?.scope.endsWith("/partner/")) return;
      const sub = await registration.pushManager.getSubscription();
      if (sub) {
        const stored = localStorage.getItem(storageKey);
        if (stored === sub.endpoint) { await save(sub, owner); setEnabled(true); }
      }
    }).catch(()=>setMessage("Check the notification settings on this device."));
  },[publicKey, owner, storageKey]);
  async function toggle() {
    if (!publicKey) return;
    setBusy(true); setMessage("");
    try {
      if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) throw new Error("Use a supported browser or install the partner app first.");
      if (enabled) {
        await stopPartnerReminders();
        localStorage.removeItem(storageKey);
        setEnabled(false);
      } else {
        if (await Notification.requestPermission() !== "granted") throw new Error("Allow notifications in your browser settings to enable reminders.");
        const registration = await navigator.serviceWorker.ready;
        if (!registration.scope.endsWith("/partner/")) throw new Error("Please reopen the partner app and retry.");
        const sub = await registration.pushManager.subscribe({ userVisibleOnly:true,applicationServerKey:publicKey });
        await save(sub, owner);
        localStorage.setItem(storageKey,sub.endpoint);
        setEnabled(true);
      }
    } catch (error) { setMessage(error instanceof Error ? error.message : "Unable to update reminders."); }
    finally { setBusy(false); }
  }
  return <section className="partner-panel space-y-2">
    <h2>Device reminders</h2>
    <p className="partner-caption">{publicKey ? "Get a notification before a follow-up or confirmed demo. Signing out turns reminders off on this device." : "Device reminders are unavailable. Your tasks are listed under Follow-ups."}</p>
    {publicKey && <Button disabled={busy} onClick={()=>void toggle()}>{enabled?"Turn off reminders":"Enable reminders"}</Button>}
    {message && <p role="status" className="text-sm">{message}</p>}
  </section>;
}
