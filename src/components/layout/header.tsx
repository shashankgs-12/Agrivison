"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { signOut } from "next-auth/react";
import {
  Search,
  Bell,
  MapPin,
  Globe,
  Menu,
  Check,
  ShieldAlert,
  User as UserIcon,
  LogOut,
  ChevronDown,
  MessageSquareText,
} from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { SUPPORTED_LANGUAGES } from "@/lib/utils/constants";
import { useUIStore } from "@/stores/ui-store";
import { useLanguageStore } from "@/stores/language-store";
import { useLanguage } from "@/hooks/use-language";
import { getUiText } from "@/lib/i18n/localization";
import { useAuthStore } from "@/stores/auth-store";
import { useDiseaseRecords } from "@/hooks/use-history";
import { useFarms } from "@/hooks/use-farms";
import { useCrops } from "@/hooks/use-crops";
import { useRentalNotifications } from "@/hooks/use-rental-notifications";
import { useTaskAlerts } from "@/hooks/use-task-alerts";

type HeaderSearchResult = {
  id: string;
  title: string;
  subtitle: string;
  href: string;
  kind: "Farm" | "Crop";
};

export function Header() {
  const router = useRouter();
  const { toggleMobileMenu } = useUIStore();
  const { preferences, setAppLanguage } = useLanguageStore();
  const { language } = useLanguage();
  const copy = getUiText(language);
  const { user, logout } = useAuthStore();
  const { diseaseRecords } = useDiseaseRecords();
  const { farms, loading: farmsLoading } = useFarms();
  const { crops, loading: cropsLoading } = useCrops();
  const { notices } = useRentalNotifications();
  const { alerts:taskAlerts } = useTaskAlerts();
  const unreadTasks = taskAlerts.filter(alert=>!alert.readAt);
  const unreadNotices = notices.filter((notice) => !notice.read);

  const [showNotifications, setShowNotifications] = useState(false);
  const [showLangMenu, setShowLangMenu] = useState(false);
  const [showUserMenu, setShowUserMenu] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [showSearchResults, setShowSearchResults] = useState(false);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const searchFormRef = useRef<HTMLFormElement>(null);
  const languageMenuRef = useRef<HTMLDivElement>(null);
  const notificationMenuRef = useRef<HTMLDivElement>(null);
  const userMenuRef = useRef<HTMLDivElement>(null);

  const currentLang = SUPPORTED_LANGUAGES.find(
    (l) => l.code === preferences.dashboard
  ) || SUPPORTED_LANGUAGES[0];

  const userName = user?.name || "Farmer";
  const userRole = user?.role ? user.role.replace("_", " ") : "Farmer";
  const userAvatar = user?.avatar;

  const activeAlerts = diseaseRecords.filter(
    (r) => r.severity === "critical" || r.severity === "high"
  );
  const normalizedSearch = searchTerm.trim().toLocaleLowerCase();
  const searchResults = useMemo<HeaderSearchResult[]>(() => {
    if (!normalizedSearch) return [];

    const farmResults = farms
      .filter((farm) =>
        [farm.name, farm.location, farm.crop, farm.soilType]
          .some((value) => value?.toLocaleLowerCase().includes(normalizedSearch))
      )
      .map((farm) => ({
        id: `farm-${farm.id}`,
        title: farm.name,
        subtitle: `${farm.location} · ${farm.area} acres`,
        href: `/farms/${encodeURIComponent(farm.id)}`,
        kind: "Farm" as const,
      }));

    const cropResults = crops
      .filter((crop) =>
        [crop.name, crop.variety, crop.farmName, crop.growthStage]
          .some((value) => value?.toLocaleLowerCase().includes(normalizedSearch))
      )
      .map((crop) => ({
        id: `crop-${crop.id}`,
        title: crop.name,
        subtitle: `${crop.farmName} · ${crop.growthStage}`,
        href: `/crops/${encodeURIComponent(crop.id)}`,
        kind: "Crop" as const,
      }));

    return [...farmResults, ...cropResults].slice(0, 8);
  }, [crops, farms, normalizedSearch]);

  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);

  const handleLogout = async () => {
    setShowUserMenu(false);
    logout();
    try {
      await signOut({ callbackUrl: "/login", redirect: true });
    } catch {
      router.push("/login");
    }
  };

  const handleSearchSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!normalizedSearch) {
      searchInputRef.current?.focus();
      return;
    }

    setShowSearchResults(true);
    const firstResult = searchResults[0];
    if (firstResult) {
      router.push(firstResult.href);
      setSearchTerm("");
      setShowSearchResults(false);
    }
  };

  const openSearchResult = (result: HeaderSearchResult) => {
    router.push(result.href);
    setSearchTerm("");
    setShowSearchResults(false);
  };

  useEffect(() => {
    const closeMenusOnOutsidePointer = (event: PointerEvent) => {
      const target = event.target as Node;
      if (!searchFormRef.current?.contains(target)) setShowSearchResults(false);
      if (!languageMenuRef.current?.contains(target)) setShowLangMenu(false);
      if (!notificationMenuRef.current?.contains(target)) setShowNotifications(false);
      if (!userMenuRef.current?.contains(target)) setShowUserMenu(false);
    };
    const closeMenusOnEscape = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setShowSearchResults(false);
      setShowLangMenu(false);
      setShowNotifications(false);
      setShowUserMenu(false);
    };

    document.addEventListener("pointerdown", closeMenusOnOutsidePointer);
    document.addEventListener("keydown", closeMenusOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeMenusOnOutsidePointer);
      document.removeEventListener("keydown", closeMenusOnEscape);
    };
  }, []);

  return (
    <header className="glass-chrome h-16 border-b border-slate-200 bg-white/90 backdrop-blur-md sticky top-0 z-30 px-3 md:px-6 flex items-center justify-between gap-2 sm:gap-4 dark:bg-slate-900/90 dark:border-slate-800">
      {/* Left: Mobile Toggle & Search Bar */}
      <div className="flex items-center gap-2 sm:gap-3 flex-1 max-w-md min-w-0">
        <button
          type="button"
          onClick={toggleMobileMenu}
          className="md:hidden min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800 transition-colors cursor-pointer shrink-0"
          aria-label="Open navigation menu"
        >
          <Menu className="h-5 w-5" />
        </button>

        {/* Search Bar */}
        <form
          ref={searchFormRef}
          onSubmit={handleSearchSubmit}
          role="search"
          className="relative w-full min-w-0"
        >
          <button
            type="submit"
            aria-label="Search farms and crops"
            className="absolute left-1.5 top-1/2 z-10 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full text-slate-600 transition-colors hover:bg-slate-700/70 hover:text-emerald-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400/60"
          >
            <Search className="h-4 w-4" />
          </button>
          <input
            ref={searchInputRef}
            type="text"
            value={searchTerm}
            onChange={(event) => {
              setSearchTerm(event.target.value);
              setShowSearchResults(true);
            }}
            onFocus={() => setShowSearchResults(true)}
            placeholder={copy.header.search}
            autoComplete="off"
            aria-label={copy.header.search}
            aria-controls={showSearchResults && normalizedSearch ? "header-search-results" : undefined}
            className="h-10 w-full rounded-full border border-slate-200 bg-slate-50 pl-11 pr-4 text-xs text-slate-900 outline-none transition-[background-color,border-color,box-shadow] placeholder:text-slate-500 hover:border-emerald-300 focus:border-emerald-600 focus:bg-white focus:ring-2 focus:ring-emerald-700/15 md:text-sm"
          />
          {showSearchResults && normalizedSearch && (
            <div
              id="header-search-results"
              role="region"
              aria-label="Farm and crop search results"
              className="liquid-glass-panel absolute left-0 right-0 top-full z-[60] mt-2 max-h-80 overflow-y-auto rounded-2xl border border-emerald-500/20 bg-white/95 p-1.5 shadow-2xl shadow-black/30 backdrop-blur-xl"
            >
              {searchResults.length > 0 ? (
                <>
                  <p className="px-3 pb-1.5 pt-2 text-[10px] font-bold uppercase tracking-[0.14em] text-slate-500">
                    Matching farms and crops
                  </p>
                  {searchResults.map((result) => (
                    <button
                      key={result.id}
                      type="button"
                      onClick={() => openSearchResult(result)}
                      className="flex min-h-12 w-full items-center justify-between gap-3 rounded-xl px-3 py-2 text-left transition-colors hover:bg-emerald-500/10 focus-visible:bg-emerald-500/10 focus-visible:outline-none"
                    >
                      <span className="min-w-0">
                        <span className="block truncate text-xs font-semibold text-slate-900">{result.title}</span>
                        <span className="block truncate pt-0.5 text-[10px] text-slate-600">{result.subtitle}</span>
                      </span>
                      <span className="shrink-0 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-1 text-[9px] font-bold uppercase tracking-wide text-emerald-800">
                        {result.kind}
                      </span>
                    </button>
                  ))}
                </>
              ) : farmsLoading || cropsLoading ? (
                <p role="status" className="px-3 py-4 text-xs text-slate-600">Loading your farms and crops…</p>
              ) : (
                <p className="px-3 py-4 text-xs text-slate-600">No farms or crops match “{searchTerm.trim()}”.</p>
              )}
            </div>
          )}
        </form>
        <Link href="/feedback" className="hidden shrink-0 items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-800 transition hover:bg-emerald-100 sm:inline-flex dark:border-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-200" aria-label="Add feedback"><MessageSquareText className="h-4 w-4"/><span className="hidden lg:inline">Add feedback</span><span className="lg:hidden">Feedback</span></Link>
      </div>

      {/* Right: Location, Language Selector, Notifications, User Avatar */}
      <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
        {/* Location Indicator */}
        <div className="hidden lg:flex items-center gap-1.5 text-xs text-slate-700 bg-slate-100 px-3 py-1.5 rounded-full dark:bg-slate-800 dark:text-slate-200 font-medium">
          <MapPin className="h-3.5 w-3.5 text-emerald-600" />
          <span className="font-semibold">{user?.location || "Mandya District, KA"}</span>
        </div>

        {/* Language Dropdown */}
        <div className="relative" ref={languageMenuRef}>
          <button
            type="button"
            onClick={() => {
              setShowLangMenu(!showLangMenu);
              setShowNotifications(false);
              setShowUserMenu(false);
            }}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center gap-1.5 text-xs font-semibold px-2.5 py-1.5 rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-50 transition-colors dark:border-slate-800 dark:text-slate-200 dark:hover:bg-slate-800 cursor-pointer"
            title="Select Language"
            aria-label="Select language"
            aria-haspopup="true"
            aria-expanded={showLangMenu}
          >
            <Globe className="h-4 w-4 text-emerald-600" />
            <span className="hidden sm:inline">{currentLang.name.split(" ")[0]}</span>
          </button>

          {showLangMenu && (
            <div className="liquid-glass-panel absolute right-0 mt-2 w-48 bg-white/95 rounded-xl shadow-xl border border-slate-200 py-1 z-50 animate-fade-in dark:bg-slate-900/95 dark:border-slate-800">
              <div className="px-3 py-1.5 text-[11px] font-bold text-slate-500 uppercase tracking-wider dark:text-slate-400">
                {copy.header.language}
              </div>
              {SUPPORTED_LANGUAGES.map((lang) => (
                <button
                  key={lang.code}
                  onClick={() => {
                    setAppLanguage(lang.code);
                    setShowLangMenu(false);
                  }}
                  className="w-full px-3 py-2 text-left text-xs flex items-center justify-between hover:bg-emerald-50 text-slate-700 hover:text-emerald-600 font-semibold transition-colors dark:text-slate-200 dark:hover:bg-emerald-950/50 cursor-pointer min-h-[40px]"
                >
                  <span>{lang.name}</span>
                  {preferences.dashboard === lang.code && (
                    <Check className="h-4 w-4 text-emerald-600" />
                  )}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Notifications Bell */}
        <div className="relative" ref={notificationMenuRef}>
          <button
            type="button"
            onClick={() => {
              setShowNotifications(!showNotifications);
              setShowLangMenu(false);
              setShowUserMenu(false);
            }}
            className="relative min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-700 hover:bg-slate-100 transition-colors dark:text-slate-200 dark:hover:bg-slate-800 cursor-pointer"
            aria-label="Notifications"
            aria-haspopup="true"
            aria-expanded={showNotifications}
          >
            <Bell className="h-5 w-5" />
            {(activeAlerts.length > 0 || unreadNotices.length > 0 || unreadTasks.length > 0) && (
              <span className="absolute top-2 right-2 h-2 w-2 rounded-full bg-rose-500 ring-2 ring-white dark:ring-slate-900 animate-pulse" />
            )}
          </button>

          {showNotifications && (
            <div className="liquid-glass-panel absolute right-0 mt-2 w-80 max-w-[calc(100vw-1rem)] rounded-2xl border border-slate-200 bg-white p-4 shadow-xl z-50 animate-fade-in dark:bg-slate-900/95 dark:border-slate-800">
              <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800 mb-2">
                <span className="font-bold text-sm text-slate-900 dark:text-white">Notifications</span>
                <Badge className={activeAlerts.length > 0 ? "bg-rose-500 text-white" : "bg-emerald-600 text-white"}>
                  {activeAlerts.length} Critical · {unreadNotices.length+unreadTasks.length} unread
                </Badge>
              </div>

              {activeAlerts.length === 0 ? (
                <div className="text-center py-4 text-xs text-slate-500">
                  No active disease alerts for your crops.
                </div>
              ) : (
                <div className="space-y-2 max-h-64 overflow-y-auto">
                  {activeAlerts.map((alert) => (
                    <div
                      key={alert.id}
                      className="p-2.5 rounded-xl bg-rose-50 border border-rose-100 dark:bg-rose-950/30 dark:border-rose-900"
                    >
                      <div className="flex items-center justify-between text-xs font-bold text-rose-800 dark:text-rose-300 mb-0.5">
                        <span className="flex items-center gap-1">
                          <ShieldAlert className="h-3.5 w-3.5 text-rose-600" />
                          {alert.diseaseName}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-600 line-clamp-2 dark:text-slate-400">
                        {alert.symptoms}
                      </p>
                    </div>
                  ))}
                </div>
              )}
              {unreadNotices.slice(0, 4).map((notice) => (
                <p key={notice.id} className="rounded-xl border border-emerald-800/40 bg-emerald-500/10 p-2 text-xs">
                  {notice.message}
                </p>
              ))}
              {unreadTasks.slice(0,4).map(alert=><Link key={alert.id} href="/calendar" onClick={()=>setShowNotifications(false)}
                className="block rounded-xl border border-emerald-800/40 bg-emerald-500/10 p-2 text-xs">
                {alert.kind==="OVERDUE"?"Overdue":"Task reminder"} · {alert.task.title}
              </Link>)}
              <Link href="/notifications" onClick={() => setShowNotifications(false)} className="mt-2 block text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                View all notifications
              </Link>
            </div>
          )}
        </div>

        {/* Vertical Divider */}
        <div className="h-6 w-px bg-slate-200 dark:bg-slate-800" />

        {/* User Profile Menu */}
        <div className="relative" ref={userMenuRef}>
          <button
            type="button"
            onClick={() => {
              setShowUserMenu(!showUserMenu);
              setShowNotifications(false);
              setShowLangMenu(false);
            }}
            className="flex items-center gap-2.5 p-1.5 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            aria-label="User profile menu"
            aria-haspopup="true"
            aria-expanded={showUserMenu}
          >
            <Avatar src={userAvatar} fallback={userName.charAt(0)} alt={userName} size="md" />
            <div className="hidden sm:flex flex-col text-left">
              <span className="text-xs font-bold text-slate-900 leading-tight dark:text-white">
                {userName}
              </span>
              <span className="text-[10px] text-slate-500 font-medium capitalize dark:text-slate-400">
                {userRole}
              </span>
            </div>
            <ChevronDown className="h-3.5 w-3.5 text-slate-600 hidden sm:block" />
          </button>

          {showUserMenu && (
            <div className="liquid-glass-panel absolute right-0 mt-2 w-56 bg-white/95 rounded-2xl shadow-2xl border border-slate-200 py-2 z-50 animate-fade-in dark:bg-slate-900/95 dark:border-slate-800">
              <div className="px-4 py-2 border-b border-slate-100 dark:border-slate-800">
                <p className="text-xs font-bold text-slate-900 dark:text-white">{userName}</p>
                <p className="text-[11px] text-slate-500 truncate dark:text-slate-400">{user?.email || "farmer@agrivision.ai"}</p>
                <span className="inline-block mt-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 capitalize">
                  {userRole}
                </span>
              </div>

              <div className="py-1">
                <Link
                  href="/profile"
                  onClick={() => setShowUserMenu(false)}
                  className="w-full px-4 py-2 text-xs font-semibold flex items-center gap-2 text-slate-700 hover:bg-slate-50 hover:text-emerald-600 transition-colors dark:text-slate-200 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <UserIcon className="h-4 w-4 text-emerald-600" />
                  <span>My Account Profile</span>
                </Link>
              </div>

              <div className="border-t border-slate-100 dark:border-slate-800 pt-1">
                <button
                  type="button"
                  onClick={handleLogout}
                  className="w-full px-4 py-2 text-xs font-bold flex items-center gap-2 text-rose-600 hover:bg-rose-50 transition-colors dark:text-rose-400 dark:hover:bg-rose-950/40 cursor-pointer"
                >
                  <LogOut className="h-4 w-4" />
                  <span>Log Out</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}

