"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  CalendarDays,
  CheckCircle2,
  CloudSun,
  Droplets,
  FlaskConical,
  LoaderCircle,
  MapPin,
  RefreshCw,
  Sprout,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { useCrops } from "@/hooks/use-crops";
import { useFarms } from "@/hooks/use-farms";
import { getCropLifecycleInfo } from "@/lib/crops/lifecycle";
import { useLanguage } from "@/hooks/use-language";
import { useAuthStore } from "@/stores/auth-store";
import { getUiText } from "@/lib/i18n/localization";
import type { DetailedWeatherData } from "@/lib/weather/api";
import { OfflineModeBadge } from "@/components/shared/offline-mode-badge";

type AdvisorType = "irrigation" | "fertilizer";
type AdvisorWeather = Pick<DetailedWeatherData,
  "source" | "temperature" | "humidity" | "windSpeed" | "rainProbability" |
  "condition" | "soilMoisture" | "daily" | "latitude" | "longitude" | "lastUpdated"
>;

type IrrigationRecommendation = {
  action: "IRRIGATE_NOW" | "WAIT" | "REDUCE" | "INCREASE" | "INSUFFICIENT_DATA";
  headline: string;
  recommendation: string;
  why: string;
  timing: string;
  amountGuidance: string;
  missingData: string[];
};

type FertilizerRecommendation = {
  nutrientFocus: string;
  recommendation: string;
  timing: string;
  applicationGuidance: string;
  why: string;
  diseaseConsideration: string;
  caution: string;
  missingData: string[];
};

type Recommendation = IrrigationRecommendation | FertilizerRecommendation;

interface AgronomyAdvisorProps {
  type: AdvisorType;
}

