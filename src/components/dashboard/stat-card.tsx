"use client";

import React from "react";
import {
  MapPin,
  Maximize2,
  Sprout,
  AlertTriangle,
  TrendingUp,
  TrendingDown,
  Minus,
} from "lucide-react";
import { cn } from "@/lib/utils/cn";
import { useFarms } from "@/hooks/use-farms";
import { useCrops } from "@/hooks/use-crops";
import { useDiseaseRecords } from "@/hooks/use-history";
import { useLanguage } from "@/hooks/use-language";
import { getDashboardText } from "@/lib/i18n/localization";

export function StatCards() {
  const { language } = useLanguage();
  const copy = getDashboardText(language);
  const { farms, loading: farmsLoading, error: farmsError } = useFarms();
  const { crops, loading: cropsLoading, error: cropsError } = useCrops();
  const { diseaseRecords } = useDiseaseRecords();

  const totalFarmsCount = farms.length;
  const totalAreaAcres = farms.reduce((acc, f) => acc + (f.area || 0), 0).toFixed(1);
  const totalCropsCount = crops.length;

  const activeAlertsCount = diseaseRecords.filter(
    (r) => r.severity === "critical" || r.severity === "high"
  ).length;

  const STATS = [
    {
      id: "farms",
      title: copy.farms,
      value: `${totalFarmsCount}`,
      change: (totalFarmsCount === 0 ? copy.farmsAdded : copy.activeFarms).replace("{count}", String(totalFarmsCount)),
      trend: totalFarmsCount > 0 ? "up" : "neutral",
      Icon: MapPin,
      color: "emerald",
    },
    {
      id: "area",
      title: copy.area,
      value: `${totalAreaAcres} ${copy.acres}`,
      change: totalFarmsCount === 0 ? `0.0 ${copy.acres}` : copy.cultivatedArea,
      trend: "neutral",
      Icon: Maximize2,
      color: "blue",
    },
    {
      id: "crops",
      title: copy.crops,
      value: `${totalCropsCount}`,
      change: (totalCropsCount === 0 ? copy.cropsRegistered : copy.activeCrops).replace("{count}", String(totalCropsCount)),
      trend: totalCropsCount > 0 ? "up" : "neutral",
      Icon: Sprout,
      color: "amber",
    },
    {
      id: "alerts",
      title: copy.diseaseAlerts,
      value: copy.active.replace("{count}", String(activeAlertsCount)),
      change: activeAlertsCount > 0 ? copy.actionRequired : copy.criticalAlerts.replace("{count}", "0"),
      trend: activeAlertsCount > 0 ? "down" : "up",
      Icon: AlertTriangle,
      color: activeAlertsCount > 0 ? "rose" : "emerald",
    },
  ];

  return (
    <>
    {(farmsError || cropsError) && <p role="alert" className="text-sm text-amber-300">{farmsError || cropsError}</p>}
    <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,10rem),1fr))] gap-3 sm:gap-4 animate-stagger-in">
      {STATS.map((stat) => {
        const Icon = stat.Icon;
        const TrendIcon = stat.trend === "up" ? TrendingUp : stat.trend === "down" ? TrendingDown : Minus;

        return (
          <div
            key={stat.id}
            className="liquid-surface group min-w-0 break-words rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-emerald-500/30 hover:shadow-md md:p-5 dark:border-slate-800 dark:bg-slate-900"
          >
            <div className="flex items-start justify-between mb-3">
              <div
                className={cn(
                  "h-10 w-10 rounded-xl flex items-center justify-center transition-transform group-hover:scale-110",
                  stat.color === "emerald"
                    ? "bg-emerald-50 text-emerald-600 dark:bg-emerald-950/50 dark:text-emerald-400"
                    : stat.color === "blue"
                    ? "bg-blue-50 text-blue-600 dark:bg-blue-950/50 dark:text-blue-400"
                    : stat.color === "amber"
                    ? "bg-amber-50 text-amber-600 dark:bg-amber-950/50 dark:text-amber-400"
                    : "bg-rose-50 text-rose-600 dark:bg-rose-950/50 dark:text-rose-400"
                )}
              >
                <Icon className="h-5 w-5" />
              </div>
              <div
                className={cn(
                  "flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full",
                  stat.color === "emerald"
                    ? "text-emerald-700 bg-emerald-50 dark:text-emerald-300 dark:bg-emerald-950/50"
                    : "text-slate-600 bg-slate-100 dark:text-slate-400 dark:bg-slate-800"
                )}
              >
                <TrendIcon className="h-3 w-3" />
              </div>
            </div>
            <p className="text-xs text-slate-600 font-bold mb-0.5 dark:text-slate-300">
              {stat.title}
            </p>
            <p className="text-xl font-bold text-slate-900 tracking-tight dark:text-white">
              {(stat.id === "farms" || stat.id === "area") && farmsLoading || stat.id === "crops" && cropsLoading ? "—" : stat.value}
            </p>
            <p className="text-[11px] text-slate-600 mt-1 dark:text-slate-400 font-medium">
              {stat.change}
            </p>
          </div>
        );
      })}
    </div>
    </>
  );
}
