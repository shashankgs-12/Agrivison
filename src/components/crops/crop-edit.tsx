"use client";

import { useState } from "react";
import { useCrops } from "@/hooks/use-crops";
import { useAuthStore } from "@/stores/auth-store";
import { isDemoUserId } from "@/lib/demo/demo-data";
import type { Crop } from "@/stores/crop-store";

const field = "mt-1 w-full min-w-0 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-slate-900 outline-none transition focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20";

export function CropEdit({ crop }: { crop: Crop }) {
  const { refresh } = useCrops();
  const userId = useAuthStore(s => s.user?.uid);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  if (isDemoUserId(userId)) return null;

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const data = new FormData(event.currentTarget);
    setBusy(true); setNotice("");
    try {
      const response = await fetch(`/api/crops/${encodeURIComponent(crop.id)}`, {
        method: "PATCH", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: data.get("name"), variety: data.get("variety") || null,
          sowingDate: data.get("sowingDate"), expectedHarvest: data.get("expectedHarvest") || null,
          growthStage: data.get("growthStage"), area: Number(data.get("area")), waterNeed: data.get("waterNeed"),
          health: data.get("health") || null, diseaseStatus: data.get("diseaseStatus") || null }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Crop could not be updated.");
      await refresh(); setOpen(false); setNotice("Crop information updated.");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Crop could not be updated.");
    } finally { setBusy(false); }
  }

  return <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
    <button type="button" className="rounded-xl border border-emerald-200 bg-white px-4 py-2 text-sm font-semibold text-emerald-800 hover:bg-emerald-50" onClick={() => { setOpen(!open); setNotice(""); }}>
      {open ? "Cancel editing" : "Edit crop information"}
    </button>
    {open && <form onSubmit={save} className="grid gap-3 sm:grid-cols-2">
      <label>Crop name<input name="name" className={field} defaultValue={crop.name} required maxLength={120}/></label>
      <label>Variety<input name="variety" className={field} defaultValue={crop.variety} maxLength={120}/></label>
      <label>Sowing date<input name="sowingDate" type="date" className={field} defaultValue={crop.sowingDate} required/></label>
      <label>Expected harvest<input name="expectedHarvest" type="date" className={field} defaultValue={crop.expectedHarvest}/></label>
      <label>Area (acres)<input name="area" type="number" min="0.01" step="any" className={field} defaultValue={crop.area} required/></label>
      <label>Growth stage<select name="growthStage" className={field} defaultValue={crop.growthStage}>{["Seedling","Vegetative","Flowering","Fruiting","Maturation","Harvesting"].map(x => <option key={x}>{x}</option>)}</select></label>
      <label>Water need<select name="waterNeed" className={field} defaultValue={crop.waterNeed}>{["Low","Medium","High","Critical"].map(x => <option key={x}>{x}</option>)}</select></label>
      <label>Health<select name="health" className={field} defaultValue={crop.health || ""}><option value="">Not recorded</option>{["Excellent","Good","Fair","Under Stress","Diseased"].map(x => <option key={x}>{x}</option>)}</select></label>
      <label>Disease status<input name="diseaseStatus" className={field} defaultValue={crop.diseaseStatus} maxLength={160}/></label>
      <button disabled={busy} className="min-h-11 rounded-xl bg-emerald-700 px-4 font-semibold text-white disabled:opacity-60">{busy ? "Saving…" : "Save crop"}</button>
    </form>}
    {notice && <p role="status" className="text-sm text-emerald-800">{notice}</p>}
  </section>;
}
