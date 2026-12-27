"use client";

import React from "react";
import dynamic from "next/dynamic";
import { Plus } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { StatCards } from "@/components/dashboard/stat-card";
import { RecentActivity } from "@/components/dashboard/recent-activity";
import { AlertsPanel } from "@/components/dashboard/alerts-panel";
import { QuickActions } from "@/components/dashboard/quick-actions";
import { useAuthStore } from "@/stores/auth-store";
import { useLanguage } from "@/hooks/use-language";
import { getDashboardText } from "@/lib/i18n/localization";
import { isDemoUserId } from "@/lib/demo/demo-data";

const FarmMap = dynamic(() => import("@/components/dashboard/leaflet-farm-map").then((module) => module.LeafletFarmMap), {
  loading: () => <div role="status" className="flex h-[420px] items-center justify-center rounded-2xl border border-slate-800 bg-white text-sm text-slate-600">Loading farm map…</div>,
});
const WeatherWidget = dynamic(() => import("@/components/dashboard/weather-widget").then((module) => module.WeatherWidget), {
  loading: () => <div role="status" className="h-64 animate-pulse rounded-2xl border border-slate-800 bg-white" />,
});
const IrrigationAdvice = dynamic(() => import("@/components/dashboard/irrigation-advice").then((module) => module.IrrigationAdvice), {
  loading: () => <div role="status" className="h-52 animate-pulse rounded-2xl border border-slate-800 bg-white" />,
});

export default function DashboardPage() {
  const { user } = useAuthStore();
  const { language } = useLanguage();
  const copy = getDashboardText(language);
  const displayName = user?.name ? user.name.split(" ")[0] : "Farmer";

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Welcome Header */}
      <div className="relative isolate overflow-hidden rounded-2xl border border-emerald-200 bg-gradient-to-br from-[#eaf3e9] via-white to-[#f5f7f1] p-5 shadow-sm sm:p-6">
        <div aria-hidden="true" className="pointer-events-none absolute -right-12 -top-20 h-56 w-56 rounded-full bg-emerald-200/45 blur-3xl" />
        <div className="relative flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="mb-2 inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.16em] text-emerald-800">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-600" />
              {copy.overview}
            </p>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              {copy.welcome}, {displayName} <span aria-hidden="true">👋</span>
            </h1>
            <p className="mt-1 text-sm text-slate-700">
              {copy.summary}
            </p>
          </div>
          {!isDemoUserId(user?.uid) && <Link href="/farms/add" className="self-start sm:self-auto">
            <Button size="sm" className="min-h-11 rounded-xl bg-primary px-5 font-bold text-white shadow-sm hover:bg-primary-dark">
              <Plus className="mr-1 h-4 w-4" />
              {copy.addFarm}
            </Button>
          </Link>}
        </div>
      </div>

      {/* Real Stat Cards Row */}
      <StatCards />

      {/* Main Content Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column (2/3) — Map + Activity */}
        <div className="lg:col-span-2 space-y-6">
          <FarmMap />
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <RecentActivity />
            <AlertsPanel />
          </div>
        </div>

        {/* Right Column (1/3) — Weather + Irrigation */}
        <div className="space-y-6">
          <WeatherWidget />
          <IrrigationAdvice />
        </div>
      </div>

      {/* Quick Actions */}
      <QuickActions />
    </div>
  );
}
