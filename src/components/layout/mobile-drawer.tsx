"use client";

import React, { useEffect } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import { signOut } from "next-auth/react";
import {
  LayoutDashboard,
  Map,
  Sprout,
  Scan,
  Sparkles,
  CloudSun,
  Droplets,
  FlaskConical,
  FileBarChart,
  Settings,
  X,
  User as UserIcon,
  LogOut,
  MessageSquareText,
  Tractor,
  CalendarDays,
} from "lucide-react";
import { cn } from "@/lib/utils/cn";
import { useUIStore } from "@/stores/ui-store";
import { useAuthStore } from "@/stores/auth-store";
import { Avatar } from "@/components/ui/avatar";
import { useLanguage } from "@/hooks/use-language";
import { getUiText, type NavigationKey } from "@/lib/i18n/localization";

const DRAWER_NAV_KEY_BY_HREF: Record<string, NavigationKey> = {
  "/dashboard": "dashboard",
  "/farms": "farms",
  "/crops": "crops",
  "/disease-detection": "disease",
  "/plant-identification": "plant",
  "/weather": "weather",
  "/irrigation": "irrigation",
  "/fertilizer": "fertilizer",
  "/reports": "reports",
  "/settings": "settings",
  "/profile": "profile",
};

const MOBILE_DRAWER_NAV = [
  { name: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
  { name: "My Farms", href: "/farms", icon: Map },
  { name: "Crops", href: "/crops", icon: Sprout },
  { name: "Rent Equipment", href: "/rent-equipment", icon: Tractor },
  { name: "Calendar & Tasks", href: "/calendar", icon: CalendarDays },
  { name: "Disease Scanner", href: "/disease-detection", icon: Scan },
  { name: "Plant ID", href: "/plant-identification", icon: Sparkles },
  { name: "Weather", href: "/weather", icon: CloudSun },
  { name: "Irrigation Advisor", href: "/irrigation", icon: Droplets },
  { name: "Fertilizer Advisor", href: "/fertilizer", icon: FlaskConical },
  { name: "Reports", href: "/reports", icon: FileBarChart },
  { name: "Feedback", href: "/feedback", icon: MessageSquareText },
  { name: "Settings", href: "/settings", icon: Settings },
  { name: "My Profile", href: "/profile", icon: UserIcon },
];

export function MobileDrawer() {
  const pathname = usePathname();
  const router = useRouter();
  const { isMobileMenuOpen, closeMobileMenu } = useUIStore();
  const { user, logout } = useAuthStore();
  const { language } = useLanguage();
  const copy = getUiText(language);

  // Close drawer on route change
  useEffect(() => {
    closeMobileMenu();
  }, [pathname, closeMobileMenu]);

  // Lock body scroll and handle Escape key when drawer is open
  useEffect(() => {
    if (isMobileMenuOpen) {
      document.body.style.overflow = "hidden";
      const handleKeyDown = (e: KeyboardEvent) => {
        if (e.key === "Escape") closeMobileMenu();
      };
      window.addEventListener("keydown", handleKeyDown);
      return () => {
        document.body.style.overflow = "";
        window.removeEventListener("keydown", handleKeyDown);
      };
    } else {
      document.body.style.overflow = "";
    }
  }, [isMobileMenuOpen, closeMobileMenu]);

  if (!isMobileMenuOpen) return null;

  const userName = user?.name || "Farmer";
  const userRole = user?.role ? user.role.replace("_", " ") : "Farmer";
  const userAvatar = user?.avatar;

  const handleLogout = async () => {
    closeMobileMenu();
    logout();
    try {
      await signOut({ callbackUrl: "/login", redirect: true });
    } catch {
      router.push("/login");
    }
  };

  return (
      <div className="md:hidden fixed inset-0 z-50 flex animate-fade-in" role="dialog" aria-modal="true" aria-label="Mobile Navigation Drawer">
      {/* Backdrop */}
      <button
        type="button"
        className="mobile-drawer-backdrop fixed inset-0 cursor-default bg-slate-950/35 backdrop-blur-[2px] transition-opacity"
        onClick={closeMobileMenu}
        aria-label="Close navigation menu"
      />

      {/* Drawer Panel */}
      <div className="relative w-[300px] max-w-[85vw] h-dvh bg-white dark:bg-zinc-950 border-r border-zinc-200 dark:border-zinc-800 flex flex-col justify-between shadow-2xl z-10 animate-slide-in-right">
        {/* Header */}
        <div className="min-h-0 flex-1 overflow-y-auto">
          <div className="h-16 flex items-center justify-between px-4 border-b border-zinc-100 dark:border-zinc-800">
            <Link
              href="/dashboard"
              onClick={closeMobileMenu}
              className="flex items-center gap-2.5 overflow-hidden"
            >
              <Image
                src="/agrivision-logo.png"
                alt="AgriVision.AI — Smart Farming"
                width={44}
                height={44}
                className="h-9 w-9 shrink-0 object-contain"
              />
              <div className="flex flex-col">
                <span className="font-bold text-zinc-900 text-base leading-tight dark:text-white">
                  AgriVision<span className="text-emerald-600 dark:text-emerald-400">.AI</span>
                </span>
                <span className="text-[10px] text-zinc-600 font-medium tracking-wide uppercase dark:text-zinc-400">
                  Smart Farming
                </span>
              </div>
            </Link>

            <button
              type="button"
              onClick={closeMobileMenu}
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-zinc-600 hover:text-zinc-900 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:text-white dark:hover:bg-zinc-900 transition-colors cursor-pointer"
              aria-label="Close menu"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          {/* Navigation Items */}
          <nav className="p-3 space-y-1 scrollbar-thin">
            {MOBILE_DRAWER_NAV.map((item) => {
              const Icon = item.icon;
              const isActive =
                pathname === item.href ||
                (item.href !== "/dashboard" && pathname.startsWith(item.href));

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={closeMobileMenu}
                  className={cn(
                    "flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-semibold min-h-[44px] transition-all relative",
                    isActive
                      ? "bg-emerald-50 text-emerald-700 font-bold dark:bg-emerald-500/15 dark:text-emerald-300"
                      : "text-zinc-700 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-900 dark:hover:text-white"
                  )}
                >
                  {isActive && (
                    <span className="absolute left-0 top-2 bottom-2 w-1 bg-emerald-500 rounded-r-full" />
                  )}
                  <Icon
                    className={cn(
                      "h-5 w-5 shrink-0 transition-colors",
                      isActive
                        ? "text-emerald-600 dark:text-emerald-400"
                        : "text-zinc-500 group-hover:text-zinc-800 dark:text-zinc-400 dark:group-hover:text-zinc-100"
                    )}
                  />
                  <span>{DRAWER_NAV_KEY_BY_HREF[item.href] ? copy.nav[DRAWER_NAV_KEY_BY_HREF[item.href]] : item.name}</span>
                </Link>
              );
            })}
          </nav>
        </div>

        {/* Footer Area: User Profile & Logout */}
        <div className="p-3 border-t border-zinc-100 dark:border-zinc-800">
          {/* User info card */}
          <div className="flex items-center justify-between p-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-900/60 border border-zinc-200/80 dark:border-zinc-800">
            <div className="flex items-center gap-2.5 min-w-0">
              <Avatar src={userAvatar} fallback={userName.charAt(0)} alt={userName} size="sm" />
              <div className="min-w-0">
                <p className="text-xs font-bold text-zinc-900 truncate dark:text-white leading-tight">
                  {userName}
                </p>
                <p className="text-[10px] text-zinc-500 capitalize truncate dark:text-zinc-400 font-medium">
                  {userRole}
                </p>
              </div>
            </div>

            <button
              onClick={handleLogout}
              className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
              title="Log out"
              aria-label="Log out"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
