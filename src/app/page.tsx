"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useSession } from "next-auth/react";
import {
  ArrowDownRight,
  ArrowRight,
  CalendarDays,
  Check,
  ChevronRight,
  CloudSun,
  Droplets,
  Globe2,
  MapPinned,
  Menu,
  ScanLine,
  Sprout,
  Tractor,
  X,
} from "lucide-react";

const features = [
  {
    icon: MapPinned,
    title: "Know your land",
    description:
      "Record farm details, map field boundaries and keep land information together.",
    href: "/farms",
    label: "Farm management",
  },
  {
    icon: Droplets,
    title: "Plan irrigation",
    description:
      "Get crop-aware guidance that considers the farm, growth stage and available weather.",
    href: "/irrigation",
    label: "Irrigation advisor",
  },
  {
    icon: CloudSun,
    title: "Check local weather",
    description:
      "Review current conditions and forecasts for a location you choose.",
    href: "/weather",
    label: "Weather",
  },
  {
    icon: Tractor,
    title: "Find equipment",
    description:
      "Browse machinery listings, compare rental rates and send booking requests.",
    href: "/rent-equipment",
    label: "Equipment rentals",
  },
  {
    icon: CalendarDays,
    title: "Keep field work on track",
    description:
      "Schedule farm activities and manage their dates, priorities and status.",
    href: "/calendar",
    label: "Calendar and tasks",
  },
  {
    icon: ScanLine,
    title: "Review crop images",
    description:
      "Use the plant identification and disease scanning tools when you need a closer look.",
    href: "/disease-detection",
    label: "Crop tools",
  },
];

const steps = [
  {
    number: "01",
    title: "Add your farm",
    text: "Save the location and field details you want to manage.",
  },
  {
    number: "02",
    title: "Choose a farm tool",
    text: "Open weather, irrigation, crop or equipment tools from one workspace.",
  },
  {
    number: "03",
    title: "Plan the next step",
    text: "Keep activities and useful farm information easy to find.",
  },
];

function FieldIllustration() {
  return (
    <div className="relative mx-auto aspect-[1.13] w-full max-w-[570px] overflow-hidden rounded-[2rem] border border-[#dce6d9] bg-[#eaf1e5] p-3 shadow-[0_24px_70px_-34px_rgba(28,73,47,.45)] sm:p-5">
      <svg
        className="h-full w-full rounded-[1.5rem]"
        viewBox="0 0 600 520"
        role="img"
        aria-labelledby="field-art-title field-art-description"
      >
        <title id="field-art-title">Illustrated farm fields</title>
        <desc id="field-art-description">
          An abstract aerial view of green crop plots, a field path and a pond.
        </desc>
        <defs>
          <linearGradient id="field-base" x1="0" y1="0" x2="1" y2="1">
            <stop stopColor="#d8e6cb" />
            <stop offset="1" stopColor="#b8d0a8" />
          </linearGradient>
          <pattern id="crop-rows" width="12" height="12" patternTransform="rotate(22)" patternUnits="userSpaceOnUse">
            <path d="M0 0v12" stroke="#ffffff" strokeOpacity=".24" strokeWidth="3" />
          </pattern>
          <filter id="soft-shadow" x="-30%" y="-30%" width="160%" height="160%">
            <feDropShadow dx="0" dy="7" stdDeviation="8" floodColor="#254f37" floodOpacity=".18" />
          </filter>
        </defs>
        <rect width="600" height="520" fill="url(#field-base)" />
        <path d="M0 72 247 0l131 110-218 124L0 196Z" fill="#668f58" />
        <path d="M0 72 247 0l131 110-218 124L0 196Z" fill="url(#crop-rows)" />
        <path d="m276 0 207 0 117 105-216 113L378 110Z" fill="#94ae6c" />
        <path d="m276 0 207 0 117 105-216 113L378 110Z" fill="url(#crop-rows)" />
        <path d="M0 224 160 128l148 113-93 188L0 426Z" fill="#789951" />
        <path d="M0 224 160 128l148 113-93 188L0 426Z" fill="url(#crop-rows)" />
        <path d="m326 224 274-129v178L370 411l-115 18Z" fill="#5f8950" />
        <path d="m326 224 274-129v178L370 411l-115 18Z" fill="url(#crop-rows)" />
        <path d="m87 460 119-62 157 13 124-112 113 65v156H87Z" fill="#87a75e" />
        <path d="m87 460 119-62 157 13 124-112 113 65v156H87Z" fill="url(#crop-rows)" />
        <path d="M0 439c107-67 185-88 286-53 117 40 167 19 314-76" fill="none" stroke="#ddd4aa" strokeWidth="24" />
        <path d="M0 439c107-67 185-88 286-53 117 40 167 19 314-76" fill="none" stroke="#f5edce" strokeWidth="3" strokeDasharray="10 10" />
        <path d="M492 356c30-16 67-16 86 5 13 15 10 34-8 47-24 18-65 18-86 4-20-14-17-40 8-56Z" fill="#83b5ae" />
        <path d="M492 356c30-16 67-16 86 5 13 15 10 34-8 47-24 18-65 18-86 4-20-14-17-40 8-56Z" fill="none" stroke="#edf8ee" strokeOpacity=".6" strokeWidth="4" />
        <path d="m184 173 118 71-72 119-132-74Z" fill="none" stroke="#f7fbf2" strokeWidth="3" strokeDasharray="7 7" />
        <path d="M244 208c0-17 13-30 29-30s29 13 29 30c0 22-29 51-29 51s-29-29-29-51Z" fill="#246747" stroke="#fff" strokeWidth="4" filter="url(#soft-shadow)" />
        <circle cx="273" cy="208" r="9" fill="#fff" />
        <g transform="translate(26 26)">
          <rect width="158" height="42" rx="21" fill="#fff" fillOpacity=".94" />
          <circle cx="21" cy="21" r="5" fill="#33764d" />
          <text x="37" y="26" fill="#34483a" fontSize="13" fontFamily="system-ui, sans-serif" fontWeight="650">FIELD OVERVIEW</text>
        </g>
      </svg>
      <div className="absolute bottom-5 left-5 right-5 flex flex-col gap-3 rounded-2xl border border-white/80 bg-white/95 p-4 shadow-lg shadow-[#264a34]/10 backdrop-blur-sm sm:bottom-8 sm:left-8 sm:right-8 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#e9f2e8] text-[#246747]"><Sprout size={20} /></span>
          <div>
            <p className="text-sm font-bold text-[#1d2921]">A clearer view of your farm</p>
            <p className="mt-0.5 text-xs text-[#5b685f]">Your records stay in your workspace</p>
          </div>
        </div>
        <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#246747]">Explore tools <ArrowDownRight size={15} /></span>
      </div>
    </div>
  );
}

