"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Bell, CloudSun, Droplets, ShieldAlert, Sprout, CalendarDays } from "lucide-react";
import { defaultNotificationPreferences, type NotificationPreferences } from "@/lib/notifications/preferences";

const topics = [
  { key: "disease", title: "Crop disease", Icon: ShieldAlert },
  { key: "weather", title: "Weather and rain", Icon: CloudSun },
  { key: "irrigation", title: "Irrigation", Icon: Droplets },
  { key: "harvest", title: "Harvest reminders", Icon: Sprout },
  { key: "taskReminders", title: "Calendar task reminders", Icon: CalendarDays },
] as const;

export default function NotificationSettingsPage() {
  const [preferences, setPreferences] = useState<NotificationPreferences>(defaultNotificationPreferences);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/users/me/notification-preferences", { signal: controller.signal, cache: "no-store" })
      .then(async response => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "Preferences could not be loaded.");
        setPreferences(data.preferences);
      }).catch(error => {
        if (!controller.signal.aborted) { setFailed(true); setMessage(error.message); }
      }).finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, []);

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving || loading) return;
    setSaving(true); setMessage(""); setFailed(false);
    try {
      const response = await fetch("/api/users/me/notification-preferences", {
        method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(preferences),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Preferences could not be saved.");
      setPreferences(data.preferences); setMessage("Notification preferences saved.");
    } catch (error) { setFailed(true); setMessage(error instanceof Error ? error.message : "Preferences could not be saved."); }
    finally { setSaving(false); }
  }

  return <div className="mx-auto max-w-3xl space-y-5">
    <div className="flex items-center gap-3">
      <Link href="/settings" aria-label="Back to settings" className="rounded-xl border border-emerald-900 p-3"><ArrowLeft size={18}/></Link>
      <div><h1 className="text-2xl font-bold">Notification settings</h1><p className="text-sm text-slate-400">Manage advisory preferences for your account.</p></div>
    </div>
    <div className="rounded-2xl border border-emerald-900 bg-[#14211b] p-5">
      <h2 className="flex items-center gap-2 font-semibold"><Bell size={18} className="text-emerald-300"/> Delivery</h2>
      <p className="mt-2 text-sm text-slate-300">Booking updates appear in the app. Push, SMS and WhatsApp delivery are currently unavailable.</p>
    </div>
    <form onSubmit={save} className="space-y-4 rounded-2xl border border-emerald-900 bg-[#14211b] p-5">
      <h2 className="font-semibold">Advisory topics</h2>
      <p className="text-sm text-slate-400">These preferences are saved for your account. Automated advisory delivery is not currently scheduled.</p>
      <fieldset disabled={loading || saving} className="grid gap-3 sm:grid-cols-2">
        {topics.map(({ key, title, Icon }) => <label key={key} className="flex cursor-pointer items-center gap-3 rounded-xl border border-emerald-900 bg-[#101b16] p-4">
          <Icon size={20} className="text-emerald-300"/><span className="flex-1 text-sm font-semibold">{title}</span>
          <input type="checkbox" checked={preferences[key]} onChange={event => setPreferences(old => ({ ...old, [key]: event.target.checked }))} className="h-5 w-5 accent-emerald-500"/>
        </label>)}
      </fieldset>
      <button disabled={loading || saving} className="min-h-11 w-full rounded-xl bg-emerald-700 px-4 font-semibold text-white disabled:opacity-60">{loading ? "Loading…" : saving ? "Saving…" : "Save preferences"}</button>
      {message && <p role={failed ? "alert" : "status"} className={failed ? "text-sm text-rose-300" : "text-sm text-emerald-300"}>{message}</p>}
    </form>
  </div>;
}
