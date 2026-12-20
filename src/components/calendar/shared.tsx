import { Droplets, FlaskConical, SprayCan, SearchCheck, Sprout, Wheat, Wrench, Tractor, TestTube, Leaf, CalendarDays } from "lucide-react";
import { categories, type Schedule, type Status } from "@/lib/calendar/schedule";

const icons=[Droplets,FlaskConical,SprayCan,SearchCheck,Sprout,Wheat,Wrench,Tractor,TestTube,Leaf,CalendarDays];
export function CategoryIcon({category,size=18}:{category:string;size?:number}) {
  const Icon=icons[categories.findIndex(c=>c[0]===category)] || CalendarDays;
  return <Icon size={size} aria-hidden="true"/>;
}
export type TaskInput=Schedule & {
  title:string;description:string;notes:string;farmId:number|null;cropId:string|null;
  category:string;priority:"LOW"|"MEDIUM"|"HIGH";color:string|null;reminderMinutes:number|null;
  recurrence:"NONE"|"DAILY"|"WEEKLY"|"MONTHLY";
};
export type TaskEvent=TaskInput & {
  id:string;date:string;occurrenceDue:string;status:Status;
  farm:{id:number;name:string}|null;crop:{id:string;name:string}|null;
};
export const fieldClass="min-h-11 w-full min-w-0 rounded-xl border border-emerald-900/70 bg-[#101e18] px-3 py-2 text-sm text-zinc-100 outline-none focus:border-emerald-400 focus:ring-2 focus:ring-emerald-400/20";
export const primaryClass="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-emerald-500 disabled:opacity-50";
export const secondaryClass="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border border-emerald-900 bg-[#1a2b23] px-3 py-2 text-sm font-medium text-zinc-200 transition hover:border-emerald-600 disabled:opacity-50";
export const surface="min-w-0 rounded-2xl border border-emerald-900/60 bg-[#16251e] shadow-lg shadow-black/10";
export async function calendarApi<T>(path:string,method="GET",body?:unknown,signal?:AbortSignal):Promise<T> {
  const response=await fetch("/api/calendar"+path,{method,signal,cache:"no-store",headers:body?{"Content-Type":"application/json"}:undefined,body:body?JSON.stringify(body):undefined});
  const data=await response.json();
  if(!response.ok) throw new Error(data.error || "Calendar request failed.");
  return data as T;
}
export function displayDate(date:string,options:Intl.DateTimeFormatOptions={month:"long",day:"numeric",year:"numeric"}) {
  return new Intl.DateTimeFormat("en-IN",{...options,timeZone:"UTC"}).format(new Date(date+"T12:00:00Z"));
}
