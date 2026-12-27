"use client";
import { useState } from "react";
import { useFarms } from "@/hooks/use-farms";
import type { Farm } from "@/stores/farm-store";
import { WaterSources } from "@/components/farms/water-sources";
export function FarmEdit({ farm }: { farm: Farm }) {
  const { refresh } = useFarms();
  const [open, setOpen] = useState(false),
    [busy, setBusy] = useState(false),
    [notice, setNotice] = useState("");
  const [water, setWater] = useState(farm.waterSource || "");
  const field =
    "w-full rounded-xl border border-slate-200 bg-white p-3 text-slate-900 outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20";
  return (
    <div className="space-y-3">
      <button
        type="button"
        className="rounded-xl border border-emerald-200 bg-white px-4 py-2 text-emerald-800 hover:bg-emerald-50"
        onClick={() => setOpen(!open)}
      >
        {open ? "Cancel editing" : "Edit farm information"}
      </button>
      {notice && <p role="status">{notice}</p>}
      {open && (
        <form
          className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:grid-cols-2"
          onSubmit={async (e) => {
            e.preventDefault();
            if (busy) return;
            const f = new FormData(e.currentTarget);
            setBusy(true);
            setNotice("");
            try {
              const r = await fetch(
                "/api/farms/" + encodeURIComponent(farm.id),
                {
                  method: "PATCH",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({
                    name: f.get("name"),
                    location: f.get("location"),
                    soilType: f.get("soil") || null,
                    waterSource: f.get("water") || null,
                    irrigationDetails: f.get("irrigation") || null,
                  }),
                },
              );
              const data = await r.json();
              if (!r.ok) throw new Error(data.error || "Update failed.");
              await refresh();
              setOpen(false);
              setNotice("Farm information updated.");
            } catch (err) {
              setNotice(err instanceof Error ? err.message : "Update failed.");
            } finally {
              setBusy(false);
            }
          }}
        >
          <label>
            Farm name
            <input
              name="name"
              required
              maxLength={120}
              defaultValue={farm.name}
              className={field}
            />
          </label>
          <label>
            Location
            <input
              name="location"
              required
              maxLength={500}
              defaultValue={farm.location}
              className={field}
            />
          </label>
          <label>
            Soil type
            <input
              name="soil"
              maxLength={120}
              defaultValue={farm.soilType}
              className={field}
            />
          </label>
          <div className="sm:col-span-2">
            <WaterSources value={water} onChange={setWater} />
            <input type="hidden" name="water" value={water} />
          </div>
          <label className="sm:col-span-2">
            Irrigation information
            <textarea name="irrigation" maxLength={1000} defaultValue={farm.irrigationDetails} className={field} />
          </label>
          <button
            disabled={busy}
            className="rounded-xl bg-emerald-700 px-4 py-3 font-semibold text-white"
          >
            {busy ? "Saving…" : "Save changes"}
          </button>
        </form>
      )}
    </div>
  );
}