export function AgronomyAdvisor({ type }: AgronomyAdvisorProps) {
  const { language } = useLanguage();
  const copy = getUiText(language).advisor;
  const { farms, loading: farmsLoading, error: farmsError, offline: farmsOffline } = useFarms();
  const { crops, loading: cropsLoading, error: cropsError, offline: cropsOffline } = useCrops();
  const userId = useAuthStore((state) => state.user?.uid);
  const [selectedCropId, setSelectedCropId] = useState(() => crops[0]?.id ?? "");
  const [fieldWeather, setFieldWeather] = useState<AdvisorWeather | null>(null);
  const [weatherLoading, setWeatherLoading] = useState(false);
  const [weatherError, setWeatherError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [recommendation, setRecommendation] = useState<Recommendation | null>(null);
  const [missingInputs, setMissingInputs] = useState<string[]>([]);
  const [browserOffline, setBrowserOffline] = useState(false);

  const crop = crops.find((item) => item.id === selectedCropId) ?? crops[0] ?? null;
  const farm = crop ? farms.find((item) => item.id === crop.farmId) ?? null : null;
  const lifecycle = crop ? getCropLifecycleInfo(crop) : null;
  const title = type === "irrigation" ? copy.irrigation : copy.fertilizer;
  const Icon = type === "irrigation" ? Droplets : FlaskConical;
  const offline = browserOffline || farmsOffline || cropsOffline;
  const cacheKey = crop && userId
    ? `agrivision:advisor-cache:${userId}:${type}:${crop.id}:${language}`
    : null;

  useEffect(() => {
    const update = () => setBrowserOffline(!navigator.onLine);
    update();
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    return () => {
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
    };
  }, []);

  useEffect(() => {
    if (!offline || !cacheKey) return;
    try {
      const cached = localStorage.getItem(cacheKey);
      if (!cached) return;
      const parsed = JSON.parse(cached) as { recommendation?: Recommendation; missingInputs?: string[] };
      if (parsed.recommendation) {
        const frame=window.requestAnimationFrame(()=>{
          setRecommendation(parsed.recommendation!);
          setMissingInputs(Array.isArray(parsed.missingInputs) ? parsed.missingInputs : []);
          setError(null);
        });
        return ()=>window.cancelAnimationFrame(frame);
      }
    } catch {
      // Invalid or blocked cache data is ignored; the live advisor remains available.
    }
  }, [cacheKey, offline]);

  const handleCropChange = (cropId: string) => {
    setSelectedCropId(cropId);
    setFieldWeather(null);
    setWeatherError(null);
    setRecommendation(null);
    setError(null);
    setMissingInputs([]);
  };

  const loadFieldWeather = async (selectedFarm = farm) => {
    if (!selectedFarm) return null;
    setWeatherLoading(true);
    setWeatherError(null);
    try {
      const response = await fetch(
        `/api/weather?lat=${encodeURIComponent(String(selectedFarm.coordinates.lat))}&lng=${encodeURIComponent(String(selectedFarm.coordinates.lng))}`,
        { signal: AbortSignal.timeout(20_000) }
      );
      const payload = await response.json() as { success?: boolean; weather?: AdvisorWeather; error?: string };
      if (!response.ok || !payload.success || !payload.weather) {
        throw new Error(payload.error || "Could not load weather for this farm.");
      }
      if (payload.weather.source !== "live") {
        setFieldWeather(null);
      setWeatherError(copy.liveWeatherPending);
        return null;
      }
      setFieldWeather(payload.weather);
      return payload.weather;
    } catch {
      setFieldWeather(null);
      setWeatherError(copy.liveWeatherPending);
      return null;
    } finally {
      setWeatherLoading(false);
    }
  };

  const handleGenerate = async () => {
    if (!crop || !farm || !lifecycle) {
      setError(copy.inputError);
      return;
    }

    if (offline) {
      try {
        const cached = cacheKey ? localStorage.getItem(cacheKey) : null;
        const parsed = cached ? JSON.parse(cached) as { recommendation?: Recommendation; missingInputs?: string[] } : null;
        if (parsed?.recommendation) {
          setRecommendation(parsed.recommendation);
          setMissingInputs(Array.isArray(parsed.missingInputs) ? parsed.missingInputs : []);
          setError(null);
          return;
        }
      } catch {
        // Fall through to the offline message below.
      }
      setError("You are offline and no saved advice is available for this crop yet.");
      return;
    }

    setLoading(true);
    setError(null);
    setRecommendation(null);
    try {
      const response = await fetch("/api/ai/agronomy-advice", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type, cropId: crop.id, language }),
        signal: AbortSignal.timeout(60_000),
      });
      const payload = await response.json() as { success?: boolean; recommendation?: Recommendation; error?: string; fields?: string[] };
      if (!response.ok || !payload.success || !payload.recommendation) {
        const invalidFields = payload.fields?.length
          ? ` (${payload.fields.map((field) => field.split(".").at(-1)?.replace(/([A-Z])/g, " $1").toLowerCase() ?? field).join(", ")})`
          : "";
        throw new Error(response.status === 400
          ? (payload.error || `${copy.inputError}${invalidFields}`)
          : (payload.error || copy.tryAgainNetwork));
      }
      setMissingInputs(payload.recommendation.missingData);
      setRecommendation(payload.recommendation);
      if (cacheKey) {
        try {
          localStorage.setItem(cacheKey, JSON.stringify({
            recommendation: payload.recommendation,
            missingInputs: payload.recommendation.missingData,
            savedAt: Date.now(),
          }));
        } catch {
          // The new advice is still shown even if the browser cannot save it.
        }
      }
    } catch (requestError) {
      setError(requestError instanceof Error && requestError.name === "TimeoutError"
        ? copy.tryAgainNetwork
        : requestError instanceof Error
          ? requestError.message
          : copy.tryAgainNetwork);
    } finally {
      setLoading(false);
    }
  };

  if (farmsLoading || cropsLoading) {
    return <div role="status" className="mx-auto max-w-4xl py-12 text-center text-sm text-slate-600">Loading your farms and crops…</div>;
  }

  if (farmsError || cropsError) {
    return <p role="alert" className="mx-auto max-w-4xl rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">{farmsError || cropsError}</p>;
  }

  if (farms.length === 0 || crops.length === 0) {
    const needsFarm = farms.length === 0;
    return (
      <div className="mx-auto max-w-4xl space-y-6">
        <header>
          <h1 className="flex items-center gap-2 text-2xl font-bold text-slate-900"><Icon className="h-7 w-7 text-emerald-700" />{title}</h1>
          <p className="mt-1 text-sm text-slate-600">{copy.description}</p>
          <div className="mt-2"><OfflineModeBadge cachedData={offline} hasCachedData={farms.length > 0 && crops.length > 0} /></div>
        </header>
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
          {needsFarm ? <MapPin className="mx-auto h-10 w-10 text-emerald-400" /> : <Sprout className="mx-auto h-10 w-10 text-emerald-400" />}
          <h2 className="mt-3 text-lg font-bold text-slate-900">{needsFarm ? copy.addFarm : copy.registerCrop}</h2>
          <p className="mx-auto mt-2 max-w-md text-sm text-slate-600">{needsFarm ? copy.addFarmDetail : copy.registerCropDetail}</p>
          <Link href={needsFarm ? "/farms/add" : "/crops"} className="mt-5 inline-flex min-h-11 items-center rounded-xl bg-emerald-600 px-5 text-sm font-bold text-white hover:bg-emerald-500">{needsFarm ? copy.addFarm : copy.registerCrop}</Link>
        </div>
      </div>
    );
  }

  if (!crop || !farm || !lifecycle) {
    return (
      <div className="mx-auto max-w-4xl rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-900">
        {copy.noFarmLink} <Link href="/crops" className="font-bold text-emerald-400 underline">Crop Management</Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold text-slate-900"><Icon className="h-7 w-7 text-emerald-700" />{title}</h1>
          <p className="mt-1 text-sm text-slate-600">{copy.description}</p>
        </div>
        <Link href={type === "irrigation" ? "/fertilizer" : "/irrigation"} className="text-sm font-bold text-emerald-700 hover:text-emerald-800">
          {type === "irrigation" ? copy.openFertilizer : copy.openIrrigation}
        </Link>
      </header>

      <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
        <div className="grid gap-4 md:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
          <div>
            <label htmlFor={`${type}-crop`} className="mb-2 block text-sm font-bold text-slate-900">{copy.chooseCrop}</label>
            <select
              id={`${type}-crop`}
              value={crop.id}
              onChange={(event) => handleCropChange(event.target.value)}
              className="min-h-12 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 outline-none transition focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20"
            >
            {crops.map((item) => <option key={item.id} value={item.id}>{item.name}{item.variety ? ` · ${item.variety}` : ""} — {item.farmName || farms.find((itemFarm) => itemFarm.id === item.farmId)?.name || "Farm"}</option>)}
            </select>
            <div className="mt-3 flex flex-wrap gap-2 text-xs">
              <span className="rounded-full bg-slate-100 px-3 py-1.5 text-slate-900">{crop.name}{crop.variety ? ` · ${crop.variety}` : ""}</span>
              <span className="rounded-full bg-slate-100 px-3 py-1.5 text-slate-900">{lifecycle.ageLabel} · {lifecycle.stage}</span>
                <span className="rounded-full bg-slate-100 px-3 py-1.5 text-slate-900">{crop.area} acres · {crop.waterNeed} water need</span>
            </div>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="flex items-center gap-1.5 text-sm font-bold text-slate-900"><MapPin className="h-4 w-4 text-emerald-700" />{farm.name}</p>
                <p className="mt-1 text-xs leading-5 text-slate-600">{farm.location || `${farm.coordinates.lat.toFixed(4)}, ${farm.coordinates.lng.toFixed(4)}`}</p>
                <p className="mt-1 text-xs text-slate-500">{copy.soil}: {crop.soilType || farm.soilType || copy.notRecorded} · {copy.waterSource}: {farm.waterSource || copy.notRecorded}</p>
              </div>
              <Button type="button" variant="outline" size="sm" onClick={() => loadFieldWeather()} disabled={weatherLoading} aria-label="Refresh selected farm weather">
                {weatherLoading ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
                <span className="hidden sm:inline">{copy.refreshWeather}</span>
              </Button>
            </div>
            {fieldWeather ? (
              <div className="mt-3 grid grid-cols-2 gap-2 text-xs sm:grid-cols-4">
                <span className="rounded-lg bg-white p-2 text-slate-900">{fieldWeather.temperature}°C · {fieldWeather.condition}</span>
                <span className="rounded-lg bg-white p-2 text-slate-900">Rain {fieldWeather.rainProbability}%</span>
                <span className="rounded-lg bg-white p-2 text-slate-900">Humidity {fieldWeather.humidity}%</span>
                <span className="rounded-lg bg-white p-2 text-slate-900">Soil model {fieldWeather.soilMoisture === null ? "unavailable" : `${fieldWeather.soilMoisture.toFixed(2)} m³/m³`}</span>
              </div>
            ) : (
              <p className="mt-3 flex items-center gap-2 text-xs text-amber-800"><CloudSun className="h-4 w-4 shrink-0" />{copy.liveWeatherPending}</p>
            )}
            <p className="mt-2 text-[11px] text-slate-600">Soil moisture is a weather-provider model estimate, not a field sensor reading.</p>
            {weatherError && <p role="status" className="mt-2 text-xs text-amber-800">{weatherError}</p>}
          </div>
        </div>

        {type === "fertilizer" && (
          <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-3 text-xs text-slate-700">
            <p className="font-bold text-slate-900">{copy.diseaseContext}</p>
            <p className="mt-1">{crop.diseaseStatus || `${copy.noDisease} ${crop.name}. Disease scan history is not stored with this crop record.`}</p>
          </div>
        )}

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="max-w-2xl text-xs leading-5 text-slate-600">{copy.safetyIntro}</p>
          <Button type="button" onClick={handleGenerate} disabled={loading} className="w-full sm:w-auto">
            {loading ? <><LoaderCircle className="h-4 w-4 animate-spin" /> {copy.loading}</> : <><Icon className="h-4 w-4" /> {copy.generate}</>}
          </Button>
        </div>
      </section>

      {loading && (
        <div role="status" className="flex items-center gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-5 text-sm text-emerald-900">
          <LoaderCircle className="h-5 w-5 animate-spin text-emerald-700" /> {copy.loadingDetail}
        </div>
      )}

      {error && !loading && (
        <div role="alert" className="flex flex-col gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800 sm:flex-row sm:items-center sm:justify-between">
          <span className="flex items-start gap-2"><AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />{error}</span>
          <Button type="button" variant="outline" size="sm" onClick={handleGenerate}>{copy.retry}</Button>
        </div>
      )}

      {recommendation && !loading && (
        <section className="space-y-4 rounded-2xl border border-emerald-200 bg-white p-5 shadow-sm sm:p-6" aria-live="polite">
          {type === "irrigation" ? (() => {
            const advice = recommendation as IrrigationRecommendation;
            const positive = advice.action === "WAIT" || advice.action === "REDUCE";
            return <>
              <div className="flex items-start gap-3">
                {positive ? <CheckCircle2 className="mt-0.5 h-6 w-6 shrink-0 text-emerald-700" /> : <Droplets className="mt-0.5 h-6 w-6 shrink-0 text-blue-700" />}
                <div><p className="text-xs font-bold uppercase tracking-wider text-emerald-700">{copy.recommendation} · {crop.name}</p><h2 className="mt-1 text-xl font-black text-slate-900">{advice.headline}</h2></div>
              </div>
              <p className="text-sm leading-6 text-slate-900">{advice.recommendation}</p>
              <div className="grid gap-3 md:grid-cols-3">
                <AdviceDetail title={copy.why} text={advice.why} />
                <AdviceDetail title={copy.when} text={advice.timing} />
                <AdviceDetail title={copy.amount} text={advice.amountGuidance} />
              </div>
            </>;
          })() : (() => {
            const advice = recommendation as FertilizerRecommendation;
            return <>
              <div className="flex items-start gap-3"><FlaskConical className="mt-0.5 h-6 w-6 shrink-0 text-emerald-700" /><div><p className="text-xs font-bold uppercase tracking-wider text-emerald-700">{copy.recommendation} · {crop.name}</p><h2 className="mt-1 text-xl font-black text-slate-900">{advice.nutrientFocus}</h2></div></div>
              <p className="text-sm leading-6 text-slate-900">{advice.recommendation}</p>
              <div className="grid gap-3 md:grid-cols-2"><AdviceDetail title={copy.why} text={advice.why} /><AdviceDetail title={copy.timing} text={advice.timing} /><AdviceDetail title={copy.application} text={advice.applicationGuidance} /><AdviceDetail title={copy.disease} text={advice.diseaseConsideration} /></div>
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs leading-5 text-amber-900"><strong>{copy.safety}:</strong> {advice.caution}</div>
            </>;
          })()}
          {missingInputs.length > 0 && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-3">
              <p className="text-xs font-bold text-amber-900">{copy.missing}</p>
              <ul className="mt-2 list-inside list-disc space-y-1 text-xs leading-5 text-amber-900">{missingInputs.map((item) => <li key={item}>{item}</li>)}</ul>
            </div>
          )}
          <p className="text-[11px] text-slate-500">{copy.verify}</p>
        </section>
      )}

      {type === "irrigation" && (
        <section className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between sm:p-5">
          <div className="flex items-start gap-3">
            <span className="rounded-xl bg-emerald-50 p-2.5 text-emerald-700"><CalendarDays className="h-5 w-5" /></span>
            <div>
              <h2 className="font-bold text-slate-900">Plan irrigation work</h2>
              <p className="mt-1 max-w-2xl text-sm text-slate-600">Add a dated irrigation task for {farm.name} in your farm calendar. Soil moisture and water-use totals are not available unless you connect or record those measurements.</p>
            </div>
          </div>
          <Link href="/calendar" className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 text-sm font-bold text-emerald-800 transition hover:bg-emerald-100">
            <CalendarDays className="h-4 w-4" /> Open calendar
          </Link>
        </section>
      )}

      <section className="space-y-3">
        <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900"><Sprout className="h-5 w-5 text-emerald-700" />{copy.registeredCrops}</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          {crops.map((item) => {
            const stage = getCropLifecycleInfo(item);
            return <button key={item.id} type="button" onClick={() => handleCropChange(item.id)} className={`min-h-[92px] rounded-2xl border p-4 text-left transition-colors ${item.id === crop.id ? "border-emerald-500 bg-emerald-50" : "border-slate-200 bg-white hover:border-slate-400"}`}>
              <span className="block font-bold text-slate-900">{item.name}{item.variety ? ` · ${item.variety}` : ""}</span>
              <span className="mt-1 block text-xs text-slate-600">{stage.ageLabel} · {stage.stage} · {item.waterNeed} water need</span>
              <span className="mt-1 block text-xs text-slate-500">{item.farmName || farms.find((itemFarm) => itemFarm.id === item.farmId)?.name || "Farm not found"} · {item.area} acres</span>
            </button>;
          })}
        </div>
      </section>
    </div>
  );
}

function AdviceDetail({ title, text }: { title: string; text: string }) {
  return <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3"><h3 className="text-xs font-bold text-slate-800">{title}</h3><p className="mt-1 text-sm leading-5 text-slate-700">{text}</p></div>;
}