export default function HomePage() {
  const { status } = useSession();
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    if (status === "authenticated") window.location.replace("/dashboard");
  }, [status]);

  if (status === "authenticated") {
    return <main className="flex min-h-screen items-center justify-center bg-[#f5f7f1] text-sm text-slate-600" role="status">Opening your farm workspace…</main>;
  }

  return (
    <main className="min-h-screen overflow-hidden bg-[#f7f8f4] text-[#1d2921]">
      <header className="sticky top-0 z-40 border-b border-[#e4e9e1]/90 bg-[#f7f8f4]/95 backdrop-blur-xl">
        <nav className="mx-auto flex h-[4.5rem] max-w-7xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8" aria-label="Main navigation">
          <Link href="/" className="flex min-w-0 items-center gap-2.5" aria-label="AgriVision.AI home">
            <Image src="/agrivision-logo.png" alt="" width={44} height={44} priority className="h-10 w-10 shrink-0 object-contain" />
            <span className="truncate text-[1.05rem] font-extrabold tracking-tight text-[#1d2921]">AgriVision<span className="text-[#28734d]">.AI</span></span>
          </Link>
          <div className="hidden items-center gap-8 md:flex">
            <a href="#features" className="text-sm font-semibold text-[#59665d] transition hover:text-[#246747]">Platform</a>
            <a href="#how-it-works" className="text-sm font-semibold text-[#59665d] transition hover:text-[#246747]">How it works</a>
            <Link href="/contact" className="text-sm font-semibold text-[#59665d] transition hover:text-[#246747]">Contact</Link>
          </div>
          <div className="hidden items-center gap-3 md:flex">
            <Link href="/login" className="rounded-xl px-4 py-2.5 text-sm font-bold text-[#405047] transition hover:bg-[#edf1ea]">Log in</Link>
            <Link href="/signup" className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#246747] px-5 text-sm font-bold text-white shadow-sm transition hover:bg-[#195438]">Get started <ArrowRight size={16} /></Link>
          </div>
          <button type="button" className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-[#dfe6dc] bg-white text-[#31543d] md:hidden" aria-label={menuOpen ? "Close navigation menu" : "Open navigation menu"} aria-expanded={menuOpen} aria-controls="mobile-home-navigation" onClick={() => setMenuOpen((open) => !open)}>
            {menuOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        </nav>
        {menuOpen && <div id="mobile-home-navigation" className="border-t border-[#e4e9e1] bg-white px-4 py-3 md:hidden">
          <div className="mx-auto flex max-w-7xl flex-col gap-1">
            <a onClick={() => setMenuOpen(false)} href="#features" className="rounded-lg px-3 py-3 text-sm font-semibold hover:bg-[#f2f5f0]">Platform</a>
            <a onClick={() => setMenuOpen(false)} href="#how-it-works" className="rounded-lg px-3 py-3 text-sm font-semibold hover:bg-[#f2f5f0]">How it works</a>
            <Link onClick={() => setMenuOpen(false)} href="/contact" className="rounded-lg px-3 py-3 text-sm font-semibold hover:bg-[#f2f5f0]">Contact</Link>
            <div className="mt-2 grid grid-cols-2 gap-2 border-t border-[#e8ece5] pt-3">
              <Link onClick={() => setMenuOpen(false)} href="/login" className="flex min-h-11 items-center justify-center rounded-xl border border-[#dfe6dc] text-sm font-bold">Log in</Link>
              <Link onClick={() => setMenuOpen(false)} href="/signup" className="flex min-h-11 items-center justify-center rounded-xl bg-[#246747] text-sm font-bold text-white">Get started</Link>
            </div>
          </div>
        </div>}
      </header>

      <section className="relative isolate px-4 pb-16 pt-12 sm:px-6 sm:pb-20 sm:pt-16 lg:px-8 lg:pb-24 lg:pt-20">
        <div aria-hidden="true" className="pointer-events-none absolute -left-52 top-16 -z-10 h-[30rem] w-[30rem] rounded-full bg-[#e4eee0] blur-3xl" />
        <div className="mx-auto grid max-w-7xl items-center gap-10 lg:grid-cols-[.92fr_1.08fr] lg:gap-16">
          <div className="max-w-2xl">
            <p className="mb-5 inline-flex items-center gap-2 rounded-full border border-[#dce7d9] bg-white px-3.5 py-2 text-xs font-bold tracking-wide text-[#356c49] shadow-sm"><span className="h-2 w-2 rounded-full bg-[#4a8a5e]" />AGRICULTURE, CONNECTED</p>
            <h1 className="max-w-[12ch] text-[2.65rem] font-extrabold leading-[1.06] tracking-[-.045em] text-[#1d2921] sm:text-5xl lg:text-[3.7rem]">Smarter farming. <span className="text-[#28734d]">Better decisions.</span> A greener future.</h1>
            <p className="mt-6 max-w-xl text-base leading-7 text-[#56645a] sm:text-lg sm:leading-8">Discover practical digital tools for managing farms, planning irrigation, checking local weather and finding equipment in one place.</p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Link href="/signup" className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-[#246747] px-6 text-sm font-bold text-white shadow-[0_8px_20px_-10px_rgba(36,103,71,.7)] transition hover:-translate-y-0.5 hover:bg-[#195438]">Get started <ArrowRight size={17} /></Link>
              <a href="#features" className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border border-[#d7e1d5] bg-white px-6 text-sm font-bold text-[#34483a] transition hover:border-[#9fbba3] hover:bg-[#f3f7f1]">Discover the platform <ChevronRight size={17} /></a>
            </div>
            <div className="mt-8 flex flex-wrap gap-x-5 gap-y-2 text-xs font-medium text-[#58675d]">
              <span className="inline-flex items-center gap-1.5"><Check size={14} className="text-[#34784e]" /> Farm management</span>
              <span className="inline-flex items-center gap-1.5"><Check size={14} className="text-[#34784e]" /> Field planning</span>
              <span className="inline-flex items-center gap-1.5"><Globe2 size={14} className="text-[#34784e]" /> Language preferences</span>
            </div>
          </div>
          <FieldIllustration />
        </div>
      </section>

      <section id="features" className="scroll-mt-20 border-y border-[#e6ebe3] bg-white px-4 py-16 sm:px-6 sm:py-20 lg:px-8">
        <div className="mx-auto max-w-7xl">
          <div className="mb-10 flex flex-col gap-4 sm:mb-12 sm:flex-row sm:items-end sm:justify-between">
            <div className="max-w-2xl">
              <p className="text-xs font-extrabold uppercase tracking-[.16em] text-[#39734d]">Your farm workspace</p>
              <h2 className="mt-3 text-3xl font-extrabold tracking-tight text-[#1d2921] sm:text-4xl">The tools for everyday farm work</h2>
              <p className="mt-3 max-w-xl text-sm leading-6 text-[#647168] sm:text-base">Move between farm records, field guidance and planning tools while keeping your own information at the centre.</p>
            </div>
            <Link href="/signup" className="inline-flex min-h-11 w-fit items-center gap-2 text-sm font-bold text-[#246747] hover:text-[#195438]">Explore AgriVision <ArrowRight size={16} /></Link>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {features.map(({ icon: Icon, title, description, href, label }) => (
              <Link key={href} href={href} className="group flex min-h-[204px] flex-col rounded-2xl border border-[#e2e8df] bg-[#fbfcfa] p-5 transition duration-200 hover:-translate-y-0.5 hover:border-[#b5cbb4] hover:bg-white hover:shadow-[0_14px_30px_-24px_rgba(33,70,44,.4)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#377b50] focus-visible:ring-offset-2 sm:p-6">
                <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#eaf2e8] text-[#286d48] transition group-hover:bg-[#e0edde]"><Icon size={21} strokeWidth={1.8} /></span>
                <span className="mt-4 text-xs font-bold uppercase tracking-wide text-[#66816a]">{label}</span>
                <span className="mt-1.5 text-lg font-bold text-[#26342a]">{title}</span>
                <span className="mt-2 text-sm leading-6 text-[#627067]">{description}</span>
                <span className="mt-auto flex items-center gap-1 pt-4 text-sm font-bold text-[#286d48]">Open tool <ArrowRight size={15} className="transition group-hover:translate-x-1" /></span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section id="how-it-works" className="scroll-mt-20 px-4 py-16 sm:px-6 sm:py-20 lg:px-8">
        <div className="mx-auto grid max-w-7xl gap-10 lg:grid-cols-[.9fr_1.1fr] lg:items-center">
          <div>
            <p className="text-xs font-extrabold uppercase tracking-[.16em] text-[#39734d]">Start with what you know</p>
            <h2 className="mt-3 max-w-lg text-3xl font-extrabold tracking-tight text-[#1d2921] sm:text-4xl">A practical place to bring farm information together.</h2>
            <p className="mt-4 max-w-xl text-sm leading-7 text-[#5d6a60] sm:text-base">Add your records at your own pace. AgriVision connects farm and crop information to the tools that use it, so you can make your next task easier to plan.</p>
            <Link href="/farms/add" className="mt-7 inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#246747] px-5 text-sm font-bold text-white transition hover:bg-[#195438]">Set up a farm <ArrowRight size={16} /></Link>
          </div>
          <ol className="grid gap-3 sm:grid-cols-3 lg:gap-4">
            {steps.map((step) => <li key={step.number} className="rounded-2xl border border-[#e1e7de] bg-white p-5 shadow-[0_8px_24px_-22px_rgba(32,61,41,.35)] sm:min-h-48">
              <span className="inline-flex rounded-lg bg-[#eaf2e8] px-2.5 py-1 text-xs font-extrabold tracking-wider text-[#2e7048]">{step.number}</span>
              <h3 className="mt-5 text-base font-bold text-[#25342a]">{step.title}</h3>
              <p className="mt-2 text-sm leading-6 text-[#657168]">{step.text}</p>
            </li>)}
          </ol>
        </div>
      </section>

      <section className="px-4 pb-16 sm:px-6 sm:pb-20 lg:px-8">
        <div className="mx-auto grid max-w-7xl overflow-hidden rounded-[1.75rem] border border-[#dce6d9] bg-[#edf3ea] md:grid-cols-[1fr_auto] md:items-center">
          <div className="p-6 sm:p-9 lg:p-11">
            <p className="text-xs font-extrabold uppercase tracking-[.16em] text-[#39734d]">Built around your fields</p>
            <h2 className="mt-3 max-w-2xl text-2xl font-extrabold tracking-tight text-[#1d2921] sm:text-3xl">Plan water use with your crop and local conditions in view.</h2>
            <p className="mt-3 max-w-2xl text-sm leading-6 text-[#58675d]">The irrigation advisor uses the crop, growth stage and farm location you select. Review its inputs and guidance before making field decisions.</p>
          </div>
          <Link href="/irrigation" className="mx-6 mb-6 inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-white px-5 text-sm font-bold text-[#245c3d] shadow-sm ring-1 ring-[#d6e1d3] transition hover:bg-[#f8faf6] md:mx-9 md:mb-0">Open irrigation advisor <ArrowRight size={16} /></Link>
        </div>
      </section>

      <section className="border-t border-[#e3e9e1] bg-white px-4 py-12 sm:px-6 lg:px-8">
        <div className="mx-auto flex max-w-7xl flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#eaf2e8] text-[#246747]"><Sprout size={22} /></span>
            <div><p className="text-sm font-bold text-[#26342a]">AgriVision.AI</p><p className="text-xs text-[#67746a]">Tools for managing your farm</p></div>
          </div>
          <div className="flex flex-wrap gap-x-5 gap-y-3 text-sm font-medium text-[#5a685e]">
            <Link href="/farms" className="hover:text-[#246747]">My farms</Link>
            <Link href="/weather" className="hover:text-[#246747]">Weather</Link>
            <Link href="/irrigation" className="hover:text-[#246747]">Irrigation</Link>
            <Link href="/contact" className="hover:text-[#246747]">Contact</Link>
            <Link href="/privacy" className="hover:text-[#246747]">Privacy</Link>
            <Link href="/terms" className="hover:text-[#246747]">Terms</Link>
          </div>
          <p className="text-xs text-[#738076]">© 2026 AgriVision.AI</p>
        </div>
      </section>
    </main>
  );
}
