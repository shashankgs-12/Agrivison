"use client";

import { useCallback, useEffect, useState } from "react";
import { Check, Clock3, Heart, LoaderCircle, MessageSquareWarning, RefreshCw } from "lucide-react";

type Feedback = {
  id: string; type: "ISSUE" | "APPRECIATION"; description: string; hasImage: boolean;
  status: "NEW" | "REVIEWING" | "RESOLVED"; createdAt: string; user: { name: string | null; email: string | null; phone: string | null } | null;
};

const statusLabels = { NEW: "New", REVIEWING: "Reviewing", RESOLVED: "Resolved" };

export default function AdminFeedbackPage() {
  const [items, setItems] = useState<Feedback[]>([]);
  const [filter, setFilter] = useState("ALL");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const refresh = useCallback(async () => {
    setLoading(true); setError("");
    try { const response = await fetch("/api/feedback", { cache: "no-store" }); const data = await response.json(); if (!response.ok) throw new Error(data.error); setItems(data.feedback); }
    catch (err) { setError(err instanceof Error ? err.message : "Could not load feedback."); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { let active = true; fetch("/api/feedback", { cache: "no-store" }).then(async (response) => { const data = await response.json(); if (!response.ok) throw new Error(data.error); if (active) setItems(data.feedback); }).catch((err: unknown) => { if (active) setError(err instanceof Error ? err.message : "Could not load feedback."); }).finally(() => { if (active) setLoading(false); }); return () => { active = false; }; }, []);
  const updateStatus = async (id: string, status: Feedback["status"]) => {
    const response = await fetch("/api/feedback", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id, status }) });
    const data = await response.json();
    if (!response.ok) { setError(data.error || "Could not update feedback."); return; }
    setItems((current) => current.map((item) => item.id === id ? { ...item, status } : item));
  };
  const visible = filter === "ALL" ? items : items.filter((item) => item.status === filter);
  const counts = { ALL: items.length, NEW: items.filter((item) => item.status === "NEW").length, REVIEWING: items.filter((item) => item.status === "REVIEWING").length, RESOLVED: items.filter((item) => item.status === "RESOLVED").length };

  return <div className="mx-auto max-w-6xl space-y-6">
    <div className="flex flex-wrap items-end justify-between gap-4"><div><p className="text-xs font-bold uppercase tracking-[0.18em] text-emerald-700">Product insights</p><h1 className="mt-1 text-3xl font-bold text-slate-900 dark:text-white">Feedback inbox</h1><p className="mt-2 text-sm text-slate-500">Review reports and appreciation sent by AgriVision users.</p></div><button onClick={() => void refresh()} className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"><RefreshCw className="h-4 w-4"/>Refresh</button></div>
    <div className="grid grid-cols-2 gap-3 md:grid-cols-4">{Object.entries(counts).map(([key, count]) => <button key={key} onClick={() => setFilter(key)} className={`rounded-2xl border p-4 text-left transition ${filter === key ? "border-emerald-500 bg-emerald-50 dark:bg-emerald-950/40" : "border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"}`}><p className="text-xs font-bold uppercase tracking-wide text-slate-500">{key === "ALL" ? "All feedback" : statusLabels[key as keyof typeof statusLabels]}</p><p className="mt-1 text-2xl font-bold text-slate-900 dark:text-white">{count}</p></button>)}</div>
    {error && <p role="alert" className="rounded-xl bg-rose-50 p-4 text-sm text-rose-700 dark:bg-rose-950/40 dark:text-rose-300">{error}</p>}
    {loading ? <div className="flex justify-center py-20 text-slate-500"><LoaderCircle className="h-6 w-6 animate-spin"/></div> : visible.length === 0 ? <div className="rounded-3xl border border-dashed border-slate-300 py-16 text-center dark:border-slate-700"><MessageSquareWarning className="mx-auto h-8 w-8 text-slate-400"/><p className="mt-3 font-semibold text-slate-700 dark:text-slate-200">No feedback here yet</p><p className="mt-1 text-sm text-slate-500">New submissions will appear in this inbox.</p></div> : <div className="space-y-4">{visible.map((item) => <article key={item.id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900"><div className="flex flex-wrap items-start justify-between gap-4"><div className="flex items-start gap-3"><span className={`mt-0.5 flex h-10 w-10 items-center justify-center rounded-xl ${item.type === "ISSUE" ? "bg-amber-100 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300" : "bg-rose-100 text-rose-600 dark:bg-rose-950/50 dark:text-rose-300"}`}>{item.type === "ISSUE" ? <MessageSquareWarning className="h-5 w-5"/> : <Heart className="h-5 w-5"/>}</span><div><div className="flex flex-wrap items-center gap-2"><span className="text-sm font-bold text-slate-900 dark:text-white">{item.type === "ISSUE" ? "Issue report" : "Appreciation"}</span><span className="text-xs text-slate-400">·</span><span className="text-xs text-slate-500">{new Date(item.createdAt).toLocaleString()}</span></div><p className="mt-1 text-xs text-slate-500">{item.user?.name || "AgriVision user"}{item.user?.email ? ` · ${item.user.email}` : item.user?.phone ? ` · ${item.user.phone}` : " · Demo/anonymous"}</p></div></div><label className="flex items-center gap-2 text-xs font-semibold text-slate-500"><Clock3 className="h-4 w-4"/><select aria-label="Feedback status" value={item.status} onChange={(event) => void updateStatus(item.id, event.target.value as Feedback["status"])} className="rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs text-slate-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200">{Object.entries(statusLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label></div><p className="mt-4 whitespace-pre-wrap text-sm leading-6 text-slate-700 dark:text-slate-300">{item.description}</p>{item.hasImage && <a href={`/api/feedback/${encodeURIComponent(item.id)}/image`} target="_blank" rel="noreferrer" className="mt-4 inline-block"><img src={`/api/feedback/${encodeURIComponent(item.id)}/image`} alt="User attachment" className="max-h-64 max-w-full rounded-xl border border-slate-200 object-contain dark:border-slate-700"/></a>}{item.status === "RESOLVED" && <div className="mt-4 flex items-center gap-2 text-xs font-semibold text-emerald-700 dark:text-emerald-300"><Check className="h-4 w-4"/>Resolved</div>}</article>)}</div>}
  </div>;
}
