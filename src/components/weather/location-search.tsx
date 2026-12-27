"use client";

import { useEffect, useRef, useState } from "react";
import { MapPin, Search } from "lucide-react";
import { useWeatherStore } from "@/stores/weather-store";

type Place = { lat: number; lng: number; label: string };

export function WeatherLocationSearch() {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Place[]>([]);
  const [message, setMessage] = useState("");
  const [searching, setSearching] = useState(false);
  const request = useRef<AbortController | null>(null);
  const fetchWeather = useWeatherStore(s => s.fetchWeather);
  useEffect(() => () => request.current?.abort(), []);

  async function search(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    setSearching(true);
    setResults([]);
    setMessage("");
    try {
      const response = await fetch(`/api/maps?q=${encodeURIComponent(query.trim())}`, { signal: controller.signal });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Location search failed.");
      if (!controller.signal.aborted) {
        setResults(data.results || []);
        if (!data.results?.length) setMessage("No matching places found. Try a nearby town or district.");
      }
    } catch (error) {
      if (!controller.signal.aborted) setMessage(error instanceof Error ? error.message : "Location search failed.");
    } finally {
      if (!controller.signal.aborted) setSearching(false);
    }
  }

  return <section className="rounded-2xl border border-slate-200 bg-white p-4">
    <form onSubmit={search} className="flex flex-wrap items-end gap-2">
      <label className="min-w-0 flex-1 text-sm font-semibold text-slate-800">
        Weather location
        <input value={query} onChange={event => setQuery(event.target.value)} minLength={2} maxLength={160} required
          placeholder="Village, town or district" className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-slate-900 focus:border-emerald-400" />
      </label>
      <button type="submit" disabled={searching} className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-emerald-700 px-4 font-semibold text-white disabled:opacity-60"><Search size={16}/>{searching ? "Searching…" : "Search"}</button>
    </form>
    {message && <p role="status" className="mt-2 text-sm text-amber-800">{message}</p>}
    {results.length > 0 && <ul className="mt-3 space-y-1">{results.map(place => <li key={`${place.lat},${place.lng}`}>
      <button type="button" className="flex w-full items-start gap-2 rounded-lg px-3 py-2 text-left text-sm text-slate-800 hover:bg-emerald-50" onClick={() => {
        setResults([]); setQuery(place.label); void fetchWeather(place.lat, place.lng, place.label);
      }}><MapPin size={16} className="shrink-0"/>{place.label}</button>
    </li>)}</ul>}
  </section>;
}
