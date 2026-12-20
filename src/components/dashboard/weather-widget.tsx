"use client";

import React, { useEffect } from "react";
import {
  Droplets,
  Wind,
  CloudRain,
  MapPin,
  RefreshCw,
} from "lucide-react";
import { useWeatherStore } from "@/stores/weather-store";
import Link from "next/link";
import { useLanguage } from "@/hooks/use-language";
import { getDashboardText } from "@/lib/i18n/localization";
import { OfflineModeBadge } from "@/components/shared/offline-mode-badge";

export function WeatherWidget() {
  const { weather, loading, offlineMode, detectGPSAndFetch } = useWeatherStore();
  const { language } = useLanguage();
  const copy = getDashboardText(language);

  useEffect(() => {
    if (!weather && !useWeatherStore.getState().loading && !useWeatherStore.getState().error) {
      detectGPSAndFetch();
    }
  }, [detectGPSAndFetch, weather]);

  const temp = weather?.temperature ?? null;
  const condition = weather?.condition ?? (loading ? copy.updating : copy.weatherUnavailable);
  const humidity = weather?.humidity ?? null;
  const wind = weather?.windSpeed ?? null;
  const rainProb = weather?.rainProbability ?? null;
  const locationName = weather?.locationName ?? copy.detectingGps;

  return (
    <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden dark:bg-slate-900 dark:border-slate-800">
      <div className="px-4 pt-3"><OfflineModeBadge cachedData={offlineMode} hasCachedData={Boolean(weather)} /></div>
      {/* Header Banner */}
      <div className="bg-gradient-to-br from-[#133829] via-[#0e2a20] to-[#0e221b] p-5 text-white relative overflow-hidden">
        <div className="flex items-center justify-between gap-2 mb-2 relative z-10">
          <div className="flex items-center gap-1.5 bg-black/20 backdrop-blur-md px-3 py-1 rounded-full text-xs font-bold">
            <MapPin className="h-3.5 w-3.5 text-amber-300" />
            <span className="truncate max-w-[180px]">{locationName}</span>
          </div>

          <button
            onClick={() => detectGPSAndFetch()}
            disabled={loading}
            className="flex items-center gap-1 bg-white/20 hover:bg-white/30 backdrop-blur-md px-2.5 py-1 rounded-full text-[10px] font-bold text-white transition-all"
            title={copy.refreshWeather}
          >
            <RefreshCw className={`h-3 w-3 ${loading ? "animate-spin" : ""}`} />
            <span>
              {loading
                ? copy.updating
                : weather?.source === "fallback"
                  ? copy.estimated
                  : weather
                    ? copy.liveWeather
                    : copy.weather}
            </span>
          </button>
        </div>

        <div className="flex items-end gap-2 mt-2">
          <span className="text-4xl font-extrabold leading-none">{temp === null ? "—" : `${temp}°`}</span>
          <span className="text-sm text-emerald-100 pb-1">C</span>
        </div>
        <p className="text-xs font-bold text-emerald-100 mt-1 uppercase tracking-wider">
          {condition}
        </p>
        {weather?.source === "fallback" && (
          <p className="text-[10px] font-semibold text-amber-100 mt-1">
            {copy.estimateNote}
          </p>
        )}
      </div>

      {/* Weather Stats Grid */}
      <div className="grid grid-cols-3 divide-x divide-slate-100 dark:divide-slate-800">
        <div className="p-3 text-center">
          <Droplets className="h-4 w-4 mx-auto text-blue-500 mb-1" />
          <p className="text-[10px] text-slate-600 dark:text-slate-400 font-bold">{copy.humidity}</p>
          <p className="text-xs font-bold text-slate-800 dark:text-slate-200">{humidity === null ? "—" : `${humidity}%`}</p>
        </div>
        <div className="p-3 text-center">
          <Wind className="h-4 w-4 mx-auto text-teal-500 mb-1" />
          <p className="text-[10px] text-slate-600 dark:text-slate-400 font-bold">{copy.wind}</p>
          <p className="text-xs font-bold text-slate-800 dark:text-slate-200">{wind === null ? "—" : `${wind} km/h`}</p>
        </div>
        <div className="p-3 text-center">
          <CloudRain className="h-4 w-4 mx-auto text-indigo-500 mb-1" />
          <p className="text-[10px] text-slate-600 dark:text-slate-400 font-bold">{copy.rainRisk}</p>
          <p className="text-xs font-bold text-slate-800 dark:text-slate-200">{rainProb === null ? "—" : `${rainProb}%`}</p>
        </div>
      </div>

      {/* Dynamic Agricultural Advisory Link */}
      <div className="p-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs">
        <span className="font-semibold text-slate-600 dark:text-slate-400">
          {copy.soilTemp}: {weather?.soilTemp == null ? copy.unavailable : `${weather.soilTemp}°C`} · {copy.estimated}
        </span>
        <Link href="/weather" className="font-bold text-emerald-600 hover:underline">
          {copy.fullForecast}
        </Link>
      </div>
    </div>
  );
}
