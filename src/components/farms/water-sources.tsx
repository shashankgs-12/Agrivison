"use client";

const sources = ["Borewell", "Canal", "River", "Rain-fed", "Farm pond", "Drip supply"];

export function WaterSources({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const selected = value.split(",").map((item) => item.trim()).filter(Boolean);
  const options = [...new Set([...sources, ...selected])];
  return (
    <fieldset className="space-y-2">
      <legend className="mb-2 font-semibold">Water sources</legend>
      <p className="text-xs text-slate-600">Select all sources used on this field.</p>
      <div className="flex flex-wrap gap-2">
        {options.map((source) => {
          const checked = selected.includes(source);
          return (
            <label key={source} className={`cursor-pointer rounded-xl border px-3 py-2 text-sm transition-colors focus-within:ring-2 focus-within:ring-emerald-400 ${checked ? "border-emerald-500 bg-emerald-50 text-emerald-800" : "border-slate-200 bg-white text-slate-900 hover:border-slate-400"}`}>
              <input type="checkbox" className="sr-only" checked={checked} onChange={() => {
                onChange((checked ? selected.filter((item) => item !== source) : [...selected, source]).join(", "));
              }} />
              {checked && <span aria-hidden="true">✓ </span>}{source}
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
